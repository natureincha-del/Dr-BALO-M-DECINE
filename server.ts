import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import {
  AdminCasePayload,
  EsmeraldaSession,
  PublicCaseDetail,
  PublicCaseSummary,
  SemesterId,
  SubmissionReceipt,
} from './src/types.ts';
import { isDirectVideoFileUrl, parseVideoUrl } from './src/lib/videoUrl.ts';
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
import {
  adminRateLimit,
  requireAdmin,
  requireSuperAdmin,
  requireUser,
} from './server/auth.ts';
import {
  adminGrantCoins,
  adminSetBlueBadge,
  computeProgressionLevel,
  debitEsmeraldaSessionCoins,
  deleteStoredVideo,
  findCertificateById,
  findVideoById,
  getAllVideosMerged,
  getEconomySnapshot,
  getLessonRewardCoins,
  issueSemesterCertificateIfQualified,
  listAdminEconomyUsers,
  purchaseVideoWithCoins,
  recordExamResultAndMaybeAwardBadge,
  signStreamAccessToken,
  toPublicVideo,
  UPLOAD_COVERS_DIR,
  UPLOAD_FOUNDER_DIR,
  UPLOAD_VIDEOS_DIR,
  upsertStoredVideo,
  userCanWatchVideo,
  validateLessonCompletion,
  verifyCertificateByCode,
  verifyStreamAccessToken,
} from './server/economy.ts';
import {
  createExamAttempt,
  getExamAttemptSnapshot,
  getExamBlueprintStats,
  gradeExamAttemptWithAI,
} from './server/data/exams-bank.ts';
import {
  generate11SectionCorrectionWithGemini,
  generateEsmeraldaReply,
  generateFullCaseProposalWithGemini,
  generateUniversityCasesForSubject,
  streamEsmeraldaReply,
} from './server/ai-services.ts';
import {
  appendEsmeraldaMessage,
  closeEsmeraldaSession,
  createEsmeraldaSessionRecord,
  ESMERALDA_SESSION_COST,
  findSessionByIdempotencyKey,
  getEsmeraldaSession,
  listUserEsmeraldaHistory,
  signEsmeraldaCloseToken,
  verifyEsmeraldaCloseToken,
} from './server/esmeralda-store.ts';
import { generateDraftCorrectionWithGemini, gradeCaseWithGemini } from './server/grading.ts';
import {
  generateCorrectionPdfBuffer,
  generateEnoncePdfBuffer,
  generateEsmeraldaSessionPdfBuffer,
  generateExamPaperPdfBuffer,
} from './server/pdf.ts';
import { generateCertificatePdfBuffer } from './server/pdf-certificate.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const RECEIPT_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith('/api/')) {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type,Range,X-Requested-With');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Range,Accept-Ranges,Content-Length,Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }
  next();
});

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

// Public catalog (8 specialties + public published/validated case summaries with 4-level progression & lesson coin scales)
app.get('/api/catalog', (_req: Request, res: Response) => {
  const publishedCases = getPublishedCases();
  const caseCounts = new Map<string, number>();
  const casesBySpecialty = new Map<string, ServerClinicalCase[]>();
  for (const c of publishedCases) {
    caseCounts.set(c.chapterId, (caseCounts.get(c.chapterId) || 0) + 1);
    const list = casesBySpecialty.get(c.specialtyId) || [];
    list.push(c);
    casesBySpecialty.set(c.specialtyId, list);
  }

  const levelMap = new Map<string, 1 | 2 | 3 | 4>();
  for (const list of casesBySpecialty.values()) {
    list.forEach((c, idx) => {
      levelMap.set(c.id, computeProgressionLevel(c.difficulty, idx, list.length));
    });
  }

  const specialties = INITIAL_SPECIALTIES.map((sp) => ({
    ...sp,
    parts: sp.parts.map((part) => ({
      ...part,
      chapters: part.chapters.map((ch) => ({
        ...ch,
        caseCount: caseCounts.get(ch.id) || 0,
        rewardCoins: getLessonRewardCoins(sp.id, ch.id),
      })),
    })),
  }));

  res.json({
    specialties,
    cases: publishedCases.map((c) => ({
      ...toPublicSummary(c),
      progressionLevel: levelMap.get(c.id) || 1,
    })),
  });
});

// Public non-spoiler educational videos (including shop metadata & uploaded videos)
app.get('/api/videos', (_req: Request, res: Response) => {
  const publicVideos = getAllVideosMerged(false).map(toPublicVideo);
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

// ════════════════════════════════════════════════════════════════
// ECONOMY, REWARDS, VIDEO SHOP, EXAMS & CERTIFICATES
// ════════════════════════════════════════════════════════════════

app.get('/api/economy/me', requireUser, (req: Request, res: Response) => {
  const u = req.authUser!;
  const displayName = typeof req.query.displayName === 'string' ? req.query.displayName.slice(0, 120) : undefined;
  const snapshot = getEconomySnapshot(u.uid, u.email, u.emailVerified, displayName);
  res.json({ economy: snapshot });
});

const validateLessonSchema = z.object({
  specialtyId: z.string().min(2).max(80),
  lessonId: z.string().min(2).max(80),
  lessonTitleFr: z.string().min(2).max(200),
});

app.post('/api/economy/lessons/validate', requireUser, (req: Request, res: Response) => {
  const parsed = validateLessonSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Paramètres de leçon invalides.' });
    return;
  }
  const u = req.authUser!;
  const result = validateLessonCompletion(
    u.uid,
    u.email,
    u.emailVerified,
    parsed.data.specialtyId,
    parsed.data.lessonId,
    parsed.data.lessonTitleFr,
  );
  res.json(result);
});

app.post('/api/videos/:id/purchase', requireUser, (req: Request, res: Response) => {
  const u = req.authUser!;
  const videoId = String(req.params.id);
  try {
    const result = purchaseVideoWithCoins(u.uid, u.email, u.emailVerified, videoId);
    res.json(result);
  } catch (err) {
    const e = err as Error & { missingLessonIds?: string[]; missingCoins?: number; balance?: number; price?: number };
    if (e.message === 'VIDEO_NOT_FOUND') {
      res.status(404).json({ error: 'Vidéo introuvable.' });
      return;
    }
    if (e.message === 'PREREQUISITES_MISSING') {
      res.status(400).json({
        error: 'Vous devez d’abord valider les leçons préalables obligatoires avant d’acheter cette vidéo.',
        missingLessonIds: e.missingLessonIds || [],
      });
      return;
    }
    if (e.message === 'INSUFFICIENT_BALANCE') {
      res.status(400).json({
        error: `Solde insuffisant : il vous manque ${e.missingCoins} pièces (solde actuel : ${e.balance}, prix : ${e.price}).`,
        missingCoins: e.missingCoins,
      });
      return;
    }
    res.status(500).json({ error: 'Impossible de finaliser l’achat pour le moment.' });
  }
});

app.post('/api/videos/:id/access-token', requireUser, (req: Request, res: Response) => {
  const u = req.authUser!;
  const video = findVideoById(String(req.params.id));
  if (!video || video.hidden) {
    res.status(404).json({ error: 'Vidéo introuvable.' });
    return;
  }
  const check = userCanWatchVideo(u.uid, u.email, u.emailVerified, u.isEditor, video);
  if (!check.allowed) {
    res.status(403).json({ error: check.reason || 'Accès refusé.' });
    return;
  }
  const token = signStreamAccessToken(u.uid, u.email, u.emailVerified, u.isEditor, video.id);
  const directExternalUrl =
    video.embedUrl?.startsWith('https://') &&
    (video.storageProvider === 'firebase_storage' ||
      (video.storageProvider !== 'server_disk' && isDirectVideoFileUrl(video.embedUrl)))
      ? video.embedUrl
      : null;
  res.json({
    token,
    streamUrl: directExternalUrl || `/api/videos/stream/${encodeURIComponent(video.id)}?token=${encodeURIComponent(token)}`,
    storageProvider: video.storageProvider || (video.localFilename ? 'server_disk' : 'external'),
  });
});

app.get('/api/videos/cover/:id', (req: Request, res: Response) => {
  const video = findVideoById(String(req.params.id));
  if (!video || !video.coverFilename) {
    res.status(404).end();
    return;
  }
  const safePath = path.join(UPLOAD_COVERS_DIR, path.basename(video.coverFilename));
  if (!fs.existsSync(safePath)) {
    res.status(404).end();
    return;
  }
  res.sendFile(safePath);
});

app.get('/api/videos/stream/:id', (req: Request, res: Response) => {
  const video = findVideoById(String(req.params.id));
  if (!video || video.hidden) {
    res.status(404).json({ error: 'Fichier vidéo introuvable.' });
    return;
  }

  let uid: string | null = null;
  let email: string | null = null;
  let emailVerified = false;
  let isAdmin = false;
  const qToken = typeof req.query.token === 'string' ? req.query.token : '';
  if (qToken) {
    const verified = verifyStreamAccessToken(qToken);
    if (verified && verified.videoId === video.id) {
      uid = verified.uid;
      email = verified.email;
      emailVerified = verified.emailVerified;
      isAdmin = verified.isAdmin;
    }
  }

  const check = userCanWatchVideo(uid, email, emailVerified, isAdmin, video);
  if (!check.allowed) {
    res.status(403).json({ error: check.reason || 'Accès vidéo verrouillé.' });
    return;
  }

  if (video.storageProvider === 'firebase_storage' && video.embedUrl?.startsWith('https://')) {
    res.redirect(302, video.embedUrl);
    return;
  }

  if (!video.localFilename) {
    res.status(404).json({ error: 'Fichier vidéo introuvable.' });
    return;
  }

  const filePath = path.join(UPLOAD_VIDEOS_DIR, path.basename(video.localFilename));
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Fichier vidéo absent sur le serveur.' });
    return;
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const mime = video.mimeType || 'video/mp4';
  const range = req.headers.range;

  if (range) {
    const match = range.match(/bytes=(\d+)-(\d*)/);
    if (!match) {
      res.status(416).end();
      return;
    }
    const start = parseInt(match[1], 10);
    const end = match[2] ? Math.min(parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
    if (start >= fileSize || start > end) {
      res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
      return;
    }
    const chunkSize = end - start + 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': mime,
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': mime,
      'Accept-Ranges': 'bytes',
    });
    fs.createReadStream(filePath).pipe(res);
  }
});

