import { DifficultyLevel, LabResultRow, VitalSign } from '../../src/types.ts';
import { ServerClinicalCase } from './cases.ts';

const DISCLAIMER =
  'Ce cas clinique est un scénario pédagogique fictif et anonymisé destiné exclusivement à la formation médicale. Il ne remplace en aucun cas une évaluation médicale réelle ni les protocoles hospitaliers locaux actualisés.';

export interface CompactCaseSpec {
  id: string;
  specialtyId: string;
  specialtyNameFr: string;
  specialtyNameEn: string;
  chapterId: string;
  chapterNameFr: string;
  chapterNameEn: string;
  difficulty: DifficultyLevel;
  isMultidisciplinary?: boolean;
  titleFr: string;
  titleEn: string;
  estimatedMinutes?: number;
  patientProfileFr: string;
  observationFr: string;
  antecedentsFr: string[];
  functionalSignsFr: string[];
  clinicalExamFr: string[];
  vitals: VitalSign[];
  labs?: { titleFr: string; rows: LabResultRow[] }[];
  imagingFr?: string[];
  questions: {
    promptFr: string;
    placeholderFr?: string;
    maxPoints: number;
    expectedAnswerFr: string;
    keywords: string[];
    criteriaFr: string;
  }[];
  diagnosisRetainedFr: string;
  diagnosticReasoningFr: string;
  differentials: [string, string][];
  examsFr: string[];
  managementFr: string[];
  surveillanceFr: string[];
  takeawaysFr: string[];
  referencesFr: string[];
  correctionVideoId?: string;
}

export function buildCase(spec: CompactCaseSpec): ServerClinicalCase {
  return {
    id: spec.id,
    code: spec.id,
    specialtyId: spec.specialtyId,
    specialtyNameFr: spec.specialtyNameFr,
    specialtyNameEn: spec.specialtyNameEn,
    chapterId: spec.chapterId,
    chapterNameFr: spec.chapterNameFr,
    chapterNameEn: spec.chapterNameEn,
    difficulty: spec.difficulty,
    isMultidisciplinary: Boolean(spec.isMultidisciplinary),
    titleFr: spec.titleFr,
    titleEn: spec.titleEn,
    estimatedMinutes: spec.estimatedMinutes ?? (spec.difficulty === 'avance' ? 25 : spec.difficulty === 'intermediaire' ? 20 : 15),
    published: true,
    patientProfileFr: spec.patientProfileFr,
    patientProfileEn: spec.patientProfileFr,
    observationFr: spec.observationFr,
    observationEn: spec.observationFr,
    antecedentsFr: spec.antecedentsFr,
    antecedentsEn: spec.antecedentsFr,
    functionalSignsFr: spec.functionalSignsFr,
    functionalSignsEn: spec.functionalSignsFr,
    clinicalExamFr: spec.clinicalExamFr,
    clinicalExamEn: spec.clinicalExamFr,
    vitals: spec.vitals,
    labsAvailable: spec.labs?.map((l) => ({ titleFr: l.titleFr, titleEn: l.titleFr, rows: l.rows })),
    imagingSummaryFr: spec.imagingFr,
    imagingSummaryEn: spec.imagingFr,
    questions: spec.questions.map((q, idx) => ({
      id: `q${idx + 1}`,
      order: idx + 1,
      promptFr: q.promptFr,
      promptEn: q.promptFr,
      placeholderFr: q.placeholderFr || 'Rédigez votre réponse argumentée...',
      placeholderEn: q.placeholderFr || 'Write your reasoned clinical answer...',
      required: true,
      maxPoints: q.maxPoints,
      expectedAnswerFr: q.expectedAnswerFr,
      rubricKeywordsFr: q.keywords,
      rubricCriteriaFr: q.criteriaFr,
    })),
    correction: {
      diagnosisRetainedFr: spec.diagnosisRetainedFr,
      diagnosticReasoningFr: spec.diagnosticReasoningFr,
      differentialDiagnosesFr: spec.differentials.map(([name, distinguishing]) => ({
        name,
        distinguishing,
      })),
      complementaryExamsFr: spec.examsFr,
      managementFr: spec.managementFr,
      surveillanceFr: spec.surveillanceFr,
      keyTakeawaysFr: spec.takeawaysFr,
      referencesFr: spec.referencesFr,
      medicalDisclaimerFr: DISCLAIMER,
    },
    correctionVideoId: spec.correctionVideoId,
  };
}
