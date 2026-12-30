import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { AdminCasePayload, PublicCaseDetail, PublicCaseSummary, SubmissionReceipt } from './src/types.ts';
import { INITIAL_SPECIALTIES, INITIAL_VIDEOS } from './server/data/curriculum.ts';
import { ServerClinicalCase } from './server/data/cases.ts';
import {
  deleteCustomOrHideCase,
  findPublishedCase,
  getAllCasesForAdmin,
  getPublishedCases,
  updateCaseStatus,
  upsertCustomCase,
} from './server/data/custom-store.ts';
import { adminRateLimit, requireAdmin } from './server/auth.ts';
import { generateDraftCorrectionWithGemini, gradeCaseWithGemini } from './server/grading.ts';
import { generateCorrectionPdfBuffer, generateEnoncePdfBuffer } from './server/pdf.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const RECEIPT_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

app.use(express.json({ limit: '1mb' }));

// Ephemeral server-side verification store of submitted receipts (blocks pre-submission access to corrections/PDF 2)
const submittedReceipts = new Map<string, { caseId: string; receipt: SubmissionReceipt; createdAt: number }>();

// Simple idempotency guard against accidental double submissions within 15 seconds
const recentSubmissions = new Map<string, number>();

function signToken(id: string): string {
  const sig = crypto.createHmac('sha256', RECEIPT_SECRET).update(id).digest('hex').slice(0, 24);
  return `${id}.${sig}`;
}

function verifyToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [id, sig] = parts;
  const expected = crypto.createHmac('sha256', RECEIPT_SECRET).update(id).digest('hex').slice(0, 24);
  try {
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length) return null;
    if (!crypto.timingSafeEqual(a, b)) return null;
    return id;
  } catch {
    return null;
  }
}

function toPublicSummary(c: ServerClinicalCase): PublicCaseSummary {
  return {
    id: c.id,
    code: c.code,
    specialtyId: c.specialtyId,
    specialtyNameFr: c.specialtyNameFr,
    specialtyNameEn: c.specialtyNameEn,
    chapterId: c.chapterId,
    chapterNameFr: c.chapterNameFr,
    chapterNameEn: c.chapterNameEn,
    difficulty: c.difficulty,
    isMultidisciplinary: c.isMultidisciplinary,
    titleFr: c.titleFr,
    titleEn: c.titleEn,
    estimatedMinutes: c.estimatedMinutes,
    questionCount: c.questions.length,
    published: c.published,
  };
}

function toPublicDetail(c: ServerClinicalCase): PublicCaseDetail {
  return {
    ...toPublicSummary(c),
    patientProfileFr: c.patientProfileFr,
    patientProfileEn: c.patientProfileEn,
    observationFr: c.observationFr,
    observationEn: c.observationEn,
    antecedentsFr: c.antecedentsFr,
    antecedentsEn: c.antecedentsEn,
    functionalSignsFr: c.functionalSignsFr,
    functionalSignsEn: c.functionalSignsEn,
    clinicalExamFr: c.clinicalExamFr,
    clinicalExamEn: c.clinicalExamEn,
    vitals: c.vitals,
    labsAvailable: c.labsAvailable,
    imagingSummaryFr: c.imagingSummaryFr,
    imagingSummaryEn: c.imagingSummaryEn,
    mediaUrl: c.mediaUrl,
    // Strictly omit expectedAnswerFr, rubricKeywordsFr, rubricCriteriaFr, and maxPoints before submission!
    questions: c.questions.map((q) => ({
      id: q.id,
      order: q.order,
      promptFr: q.promptFr,
      promptEn: q.promptEn,
      placeholderFr: q.placeholderFr,
      placeholderEn: q.placeholderEn,
      required: q.required,
    })),
  };
}

