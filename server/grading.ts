import { GoogleGenAI } from '@google/genai';
import { GradedQuestionResult } from '../src/types.ts';
import { ServerClinicalCase } from './data/cases.ts';

let cachedAi: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  if (!cachedAi) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedAi;
}

interface GeminiGradePayload {
  globalFeedbackFr: string;
  needsHumanReview: boolean;
  reviewReasonFr?: string;
  questions: {
    questionId: string;
    score: number;
    explanationFr: string;
    strengthsFr: string[];
    errorsAndOmissionsFr: string[];
  }[];
}

export async function gradeCaseWithGemini(
  clinicalCase: ServerClinicalCase,
  studentAnswers: Record<string, string>,
): Promise<{
  scoreTotal: number;
  maxScore: number;
  globalFeedbackFr: string;
  gradingSource: 'gemini';
  needsHumanReview: boolean;
  reviewReasonFr?: string;
  questionResults: GradedQuestionResult[];
}> {
  const ai = getAiClient();

  const rubricBlock = clinicalCase.questions.map((q) => ({
    questionId: q.id,
    order: q.order,
    promptFr: q.promptFr,
    maxPoints: q.maxPoints,
    expectedAnswerFr: q.expectedAnswerFr,
    rubricCriteriaFr: q.rubricCriteriaFr,
    studentAnswer: (studentAnswers[q.id] || '').trim(),
  }));

  const maxScore = clinicalCase.questions.reduce((acc, q) => acc + q.maxPoints, 0);

  const systemInstruction = `Tu es un enseignant universitaire de médecine senior chargé de corriger la copie d'un étudiant pour la plateforme DR BALO MÉDECINE.
Tu dois noter strictement selon le barème fourni (total sur ${maxScore}).
RÈGLES PÉDAGOGIQUES IMPÉRATIVES :
1. Accepte les formulations médicalement équivalentes en français ou en anglais (ex : "HNF" = "héparine non fractionnée", "OAP" = "œdème aigu du poumon", "CVO" = "crise vaso-occlusive", etc.). Ne note JAMAIS par simple recherche exacte de mots.
2. Sois rigoureux, juste, constructif et pédagogique. Une réponse très vague ou hors sujet obtient 0 ou une faible fraction.
3. Chaque note de question doit être comprise entre 0 et maxPoints (demi-points autorisés, ex: 2.5).
4. Rédige TOUTES tes explications, points forts, erreurs/omissions et le commentaire global EXCLUSIVEMENT en français médical clair et universitaire.
5. Si une réponse de l'étudiant est ambiguë, médicalement incertaine ou présente un raisonnement alternatif défendable qui mérite relecture par un enseignant humain, mets needsHumanReview à true et explique brièvement pourquoi dans reviewReasonFr.
6. N'invente jamais de référence scientifique.`;

  const prompt = JSON.stringify({
    caseTitle: clinicalCase.titleFr,
    specialty: clinicalCase.specialtyNameFr,
    chapter: clinicalCase.chapterNameFr,
    diagnosisRetained: clinicalCase.correction.diagnosisRetainedFr,
    questionsAndAnswers: rubricBlock,
  });

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: systemInstruction,
    input: `Évalue la copie suivante selon le barème fourni et renvoie uniquement le JSON structuré demandé :\n${prompt}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          globalFeedbackFr: { type: 'string' },
          needsHumanReview: { type: 'boolean' },
          reviewReasonFr: { type: 'string' },
          questions: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                questionId: { type: 'string' },
                score: { type: 'number' },
                explanationFr: { type: 'string' },
                strengthsFr: { type: 'array', items: { type: 'string' } },
                errorsAndOmissionsFr: { type: 'array', items: { type: 'string' } },
              },
              required: ['questionId', 'score', 'explanationFr', 'strengthsFr', 'errorsAndOmissionsFr'],
            },
          },
        },
        required: ['globalFeedbackFr', 'needsHumanReview', 'questions'],
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('EMPTY_GEMINI_RESPONSE');
  }

  const parsed = JSON.parse(rawText) as GeminiGradePayload;
  const gradedMap = new Map(parsed.questions.map((g) => [g.questionId, g]));

  const questionResults: GradedQuestionResult[] = clinicalCase.questions.map((q) => {
    const found = gradedMap.get(q.id);
    const boundedScore = Math.max(
      0,
      Math.min(q.maxPoints, Math.round((Number(found?.score ?? 0)) * 2) / 2),
    );
    return {
      questionId: q.id,
      order: q.order,
      promptFr: q.promptFr,
      promptEn: q.promptEn,
      studentAnswer: (studentAnswers[q.id] || '').trim(),
      expectedAnswerFr: q.expectedAnswerFr,
      score: boundedScore,
      maxPoints: q.maxPoints,
      explanationFr: found?.explanationFr || 'Évaluation effectuée selon la grille pédagogique du cas.',
      strengthsFr: Array.isArray(found?.strengthsFr) ? found.strengthsFr.slice(0, 6) : [],
      errorsAndOmissionsFr: Array.isArray(found?.errorsAndOmissionsFr)
        ? found.errorsAndOmissionsFr.slice(0, 6)
        : [],
    };
  });

  const scoreTotal = Math.round(questionResults.reduce((acc, q) => acc + q.score, 0) * 2) / 2;

  return {
    scoreTotal,
    maxScore,
    globalFeedbackFr: parsed.globalFeedbackFr || 'Correction pédagogique générée à partir du barème du cas.',
    gradingSource: 'gemini',
    needsHumanReview: Boolean(parsed.needsHumanReview),
    reviewReasonFr: parsed.reviewReasonFr,
    questionResults,
  };
}

export interface DraftCaseInput {
  titleFr: string;
  specialtyNameFr: string;
  chapterNameFr: string;
  difficulty: 'debutant' | 'intermediaire' | 'avance';
  patientProfileFr: string;
  observationFr: string;
  antecedentsFr: string[];
  functionalSignsFr: string[];
  clinicalExamFr: string[];
  vitals: { labelFr: string; value: string; unit?: string }[];
  labsSummary?: string;
  imagingSummaryFr?: string[];
  questions: { id: string; order: number; promptFr: string; maxPoints?: number }[];
}

export interface GeneratedDraftCorrection {
  questionRubrics: {
    questionId: string;
    maxPoints: number;
    expectedAnswerFr: string;
    rubricKeywordsFr: string[];
    rubricCriteriaFr: string;
  }[];
  correction: {
    diagnosisRetainedFr: string;
    diagnosticReasoningFr: string;
    differentialDiagnosesFr: { name: string; distinguishing: string }[];
    complementaryExamsFr: string[];
    managementFr: string[];
    surveillanceFr: string[];
    keyTakeawaysFr: string[];
    referencesFr: string[];
  };
  aiWarningNoteFr: string;
}

export async function generateDraftCorrectionWithGemini(
  draft: DraftCaseInput,
): Promise<GeneratedDraftCorrection> {
  const ai = getAiClient();

  const qCount = draft.questions.length;
  const defaultPts = Math.floor((20 / Math.max(1, qCount)) * 2) / 2;

  const systemInstruction = `Tu es un enseignant universitaire senior de médecine aidant le fondateur de DR BALO MÉDECINE à préparer un BROUILLON de grille de correction (statut ai_draft) qui sera OBLIGATOIREMENT relu et validé par un médecin humain avant publication.
RÈGLES STRICTES :
1. Rédige TOUT exclusivement en français médical universitaire précis.
2. Pour chaque question fournie, propose une réponse attendue argumentée, des mots-clés médicaux équivalents, des critères de notation clairs et un nombre de points maxPoints tel que la SOMME TOTALE soit exactement égale à 20 points.
3. Structure la correction pédagogique complète : diagnostic retenu, raisonnement diagnostique, diagnostics différentiels distingués, examens complémentaires pertinents, prise en charge thérapeutique graduée, surveillance, points essentiels à retenir.
4. Pour les références médicales, cite UNIQUEMENT des sociétés savantes et recommandations réelles connues (HAS, ESC, SNFGE, AFEF, EASL, SPLF, SFAR, SRLF, ASH, etc.) et préfixe toute référence à vérifier précisément par "[À vérifier] ". N'invente JAMAIS de DOI, de titre d'article fictif ni d'année incertaine.
5. Reste fidèle aux données cliniques fournies sans contredire l'énoncé.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: systemInstruction,
    input: `Prépare le brouillon complet de correction et le barème sur 20 pour ce cas clinique :\n${JSON.stringify(draft)}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          questionRubrics: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                questionId: { type: 'string' },
                maxPoints: { type: 'number' },
                expectedAnswerFr: { type: 'string' },
                rubricKeywordsFr: { type: 'array', items: { type: 'string' } },
                rubricCriteriaFr: { type: 'string' },
              },
              required: ['questionId', 'maxPoints', 'expectedAnswerFr', 'rubricKeywordsFr', 'rubricCriteriaFr'],
            },
          },
          correction: {
            type: 'object',
            properties: {
              diagnosisRetainedFr: { type: 'string' },
              diagnosticReasoningFr: { type: 'string' },
              differentialDiagnosesFr: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    distinguishing: { type: 'string' },
                  },
                  required: ['name', 'distinguishing'],
                },
              },
              complementaryExamsFr: { type: 'array', items: { type: 'string' } },
              managementFr: { type: 'array', items: { type: 'string' } },
              surveillanceFr: { type: 'array', items: { type: 'string' } },
              keyTakeawaysFr: { type: 'array', items: { type: 'string' } },
              referencesFr: { type: 'array', items: { type: 'string' } },
            },
            required: [
              'diagnosisRetainedFr',
              'diagnosticReasoningFr',
              'differentialDiagnosesFr',
              'complementaryExamsFr',
              'managementFr',
              'surveillanceFr',
              'keyTakeawaysFr',
              'referencesFr',
            ],
          },
          aiWarningNoteFr: { type: 'string' },
        },
        required: ['questionRubrics', 'correction', 'aiWarningNoteFr'],
      },
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('EMPTY_GEMINI_RESPONSE');
  }

  const parsed = JSON.parse(rawText) as GeneratedDraftCorrection;
  const rubricMap = new Map(parsed.questionRubrics.map((r) => [r.questionId, r]));

  // Normalize points so total equals 20 exactly
  const normalized = draft.questions.map((q) => {
    const found = rubricMap.get(q.id);
    const pts = Math.max(0.5, Number(found?.maxPoints ?? q.maxPoints ?? defaultPts));
    return {
      questionId: q.id,
      maxPoints: Math.round(pts * 2) / 2,
      expectedAnswerFr: found?.expectedAnswerFr || '',
      rubricKeywordsFr: Array.isArray(found?.rubricKeywordsFr) ? found!.rubricKeywordsFr.slice(0, 8) : [],
      rubricCriteriaFr: found?.rubricCriteriaFr || '',
    };
  });

  const sum = normalized.reduce((acc, r) => acc + r.maxPoints, 0);
  if (normalized.length > 0 && Math.abs(sum - 20) > 0.01) {
    const diff = Math.round((20 - sum) * 2) / 2;
    const last = normalized[normalized.length - 1];
    last.maxPoints = Math.max(0.5, Math.round((last.maxPoints + diff) * 2) / 2);
  }

  return {
    questionRubrics: normalized,
    correction: parsed.correction,
    aiWarningNoteFr:
      parsed.aiWarningNoteFr ||
      'Brouillon généré par IA : relisez attentivement chaque point du barème, les posologies et vérifiez les références avant de valider et publier.',
  };
}