app.get('/api/videos/download/:id', (req: Request, res: Response) => {
  const video = findVideoById(String(req.params.id));
  if (!video || video.hidden || !video.downloadable) {
    res.status(403).json({ error: 'Téléchargement non autorisé pour cette vidéo.' });
    return;
  }
  let uid: string | null = null;
  let email: string | null = null;
  let emailVerified = false;
  let isAdmin = false;
  const qToken = typeof req.query.token === 'string' ? req.query.token : '';
  if (qToken) {
    const verified = verifyStreamAccessToken(qToken);
    if (verified && verified.videoId === video.id) {
      uid = verified.uid;
      email = verified.email;
      emailVerified = verified.emailVerified;
      isAdmin = verified.isAdmin;
    }
  }
  const check = userCanWatchVideo(uid, email, emailVerified, isAdmin, video);
  if (!check.allowed) {
    res.status(403).json({ error: check.reason || 'Achat requis avant téléchargement.' });
    return;
  }
  if (video.storageProvider === 'firebase_storage' && video.embedUrl?.startsWith('https://')) {
    res.redirect(302, video.embedUrl);
    return;
  }
  if (!video.localFilename) {
    res.status(404).json({ error: 'Fichier introuvable.' });
    return;
  }
  const filePath = path.join(UPLOAD_VIDEOS_DIR, path.basename(video.localFilename));
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Fichier introuvable.' });
    return;
  }
  const ext = path.extname(filePath) || '.mp4';
  const safeName = video.titleFr.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 60) || video.id;
  res.download(filePath, `DR-BALO-${safeName}${ext}`);
});

// Admin video management & real file upload (multipart/form-data via multer + raw fallback)
const MAX_VIDEO_UPLOAD_BYTES = 200 * 1024 * 1024;
const MAX_COVER_UPLOAD_BYTES = 5 * 1024 * 1024;

const ALLOWED_VIDEO_MIMES = new Map<string, string>([
  ['video/mp4', '.mp4'],
  ['video/x-m4v', '.mp4'],
  ['video/webm', '.webm'],
  ['video/quicktime', '.mov'],
  ['video/ogg', '.ogv'],
  ['video/3gpp', '.3gp'],
  ['video/3gpp2', '.3gp'],
  ['video/x-matroska', '.mkv'],
  ['video/mpeg', '.mpg'],
]);
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.m4v', '.webm', '.mov', '.ogv', '.ogg', '.3gp', '.mkv', '.mpg', '.mpeg']);
const EXT_TO_VIDEO_MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogv': 'video/ogg',
  '.ogg': 'video/ogg',
  '.3gp': 'video/3gpp',
  '.mkv': 'video/x-matroska',
  '.mpg': 'video/mpeg',
  '.mpeg': 'video/mpeg',
};

const ALLOWED_COVER_MIMES = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);
const ALLOWED_COVER_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

function resolveVideoFormat(mimeRaw: string, originalFilename = ''): { ext: string; mime: string } | null {
  const mime = String(mimeRaw || '').split(';')[0].trim().toLowerCase();
  const mappedExt = ALLOWED_VIDEO_MIMES.get(mime);
  if (mappedExt) return { ext: mappedExt, mime };

  // Android galleries/file pickers often send application/octet-stream or empty MIME
  const extFromName = path.extname(originalFilename || '').toLowerCase();
  if ((mime === '' || mime === 'application/octet-stream') && ALLOWED_VIDEO_EXTS.has(extFromName)) {
    return { ext: extFromName === '.m4v' ? '.mp4' : extFromName, mime: EXT_TO_VIDEO_MIME[extFromName] || 'video/mp4' };
  }
  return null;
}

function resolveCoverFormat(mimeRaw: string, originalFilename = ''): { ext: string; mime: string } | null {
  const mime = String(mimeRaw || '').split(';')[0].trim().toLowerCase();
  const mappedExt = ALLOWED_COVER_MIMES.get(mime);
  if (mappedExt) return { ext: mappedExt, mime: mime === 'image/jpg' ? 'image/jpeg' : mime };
  const extFromName = path.extname(originalFilename || '').toLowerCase();
  if ((mime === '' || mime === 'application/octet-stream') && ALLOWED_COVER_EXTS.has(extFromName)) {
    const ext = extFromName === '.jpeg' ? '.jpg' : extFromName;
    const m = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
    return { ext, mime: m };
  }
  return null;
}

