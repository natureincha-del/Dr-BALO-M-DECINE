export type Language = 'fr' | 'en';

export type CourseStatus = 'terminee' | 'en_cours' | 'non_commencee';
export type DifficultyLevel = 'debutant' | 'intermediaire' | 'avance';
export type UserRole = 'student' | 'editor' | 'admin' | 'SUPER_ADMIN';
export type CorrectionStatus = 'draft' | 'ai_draft' | 'validated';

export interface ChapterItem {
  id: string;
  nameFr: string;
  nameEn: string;
  available: boolean;
  caseCount?: number;
}

export interface SpecialtyPart {
  id: string;
  titleFr: string;
  titleEn: string;
  status: CourseStatus;
  noteFr?: string;
  noteEn?: string;
  chapters: ChapterItem[];
}

export interface Specialty {
  id: string;
  nameFr: string;
  nameEn: string;
  shortNameFr: string;
  shortNameEn: string;
  status: CourseStatus;
  descriptionFr: string;
  descriptionEn: string;
  order: number;
  enabled: boolean;
  parts: SpecialtyPart[];
  emptyMessageFr?: string;
  emptyMessageEn?: string;
}

export interface VitalSign {
  labelFr: string;
  labelEn: string;
  value: string;
  unit?: string;
  flag?: 'normal' | 'warning' | 'critical';
}

export interface LabResultRow {
  param: string;
  value: string;
  refRange: string;
  flag?: 'normal' | 'high' | 'low' | 'warning' | 'critical';
}

export interface PublicQuestion {
  id: string;
  order: number;
  promptFr: string;
  promptEn: string;
  placeholderFr: string;
  placeholderEn: string;
  required: boolean;
  maxPoints?: number; // Intentionally omitted before submission!
}

export interface PublicCaseSummary {
  id: string;
  code: string;
  specialtyId: string;
  specialtyNameFr: string;
  specialtyNameEn: string;
  chapterId: string;
  chapterNameFr: string;
  chapterNameEn: string;
  difficulty: DifficultyLevel;
  isMultidisciplinary: boolean;
  titleFr: string;
  titleEn: string;
  estimatedMinutes: number;
  questionCount: number;
  published: boolean;
}

export interface PublicCaseDetail extends PublicCaseSummary {
  patientProfileFr: string;
  patientProfileEn: string;
  observationFr: string;
  observationEn: string;
  antecedentsFr: string[];
  antecedentsEn: string[];
  functionalSignsFr: string[];
  functionalSignsEn: string[];
  clinicalExamFr: string[];
  clinicalExamEn: string[];
  vitals: VitalSign[];
  labsAvailable?: {
    titleFr: string;
    titleEn: string;
    rows: LabResultRow[];
  }[];
  imagingSummaryFr?: string[];
  imagingSummaryEn?: string[];
  mediaUrl?: string;
  questions: PublicQuestion[];
}

export interface GradedQuestionResult {
  questionId: string;
  order: number;
  promptFr: string;
  promptEn: string;
  studentAnswer: string;
  expectedAnswerFr: string;
  score: number;
  maxPoints: number;
  explanationFr: string;
  strengthsFr: string[];
  errorsAndOmissionsFr: string[];
}

export interface VideoResource {
  id: string;
  titleFr: string;
  titleEn: string;
  descriptionFr: string;
  descriptionEn: string;
  specialtyId: string;
  chapterId?: string;
  caseId?: string;
  duration: string;
  source: string;
  embedUrl: string;
  watchUrl: string;
  isCorrectionOnly: boolean;
  relatedResourcesFr?: string[];
}

export interface PedagogicalCorrection {
  diagnosisRetainedFr: string;
  diagnosticReasoningFr: string;
  differentialDiagnosesFr: { name: string; distinguishing: string }[];
  complementaryExamsFr: string[];
  managementFr: string[];
  surveillanceFr: string[];
  keyTakeawaysFr: string[];
  referencesFr: string[];
  medicalDisclaimerFr: string;
}