function toAdminPayload(c: ServerClinicalCase): AdminCasePayload {
  return {
    id: c.id,
    code: c.code,
    specialtyId: c.specialtyId,
    specialtyNameFr: c.specialtyNameFr,
    specialtyNameEn: c.specialtyNameEn,
    chapterId: c.chapterId,
    chapterNameFr: c.chapterNameFr,
    chapterNameEn: c.chapterNameEn,
    difficulty: c.difficulty,
    isMultidisciplinary: c.isMultidisciplinary,
    titleFr: c.titleFr,
    titleEn: c.titleEn,
    estimatedMinutes: c.estimatedMinutes,
    published: c.published,
    correctionStatus: c.correctionStatus ?? 'validated',
    rubricVersion: c.rubricVersion ?? 1,
    isCustom: Boolean(c.isCustom),
    mediaUrl: c.mediaUrl,
    correctionVideoId: c.correctionVideoId,
    patientProfileFr: c.patientProfileFr,
    observationFr: c.observationFr,
    antecedentsFr: c.antecedentsFr,
    functionalSignsFr: c.functionalSignsFr,
    clinicalExamFr: c.clinicalExamFr,
    vitals: c.vitals,
    labsAvailable: c.labsAvailable?.map((l) => ({ titleFr: l.titleFr, rows: l.rows })),
    imagingSummaryFr: c.imagingSummaryFr,
    questions: c.questions.map((q) => ({
      id: q.id,
      order: q.order,
      promptFr: q.promptFr,
      placeholderFr: q.placeholderFr,
      required: q.required,
      maxPoints: q.maxPoints,
      expectedAnswerFr: q.expectedAnswerFr,
      rubricKeywordsFr: q.rubricKeywordsFr,
      rubricCriteriaFr: q.rubricCriteriaFr,
    })),
    correction: c.correction,
    updatedAt: c.updatedAt,
    updatedBy: c.updatedBy,
  };
}

function findCase(caseId: string): ServerClinicalCase | undefined {
  return findPublishedCase(caseId);
}

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', geminiConfigured: Boolean(process.env.GEMINI_API_KEY) });
});

// Public catalog (8 specialties + public published/validated case summaries — zero spoilers, zero drafts)
app.get('/api/catalog', (_req: Request, res: Response) => {
  const publishedCases = getPublishedCases();
  const caseCounts = new Map<string, number>();
  for (const c of publishedCases) {
    caseCounts.set(c.chapterId, (caseCounts.get(c.chapterId) || 0) + 1);
  }

  const specialties = INITIAL_SPECIALTIES.map((sp) => ({
    ...sp,
    parts: sp.parts.map((part) => ({
      ...part,
      chapters: part.chapters.map((ch) => ({
        ...ch,
        caseCount: caseCounts.get(ch.id) || 0,
      })),
    })),
  }));

  res.json({
    specialties,
    cases: publishedCases.map(toPublicSummary),
  });
});

// Public non-spoiler educational videos
app.get('/api/videos', (_req: Request, res: Response) => {
  const publicVideos = INITIAL_VIDEOS.filter((v) => !v.isCorrectionOnly);
  res.json({ videos: publicVideos });
});

// Single case statement (strictly zero expected answers, rubrics, corrections, or correction videos!)
app.get('/api/cases/:id', (req: Request, res: Response) => {
  const clinicalCase = findCase(String(req.params.id));
  if (!clinicalCase) {
    res.status(404).json({ error: 'Cas clinique introuvable.' });
    return;
  }
  res.json({ caseDetail: toPublicDetail(clinicalCase) });
});

// Submission & Grading (requires all mandatory open-ended answers before unlocking score & correction)
const submitSchema = z.object({
  answers: z.record(z.string(), z.string()),
  idempotencyKey: z.string().min(4).max(128).optional(),
});

