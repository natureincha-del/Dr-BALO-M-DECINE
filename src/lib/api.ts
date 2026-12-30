import {
  PublicCaseDetail,
  PublicCaseSummary,
  Specialty,
  SubmissionReceipt,
  VideoResource,
} from '../types.ts';

export async function fetchCatalog(): Promise<{
  specialties: Specialty[];
  cases: PublicCaseSummary[];
}> {
  const res = await fetch('/api/catalog');
  if (!res.ok) {
    throw new Error('Impossible de charger le catalogue médical.');
  }
  return res.json();
}

export async function fetchPublicVideos(): Promise<VideoResource[]> {
  const res = await fetch('/api/videos');
  if (!res.ok) {
    throw new Error('Impossible de charger la vidéothèque.');
  }
  const data = await res.json();
  return data.videos || [];
}

export async function fetchCaseDetail(caseId: string): Promise<PublicCaseDetail> {
  const res = await fetch(`/api/cases/${encodeURIComponent(caseId)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Impossible de charger ce cas clinique.');
  }
  const data = await res.json();
  return data.caseDetail;
}

export async function submitCaseAnswers(
  caseId: string,
  answers: Record<string, string>,
  idempotencyKey: string,
): Promise<SubmissionReceipt> {
  const res = await fetch(`/api/cases/${encodeURIComponent(caseId)}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ answers, idempotencyKey }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Erreur lors de la soumission.');
  }
  return data.receipt;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function downloadEnoncePdf(caseId: string, caseCode: string): Promise<void> {
  const res = await fetch(`/api/pdf/enonce/${encodeURIComponent(caseId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Impossible de générer le PDF d’énoncé.');
  }
  const blob = await res.blob();
  triggerBlobDownload(blob, `DR-BALO-Enonce-${caseCode}.pdf`);
}

export async function downloadCorrectionPdf(
  caseId: string,
  caseCode: string,
  payload: {
    receiptToken?: string;
    studentName?: string;
    storedReceipt?: {
      scoreTotal: number;
      maxScore: number;
      globalFeedbackFr: string;
      questionResults: unknown[];
      submittedAt: string;
      receiptToken?: string;
    };
  },
): Promise<void> {
  const res = await fetch(`/api/pdf/correction/${encodeURIComponent(caseId)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'La correction PDF est verrouillée avant soumission.');
  }
  const blob = await res.blob();
  triggerBlobDownload(blob, `DR-BALO-Correction-${caseCode}.pdf`);
}

// Admin API helpers (Firebase ID token passed via Bearer header)
function authHeaders(idToken: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${idToken}`,
  };
}

export async function verifyAdminSession(idToken: string): Promise<{ uid: string; email: string; role: string }> {
  const res = await fetch('/api/admin/me', { headers: authHeaders(idToken) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Accès administrateur refusé.');
  }
  return data.admin;
}

export async function fetchAdminCases(idToken: string): Promise<import('../types.ts').AdminCasePayload[]> {
  const res = await fetch('/api/admin/cases', { headers: authHeaders(idToken) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Impossible de charger les cas cliniques administrateur.');
  }
  return data.cases || [];
}

export async function saveAdminCase(
  idToken: string,
  payload: import('../types.ts').AdminCasePayload,
): Promise<import('../types.ts').AdminCasePayload> {
  const res = await fetch('/api/admin/cases', {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Impossible d’enregistrer le cas clinique.');
  }
  return data.clinicalCase;
}

export async function patchAdminCaseStatus(
  idToken: string,
  caseId: string,
  patch: { published?: boolean; correctionStatus?: 'draft' | 'ai_draft' | 'validated' },
): Promise<import('../types.ts').AdminCasePayload> {
  const res = await fetch(`/api/admin/cases/${encodeURIComponent(caseId)}/status`, {
    method: 'PATCH',
    headers: authHeaders(idToken),
    body: JSON.stringify(patch),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Impossible de mettre à jour le statut du cas.');
  }
  return data.clinicalCase;
}

export async function deleteAdminCase(idToken: string, caseId: string): Promise<void> {
  const res = await fetch(`/api/admin/cases/${encodeURIComponent(caseId)}`, {
    method: 'DELETE',
    headers: authHeaders(idToken),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Suppression impossible.');
  }
}

export async function generateAiDraftCorrection(
  idToken: string,
  draft: {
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
  },
): Promise<{
  correctionStatus: 'ai_draft';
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
}> {
  const res = await fetch('/api/admin/generate-correction', {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify(draft),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Échec de la préparation du brouillon IA.');
  }
  return data;
}