function sanitizeVideoId(raw: unknown): string {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
  return cleaned || `vid_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
}

function safeUnlink(filePath?: string) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // Non-fatal cleanup error
  }
}

const videoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    try {
      fs.mkdirSync(UPLOAD_VIDEOS_DIR, { recursive: true });
      cb(null, UPLOAD_VIDEOS_DIR);
    } catch (err) {
      cb(err as Error, UPLOAD_VIDEOS_DIR);
    }
  },
  filename: (_req, file, cb) => {
    const fmt = resolveVideoFormat(file.mimetype, file.originalname);
    const ext = fmt?.ext || '.mp4';
    cb(null, `upload_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`);
  },
});

const uploadVideoMulter = multer({
  storage: videoStorage,
  limits: { fileSize: MAX_VIDEO_UPLOAD_BYTES, files: 1, fields: 25 },
  fileFilter: (_req, file, cb) => {
    const fmt = resolveVideoFormat(file.mimetype, file.originalname);
    if (!fmt) {
      const err = new Error('UNSUPPORTED_VIDEO_FORMAT') as Error & { status?: number };
      err.status = 415;
      cb(err);
      return;
    }
    cb(null, true);
  },
});

const coverStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    try {
      fs.mkdirSync(UPLOAD_COVERS_DIR, { recursive: true });
      cb(null, UPLOAD_COVERS_DIR);
    } catch (err) {
      cb(err as Error, UPLOAD_COVERS_DIR);
    }
  },
  filename: (req, file, cb) => {
    const fmt = resolveCoverFormat(file.mimetype, file.originalname);
    const ext = fmt?.ext || '.jpg';
    const vid = String(req.params.id || 'cover').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
    cb(null, `cover_${vid}_${Date.now()}${ext}`);
  },
});

const uploadCoverMulter = multer({
  storage: coverStorage,
  limits: { fileSize: MAX_COVER_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    const fmt = resolveCoverFormat(file.mimetype, file.originalname);
    if (!fmt) {
      const err = new Error('UNSUPPORTED_COVER_FORMAT') as Error & { status?: number };
      err.status = 415;
      cb(err);
      return;
    }
    cb(null, true);
  },
});

// Check Firebase Storage bucket reachability honestly
app.get('/api/admin/videos/storage-status', adminRateLimit(30, 60_000), requireAdmin, async (_req: Request, res: Response) => {
  let bucket = '';
  try {
    const cfgRaw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    bucket = String((JSON.parse(cfgRaw) as { storageBucket?: string }).storageBucket || '');
  } catch {
    bucket = '';
  }

  let firebaseStorageReady = false;
  let detail = 'Bucket Firebase Storage non configuré.';
  if (bucket) {
    try {
      const checkRes = await fetch(
        `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket)}/o?maxResults=1`,
        { signal: AbortSignal.timeout(5000) },
      );
      if (checkRes.status === 200 || checkRes.status === 403 || checkRes.status === 401) {
        firebaseStorageReady = true;
        detail = checkRes.status === 200
          ? 'Firebase Storage actif.'
          : 'Firebase Storage actif (accès protégé par les règles de sécurité).';
      } else if (checkRes.status === 404) {
        firebaseStorageReady = false;
        detail = 'Bucket Firebase Storage introuvable : activez Storage dans Firebase Console.';
      } else {
        firebaseStorageReady = false;
        detail = `Firebase Storage a répondu HTTP ${checkRes.status}.`;
      }
    } catch {
      firebaseStorageReady = false;
      detail = 'Impossible de joindre Firebase Storage pour le moment.';
    }
  }

  res.json({
    firebaseStorageReady,
    bucket,
    detail,
    serverFallbackMaxMb: 200,
    firebaseMaxMb: 500,
  });
});

app.get('/api/admin/videos', adminRateLimit(60, 60_000), requireAdmin, (_req: Request, res: Response) => {
  res.json({ videos: getAllVideosMerged(true).map(toPublicVideo) });
});

const adminVideoMetaSchema = z.object({
  id: z.string().min(2).max(128).regex(/^[a-zA-Z0-9_-]+$/).optional(),
  titleFr: z.string().min(2).max(200),
  descriptionFr: z.string().max(1500).default(''),
  specialtyId: z.string().min(2).max(80),
  chapterId: z.string().max(80).optional(),
  duration: z.string().max(40).default('—'),
  embedUrl: z.string().max(1500).optional(),
  watchUrl: z.string().max(1500).optional(),
  source: z.string().max(120).optional(),
  isCorrectionOnly: z.boolean().default(false),
  isPaid: z.boolean().default(false),
  priceCoins: z.number().int().min(0).max(500_000).default(0),
  prerequisiteLessonIds: z.array(z.string().max(80)).max(30).default([]),
  downloadable: z.boolean().default(false),
  thumbnailUrl: z.string().max(1500).optional(),
  storageProvider: z.enum(['firebase_storage', 'server_disk', 'external']).optional(),
  storagePath: z.string().max(400).optional(),
  isUploaded: z.boolean().optional(),
  mimeType: z.string().max(120).optional(),
  fileSize: z.number().min(0).optional(),
});

app.post('/api/admin/videos', adminRateLimit(30, 60_000), requireAdmin, (req: Request, res: Response) => {
  const parsed = adminVideoMetaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Métadonnées vidéo invalides. Vérifiez le titre, la spécialité et l’URL.' });
    return;
  }
  const d = parsed.data;
  const id = d.id || `vid_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const existing = findVideoById(id);
  const rawEmbed = (d.embedUrl || '').trim();
  const provider =
    d.storageProvider ||
    (d.storagePath ? 'firebase_storage' : existing?.storageProvider || (existing?.localFilename ? 'server_disk' : 'external'));

  let finalEmbed = existing?.embedUrl || '';
  let finalWatch = existing?.watchUrl || '';
  let inferredSource: string | undefined;

  if (rawEmbed) {
    if (provider === 'firebase_storage') {
      if (!rawEmbed.startsWith('https://')) {
        res.status(400).json({ error: 'L’URL Firebase Storage doit commencer par https://' });
        return;
      }
      finalEmbed = rawEmbed;
      finalWatch = (d.watchUrl || rawEmbed).trim();
    } else {
      const norm = parseVideoUrl(rawEmbed);
      if (!norm.ok) {
        res.status(400).json({ error: norm.error });
        return;
      }
      finalEmbed = norm.embedUrl;
      finalWatch = (d.watchUrl && d.watchUrl.startsWith('https://') ? d.watchUrl.trim() : norm.watchUrl);
      inferredSource = norm.sourceLabel;
    }
  } else if (provider === 'external' && !existing?.embedUrl) {
    res.status(400).json({ error: 'Veuillez fournir une URL vidéo valide (YouTube, Vimeo, Google Drive ou .mp4).' });
    return;
  }

  const switchingToExternal = provider === 'external';
  const saved = upsertStoredVideo({
    id,
    titleFr: d.titleFr.trim(),
    titleEn: d.titleFr.trim(),
    descriptionFr: d.descriptionFr.trim(),
    descriptionEn: d.descriptionFr.trim(),
    specialtyId: d.specialtyId,
    chapterId: d.chapterId || undefined,
    duration: d.duration.trim() || '—',
    source:
      d.source?.trim() ||
      (provider === 'firebase_storage'
        ? 'Firebase Storage · DR BALO'
        : provider === 'server_disk'
          ? 'Vidéo DR BALO MÉDECINE'
          : inferredSource || existing?.source || 'Lien externe'),
    embedUrl: finalEmbed,
    watchUrl: finalWatch,
    isCorrectionOnly: d.isCorrectionOnly,
    isPaid: d.isPaid && d.priceCoins > 0,
    priceCoins: d.isPaid ? d.priceCoins : 0,
    prerequisiteLessonIds: d.prerequisiteLessonIds,
    downloadable: d.downloadable,
    thumbnailUrl: d.thumbnailUrl?.startsWith('https://') ? d.thumbnailUrl : existing?.thumbnailUrl,
    localFilename: switchingToExternal || provider === 'firebase_storage' ? undefined : existing?.localFilename,
    coverFilename: existing?.coverFilename,
    storageProvider: provider,
    storagePath: switchingToExternal ? undefined : d.storagePath || existing?.storagePath,
    isUploaded: switchingToExternal ? false : (d.isUploaded ?? true),
    mimeType: switchingToExternal ? undefined : d.mimeType || existing?.mimeType,
    fileSize: switchingToExternal ? undefined : d.fileSize ?? existing?.fileSize,
    uploadedBy: req.adminUser?.email,
    hidden: false,
  });
  res.json({ video: toPublicVideo(saved) });
});