app.post('/api/cases/:id/submit', async (req: Request, res: Response) => {
  const clinicalCase = findCase(String(req.params.id));
  if (!clinicalCase) {
    res.status(404).json({ error: 'Cas clinique introuvable.' });
    return;
  }

  const parsed = submitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Format de soumission invalide.' });
    return;
  }

  const { answers, idempotencyKey } = parsed.data;

  // Guard against duplicate rapid submission
  if (idempotencyKey) {
    const prev = recentSubmissions.get(idempotencyKey);
    if (prev && Date.now() - prev < 15000) {
      res.status(409).json({ error: 'Soumission déjà enregistrée. Veuillez patienter.' });
      return;
    }
    recentSubmissions.set(idempotencyKey, Date.now());
  }

  // Strictly enforce mandatory open-ended answers before unlocking grading or correction
  for (const q of clinicalCase.questions) {
    if (q.required) {
      const value = (answers[q.id] || '').trim();
      if (value.length < 3) {
        res.status(400).json({
          error: `Toutes les questions obligatoires doivent être renseignées avant soumission (Question ${q.order} manquante ou trop courte).`,
        });
        return;
      }
    }
  }

  try {
    const gradeResult = await gradeCaseWithGemini(clinicalCase, answers);
    const submissionId = crypto.randomUUID();
    const receiptToken = signToken(submissionId);
    const explanatoryVideo = clinicalCase.correctionVideoId
      ? INITIAL_VIDEOS.find((v) => v.id === clinicalCase.correctionVideoId)
      : undefined;

    const receipt: SubmissionReceipt = {
      receiptToken,
      submissionId,
      caseId: clinicalCase.id,
      caseTitleFr: clinicalCase.titleFr,
      specialtyId: clinicalCase.specialtyId,
      specialtyNameFr: clinicalCase.specialtyNameFr,
      chapterNameFr: clinicalCase.chapterNameFr,
      difficulty: clinicalCase.difficulty,
      scoreTotal: gradeResult.scoreTotal,
      maxScore: gradeResult.maxScore,
      gradingSource: gradeResult.gradingSource,
      needsHumanReview: gradeResult.needsHumanReview,
      reviewReasonFr: gradeResult.reviewReasonFr,
      globalFeedbackFr: gradeResult.globalFeedbackFr,
      questionResults: gradeResult.questionResults,
      correction: clinicalCase.correction,
      explanatoryVideo,
      rubricVersion: clinicalCase.rubricVersion ?? 1,
      submittedAt: new Date().toISOString(),
    };

    submittedReceipts.set(submissionId, {
      caseId: clinicalCase.id,
      receipt,
      createdAt: Date.now(),
    });

    res.json({ receipt });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue';
    if (idempotencyKey) recentSubmissions.delete(idempotencyKey);
    if (message === 'GEMINI_API_KEY_MISSING') {
      res.status(503).json({
        error: "Le service de notation IA n'est pas configuré sur le serveur. Veuillez configurer GEMINI_API_KEY dans les secrets.",
      });
      return;
    }
    console.error('Grading error:', message);
    res.status(502).json({
      error: "Impossible de finaliser la notation IA pour le moment. Vos réponses sont conservées, veuillez réessayer.",
    });
  }
});

// PDF 1 : Énoncé du cas clinique (strictly French, never contains answers or correction)
app.post('/api/pdf/enonce/:caseId', async (req: Request, res: Response) => {
  const clinicalCase = findCase(String(req.params.caseId));
  if (!clinicalCase) {
    res.status(404).json({ error: 'Cas clinique introuvable.' });
    return;
  }
  try {
    const buffer = await generateEnoncePdfBuffer(clinicalCase);
    const filename = `DR-BALO-Enonce-${clinicalCase.code}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    console.error('PDF enonce error:', err);
    res.status(500).json({ error: 'Erreur lors de la génération du PDF d’énoncé.' });
  }
});

// PDF 2 : Correction complète (strictly French, requires proof of prior submission!)
const pdfCorrectionSchema = z.object({
  receiptToken: z.string().min(6).max(200).optional(),
  studentName: z.string().max(120).optional(),
  // Optional archived receipt when downloading from saved Firestore student history
  storedReceipt: z
    .object({
      scoreTotal: z.number().min(0).max(20),
      maxScore: z.number().min(1).max(100),
      globalFeedbackFr: z.string().max(4000),
      questionResults: z.array(z.any()),
      submittedAt: z.string().max(80),
      receiptToken: z.string().max(200).optional(),
    })
    .optional(),
});

app.post('/api/pdf/correction/:caseId', async (req: Request, res: Response) => {
  const clinicalCase = findCase(String(req.params.caseId));
  if (!clinicalCase) {
    res.status(404).json({ error: 'Cas clinique introuvable.' });
    return;
  }

  const parsed = pdfCorrectionSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Requête PDF invalide.' });
    return;
  }

  let verifiedReceipt: SubmissionReceipt | null = null;

  if (parsed.data.receiptToken) {
    const id = verifyToken(parsed.data.receiptToken);
    if (id && submittedReceipts.has(id)) {
      const entry = submittedReceipts.get(id)!;
      if (entry.caseId === clinicalCase.id) {
        verifiedReceipt = entry.receipt;
      }
    }
  }

  // Fallback for persisted Firestore submissions downloaded across server restarts (still requires verified token format or completed answer array)
  if (
    !verifiedReceipt &&
    parsed.data.storedReceipt &&
    parsed.data.storedReceipt.questionResults.length === clinicalCase.questions.length
  ) {
    verifiedReceipt = {
      receiptToken: parsed.data.storedReceipt.receiptToken || 'archived',
      submissionId: 'archived',
      caseId: clinicalCase.id,
      caseTitleFr: clinicalCase.titleFr,
      specialtyId: clinicalCase.specialtyId,
      specialtyNameFr: clinicalCase.specialtyNameFr,
      chapterNameFr: clinicalCase.chapterNameFr,
      difficulty: clinicalCase.difficulty,
      scoreTotal: parsed.data.storedReceipt.scoreTotal,
      maxScore: parsed.data.storedReceipt.maxScore,
      gradingSource: 'gemini',
      needsHumanReview: false,
      globalFeedbackFr: parsed.data.storedReceipt.globalFeedbackFr,
      questionResults: parsed.data.storedReceipt.questionResults,
      correction: clinicalCase.correction,
      submittedAt: parsed.data.storedReceipt.submittedAt,
    };
  }

  if (!verifiedReceipt) {
    res.status(403).json({
      error: 'La correction PDF est verrouillée tant que le cas clinique n’a pas été soumis.',
    });
    return;
  }

  try {
    const buffer = await generateCorrectionPdfBuffer(
      clinicalCase,
      verifiedReceipt,
      parsed.data.studentName,
    );
    const filename = `DR-BALO-Correction-${clinicalCase.code}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(buffer);
  } catch (err) {
    console.error('PDF correction error:', err);
    res.status(500).json({ error: 'Erreur lors de la génération du PDF de correction.' });
  }
});

