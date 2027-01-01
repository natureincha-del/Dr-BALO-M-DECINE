export type Language = 'fr' | 'en';

export type CourseStatus = 'terminee' | 'en_cours' | 'non_commencee';
export type DifficultyLevel = 'debutant' | 'intermediaire' | 'avance';
export type ProgressionLevel = 1 | 2 | 3 | 4;
export type UserRole = 'student' | 'editor' | 'admin' | 'SUPER_ADMIN';
export type CorrectionStatus = 'draft' | 'ai_draft' | 'validated';
export type SemesterId = 'S1' | 'S2';
export type AcademicYear = 4 | 5 | 6 | 7 | 8;

export const ACADEMIC_YEAR_LABELS: Record<AcademicYear, { fr: string; shortFr: string; cycleFr: string }> = {
  4: { fr: '4e année de médecine', shortFr: '4e année', cycleFr: 'Externat — DCEM 2' },
  5: { fr: '5e année de médecine', shortFr: '5e année', cycleFr: 'Externat — DCEM 3' },
  6: { fr: '6e année de médecine', shortFr: '6e année', cycleFr: 'Externat — DCEM 4' },
  7: { fr: '7e année de médecine', shortFr: '7e année', cycleFr: 'Internat / Clinique' },
  8: { fr: '8e année de médecine', shortFr: '8e année', cycleFr: 'Thèse & Spécialisation' },
};

export const PROGRESSION_LEVEL_LABELS: Record<ProgressionLevel, { fr: string; en: string; shortFr: string }> = {
  1: { fr: 'Niveau 1 : Initiation', en: 'Level 1: Initiation', shortFr: 'Initiation' },
  2: { fr: 'Niveau 2 : Intermédiaire', en: 'Level 2: Intermediate', shortFr: 'Intermédiaire' },
  3: { fr: 'Niveau 3 : Avancé', en: 'Level 3: Advanced', shortFr: 'Avancé' },
  4: { fr: 'Niveau 4 : Expert', en: 'Level 4: Expert', shortFr: 'Expert' },
};

export const SEMESTER_SPECIALTIES: Record<SemesterId, string[]> = {
  S1: ['anesthesie-reanimation', 'pneumologie', 'gastro-enterologie', 'hematologie'],
  S2: ['cardiologie', 'maladies-infectieuses', 'anatomopathologie', 'uro-nephrologie'],
};

export interface ChapterItem {
  id: string;
  nameFr: string;
  nameEn: string;
  available: boolean;
  caseCount?: number;
  rewardCoins?: number;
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
  progressionLevel?: ProgressionLevel;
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
  // Shop & Upload extensions
  priceCoins?: number;
  isPaid?: boolean;
  prerequisiteLessonIds?: string[];
  thumbnailUrl?: string;
  downloadable?: boolean;
  isUploaded?: boolean;
  mimeType?: string;
  fileSize?: number;
  streamUrl?: string;
  downloadUrl?: string;
  storageProvider?: 'firebase_storage' | 'server_disk' | 'external';
  storagePath?: string;
  createdAt?: string;
}

export interface Correction11Sections {
  resumeCliniqueFr: string;
  analyseSignesFr: string;
  diagnosticPrincipalFr: string;
  argumentsDiagnostiquesFr: string[];
  diagnosticsDifferentielsFr: { name: string; distinguishing: string }[];
  examensComplementairesFr: string[];
  interpretationResultatsFr: string;
  conduiteATenirFr: string[];
  principesTherapeutiquesFr: string[];
  surveillanceComplicationsFr: string[];
  conclusionPedagogiqueFr: string;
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
  sections11?: Correction11Sections;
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
  academicYear?: AcademicYear;
  patientIdentityFr?: string;
  chiefComplaintFr?: string;
  historyFr?: string;
}