app.post('/api/admin/videos/upload', adminRateLimit(15, 60_000), requireAdmin, (req: Request, res: Response) => {
  const contentType = String(req.headers['content-type'] || '').toLowerCase();

  const persistUploadedVideo = (params: {
    filename: string;
    fileSize: number;
    mime: string;
    videoId: string;
    titleFr: string;
    descriptionFr: string;
    specialtyId: string;
    chapterId?: string;
    duration: string;
    isPaid: boolean;
    priceCoins: number;
    downloadable: boolean;
    isCorrectionOnly: boolean;
    prerequisiteLessonIds: string[];
  }) => {
    const existing = findVideoById(params.videoId);
    // Clean up replaced previous server file if different
    if (existing?.localFilename && existing.localFilename !== params.filename) {
      safeUnlink(path.join(UPLOAD_VIDEOS_DIR, path.basename(existing.localFilename)));
    }
    const saved = upsertStoredVideo({
      id: params.videoId,
      titleFr: params.titleFr,
      titleEn: params.titleFr,
      descriptionFr: params.descriptionFr,
      descriptionEn: params.descriptionFr,
      specialtyId: params.specialtyId,
      chapterId: params.chapterId,
      duration: params.duration,
      source: 'Vidéo DR BALO MÉDECINE',
      embedUrl: '',
      watchUrl: '',
      isCorrectionOnly: params.isCorrectionOnly,
      isPaid: params.isPaid && params.priceCoins > 0,
      priceCoins: params.isPaid ? params.priceCoins : 0,
      prerequisiteLessonIds: params.prerequisiteLessonIds,
      downloadable: params.downloadable,
      localFilename: params.filename,
      coverFilename: existing?.coverFilename,
      storageProvider: 'server_disk',
      storagePath: undefined,
      isUploaded: true,
      mimeType: params.mime,
      fileSize: params.fileSize,
      uploadedBy: req.adminUser?.email,
      hidden: false,
    });
    res.status(200).json({
      video: toPublicVideo(saved),
      storageProvider: 'server_disk',
      warning:
        'Vidéo enregistrée sur le stockage serveur local. Activez Firebase Storage dans Firebase Console pour une conservation permanente garantie entre les redéploiements.',
    });
  };

  // Primary path: standard multipart/form-data (FormData)
  if (contentType.includes('multipart/form-data')) {
    uploadVideoMulter.single('video')(req, res, (err: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            res.status(413).json({ error: 'Fichier trop volumineux : limite maximale de 200 Mo sur le serveur.' });
            return;
          }
          res.status(400).json({ error: `Erreur de formulaire multipart : ${err.message}` });
          return;
        }
        const status = (err as { status?: number })?.status;
        if (status === 415) {
          res.status(415).json({
            error: 'Format vidéo non accepté. Utilisez MP4, WebM, MOV, M4V, OGV, 3GP ou MKV.',
          });
          return;
        }
        console.error('Multer video upload error:', err);
        res.status(500).json({ error: 'Stockage serveur temporairement indisponible.' });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Aucun fichier vidéo reçu dans le champ « video ».' });
        return;
      }
      if (file.size < 1024) {
        safeUnlink(file.path);
        res.status(400).json({ error: 'Le fichier vidéo importé est vide ou corrompu.' });
        return;
      }

      const fmt = resolveVideoFormat(file.mimetype, file.originalname);
      if (!fmt) {
        safeUnlink(file.path);
        res.status(415).json({
          error: 'Format vidéo non accepté. Utilisez MP4, WebM, MOV, M4V, OGV, 3GP ou MKV.',
        });
        return;
      }

      const body = (req.body || {}) as Record<string, string | undefined>;
      const videoId = sanitizeVideoId(body.videoId || req.query.videoId);
      const titleFr = String(body.titleFr || req.query.titleFr || 'Nouvelle vidéo').trim().slice(0, 200);
      const descriptionFr = String(body.descriptionFr || req.query.descriptionFr || '').trim().slice(0, 1500);
      const specialtyId = String(body.specialtyId || req.query.specialtyId || 'anesthesie-reanimation').trim().slice(0, 80);
      const chapterIdRaw = String(body.chapterId || req.query.chapterId || '').trim().slice(0, 80);
      const duration = String(body.duration || req.query.duration || '—').trim().slice(0, 40);
      const priceCoins = Math.max(0, Math.min(500_000, Math.round(Number(body.priceCoins || req.query.priceCoins || 0))));
      const isPaid = String(body.isPaid ?? req.query.isPaid) === 'true' && priceCoins > 0;
      const downloadable = String(body.downloadable ?? req.query.downloadable) === 'true';
      const isCorrectionOnly = String(body.isCorrectionOnly ?? req.query.isCorrectionOnly) === 'true';
      const prereqsRaw = String(body.prerequisiteLessonIds ?? req.query.prerequisiteLessonIds ?? '');
      const prerequisiteLessonIds = prereqsRaw
        ? prereqsRaw.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 30)
        : [];

      try {
        persistUploadedVideo({
          filename: file.filename,
          fileSize: file.size,
          mime: fmt.mime,
          videoId,
          titleFr: titleFr || 'Nouvelle vidéo',
          descriptionFr,
          specialtyId,
          chapterId: chapterIdRaw || undefined,
          duration: duration || '—',
          isPaid,
          priceCoins,
          downloadable,
          isCorrectionOnly,
          prerequisiteLessonIds,
        });
      } catch (saveErr) {
        safeUnlink(file.path);
        console.error('Persist video metadata error:', saveErr);
        res.status(500).json({ error: 'Erreur interne lors de l’enregistrement de la vidéo.' });
      }
    });
    return;
  }

  // Fallback path: raw binary stream (kept for backward compatibility)
  const fmt = resolveVideoFormat(contentType, String(req.query.filename || ''));
  if (!fmt) {
    res.status(415).json({
      error: 'Format vidéo non accepté. Envoyez la vidéo en multipart/form-data (MP4, WebM, MOV, M4V, OGV, 3GP, MKV).',
    });
    return;
  }

  const contentLength = Number(req.headers['content-length'] || 0);
  if (contentLength > MAX_VIDEO_UPLOAD_BYTES) {
    res.status(413).json({ error: 'Fichier trop volumineux : limite maximale de 200 Mo.' });
    return;
  }

  const videoId = sanitizeVideoId(req.query.videoId);
  const titleFr = String(req.query.titleFr || 'Nouvelle vidéo').slice(0, 200);
  const descriptionFr = String(req.query.descriptionFr || '').slice(0, 1500);
  const specialtyId = String(req.query.specialtyId || 'anesthesie-reanimation').slice(0, 80);
  const chapterId = req.query.chapterId ? String(req.query.chapterId).slice(0, 80) : undefined;
  const duration = String(req.query.duration || '—').slice(0, 40);
  const priceCoins = Math.max(0, Math.min(500_000, Math.round(Number(req.query.priceCoins || 0))));
  const isPaid = String(req.query.isPaid) === 'true' && priceCoins > 0;
  const downloadable = String(req.query.downloadable) === 'true';
  const prereqsRaw = String(req.query.prerequisiteLessonIds || '');
  const prerequisiteLessonIds = prereqsRaw
    ? prereqsRaw.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 30)
    : [];

  try {
    fs.mkdirSync(UPLOAD_VIDEOS_DIR, { recursive: true });
  } catch (dirErr) {
    console.error('Upload directory error:', dirErr);
    res.status(500).json({ error: 'Stockage serveur indisponible.' });
    return;
  }

  const filename = `${videoId}_${Date.now()}${fmt.ext}`;
  const targetPath = path.join(UPLOAD_VIDEOS_DIR, filename);
  const out = fs.createWriteStream(targetPath);

  let received = 0;
  let aborted = false;

  req.on('data', (chunk: Buffer) => {
    received += chunk.length;
    if (received > MAX_VIDEO_UPLOAD_BYTES && !aborted) {
      aborted = true;
      out.destroy();
      safeUnlink(targetPath);
      if (!res.headersSent) {
        res.status(413).json({ error: 'Fichier trop volumineux (limite 200 Mo).' });
      }
      req.destroy();
    }
  });

  req.on('error', (streamErr) => {
    console.error('Raw upload stream error:', streamErr);
    if (!aborted) {
      aborted = true;
      out.destroy();
      safeUnlink(targetPath);
      if (!res.headersSent) res.status(500).json({ error: 'Problème de connexion lors de l’import vidéo.' });
    }
  });

  out.on('error', (writeErr) => {
    console.error('Raw upload disk write error:', writeErr);
    if (!aborted) {
      aborted = true;
      safeUnlink(targetPath);
      if (!res.headersSent) res.status(500).json({ error: 'Stockage serveur indisponible.' });
    }
  });

  out.on('finish', () => {
    if (aborted) return;
    if (received < 1024) {
      safeUnlink(targetPath);
      res.status(400).json({ error: 'Le fichier vidéo importé est vide ou invalide.' });
      return;
    }
    try {
      persistUploadedVideo({
        filename,
        fileSize: received,
        mime: fmt.mime,
        videoId,
        titleFr,
        descriptionFr,
        specialtyId,
        chapterId,
        duration,
        isPaid,
        priceCoins,
        downloadable,
        isCorrectionOnly: false,
        prerequisiteLessonIds,
      });
    } catch (saveErr) {
      safeUnlink(targetPath);
      console.error('Persist raw video error:', saveErr);
      if (!res.headersSent) res.status(500).json({ error: 'Erreur lors de la sauvegarde vidéo.' });
    }
  });

  req.pipe(out);
});