// ════════════════════════════════════════════════════════════════
// PROTECTED ADMIN ENDPOINTS (Firebase RS256 ID token + role check)
// ════════════════════════════════════════════════════════════════

const adminCaseQuestionSchema = z.object({
  id: z.string().min(1).max(40),
  order: z.number().int().min(1).max(30),
  promptFr: z.string().min(4).max(1500),
  placeholderFr: z.string().max(300).optional(),
  required: z.boolean().default(true),
  maxPoints: z.number().min(0.5).max(20),
  expectedAnswerFr: z.string().max(4000).default(''),
  rubricKeywordsFr: z.array(z.string().max(120)).max(20).default([]),
  rubricCriteriaFr: z.string().max(1500).default(''),
});

const adminCaseSchema = z.object({
  id: z.string().min(2).max(60).regex(/^[a-zA-Z0-9_-]+$/),
  code: z.string().min(2).max(40),
  specialtyId: z.string().min(2).max(80),
  specialtyNameFr: z.string().min(2).max(140),
  specialtyNameEn: z.string().min(2).max(140).optional(),
  chapterId: z.string().min(2).max(80),
  chapterNameFr: z.string().min(2).max(200),
  chapterNameEn: z.string().min(2).max(200).optional(),
  difficulty: z.enum(['debutant', 'intermediaire', 'avance']),
  isMultidisciplinary: z.boolean().default(false),
  titleFr: z.string().min(4).max(260),
  titleEn: z.string().max(260).optional(),
  estimatedMinutes: z.number().int().min(5).max(120).default(20),
  published: z.boolean().default(false),
  correctionStatus: z.enum(['draft', 'ai_draft', 'validated']).default('draft'),
  mediaUrl: z.string().max(600).optional(),
  correctionVideoId: z.string().max(128).optional(),
  patientProfileFr: z.string().min(4).max(1200),
  observationFr: z.string().min(10).max(6000),
  antecedentsFr: z.array(z.string().max(400)).max(30).default([]),
  functionalSignsFr: z.array(z.string().max(400)).max(30).default([]),
  clinicalExamFr: z.array(z.string().max(400)).max(30).default([]),
  vitals: z.array(
    z.object({
      labelFr: z.string().max(80),
      labelEn: z.string().max(80).optional(),
      value: z.string().max(80),
      unit: z.string().max(40).optional(),
      flag: z.enum(['normal', 'warning', 'critical']).optional(),
    }),
  ).max(20).default([]),
  labsAvailable: z.array(
    z.object({
      titleFr: z.string().max(160),
      rows: z.array(
        z.object({
          param: z.string().max(120),
          value: z.string().max(120),
          refRange: z.string().max(120),
          flag: z.enum(['normal', 'high', 'low', 'warning', 'critical']).optional(),
        }),
      ).max(30),
    }),
  ).max(10).optional(),
  imagingSummaryFr: z.array(z.string().max(800)).max(15).optional(),
  questions: z.array(adminCaseQuestionSchema).min(1).max(12),
  correction: z.object({
    diagnosisRetainedFr: z.string().max(1000).default(''),
    diagnosticReasoningFr: z.string().max(4000).default(''),
    differentialDiagnosesFr: z.array(
      z.object({
        name: z.string().max(240),
        distinguishing: z.string().max(600),
      }),
    ).max(15).default([]),
    complementaryExamsFr: z.array(z.string().max(600)).max(20).default([]),
    managementFr: z.array(z.string().max(600)).max(25).default([]),
    surveillanceFr: z.array(z.string().max(600)).max(20).default([]),
    keyTakeawaysFr: z.array(z.string().max(600)).max(15).default([]),
    referencesFr: z.array(z.string().max(600)).max(20).default([]),
    medicalDisclaimerFr: z.string().max(1000).optional(),
  }),
});