export interface StudentUserProfile {
  uid: string;
  displayName: string;
  firstName?: string;
  lastName?: string;
  email: string;
  university?: string;
  yearOfStudy?: string;
  preferredLanguage: Language;
  photoURL?: string;
  blueBadge?: boolean;
  blueBadgeSource?: 'auto' | 'manual';
  blueBadgeGrantedBy?: string;
  blueBadgeUpdatedAt?: string;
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
  docType: 'enonce' | 'correction' | 'certificate';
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

// ── Economy, Badges, Shop, Exams & Certificates ──

export type TransactionType =
  | 'initial_admin_grant'
  | 'lesson_reward'
  | 'course_completion_bonus'
  | 'video_purchase'
  | 'semester_exam_bonus'
  | 'esmeralda_session'
  | 'admin_grant';

export interface CoinTransaction {
  id: string;
  uid: string;
  type: TransactionType;
  amount: number;
  balanceAfter: number;
  reason: string;
  meta?: Record<string, string | number>;
  grantedBy?: string;
  grantedByEmail?: string;
  createdAt: string;
}

export interface UserBadge {
  id: string;
  code: string;
  titleFr: string;
  descriptionFr: string;
  category: 'course' | 'exam' | 'semester' | 'honor';
  specialtyId?: string;
  semesterId?: SemesterId;
  earnedAt: string;
}

export interface LessonCompletion {
  lessonId: string;
  specialtyId: string;
  titleFr: string;
  coinsAwarded: number;
  completedAt: string;
}

export interface VideoPurchase {
  videoId: string;
  titleFr: string;
  pricePaid: number;
  purchasedAt: string;
}

export interface MeritCertificate {
  id: string;
  verificationCode: string;
  uid: string;
  studentName: string;
  semesterId: SemesterId;
  scoreOn20: number;
  mention: 'Bien' | 'Très Bien' | 'Excellent';
  specialtyScores: { specialtyId: string; specialtyNameFr: string; scoreOn20: number }[];
  issuedAt: string;
}

export interface ExamClinicalCasePublic {
  id: string;
  labelFr: string;
  titleFr: string;
  patientIdentityFr: string;
  chiefComplaintFr: string;
  historyFr: string;
  antecedentsFr: string[];
  functionalSignsFr: string[];
  clinicalExamFr: string[];
  vitals: VitalSign[];
  labs?: {
    titleFr: string;
    rows: LabResultRow[];
  }[];
  imagingFr?: string[];
  totalPoints: number;
}

export interface ExamQuestionPublic {
  id: string;
  section: 'A' | 'B' | 'C';
  caseId?: string;
  kind: 'qcm' | 'qroc' | 'reasoning' | 'theory';
  promptFr: string;
  options?: string[];
  maxPoints: number;
  clinicalContextFr?: string;
  difficultyLabelFr?: string;
}

export interface ExamAttemptPaper {
  attemptId: string;
  kind: 'final' | 'semester';
  specialtyId: string;
  specialtyNameFr: string;
  semesterId?: SemesterId;
  academicLevelFr?: string;
  titleFr?: string;
  instructionsFr?: string;
  totalPoints?: number;
  durationMinutes: number;
  clinicalCases?: ExamClinicalCasePublic[];
  questions: ExamQuestionPublic[];
  createdAt: string;
}

export interface ExamGradedItem {
  questionId: string;
  section?: 'A' | 'B' | 'C';
  caseId?: string;
  kind: 'qcm' | 'qroc' | 'reasoning' | 'theory';
  promptFr: string;
  studentAnswer: string;
  expectedAnswerFr: string;
  explanationFr: string;
  score: number;
  maxPoints: number;
  correct: boolean;
  feedbackFr?: string;
}

export interface ExamResultSummary {
  attemptId: string;
  kind: 'final' | 'semester';
  specialtyId: string;
  specialtyNameFr: string;
  semesterId?: SemesterId;
  titleFr?: string;
  scoreOn20: number;
  passed: boolean;
  gradingSource?: 'gemini' | 'rubric';
  items: ExamGradedItem[];
  clinicalCases?: ExamClinicalCasePublic[];
  badgeAwarded?: UserBadge | null;
  completedAt: string;
}

export interface EconomySnapshot {
  uid: string;
  email: string;
  coins: number;
  totalCoinsEarned: number;
  totalCoinsSpent: number;
  initialGrantClaimed: boolean;
  blueBadge: boolean;
  blueBadgeSource?: 'auto' | 'manual';
  completedLessons: LessonCompletion[];
  completedSpecialtyCourses: string[];
  badges: UserBadge[];
  purchasedVideos: VideoPurchase[];
  transactions: CoinTransaction[];
  examHistory: ExamResultSummary[];
  certificates: MeritCertificate[];
}

export interface AdminUserSummary {
  uid: string;
  email: string;
  displayName?: string;
  coins: number;
  totalCoinsEarned: number;
  totalCoinsSpent: number;
  blueBadge: boolean;
  blueBadgeSource?: 'auto' | 'manual';
  lessonsCompletedCount: number;
  badgesCount: number;
  purchasesCount: number;
  certificatesCount: number;
  lastActiveAt?: string;
}

// ── Mon Université (4e → 8e année, strict per-student isolation) ──

export interface UniversityChapterItem {
  id: string;
  title: string;
  completed: boolean;
  notes?: string;
}

export interface UniversityCourseItem {
  id: string;
  title: string;
  summary: string;
  completed: boolean;
}

export interface UniversityDocItem {
  id: string;
  title: string;
  url: string;
  notes?: string;
}

export interface UniversityVideoItem {
  id: string;
  title: string;
  url: string;
  duration?: string;
}

export interface UniversityExamItem {
  id: string;
  title: string;
  date?: string;
  scoreOn20?: number | null;
  notes?: string;
}

export interface UniversitySubject {
  id: string;
  userId: string;
  yearLevel: AcademicYear;
  name: string;
  description: string;
  chapters: UniversityChapterItem[];
  courses: UniversityCourseItem[];
  pdfs: UniversityDocItem[];
  videos: UniversityVideoItem[];
  exams: UniversityExamItem[];
  progressPercent: number;
  aiThemes: string[];
  createdAt: string;
  updatedAt: string;
}

export interface UniversityCase {
  id: string;
  userId: string;
  subjectId: string;
  subjectName: string;
  yearLevel: AcademicYear;
  theme: string;
  titleFr: string;
  difficulty: DifficultyLevel;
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
  questions: string[];
  correction11: Correction11Sections;
  createdAt: string;
}

// ── Esmeralda AI Medical Assistant ──

export interface EsmeraldaReference {
  id: string;
  title: string;
  sourceOrAuthors: string;
  year?: string;
  kind: 'guideline' | 'study' | 'textbook' | 'other';
  url?: string;
  isOlderOrUnverified?: boolean;
  note?: string;
}

export interface EsmeraldaVisualNode {
  id: string;
  label: string;
  detail?: string;
  tone?: 'primary' | 'secondary' | 'warning' | 'danger' | 'success';
}

export interface EsmeraldaVisualEdge {
  from: string;
  to: string;
  label?: string;
}

export interface EsmeraldaVisual {
  id: string;
  type: 'flowchart' | 'mechanism' | 'table' | 'comparison';
  title: string;
  caption: string;
  disclaimer?: string;
  nodes?: EsmeraldaVisualNode[];
  edges?: EsmeraldaVisualEdge[];
  headers?: string[];
  rows?: string[][];
}

export interface EsmeraldaMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  references?: EsmeraldaReference[];
  referencesNotice?: string;
  visuals?: EsmeraldaVisual[];
}

export interface EsmeraldaSession {
  id: string;
  uid: string;
  sessionNumber?: number;
  title?: string;
  status: 'open' | 'closed';
  costCoins: number;
  isFreeAdmin: boolean;
  openedAt: string;
  closedAt?: string;
  closedReason?: 'manual' | 'auto_disconnect' | 'replaced';
  messageCount: number;
  messages: EsmeraldaMessage[];
}

export interface EsmeraldaStatusPayload {
  coins: number;
  sessionCostCoins: number;
  isFreeAdmin: boolean;
  sessions: Omit<EsmeraldaSession, 'messages'>[];
}

export type AppRoute =
  | 'home'
  | 'specialties'
  | 'specialty-detail'
  | 'cases'
  | 'case-solve'
  | 'university'
  | 'esmeralda'
  | 'videos'
  | 'training'
  | 'mock-exam'
  | 'dashboard'
  | 'evolution'
  | 'favorites'
  | 'downloads'
  | 'account'
  | 'settings'
  | 'faq'
  | 'about'
  | 'admin';