app.post('/api/admin/videos/:id/cover', adminRateLimit(20, 60_000), requireAdmin, (req: Request, res: Response) => {
  const videoId = String(req.params.id);
  const existing = findVideoById(videoId);
  if (!existing) {
    res.status(404).json({ error: 'Vidéo introuvable.' });
    return;
  }

  const contentType = String(req.headers['content-type'] || '').toLowerCase();
  if (contentType.includes('multipart/form-data')) {
    uploadCoverMulter.single('cover')(req, res, (err: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({ error: 'Image de couverture trop lourde (max 5 Mo).' });
          return;
        }
        const status = (err as { status?: number })?.status;
        if (status === 415) {
          res.status(415).json({ error: 'Image de couverture invalide (JPEG, PNG ou WebP).' });
          return;
        }
        res.status(400).json({ error: 'Erreur lors de l’import de la couverture.' });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'Aucune image de couverture reçue.' });
        return;
      }
      if (existing.coverFilename && existing.coverFilename !== req.file.filename) {
        safeUnlink(path.join(UPLOAD_COVERS_DIR, path.basename(existing.coverFilename)));
      }
      const saved = upsertStoredVideo({ ...existing, coverFilename: req.file.filename });
      res.json({ video: toPublicVideo(saved) });
    });
    return;
  }

  const fmt = resolveCoverFormat(contentType);
  if (!fmt) {
    res.status(415).json({ error: 'Image de couverture invalide (JPEG, PNG ou WebP).' });
    return;
  }
  fs.mkdirSync(UPLOAD_COVERS_DIR, { recursive: true });
  const coverFilename = `cover_${videoId.replace(/[^a-zA-Z0-9_-]/g, '')}_${Date.now()}${fmt.ext}`;
  const targetPath = path.join(UPLOAD_COVERS_DIR, coverFilename);
  const out = fs.createWriteStream(targetPath);
  let received = 0;
  let aborted = false;

  req.on('data', (chunk: Buffer) => {
    received += chunk.length;
    if (received > MAX_COVER_UPLOAD_BYTES && !aborted) {
      aborted = true;
      out.destroy();
      safeUnlink(targetPath);
      if (!res.headersSent) res.status(413).json({ error: 'Image de couverture trop lourde (max 5 Mo).' });
      req.destroy();
    }
  });
  out.on('error', () => {
    if (!aborted) {
      aborted = true;
      safeUnlink(targetPath);
      if (!res.headersSent) res.status(500).json({ error: 'Erreur d’écriture de la couverture.' });
    }
  });
  out.on('finish', () => {
    if (aborted) return;
    const saved = upsertStoredVideo({ ...existing, coverFilename });
    res.json({ video: toPublicVideo(saved) });
  });
  req.pipe(out);
});

app.delete('/api/admin/videos/:id', adminRateLimit(20, 60_000), requireAdmin, (req: Request, res: Response) => {
  const ok = deleteStoredVideo(String(req.params.id));
  if (!ok) {
    res.status(404).json({ error: 'Vidéo introuvable.' });
    return;
  }
  res.json({ deleted: true });
});

// Admin economy, coins grants & blue badge management
app.get('/api/admin/economy/users', adminRateLimit(40, 60_000), requireAdmin, (_req: Request, res: Response) => {
  res.json(listAdminEconomyUsers());
});

const grantCoinsSchema = z.object({
  targetUid: z.string().min(2).max(128),
  targetEmail: z.string().email().max(200),
  targetDisplayName: z.string().max(120).optional(),
  amount: z.number().int().min(1).max(1_000_000),
  reason: z.string().min(3).max(240),
});

app.post('/api/admin/economy/grant-coins', adminRateLimit(30, 60_000), requireAdmin, (req: Request, res: Response) => {
  const parsed = grantCoinsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Données de crédit invalides (montant positif et motif obligatoire).' });
    return;
  }
  try {
    const result = adminGrantCoins(
      parsed.data.targetUid,
      parsed.data.targetEmail,
      parsed.data.targetDisplayName,
      parsed.data.amount,
      parsed.data.reason,
      req.adminUser!.uid,
      req.adminUser!.email,
    );
    res.json(result);
  } catch {
    res.status(400).json({ error: 'Impossible de créditer ce compte.' });
  }
});

const blueBadgeSchema = z.object({
  targetUid: z.string().min(2).max(128),
  targetEmail: z.string().email().max(200),
  targetDisplayName: z.string().max(120).optional(),
  granted: z.boolean(),
});

app.post('/api/admin/economy/blue-badge', adminRateLimit(30, 60_000), requireAdmin, (req: Request, res: Response) => {
  const parsed = blueBadgeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Paramètres de badge bleu invalides.' });
    return;
  }
  try {
    const updated = adminSetBlueBadge(
      parsed.data.targetUid,
      parsed.data.targetEmail,
      parsed.data.targetDisplayName,
      parsed.data.granted,
      req.adminUser!.uid,
    );
    res.json({ user: updated });
  } catch (err) {
    if (err instanceof Error && err.message === 'CANNOT_REVOKE_OWNER_BADGE') {
      res.status(403).json({ error: 'Le badge bleu du compte administrateur principal ne peut pas être retiré.' });
      return;
    }
    res.status(400).json({ error: 'Mise à jour du badge impossible.' });
  }
});

// Exams (Final per specialty & Semester S1/S2 Mock Exams)
app.get('/api/exams/stats', (_req: Request, res: Response) => {
  res.json({ exams: getExamBlueprintStats() });
});

const examStartSchema = z.object({
  specialtyId: z.string().min(2).max(80),
  kind: z.enum(['final', 'semester']).default('final'),
  semesterId: z.enum(['S1', 'S2']).optional(),
});

app.post('/api/exams/start', requireUser, (req: Request, res: Response) => {
  const parsed = examStartSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Paramètres d’examen invalides.' });
    return;
  }
  const u = req.authUser!;
  try {
    const paper = createExamAttempt(u.uid, parsed.data.specialtyId, parsed.data.kind, parsed.data.semesterId);
    res.json({ paper });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Impossible de générer le sujet.' });
  }
});