export interface SubmissionReceipt {
  receiptToken: string;
  submissionId: string;
  caseId: string;
  caseTitleFr: string;
  specialtyId: string;
  specialtyNameFr: string;
  chapterNameFr: string;
  difficulty: DifficultyLevel;
  scoreTotal: number;
  maxScore: number;
  gradingSource: 'gemini' | 'rubric-manual-pending';
  needsHumanReview: boolean;
  reviewReasonFr?: string;
  globalFeedbackFr: string;
  questionResults: GradedQuestionResult[];
  correction: PedagogicalCorrection;
  explanatoryVideo?: VideoResource;
  rubricVersion?: number;
  submittedAt: string;
}

export interface AdminCaseQuestion {
  id: string;
  order: number;
  promptFr: string;
  placeholderFr?: string;
  required: boolean;
  maxPoints: number;
  expectedAnswerFr: string;
  rubricKeywordsFr: string[];
  rubricCriteriaFr: string;
}

export interface AdminCasePayload {
  id: string;
  code: string;
  specialtyId: string;
  specialtyNameFr: string;
  specialtyNameEn: string;
  chapterId: string;
  chapterNameFr: string;
  chapterNameEn: string;
  difficulty: DifficultyLevel;
  isMultidisciplinary: boolean;
  titleFr: string;
  titleEn: string;
  estimatedMinutes: number;
  published: boolean;
  correctionStatus: CorrectionStatus;
  rubricVersion: number;
  isCustom?: boolean;
  mediaUrl?: string;
  correctionVideoId?: string;
  patientProfileFr: string;
  observationFr: string;
  antecedentsFr: string[];
  functionalSignsFr: string[];
  clinicalExamFr: string[];
  vitals: VitalSign[];
  labsAvailable?: {
    titleFr: string;
    rows: LabResultRow[];
  }[];
  imagingSummaryFr?: string[];
  questions: AdminCaseQuestion[];
  correction: PedagogicalCorrection;
  updatedAt?: string;
  updatedBy?: string;
}

export interface StudentUserProfile {
  uid: string;
  displayName: string;
  email: string;
  university?: string;
  yearOfStudy?: string;
  preferredLanguage: Language;
  role: UserRole;
  disabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredSubmission {
  id: string;
  userId?: string;
  caseId: string;
  caseTitle: string;
  specialtyId: string;
  specialtyName: string;
  chapterName: string;
  difficulty: DifficultyLevel;
  scoreTotal: number;
  maxScore: number;
  needsHumanReview: boolean;
  studentAnswers: Record<string, string>;
  receiptSummary: {
    globalFeedbackFr: string;
    receiptToken: string;
    gradingSource: string;
    questionResults: GradedQuestionResult[];
    correction: PedagogicalCorrection;
    explanatoryVideo?: VideoResource;
    rubricVersion?: number;
  };
  submittedAt: string;
}

export interface FavoriteRecord {
  id: string;
  userId?: string;
  caseId: string;
  caseTitle: string;
  specialtyId: string;
  specialtyName: string;
  difficulty: DifficultyLevel;
  createdAt: string;
}

export interface DownloadRecord {
  id: string;
  userId?: string;
  caseId: string;
  caseTitle: string;
  docType: 'enonce' | 'correction';
  downloadedAt: string;
}

export interface ViewedCaseRecord {
  id: string;
  userId?: string;
  caseId: string;
  caseTitle: string;
  specialtyId: string;
  viewedAt: string;
}

export interface MockExamRecord {
  id: string;
  userId?: string;
  title: string;
  durationMinutes: number;
  scoreTotal: number;
  maxScore: number;
  caseCount: number;
  completedAt: string;
}

export type AppRoute =
  | 'home'
  | 'specialties'
  | 'specialty-detail'
  | 'cases'
  | 'case-solve'
  | 'videos'
  | 'training'
  | 'mock-exam'
  | 'dashboard'
  | 'favorites'
  | 'downloads'
  | 'account'
  | 'settings'
  | 'faq'
  | 'about'
  | 'admin';
