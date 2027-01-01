import crypto from 'crypto';
import {
  ExamAttemptPaper,
  ExamClinicalCasePublic,
  ExamGradedItem,
  ExamResultSummary,
  SemesterId,
} from '../../src/types.ts';
import { gradeOpenExamAnswersWithGemini } from '../ai-services.ts';
import { INITIAL_SPECIALTIES } from './curriculum.ts';
import { BankQuestionInternal, EXAMS_S1, FullExamBlueprint } from './exams-s1.ts';
import { EXAMS_S2 } from './exams-s2.ts';

export const ALL_EXAMS_BANK: Record<string, FullExamBlueprint> = {
  ...EXAMS_S1,
  ...EXAMS_S2,
};

interface ActiveExamAttempt {
  attemptId: string;
  uid: string;
  kind: 'final' | 'semester';
  specialtyId: string;
  specialtyNameFr: string;
  semesterId?: SemesterId;
  titleFr: string;
  academicLevelFr: string;
  instructionsFr: string;
  durationMinutes: number;
  clinicalCases: ExamClinicalCasePublic[];
  questions: BankQuestionInternal[];
  createdAt: number;
}

const activeAttempts = new Map<string, ActiveExamAttempt>();

function normalize(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getExamBlueprintStats() {
  return Object.values(ALL_EXAMS_BANK).map((bp) => {
    const totalPoints =
      Math.round(bp.questions.reduce((acc, q) => acc + q.maxPoints, 0) * 10) / 10;
    const sectionA = bp.questions.filter((q) => q.section === 'A').length;
    const sectionB = bp.questions.filter((q) => q.section === 'B').length;
    const sectionC = bp.questions.filter((q) => q.section === 'C').length;
    return {
      specialtyId: bp.specialtyId,
      titleFr: bp.titleFr,
      durationMinutes: bp.durationMinutes,
      clinicalCasesCount: bp.clinicalCases.length,
      questionsCount: bp.questions.length,
      sectionCounts: { A: sectionA, B: sectionB, C: sectionC },
      totalPoints,
    };
  });
}

export function createExamAttempt(
  uid: string,
  specialtyId: string,
  kind: 'final' | 'semester',
  semesterId?: SemesterId,
): ExamAttemptPaper {
  const blueprint = ALL_EXAMS_BANK[specialtyId];
  const sp = INITIAL_SPECIALTIES.find((s) => s.id === specialtyId);
  if (!blueprint) {
    throw new Error('Aucun sujet d’examen disponible pour cette spécialité.');
  }

  // Cleanup expired attempts (> 6 hours)
  const cutoff = Date.now() - 6 * 3600_000;
  for (const [id, att] of activeAttempts.entries()) {
    if (att.createdAt < cutoff) activeAttempts.delete(id);
  }

  const attemptId = `exam_${kind}_${specialtyId}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const createdAt = Date.now();
  const durationMinutes = kind === 'semester' ? 120 : blueprint.durationMinutes;

  activeAttempts.set(attemptId, {
    attemptId,
    uid,
    kind,
    specialtyId,
    specialtyNameFr: sp?.nameFr || specialtyId,
    semesterId,
    titleFr: blueprint.titleFr,
    academicLevelFr: blueprint.academicLevelFr,
    instructionsFr: blueprint.instructionsFr,
    durationMinutes,
    clinicalCases: blueprint.clinicalCases,
    questions: blueprint.questions,
    createdAt,
  });

  const totalPoints =
    Math.round(blueprint.questions.reduce((acc, q) => acc + q.maxPoints, 0) * 10) / 10;

  return {
    attemptId,
    kind,
    specialtyId,
    specialtyNameFr: sp?.nameFr || specialtyId,
    semesterId,
    titleFr: blueprint.titleFr,
    academicLevelFr: blueprint.academicLevelFr,
    instructionsFr: blueprint.instructionsFr,
    totalPoints,
    durationMinutes,
    clinicalCases: blueprint.clinicalCases,
    questions: blueprint.questions.map((q) => ({
      id: q.id,
      section: q.section,
      caseId: q.caseId,
      kind: q.kind,
      difficultyLabelFr: q.difficultyLabelFr,
      promptFr: q.promptFr,
      options: q.options,
      maxPoints: q.maxPoints,
    })),
    createdAt: new Date(createdAt).toISOString(),
  };
}

export function getExamAttemptSnapshot(
  uid: string,
  attemptId: string,
): {
  attemptId: string;
  specialtyNameFr: string;
  titleFr: string;
  academicLevelFr: string;
  instructionsFr: string;
  durationMinutes: number;
  clinicalCases: ExamClinicalCasePublic[];
  questions: {
    id: string;
    section: 'A' | 'B' | 'C';
    caseId?: string;
    promptFr: string;
    maxPoints: number;
    difficultyLabelFr?: string;
  }[];
} | null {
  const attempt = activeAttempts.get(attemptId);
  if (!attempt || attempt.uid !== uid) return null;
  return {
    attemptId: attempt.attemptId,
    specialtyNameFr: attempt.specialtyNameFr,
    titleFr: attempt.titleFr,
    academicLevelFr: attempt.academicLevelFr,
    instructionsFr: attempt.instructionsFr,
    durationMinutes: attempt.durationMinutes,
    clinicalCases: attempt.clinicalCases,
    questions: attempt.questions.map((q) => ({
      id: q.id,
      section: q.section,
      caseId: q.caseId,
      promptFr: q.promptFr,
      maxPoints: q.maxPoints,
      difficultyLabelFr: q.difficultyLabelFr,
    })),
  };
}

function gradeWithRubricFallback(
  attempt: ActiveExamAttempt,
  answers: Record<string, string>,
): ExamGradedItem[] {
  return attempt.questions.map((q) => {
    const rawAns = (answers[q.id] || '').trim();
    let score = 0;
    let correct = false;

    if (q.kind === 'qcm') {
      const idx = Number(rawAns);
      if (rawAns !== '' && Number.isInteger(idx) && idx === q.correctOptionIndex) {
        score = q.maxPoints;
        correct = true;
      }
    } else {
      const norm = normalize(rawAns);
      if (norm.length >= 6) {
        const matched = q.keywords.filter((kw) => norm.includes(normalize(kw))).length;
        const target = Math.max(2, Math.ceil(q.keywords.length * 0.55));
        const ratio = q.keywords.length > 0 ? matched / Math.min(q.keywords.length, target) : 0;
        const clamped = Math.min(1, ratio);
        score = Math.round(q.maxPoints * clamped * 2) / 2;
        correct = score >= q.maxPoints * 0.5;
      }
    }

    return {
      questionId: q.id,
      section: q.section,
      caseId: q.caseId,
      kind: q.kind,
      promptFr: q.promptFr,
      studentAnswer:
        q.kind === 'qcm' && rawAns !== '' && q.options
          ? q.options[Number(rawAns)] || rawAns
          : rawAns || '(non renseignée)',
      expectedAnswerFr: q.expectedAnswerFr,
      explanationFr: q.explanationFr,
      score,
      maxPoints: q.maxPoints,
      correct,
    };
  });
}

export async function gradeExamAttemptWithAI(
  uid: string,
  attemptId: string,
  answers: Record<string, string>,
): Promise<ExamResultSummary> {
  const attempt = activeAttempts.get(attemptId);
  if (!attempt) {
    throw new Error('EXAM_NOT_FOUND');
  }
  if (attempt.uid !== uid) {
    throw new Error('EXAM_FORBIDDEN');
  }

  const fallbackItems = gradeWithRubricFallback(attempt, answers);
  let finalItems = fallbackItems;
  let gradingSource: 'gemini' | 'rubric' = 'rubric';

  // Only invoke Gemini when at least one open question has a meaningful answer
  const answeredOpen = attempt.questions.filter(
    (q) => q.kind !== 'qcm' && (answers[q.id] || '').trim().length >= 8,
  );

  if (answeredOpen.length > 0 && process.env.GEMINI_API_KEY) {
    try {
      const aiScores = await gradeOpenExamAnswersWithGemini({
        specialtyNameFr: attempt.specialtyNameFr,
        items: answeredOpen.map((q) => ({
          questionId: q.id,
          promptFr: q.promptFr,
          expectedAnswerFr: q.expectedAnswerFr,
          maxPoints: q.maxPoints,
          studentAnswer: (answers[q.id] || '').trim(),
        })),
      });

      if (aiScores && aiScores.length > 0) {
        const byId = new Map(aiScores.map((s) => [s.questionId, s]));
        finalItems = fallbackItems.map((item) => {
          const g = byId.get(item.questionId);
          if (!g) return item;
          const clamped = Math.max(0, Math.min(item.maxPoints, Math.round(g.score * 2) / 2));
          return {
            ...item,
            score: clamped,
            correct: clamped >= item.maxPoints * 0.5,
            feedbackFr: g.feedbackFr || undefined,
          };
        });
        gradingSource = 'gemini';
      }
    } catch (err) {
      console.warn('Gemini exam grading unavailable, using rubric fallback:', err instanceof Error ? err.message : err);
    }
  }

  const totalScore = finalItems.reduce((acc, it) => acc + it.score, 0);
  const totalMax = finalItems.reduce((acc, it) => acc + it.maxPoints, 0);
  const scoreOn20 = totalMax > 0 ? Math.round((totalScore / totalMax) * 20 * 10) / 10 : 0;

  activeAttempts.delete(attemptId);

  return {
    attemptId,
    kind: attempt.kind,
    specialtyId: attempt.specialtyId,
    specialtyNameFr: attempt.specialtyNameFr,
    semesterId: attempt.semesterId,
    titleFr: attempt.titleFr,
    scoreOn20,
    passed: scoreOn20 >= 10,
    gradingSource,
    items: finalItems,
    clinicalCases: attempt.clinicalCases,
    completedAt: new Date().toISOString(),
  };
}

// Keep synchronous fallback export for compatibility
export function gradeExamAttempt(
  uid: string,
  attemptId: string,
  answers: Record<string, string>,
): ExamResultSummary {
  const attempt = activeAttempts.get(attemptId);
  if (!attempt) throw new Error('EXAM_NOT_FOUND');
  if (attempt.uid !== uid) throw new Error('EXAM_FORBIDDEN');
  const items = gradeWithRubricFallback(attempt, answers);
  const totalScore = items.reduce((acc, it) => acc + it.score, 0);
  const totalMax = items.reduce((acc, it) => acc + it.maxPoints, 0);
  const scoreOn20 = totalMax > 0 ? Math.round((totalScore / totalMax) * 20 * 10) / 10 : 0;
  activeAttempts.delete(attemptId);
  return {
    attemptId,
    kind: attempt.kind,
    specialtyId: attempt.specialtyId,
    specialtyNameFr: attempt.specialtyNameFr,
    semesterId: attempt.semesterId,
    titleFr: attempt.titleFr,
    scoreOn20,
    passed: scoreOn20 >= 10,
    gradingSource: 'rubric',
    items,
    clinicalCases: attempt.clinicalCases,
    completedAt: new Date().toISOString(),
  };
}