app.post('/api/pdf/exam/:attemptId', requireUser, async (req: Request, res: Response) => {
  const u = req.authUser!;
  const snap = getExamAttemptSnapshot(u.uid, String(req.params.attemptId));
  if (!snap) {
    res.status(404).json({ error: 'Sujet d’examen introuvable ou expiré.' });
    return;
  }
  try {
    const buffer = await generateExamPaperPdfBuffer(snap);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="DR-BALO-Examen-${snap.specialtyNameFr.replace(/[^a-zA-Z0-9]+/g, '-')}.pdf"`);
    res.send(buffer);
  } catch (err) {
    console.error('Exam PDF error:', err);
    res.status(500).json({ error: 'Erreur lors de la génération du PDF d’examen.' });
  }
});

const examSubmitSchema = z.object({
  attemptId: z.string().min(4).max(128),
  answers: z.record(z.string(), z.string()),
});

app.post('/api/exams/submit', requireUser, async (req: Request, res: Response) => {
  const parsed = examSubmitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Soumission d’examen invalide.' });
    return;
  }
  const u = req.authUser!;
  try {
    const result = await gradeExamAttemptWithAI(u.uid, parsed.data.attemptId, parsed.data.answers);
    const awarded = recordExamResultAndMaybeAwardBadge(u.uid, u.email, u.emailVerified, result);
    res.json({
      result: { ...result, badgeAwarded: awarded.badgeAwarded },
      economy: awarded.snapshot,
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'EXAM_NOT_FOUND') {
      res.status(404).json({ error: 'Session d’examen expirée ou introuvable.' });
      return;
    }
    res.status(403).json({ error: 'Accès non autorisé à cet examen.' });
  }
});

const finalizeSemesterSchema = z.object({
  semesterId: z.enum(['S1', 'S2']),
  studentName: z.string().min(2).max(120),
  specialtyScores: z.array(
    z.object({
      specialtyId: z.string().min(2).max(80),
      specialtyNameFr: z.string().min(2).max(120),
      scoreOn20: z.number().min(0).max(20),
    }),
  ).length(4),
});

app.post('/api/exams/semester/finalize', requireUser, (req: Request, res: Response) => {
  const parsed = finalizeSemesterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Les 4 épreuves du semestre doivent être validées.' });
    return;
  }
  const u = req.authUser!;
  const out = issueSemesterCertificateIfQualified(
    u.uid,
    u.email,
    u.emailVerified,
    parsed.data.studentName,
    parsed.data.semesterId as SemesterId,
    parsed.data.specialtyScores,
  );
  res.json(out);
});

app.get('/api/certificates/verify/:code', (req: Request, res: Response) => {
  const cert = verifyCertificateByCode(String(req.params.code));
  if (!cert) {
    res.status(404).json({ valid: false, error: 'Aucun certificat trouvé pour cet identifiant.' });
    return;
  }
  res.json({
    valid: true,
    certificate: {
      verificationCode: cert.verificationCode,
      studentName: cert.studentName,
      semesterId: cert.semesterId,
      scoreOn20: cert.scoreOn20,
      mention: cert.mention,
      issuedAt: cert.issuedAt,
    },
  });
});

app.post('/api/pdf/certificate/:certId', requireUser, async (req: Request, res: Response) => {
  const u = req.authUser!;
  const cert = findCertificateById(String(req.params.certId));
  if (!cert) {
    res.status(404).json({ error: 'Certificat introuvable.' });
    return;
  }
  if (cert.uid !== u.uid && !u.isAdmin) {
    res.status(403).json({ error: 'Vous ne pouvez pas télécharger ce certificat.' });
    return;
  }
  try {
    const buffer = await generateCertificatePdfBuffer(cert);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="DR-BALO-Certificat-${cert.verificationCode}.pdf"`);
    res.send(buffer);
  } catch (err) {
    console.error('Certificate PDF error:', err);
    res.status(500).json({ error: 'Erreur lors de la génération du certificat PDF.' });
  }
});

// ── ESMERALDA AI Medical Assistant (server-authoritative 100-coin sessions; free for SUPER_ADMIN) ──

app.get('/api/esmeralda/status', requireUser, (req: Request, res: Response) => {
  const u = req.authUser!;
  const economy = getEconomySnapshot(u.uid, u.email, u.emailVerified);
  res.json({
    coins: economy.coins,
    sessionCostCoins: ESMERALDA_SESSION_COST,
    isFreeAdmin: u.isSuperAdmin,
    sessions: listUserEsmeraldaHistory(u.uid),
  });
});

const esmeraldaOpenSchema = z.object({
  idempotencyKey: z.string().min(4).max(128).optional(),
});

app.post('/api/esmeralda/sessions/open', adminRateLimit(20, 60_000), requireUser, (req: Request, res: Response) => {
  const parsed = esmeraldaOpenSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Paramètres de session invalides.' });
    return;
  }
  const u = req.authUser!;
  const idemKey = parsed.data.idempotencyKey?.trim();

  // Prevent accidental double debit on duplicate tap/request
  if (idemKey) {
    const existing = findSessionByIdempotencyKey(u.uid, idemKey);
    if (existing) {
      res.json({
        session: existing,
        closeToken: signEsmeraldaCloseToken(existing.id, u.uid),
        economy: getEconomySnapshot(u.uid, u.email, u.emailVerified),
        alreadyProcessed: true,
      });
      return;
    }
  }

  const costCoins = u.isSuperAdmin ? 0 : ESMERALDA_SESSION_COST;
  const preliminaryId = `esm_pending_${Date.now()}`;

  try {
    // Check balance & debit atomically BEFORE creating session record
    const debitOut = debitEsmeraldaSessionCoins({
      uid: u.uid,
      email: u.email,
      emailVerified: u.emailVerified,
      isSuperAdmin: u.isSuperAdmin,
      costCoins,
      sessionId: preliminaryId,
    });

    const { session, closeToken } = createEsmeraldaSessionRecord({
      uid: u.uid,
      costCoins: debitOut.debited,
      isFreeAdmin: u.isSuperAdmin,
      idempotencyKey: idemKey,
    });

    res.json({
      session,
      closeToken,
      economy: debitOut.snapshot,
      alreadyProcessed: false,
    });
  } catch (err) {
    const e = err as Error & { code?: string };
    if (e.code === 'INSUFFICIENT_COINS') {
      res.status(402).json({ error: e.message });
      return;
    }
    res.status(500).json({ error: 'Impossible d’ouvrir la session Esmeralda.' });
  }
});

const esmeraldaMessageSchema = z.object({
  content: z.string().min(2).max(4000),
  yearLevel: z.union([z.literal(4), z.literal(5), z.literal(6), z.literal(7), z.literal(8)]).optional(),
  specialty: z.string().max(120).optional(),
});

app.post('/api/esmeralda/sessions/:id/message', adminRateLimit(30, 60_000), requireUser, async (req: Request, res: Response) => {
  const parsed = esmeraldaMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Question invalide (entre 2 et 4000 caractères).' });
    return;
  }
  const u = req.authUser!;
  const sessionId = String(req.params.id);
  const sess = getEsmeraldaSession(sessionId);
  if (!sess) {
    res.status(404).json({ error: 'Session Esmeralda introuvable.' });
    return;
  }
  if (sess.uid !== u.uid) {
    res.status(403).json({ error: 'Accès non autorisé à cette session.' });
    return;
  }
  if (sess.status !== 'open') {
    res.status(409).json({
      error: 'Cette session Esmeralda est définitivement fermée. Ouvrez une nouvelle session pour continuer.',
      closed: true,
    });
    return;
  }

  try {
    const priorHistory = [...sess.messages];
    const userMsg = appendEsmeraldaMessage(sessionId, u.uid, 'user', parsed.data.content.trim());
    const reply = await generateEsmeraldaReply({
      history: priorHistory,
      userQuestion: parsed.data.content.trim(),
      yearLevel: parsed.data.yearLevel,
      specialty: parsed.data.specialty,
    });
    const assistantMsg = appendEsmeraldaMessage(sessionId, u.uid, 'assistant', reply.content, {
      references: reply.references,
      referencesNotice: reply.referencesNotice,
      visuals: reply.visuals,
    });
    res.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      session: getEsmeraldaSession(sessionId),
    });
  } catch (err) {
    console.error('Esmeralda AI error:', err);
    const msg = err instanceof Error ? err.message : 'Erreur IA lors de la génération de la réponse.';
    const status = msg.includes('GEMINI_API_KEY') ? 503 : 502;
    res.status(status).json({ error: msg });
  }
});