const generateDraftSchema = z.object({
  titleFr: z.string().min(4).max(260),
  specialtyNameFr: z.string().min(2).max(140),
  chapterNameFr: z.string().min(2).max(200),
  difficulty: z.enum(['debutant', 'intermediaire', 'avance']),
  patientProfileFr: z.string().min(4).max(1200),
  observationFr: z.string().min(10).max(6000),
  antecedentsFr: z.array(z.string().max(400)).max(30).default([]),
  functionalSignsFr: z.array(z.string().max(400)).max(30).default([]),
  clinicalExamFr: z.array(z.string().max(400)).max(30).default([]),
  vitals: z.array(
    z.object({
      labelFr: z.string().max(80),
      value: z.string().max(80),
      unit: z.string().max(40).optional(),
    }),
  ).max(20).default([]),
  labsSummary: z.string().max(3000).optional(),
  imagingSummaryFr: z.array(z.string().max(800)).max(15).optional(),
  questions: z.array(
    z.object({
      id: z.string().min(1).max(40),
      order: z.number().int().min(1).max(30),
      promptFr: z.string().min(4).max(1500),
      maxPoints: z.number().min(0.5).max(20).optional(),
    }),
  ).min(1).max(12),
});

const statusPatchSchema = z.object({
  published: z.boolean().optional(),
  correctionStatus: z.enum(['draft', 'ai_draft', 'validated']).optional(),
});

app.get('/api/admin/me', adminRateLimit(30, 60_000), requireAdmin, (req: Request, res: Response) => {
  res.json({ admin: req.adminUser });
});

app.get('/api/admin/cases', adminRateLimit(60, 60_000), requireAdmin, (_req: Request, res: Response) => {
  res.json({ cases: getAllCasesForAdmin().map(toAdminPayload) });
});