// Low-latency SSE streaming route for Esmeralda (streams text deltas immediately!)
app.post('/api/esmeralda/sessions/:id/message-stream', adminRateLimit(30, 60_000), requireUser, async (req: Request, res: Response) => {
  const parsed = esmeraldaMessageSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Question invalide (entre 2 et 4000 caractères).' });
    return;
  }
  const u = req.authUser!;
  const sessionId = String(req.params.id);
  const sess = getEsmeraldaSession(sessionId);
  if (!sess) {
    res.status(404).json({ error: 'Session Esmeralda introuvable.' });
    return;
  }
  if (sess.uid !== u.uid) {
    res.status(403).json({ error: 'Accès non autorisé à cette session.' });
    return;
  }
  if (sess.status !== 'open') {
    res.status(409).json({
      error: 'Cette session Esmeralda est définitivement fermée. Ouvrez une nouvelle session pour continuer.',
      closed: true,
    });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  let clientClosed = false;
  req.on('close', () => {
    clientClosed = true;
  });

  const sendEvent = (event: string, data: unknown) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const priorHistory = [...sess.messages];
    const userMsg = appendEsmeraldaMessage(sessionId, u.uid, 'user', parsed.data.content.trim());
    sendEvent('user_saved', { userMessage: userMsg });

    const reply = await streamEsmeraldaReply({
      history: priorHistory,
      userQuestion: parsed.data.content.trim(),
      yearLevel: parsed.data.yearLevel,
      specialty: parsed.data.specialty,
      onDelta: (chunk) => {
        sendEvent('delta', { text: chunk });
      },
      onReferences: ({ references, referencesNotice }) => {
        sendEvent('references', { references, referencesNotice });
      },
    });

    if (reply.visuals.length > 0) {
      sendEvent('visuals', { visuals: reply.visuals });
    }

    const assistantMsg = appendEsmeraldaMessage(sessionId, u.uid, 'assistant', reply.content, {
      references: reply.references,
      referencesNotice: reply.referencesNotice,
      visuals: reply.visuals,
    });

    sendEvent('done', {
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      session: getEsmeraldaSession(sessionId),
    });
  } catch (err) {
    console.error('Esmeralda streaming AI error:', err);
    const msg = err instanceof Error ? err.message : 'Erreur IA lors de la génération de la réponse.';
    sendEvent('error', { error: msg });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
});

// Free read-only consultation of a past Esmeralda session (STRICTLY owner-only, never reopens!)
app.get('/api/esmeralda/sessions/:id', requireUser, (req: Request, res: Response) => {
  const u = req.authUser!;
  const sessionId = String(req.params.id);
  const sess = getEsmeraldaSession(sessionId);
  if (!sess) {
    res.status(404).json({ error: 'Session Esmeralda introuvable sur le serveur.' });
    return;
  }
  // Strict privacy: neither other students NOR admins may access another user's conversation!
  if (sess.uid !== u.uid) {
    res.status(403).json({ error: 'Accès confidentiel refusé à cette conversation.' });
    return;
  }
  res.json({ session: sess });
});

const esmeraldaReferenceSchema = z.object({
  id: z.string().max(120),
  title: z.string().max(400),
  sourceOrAuthors: z.string().max(260),
  year: z.string().max(16).optional(),
  kind: z.enum(['guideline', 'study', 'textbook', 'other']),
  url: z.string().max(1000).optional(),
  isOlderOrUnverified: z.boolean().optional(),
  note: z.string().max(400).optional(),
});

const esmeraldaVisualSchema = z.object({
  id: z.string().max(120),
  type: z.enum(['flowchart', 'mechanism', 'table', 'comparison']),
  title: z.string().max(260),
  caption: z.string().max(600),
  disclaimer: z.string().max(400).optional(),
  nodes: z
    .array(
      z.object({
        id: z.string().max(80),
        label: z.string().max(260),
        detail: z.string().max(500).optional(),
        tone: z.enum(['primary', 'secondary', 'warning', 'danger', 'success']).optional(),
      }),
    )
    .max(20)
    .optional(),
  edges: z
    .array(
      z.object({
        from: z.string().max(80),
        to: z.string().max(80),
        label: z.string().max(120).optional(),
      }),
    )
    .max(30)
    .optional(),
  headers: z.array(z.string().max(160)).max(8).optional(),
  rows: z.array(z.array(z.string().max(400)).max(8)).max(25).optional(),
});

const esmeraldaPdfSnapshotSchema = z.object({
  id: z.string().min(1).max(128),
  uid: z.string().min(1).max(128),
  sessionNumber: z.number().int().min(1).optional(),
  title: z.string().max(200).optional(),
  status: z.enum(['open', 'closed']),
  costCoins: z.number().min(0).max(10000),
  isFreeAdmin: z.boolean(),
  openedAt: z.string().max(64),
  closedAt: z.string().max(64).optional(),
  closedReason: z.enum(['manual', 'auto_disconnect', 'replaced']).optional(),
  messageCount: z.number().int().min(0).max(500),
  messages: z
    .array(
      z.object({
        id: z.string().max(128),
        role: z.enum(['user', 'assistant']),
        content: z.string().max(20000),
        createdAt: z.string().max(64),
        references: z.array(esmeraldaReferenceSchema).max(20).optional(),
        referencesNotice: z.string().max(500).optional(),
        visuals: z.array(esmeraldaVisualSchema).max(5).optional(),
      }),
    )
    .max(500),
});

app.post('/api/pdf/esmeralda/:id', adminRateLimit(20, 60_000), requireUser, async (req: Request, res: Response) => {
  const u = req.authUser!;
  const sessionId = String(req.params.id);

  let targetSession: EsmeraldaSession | null = null;
  const serverSession = getEsmeraldaSession(sessionId);

  if (serverSession) {
    if (serverSession.uid !== u.uid) {
      res.status(403).json({ error: 'Accès confidentiel refusé à cette conversation.' });
      return;
    }
    targetSession = serverSession;
  } else if (req.body?.sessionSnapshot) {
    const parsedSnap = esmeraldaPdfSnapshotSchema.safeParse(req.body.sessionSnapshot);
    if (!parsedSnap.success) {
      res.status(400).json({ error: 'Données de session invalides pour l’export PDF.' });
      return;
    }
    if (parsedSnap.data.uid !== u.uid || parsedSnap.data.id !== sessionId) {
      res.status(403).json({ error: 'Accès confidentiel refusé à cette conversation.' });
      return;
    }
    targetSession = parsedSnap.data as EsmeraldaSession;
  } else {
    res.status(404).json({ error: 'Session Esmeralda introuvable.' });
    return;
  }

  try {
    const pdfBuffer = await generateEsmeraldaSessionPdfBuffer(
      targetSession,
      u.email || 'Étudiant DR BALO MÉDECINE',
    );
    const numPart = targetSession.sessionNumber
      ? `Session-${targetSession.sessionNumber}`
      : targetSession.id.slice(-6).replace(/[^a-zA-Z0-9_-]/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="DR-BALO-ESMERALDA-${numPart}.pdf"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(pdfBuffer);
  } catch (err) {
    console.error('Esmeralda PDF export error:', err);
    res.status(500).json({ error: 'Impossible de générer le PDF de la conversation Esmeralda.' });
  }
});

app.post('/api/esmeralda/sessions/:id/close', requireUser, (req: Request, res: Response) => {
  const u = req.authUser!;
  const sessionId = String(req.params.id);
  const reason = req.body?.reason === 'auto_disconnect' ? 'auto_disconnect' : 'manual';
  try {
    const closed = closeEsmeraldaSession(sessionId, u.uid, reason);
    res.json({ session: closed });
  } catch (err) {
    if (err instanceof Error && err.message === 'SESSION_NOT_FOUND') {
      res.status(404).json({ error: 'Session introuvable.' });
      return;
    }
    res.status(403).json({ error: 'Accès refusé.' });
  }
});

// Supports navigator.sendBeacon on pagehide / tab close / navigation away
app.post('/api/esmeralda/sessions/:id/beacon-close', (req: Request, res: Response) => {
  const sessionId = String(req.params.id);
  let closeToken = '';
  try {
    if (typeof req.body === 'object' && req.body && 'closeToken' in req.body) {
      closeToken = String((req.body as { closeToken?: string }).closeToken || '');
    } else if (typeof req.body === 'string') {
      closeToken = String((JSON.parse(req.body) as { closeToken?: string }).closeToken || '');
    }
  } catch {
    closeToken = '';
  }
  const verified = verifyEsmeraldaCloseToken(closeToken, sessionId);
  if (!verified) {
    res.status(403).json({ error: 'Jeton de fermeture invalide.' });
    return;
  }
  try {
    closeEsmeraldaSession(sessionId, verified.uid, 'auto_disconnect');
    res.json({ ok: true });
  } catch {
    res.status(404).json({ error: 'Session introuvable.' });
  }
});

// ── MON UNIVERSITÉ — Auto-generate clinical cases per subject (4e–8e année) ──

const universityGenerateSchema = z.object({
  yearLevel: z.union([z.literal(4), z.literal(5), z.literal(6), z.literal(7), z.literal(8)]),
  subjectName: z.string().min(2).max(160),
  description: z.string().max(1000).optional(),
  existingTitles: z.array(z.string().max(260)).max(50).default([]),
  count: z.number().int().min(1).max(3).default(2),
});

app.post('/api/university/generate-cases', adminRateLimit(10, 60_000), requireUser, async (req: Request, res: Response) => {
  const parsed = universityGenerateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Paramètres de matière invalides.' });
    return;
  }
  try {
    const out = await generateUniversityCasesForSubject(parsed.data);
    res.json(out);
  } catch (err) {
    console.error('University case generation error:', err);
    const msg = err instanceof Error ? err.message : 'Échec de la génération automatique des cas cliniques.';
    res.status(msg.includes('GEMINI_API_KEY') ? 503 : 502).json({ error: msg });
  }
});

// ── Admin AI: 11-section correction & full clinical case proposal ──

const adminCorr11Schema = z.object({
  titleFr: z.string().min(3).max(260),
  academicYear: z.union([z.literal(4), z.literal(5), z.literal(6), z.literal(7), z.literal(8)]).optional(),
  specialtyNameFr: z.string().min(2).max(120),
  chapterNameFr: z.string().min(2).max(180),
  difficulty: z.enum(['debutant', 'intermediaire', 'avance']),
  patientIdentityFr: z.string().max(240).optional(),
  chiefComplaintFr: z.string().max(400).optional(),
  historyFr: z.string().max(4000).optional(),
  patientProfileFr: z.string().min(3).max(400),
  observationFr: z.string().min(10).max(5000),
  antecedentsFr: z.array(z.string().max(300)).default([]),
  functionalSignsFr: z.array(z.string().max(300)).default([]),
  clinicalExamFr: z.array(z.string().max(300)).default([]),
  vitals: z.array(z.object({ labelFr: z.string(), value: z.string(), unit: z.string().optional() })).default([]),
  labsSummary: z.string().max(2500).optional(),
  imagingSummaryFr: z.array(z.string().max(500)).optional(),
  questions: z.array(
    z.object({
      id: z.string().min(1).max(40),
      order: z.number().int().min(1),
      promptFr: z.string().min(3).max(1000),
      maxPoints: z.number().min(0.5).max(20).optional(),
    }),
  ).min(1).max(10),
});

app.post('/api/admin/generate-correction-11', adminRateLimit(15, 60_000), requireAdmin, async (req: Request, res: Response) => {
  const parsed = adminCorr11Schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Champs du cas incomplets pour générer la correction en 11 rubriques.' });
    return;
  }
  try {
    const out = await generate11SectionCorrectionWithGemini(parsed.data);
    res.json(out);
  } catch (err) {
    console.error('Admin 11-section correction error:', err);
    const msg = err instanceof Error ? err.message : 'Erreur lors de la génération IA en 11 rubriques.';
    res.status(msg.includes('GEMINI_API_KEY') ? 503 : 502).json({ error: msg });
  }
});

const adminFullCaseSchema = z.object({
  academicYear: z.union([z.literal(4), z.literal(5), z.literal(6), z.literal(7), z.literal(8)]).default(5),
  specialtyNameFr: z.string().min(2).max(120),
  chapterNameFr: z.string().min(2).max(180),
  difficulty: z.enum(['debutant', 'intermediaire', 'avance']).default('intermediaire'),
  topicHint: z.string().max(240).optional(),
});

app.post('/api/admin/generate-full-case', adminRateLimit(10, 60_000), requireAdmin, async (req: Request, res: Response) => {
  const parsed = adminFullCaseSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Paramètres invalides pour proposer un cas complet.' });
    return;
  }
  try {
    const proposal = await generateFullCaseProposalWithGemini(parsed.data);
    res.json({ proposal, correctionStatus: 'ai_draft' });
  } catch (err) {
    console.error('Admin full case proposal error:', err);
    const msg = err instanceof Error ? err.message : 'Erreur lors de la proposition IA d’un cas clinique.';
    res.status(msg.includes('GEMINI_API_KEY') ? 503 : 502).json({ error: msg });
  }
});

// ── SUPER_ADMIN ONLY: Founder portrait upload fallback (if Firebase Storage bucket returns 404) ──

const founderPhotoStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    try {
      fs.mkdirSync(UPLOAD_FOUNDER_DIR, { recursive: true });
      cb(null, UPLOAD_FOUNDER_DIR);
    } catch (err) {
      cb(err as Error, UPLOAD_FOUNDER_DIR);
    }
  },
  filename: (_req, file, cb) => {
    const fmt = resolveCoverFormat(file.mimetype, file.originalname);
    const ext = fmt?.ext || '.jpg';
    cb(null, `founder_${Date.now()}_${crypto.randomBytes(3).toString('hex')}${ext}`);
  },
});

const uploadFounderMulter = multer({
  storage: founderPhotoStorage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const fmt = resolveCoverFormat(file.mimetype, file.originalname);
    if (!fmt) {
      const err = new Error('UNSUPPORTED_IMAGE_FORMAT') as Error & { status?: number };
      err.status = 415;
      cb(err);
      return;
    }
    cb(null, true);
  },
});

app.post(
  '/api/admin/founder-photo',
  adminRateLimit(15, 60_000),
  requireSuperAdmin,
  (req: Request, res: Response, next: NextFunction) => {
    uploadFounderMulter.single('photo')(req, res, (err) => {
      if (err) {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
          res.status(413).json({ error: 'Image trop volumineuse (max 5 Mo).' });
          return;
        }
        if (err instanceof Error && err.message === 'UNSUPPORTED_IMAGE_FORMAT') {
          res.status(415).json({ error: 'Format d’image non accepté (JPEG, PNG ou WebP uniquement).' });
          return;
        }
        next(err);
        return;
      }
      next();
    });
  },
  (req: Request, res: Response) => {
    if (!req.file) {
      res.status(400).json({ error: 'Aucun fichier image reçu.' });
      return;
    }
    const filename = path.basename(req.file.filename);
    res.json({
      url: `/api/founder-photo/${filename}`,
      storageProvider: 'server_disk',
      warning: 'Firebase Storage n’est pas encore activé : la photo est temporairement hébergée sur le serveur.',
    });
  },
);

app.get('/api/founder-photo/:filename', (req: Request, res: Response) => {
  const safeName = path.basename(String(req.params.filename || ''));
  if (!safeName || !/^founder_[a-zA-Z0-9_]+\.(jpg|png|webp)$/.test(safeName)) {
    res.status(404).json({ error: 'Photo introuvable.' });
    return;
  }
  const fullPath = path.join(UPLOAD_FOUNDER_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Photo introuvable.' });
    return;
  }
  res.sendFile(fullPath);
});

// Strict JSON 404 handler for any unknown /api/* route (prevents HTML index.html leaks!)
app.use('/api', (req: Request, res: Response) => {
  res.status(404).json({
    error: `Route API introuvable (${req.method} ${req.originalUrl}).`,
  });
});

// Global Express JSON error middleware (handles Multer, body-parser 400/413, unexpected 500)
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  if (res.headersSent) return;
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({ error: 'Fichier trop volumineux.' });
      return;
    }
    res.status(400).json({ error: `Erreur de téléversement : ${err.message}` });
    return;
  }
  const typed = err as { status?: number; statusCode?: number; type?: string; message?: string };
  if (typed?.type === 'entity.too.large' || typed?.status === 413 || typed?.statusCode === 413) {
    res.status(413).json({ error: 'Requête trop volumineuse.' });
    return;
  }
  if (typed?.type === 'entity.parse.failed' || typed?.status === 400) {
    res.status(400).json({ error: 'Format de requête invalide.' });
    return;
  }
  console.error(`Unhandled API error on ${req.method} ${req.originalUrl}:`, err);
  res.status(500).json({ error: 'Erreur interne du serveur.' });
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