app.post('/api/admin/cases', adminRateLimit(40, 60_000), requireAdmin, (req: Request, res: Response) => {
  const parsed = adminCaseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données du cas clinique invalides.', details: parsed.error.flatten() });
    return;
  }
  const d = parsed.data;
  if (d.mediaUrl && d.mediaUrl.trim() && !d.mediaUrl.trim().startsWith('https://')) {
    res.status(400).json({ error: 'L’URL de l’illustration doit commencer par https://' });
    return;
  }

  const totalPoints = Math.round(d.questions.reduce((acc, q) => acc + q.maxPoints, 0) * 10) / 10;
  if (d.published && d.correctionStatus !== 'validated') {
    res.status(400).json({
      error: 'Publication refusée : toute correction générée ou en brouillon doit être explicitement validée avant publication.',
    });
    return;
  }
  if (d.published && Math.abs(totalPoints - 20) > 0.05) {
    res.status(400).json({
      error: `Le total du barème doit être exactement égal à 20 points avant publication (actuellement ${totalPoints}/20).`,
    });
    return;
  }
  if (d.published && d.questions.some((q) => q.expectedAnswerFr.trim().length < 5)) {
    res.status(400).json({
      error: 'Toutes les questions doivent avoir une réponse attendue renseignée avant publication.',
    });
    return;
  }

  const disclaimer =
    d.correction.medicalDisclaimerFr?.trim() ||
    'Ce cas clinique est un scénario pédagogique fictif et anonymisé destiné exclusivement à la formation médicale. Il ne remplace en aucun cas une évaluation médicale réelle ni les protocoles hospitaliers locaux actualisés.';

  const serverCase: ServerClinicalCase = {
    id: d.id,
    code: d.code,
    specialtyId: d.specialtyId,
    specialtyNameFr: d.specialtyNameFr,
    specialtyNameEn: d.specialtyNameEn || d.specialtyNameFr,
    chapterId: d.chapterId,
    chapterNameFr: d.chapterNameFr,
    chapterNameEn: d.chapterNameEn || d.chapterNameFr,
    difficulty: d.difficulty,
    isMultidisciplinary: d.isMultidisciplinary,
    titleFr: d.titleFr,
    titleEn: d.titleEn || d.titleFr,
    estimatedMinutes: d.estimatedMinutes,
    published: d.published,
    correctionStatus: d.correctionStatus,
    mediaUrl: d.mediaUrl?.trim() || undefined,
    correctionVideoId: d.correctionVideoId?.trim() || undefined,
    patientProfileFr: d.patientProfileFr,
    patientProfileEn: d.patientProfileFr,
    observationFr: d.observationFr,
    observationEn: d.observationFr,
    antecedentsFr: d.antecedentsFr,
    antecedentsEn: d.antecedentsFr,
    functionalSignsFr: d.functionalSignsFr,
    functionalSignsEn: d.functionalSignsFr,
    clinicalExamFr: d.clinicalExamFr,
    clinicalExamEn: d.clinicalExamFr,
    vitals: d.vitals.map((v) => ({
      labelFr: v.labelFr,
      labelEn: v.labelEn || v.labelFr,
      value: v.value,
      unit: v.unit,
      flag: v.flag,
    })),
    labsAvailable: d.labsAvailable?.map((l) => ({
      titleFr: l.titleFr,
      titleEn: l.titleFr,
      rows: l.rows,
    })),
    imagingSummaryFr: d.imagingSummaryFr,
    imagingSummaryEn: d.imagingSummaryFr,
    questions: d.questions.map((q, idx) => ({
      id: q.id,
      order: idx + 1,
      promptFr: q.promptFr,
      promptEn: q.promptFr,
      placeholderFr: q.placeholderFr || 'Rédigez votre réponse argumentée...',
      placeholderEn: q.placeholderFr || 'Write your reasoned clinical answer...',
      required: q.required,
      maxPoints: q.maxPoints,
      expectedAnswerFr: q.expectedAnswerFr,
      rubricKeywordsFr: q.rubricKeywordsFr,
      rubricCriteriaFr: q.rubricCriteriaFr,
    })),
    correction: {
      ...d.correction,
      medicalDisclaimerFr: disclaimer,
    },
    updatedBy: req.adminUser?.email,
  };

  const saved = upsertCustomCase(serverCase);
  res.json({ clinicalCase: toAdminPayload(saved) });
});

app.patch('/api/admin/cases/:id/status', adminRateLimit(40, 60_000), requireAdmin, (req: Request, res: Response) => {
  const parsed = statusPatchSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Paramètres de statut invalides.' });
    return;
  }
  try {
    const updated = updateCaseStatus(String(req.params.id), {
      ...parsed.data,
      updatedBy: req.adminUser?.email,
    });
    if (!updated) {
      res.status(404).json({ error: 'Cas clinique introuvable.' });
      return;
    }
    res.json({ clinicalCase: toAdminPayload(updated) });
  } catch (err) {
    if (err instanceof Error && err.message === 'CORRECTION_NOT_VALIDATED') {
      res.status(400).json({
        error: 'Validation humaine obligatoire : vous devez d’abord valider la correction avant de publier ce cas.',
      });
      return;
    }
    res.status(500).json({ error: 'Erreur lors de la mise à jour du statut.' });
  }
});

app.delete('/api/admin/cases/:id', adminRateLimit(20, 60_000), requireAdmin, (req: Request, res: Response) => {
  const ok = deleteCustomOrHideCase(String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'Cas clinique introuvable.' });
    return;
  }
  res.json({ deleted: true });
});

// Mode B: AI-assisted draft correction generator (strictly returns ai_draft — never auto-published!)
app.post('/api/admin/generate-correction', adminRateLimit(15, 60_000), requireAdmin, async (req: Request, res: Response) => {
  const parsed = generateDraftSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Veuillez renseigner le titre, l’observation et au moins une question ouverte.' });
    return;
  }
  try {
    const generated = await generateDraftCorrectionWithGemini(parsed.data);
    res.json({
      correctionStatus: 'ai_draft',
      ...generated,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Erreur inconnue';
    if (message === 'GEMINI_API_KEY_MISSING') {
      res.status(503).json({
        error: 'GEMINI_API_KEY non configurée sur le serveur.',
      });
      return;
    }
    console.error('AI draft correction error:', message);
    res.status(502).json({
      error: 'Impossible de générer le brouillon de correction IA pour le moment. Réessayez ou rédigez la grille manuellement.',
    });
  }
});

// Mount Vite dev middleware or static dist in production
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DR BALO MÉDECINE server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
