import {
  getDownloadURL,
  ref as storageRef,
  uploadBytesResumable,
  UploadTask,
} from 'firebase/storage';
import {
  PublicCaseDetail,
  PublicCaseSummary,
  Specialty,
  SubmissionReceipt,
  VideoResource,
} from '../types.ts';
import { storage } from './firebase.ts';

export interface VideoStorageStatus {
  firebaseStorageReady: boolean;
  bucket: string;
  detail: string;
  serverFallbackMaxMb: number;
  firebaseMaxMb: number;
}

const ALLOWED_VIDEO_MIMES = new Map<string, string>([
  ['video/mp4', 'video/mp4'],
  ['video/x-m4v', 'video/mp4'],
  ['video/webm', 'video/webm'],
  ['video/quicktime', 'video/quicktime'],
  ['video/ogg', 'video/ogg'],
  ['video/3gpp', 'video/3gpp'],
  ['video/3gpp2', 'video/3gpp'],
  ['video/x-matroska', 'video/x-matroska'],
  ['video/mpeg', 'video/mpeg'],
]);

const ALLOWED_VIDEO_EXTS: Record<string, string> = {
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

export function validateVideoFileClient(
  file: File,
  maxBytes: number,
): { ok: true; resolvedMime: string } | { ok: false; error: string } {
  if (!file || file.size < 1024) {
    return {
      ok: false,
      error: 'Le fichier sélectionné est vide ou invalide. Choisissez une autre vidéo.',
    };
  }
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    const fileMb = (file.size / (1024 * 1024)).toFixed(1);
    return {
      ok: false,
      error: `Fichier trop volumineux (${fileMb} Mo). La limite actuelle est de ${maxMb} Mo.`,
    };
  }
  const rawMime = String(file.type || '').split(';')[0].trim().toLowerCase();
  const mappedMime = ALLOWED_VIDEO_MIMES.get(rawMime);
  if (mappedMime) {
    return { ok: true, resolvedMime: mappedMime };
  }
  const lowerName = (file.name || '').toLowerCase();
  const dotIdx = lowerName.lastIndexOf('.');
  const ext = dotIdx >= 0 ? lowerName.slice(dotIdx) : '';
  if ((rawMime === '' || rawMime === 'application/octet-stream') && ALLOWED_VIDEO_EXTS[ext]) {
    return { ok: true, resolvedMime: ALLOWED_VIDEO_EXTS[ext] };
  }
  return {
    ok: false,
    error: 'Format non accepté. Utilisez une vidéo MP4, M4V, WebM, MOV, OGV, 3GP ou MKV.',
  };
}

function httpErrorMessage(status: number, fallback: string): string {
  switch (status) {
    case 400:
      return fallback || 'Requête invalide. Vérifiez les informations saisies.';
    case 401:
      return 'Session administrateur expirée. Veuillez vous reconnecter.';
    case 403:
      return 'Accès refusé : droits administrateur requis.';
    case 413:
      return 'Fichier trop volumineux pour le serveur. Compressez la vidéo ou activez Firebase Storage.';
    case 415:
      return 'Format non accepté. Utilisez MP4, M4V, WebM, MOV, OGV, 3GP ou MKV.';
    case 429:
      return 'Trop de tentatives. Patientez quelques instants avant de réessayer.';
    case 502:
    case 503:
    case 504:
      return 'Stockage ou serveur temporairement indisponible. Vérifiez votre connexion et réessayez.';
    case 500:
      return 'Erreur interne du serveur. Réessayez dans quelques instants.';
    default:
      return fallback || `Erreur serveur (HTTP ${status}).`;
  }
}

function parseJsonResponse<T = Record<string, unknown>>(
  status: number,
  text: string,
  contentType: string | null,
  fallbackError: string,
): T {
  const trimmed = (text || '').trim();
  const ct = String(contentType || '').toLowerCase();
  const looksLikeHtml =
    ct.includes('text/html') ||
    trimmed.startsWith('<!DOCTYPE') ||
    trimmed.startsWith('<!doctype') ||
    trimmed.startsWith('<html');

  if (status >= 200 && status < 300) {
    if (!trimmed || looksLikeHtml) {
      throw new Error(
        'Réponse inattendue du serveur (page HTML ou réponse vide). Vérifiez que l’API est bien démarrée.',
      );
    }
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      throw new Error('La réponse confirmant l’enregistrement est illisible. Réessayez.');
    }
  }

  if (trimmed && !looksLikeHtml) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: string; message?: string };
      const msg = parsed?.error || parsed?.message;
      if (typeof msg === 'string' && msg.trim()) {
        throw new Error(msg.trim());
      }
    } catch (inner) {
      if (inner instanceof Error && !inner.message.includes('JSON')) {
        throw inner;
      }
    }
  }

  throw new Error(httpErrorMessage(status, fallbackError));
}

async function fetchJson<T>(
  input: string,
  init: RequestInit | undefined,
  fallbackError: string,
): Promise<T> {
  const res = await fetch(input, init);
  const text = await res.text();
  return parseJsonResponse<T>(res.status, text, res.headers.get('content-type'), fallbackError);
}

function mapFirebaseStorageError(err: unknown): { message: string; canFallbackToServer: boolean; canceled: boolean } {
  const code = String((err as { code?: string })?.code || '');
  switch (code) {
    case 'storage/canceled':
      return { message: 'Importation annulée.', canFallbackToServer: false, canceled: true };
    case 'storage/bucket-not-found':
    case 'storage/project-not-found':
      return {
        message: 'Stockage Firebase non activé dans Firebase Console.',
        canFallbackToServer: true,
        canceled: false,
      };
    case 'storage/unauthorized':
      return {
        message: 'Autorisations Firebase Storage manquantes ou session expirée (publiez storage.rules).',
        canFallbackToServer: true,
        canceled: false,
      };
    case 'storage/quota-exceeded':
      return {
        message: 'Quota Firebase Storage atteint.',
        canFallbackToServer: true,
        canceled: false,
      };
    case 'storage/retry-limit-exceeded':
    case 'storage/server-file-wrong-size':
      return {
        message: 'Problème de connexion : délai dépassé pendant l’envoi vers Firebase Storage. Réessayez.',
        canFallbackToServer: false,
        canceled: false,
      };
    case 'storage/unauthenticated':
      return {
        message: 'Session administrateur expirée. Veuillez vous reconnecter.',
        canFallbackToServer: false,
        canceled: false,
      };
    default: {
      const raw = err instanceof Error ? err.message : '';
      return {
        message: raw || 'Stockage Firebase indisponible.',
        canFallbackToServer: code === '' || raw.includes('404'),
        canceled: false,
      };
    }
  }
}

export async function fetchVideoStorageStatus(idToken: string): Promise<VideoStorageStatus> {
  return fetchJson<VideoStorageStatus>(
    '/api/admin/videos/storage-status',
    { headers: authHeaders(idToken) },
    'Impossible de vérifier le statut du stockage vidéo.',
  );
}

export function uploadVideoToFirebaseStorage(
  file: File,
  videoId: string,
  resolvedMime: string,
  onProgress: (percent: number) => void,
  onCancelHandle?: (cancelFn: (() => void) | null) => void,
): Promise<{ downloadUrl: string; storagePath: string }> {
  return new Promise((resolve, reject) => {
    const safeName = (file.name || 'video.mp4').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-60);
    const storagePath = `videos/${videoId}/${Date.now()}_${safeName}`;
    const fileRef = storageRef(storage, storagePath);
    let task: UploadTask;
    try {
      task = uploadBytesResumable(fileRef, file, {
        contentType: resolvedMime,
        customMetadata: {
          originalName: (file.name || 'video.mp4').slice(0, 120),
          videoId,
        },
      });
    } catch (initErr) {
      const mapped = mapFirebaseStorageError(initErr);
      const err = new Error(mapped.message) as Error & { canFallbackToServer?: boolean; canceled?: boolean };
      err.canFallbackToServer = mapped.canFallbackToServer;
      err.canceled = mapped.canceled;
      reject(err);
      return;
    }

    onCancelHandle?.(() => task.cancel());

    task.on(
      'state_changed',
      (snap) => {
        if (snap.totalBytes > 0) {
          onProgress(Math.min(99, Math.round((snap.bytesTransferred / snap.totalBytes) * 100)));
        }
      },
      (storageErr) => {
        onCancelHandle?.(null);
        const mapped = mapFirebaseStorageError(storageErr);
        const err = new Error(mapped.message) as Error & { canFallbackToServer?: boolean; canceled?: boolean };
        err.canFallbackToServer = mapped.canFallbackToServer;
        err.canceled = mapped.canceled;
        reject(err);
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(task.snapshot.ref);
          onProgress(100);
          onCancelHandle?.(null);
          resolve({ downloadUrl, storagePath });
        } catch (urlErr) {
          onCancelHandle?.(null);
          const mapped = mapFirebaseStorageError(urlErr);
          const err = new Error(mapped.message) as Error & { canFallbackToServer?: boolean; canceled?: boolean };
          err.canFallbackToServer = mapped.canFallbackToServer;
          err.canceled = mapped.canceled;
          reject(err);
        }
      },
    );
  });
}

export async function uploadCoverToFirebaseStorage(
  file: File,
  videoId: string,
): Promise<{ downloadUrl: string; storagePath: string }> {
  const safeName = (file.name || 'cover.jpg').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-60);
  const storagePath = `covers/${videoId}/${Date.now()}_${safeName}`;
  const fileRef = storageRef(storage, storagePath);
  const task = uploadBytesResumable(fileRef, file, {
    contentType: file.type || 'image/jpeg',
  });
  await new Promise<void>((resolve, reject) => {
    task.on(
      'state_changed',
      undefined,
      (err) => reject(new Error(mapFirebaseStorageError(err).message)),
      () => resolve(),
    );
  });
  const downloadUrl = await getDownloadURL(task.snapshot.ref);
  return { downloadUrl, storagePath };
}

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

// ── Economy, Rewards, Video Shop, Upload, Exams & Certificates ──

export async function fetchEconomyMe(
  idToken: string,
  displayName?: string,
): Promise<import('../types.ts').EconomySnapshot> {
  const qs = displayName ? `?displayName=${encodeURIComponent(displayName)}` : '';
  const res = await fetch(`/api/economy/me${qs}`, { headers: authHeaders(idToken) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Impossible de charger votre solde.');
  return data.economy;
}

export async function apiValidateLesson(
  idToken: string,
  specialtyId: string,
  lessonId: string,
  lessonTitleFr: string,
): Promise<{
  alreadyValidated: boolean;
  coinsAwarded: number;
  courseBonusAwarded: number;
  courseBadgeAwarded: import('../types.ts').UserBadge | null;
  snapshot: import('../types.ts').EconomySnapshot;
}> {
  const res = await fetch('/api/economy/lessons/validate', {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify({ specialtyId, lessonId, lessonTitleFr }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Impossible de valider cette leçon.');
  return data;
}

export async function apiPurchaseVideo(
  idToken: string,
  videoId: string,
): Promise<{
  alreadyOwned: boolean;
  charged: number;
  snapshot: import('../types.ts').EconomySnapshot;
}> {
  const res = await fetch(`/api/videos/${encodeURIComponent(videoId)}/purchase`, {
    method: 'POST',
    headers: authHeaders(idToken),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Achat vidéo impossible.');
  return data;
}

export async function apiGetVideoAccessToken(
  idToken: string,
  videoId: string,
): Promise<{ token: string; streamUrl: string; storageProvider?: string }> {
  return fetchJson<{ token: string; streamUrl: string; storageProvider?: string }>(
    `/api/videos/${encodeURIComponent(videoId)}/access-token`,
    {
      method: 'POST',
      headers: authHeaders(idToken),
    },
    'Accès vidéo refusé.',
  );
}

export async function fetchAdminVideos(idToken: string): Promise<VideoResource[]> {
  const data = await fetchJson<{ videos?: VideoResource[] }>(
    '/api/admin/videos',
    { headers: authHeaders(idToken) },
    'Impossible de charger les vidéos.',
  );
  return data.videos || [];
}

export async function saveAdminVideoMeta(
  idToken: string,
  payload: {
    id?: string;
    titleFr: string;
    descriptionFr: string;
    specialtyId: string;
    chapterId?: string;
    duration: string;
    embedUrl?: string;
    watchUrl?: string;
    source?: string;
    isCorrectionOnly: boolean;
    isPaid: boolean;
    priceCoins: number;
    prerequisiteLessonIds: string[];
    downloadable: boolean;
    thumbnailUrl?: string;
    storageProvider?: 'firebase_storage' | 'server_disk' | 'external';
    storagePath?: string;
    isUploaded?: boolean;
    mimeType?: string;
    fileSize?: number;
  },
): Promise<VideoResource> {
  const data = await fetchJson<{ video: VideoResource }>(
    '/api/admin/videos',
    {
      method: 'POST',
      headers: authHeaders(idToken),
      body: JSON.stringify(payload),
    },
    'Enregistrement vidéo impossible.',
  );
  return data.video;
}

export function uploadAdminVideoFile(
  idToken: string,
  file: File,
  meta: {
    videoId?: string;
    titleFr: string;
    descriptionFr: string;
    specialtyId: string;
    chapterId?: string;
    duration?: string;
    isPaid: boolean;
    priceCoins: number;
    prerequisiteLessonIds: string[];
    downloadable: boolean;
    isCorrectionOnly?: boolean;
  },
  onProgress: (percent: number) => void,
  onCancelHandle?: (cancelFn: (() => void) | null) => void,
): Promise<{ video: VideoResource; storageProvider: 'server_disk' | 'firebase_storage'; warning?: string }> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    // Append text fields first so multipart parsers receive metadata immediately
    if (meta.videoId) formData.append('videoId', meta.videoId);
    formData.append('titleFr', meta.titleFr);
    formData.append('descriptionFr', meta.descriptionFr);
    formData.append('specialtyId', meta.specialtyId);
    if (meta.chapterId) formData.append('chapterId', meta.chapterId);
    formData.append('duration', meta.duration || '—');
    formData.append('isPaid', String(meta.isPaid));
    formData.append('priceCoins', String(meta.priceCoins));
    formData.append('downloadable', String(meta.downloadable));
    formData.append('isCorrectionOnly', String(Boolean(meta.isCorrectionOnly)));
    formData.append('prerequisiteLessonIds', meta.prerequisiteLessonIds.join(','));
    formData.append('video', file, file.name || 'video.mp4');

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/videos/upload');
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
    // IMPORTANT: Never set Content-Type manually for FormData — browser adds multipart boundary
    xhr.timeout = 10 * 60 * 1000;

    onCancelHandle?.(() => xhr.abort());

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)));
      }
    };
    xhr.onload = () => {
      onCancelHandle?.(null);
      try {
        const data = parseJsonResponse<{
          video?: VideoResource;
          storageProvider?: 'server_disk' | 'firebase_storage';
          warning?: string;
        }>(
          xhr.status,
          xhr.responseText || '',
          xhr.getResponseHeader('content-type'),
          'Erreur lors de l’import vidéo.',
        );
        if (!data.video) {
          throw new Error('Le serveur n’a pas confirmé l’enregistrement de la vidéo.');
        }
        onProgress(100);
        resolve({
          video: data.video,
          storageProvider: data.storageProvider || 'server_disk',
          warning: data.warning,
        });
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Erreur lors de l’import vidéo.'));
      }
    };
    xhr.onerror = () => {
      onCancelHandle?.(null);
      reject(
        new Error(
          'Problème de connexion pendant l’importation de la vidéo. Vérifiez votre réseau et réessayez.',
        ),
      );
    };
    xhr.ontimeout = () => {
      onCancelHandle?.(null);
      reject(
        new Error(
          'Délai d’attente dépassé pendant l’envoi. Vérifiez votre connexion ou utilisez une vidéo plus légère.',
        ),
      );
    };
    xhr.onabort = () => {
      onCancelHandle?.(null);
      const err = new Error('Importation annulée.') as Error & { canceled?: boolean };
      err.canceled = true;
      reject(err);
    };
    xhr.send(formData);
  });
}

export async function uploadAdminVideoCover(
  idToken: string,
  videoId: string,
  file: File,
): Promise<VideoResource> {
  const formData = new FormData();
  formData.append('cover', file, file.name || 'cover.jpg');
  const data = await fetchJson<{ video: VideoResource }>(
    `/api/admin/videos/${encodeURIComponent(videoId)}/cover`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
      body: formData,
    },
    'Import de l’image de couverture échoué.',
  );
  return data.video;
}

export async function deleteAdminVideo(idToken: string, videoId: string): Promise<void> {
  const res = await fetch(`/api/admin/videos/${encodeURIComponent(videoId)}`, {
    method: 'DELETE',
    headers: authHeaders(idToken),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Suppression vidéo impossible.');
  }
}

export async function fetchAdminEconomyUsers(idToken: string): Promise<{
  users: import('../types.ts').AdminUserSummary[];
  auditLog: import('../types.ts').CoinTransaction[];
}> {
  const res = await fetch('/api/admin/economy/users', { headers: authHeaders(idToken) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Impossible de charger les comptes.');
  return { users: data.users || [], auditLog: data.auditLog || [] };
}

export async function apiAdminGrantCoins(
  idToken: string,
  payload: {
    targetUid: string;
    targetEmail: string;
    targetDisplayName?: string;
    amount: number;
    reason: string;
  },
): Promise<{
  transaction: import('../types.ts').CoinTransaction;
  user: import('../types.ts').AdminUserSummary;
}> {
  const res = await fetch('/api/admin/economy/grant-coins', {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Impossible de créditer les pièces.');
  return data;
}

export async function apiAdminSetBlueBadge(
  idToken: string,
  payload: {
    targetUid: string;
    targetEmail: string;
    targetDisplayName?: string;
    granted: boolean;
  },
): Promise<import('../types.ts').AdminUserSummary> {
  const res = await fetch('/api/admin/economy/blue-badge', {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Impossible de modifier le badge bleu.');
  return data.user;
}

export async function apiStartExam(
  idToken: string,
  specialtyId: string,
  kind: 'final' | 'semester',
  semesterId?: import('../types.ts').SemesterId,
): Promise<import('../types.ts').ExamAttemptPaper> {
  const res = await fetch('/api/exams/start', {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify({ specialtyId, kind, semesterId }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Impossible de démarrer l’examen.');
  return data.paper;
}

export async function apiSubmitExam(
  idToken: string,
  attemptId: string,
  answers: Record<string, string>,
): Promise<{
  result: import('../types.ts').ExamResultSummary;
  economy: import('../types.ts').EconomySnapshot;
}> {
  const res = await fetch('/api/exams/submit', {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify({ attemptId, answers }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Impossible de soumettre l’examen.');
  return data;
}

export async function apiFinalizeSemesterExam(
  idToken: string,
  payload: {
    semesterId: import('../types.ts').SemesterId;
    studentName: string;
    specialtyScores: { specialtyId: string; specialtyNameFr: string; scoreOn20: number }[];
  },
): Promise<{
  qualified: boolean;
  averageOn20: number;
  certificate: import('../types.ts').MeritCertificate | null;
  bonusCoinsAwarded: number;
  badgeAwarded: import('../types.ts').UserBadge | null;
  snapshot: import('../types.ts').EconomySnapshot;
}> {
  const res = await fetch('/api/exams/semester/finalize', {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Erreur lors de la finalisation du semestre.');
  return data;
}

export async function downloadCertificatePdf(
  idToken: string,
  certId: string,
  verificationCode: string,
): Promise<void> {
  const res = await fetch(`/api/pdf/certificate/${encodeURIComponent(certId)}`, {
    method: 'POST',
    headers: authHeaders(idToken),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Téléchargement du certificat impossible.');
  }
  const blob = await res.blob();
  triggerBlobDownload(blob, `DR-BALO-Certificat-${verificationCode}.pdf`);
}

export async function verifyCertificateCode(code: string): Promise<{
  valid: boolean;
  certificate?: {
    verificationCode: string;
    studentName: string;
    semesterId: string;
    scoreOn20: number;
    mention: string;
    issuedAt: string;
  };
  error?: string;
}> {
  const res = await fetch(`/api/certificates/verify/${encodeURIComponent(code.trim())}`);
  return res.json();
}

export async function downloadExamPaperPdf(idToken: string, attemptId: string, specialtyNameFr: string): Promise<void> {
  const res = await fetch(`/api/pdf/exam/${encodeURIComponent(attemptId)}`, {
    method: 'POST',
    headers: authHeaders(idToken),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Téléchargement du sujet PDF impossible.');
  }
  const blob = await res.blob();
  const safe = specialtyNameFr.replace(/[^a-zA-Z0-9]+/g, '-');
  triggerBlobDownload(blob, `DR-BALO-Examen-${safe}.pdf`);
}

// ── ESMERALDA AI Medical Assistant ──

export async function fetchEsmeraldaStatus(
  idToken: string,
): Promise<import('../types.ts').EsmeraldaStatusPayload> {
  return fetchJson<import('../types.ts').EsmeraldaStatusPayload>(
    '/api/esmeralda/status',
    { headers: authHeaders(idToken) },
    'Impossible de charger le statut d’Esmeralda.',
  );
}

export async function openEsmeraldaSession(
  idToken: string,
  idempotencyKey: string,
): Promise<{
  session: import('../types.ts').EsmeraldaSession;
  closeToken: string;
  economy: import('../types.ts').EconomySnapshot;
  alreadyProcessed?: boolean;
}> {
  return fetchJson(
    '/api/esmeralda/sessions/open',
    {
      method: 'POST',
      headers: authHeaders(idToken),
      body: JSON.stringify({ idempotencyKey }),
    },
    'Impossible d’ouvrir une session Esmeralda.',
  );
}

export async function sendEsmeraldaMessage(
  idToken: string,
  sessionId: string,
  payload: { content: string; yearLevel?: import('../types.ts').AcademicYear; specialty?: string },
): Promise<{
  userMessage: import('../types.ts').EsmeraldaMessage;
  assistantMessage: import('../types.ts').EsmeraldaMessage;
  session: import('../types.ts').EsmeraldaSession;
}> {
  return fetchJson(
    `/api/esmeralda/sessions/${encodeURIComponent(sessionId)}/message`,
    {
      method: 'POST',
      headers: authHeaders(idToken),
      body: JSON.stringify(payload),
    },
    'Esmeralda n’a pas pu répondre à votre question.',
  );
}

export async function sendEsmeraldaMessageStream(
  idToken: string,
  sessionId: string,
  payload: { content: string; yearLevel?: import('../types.ts').AcademicYear; specialty?: string },
  handlers: {
    onUserSaved?: (msg: import('../types.ts').EsmeraldaMessage) => void;
    onDelta?: (chunk: string) => void;
    onReferences?: (data: {
      references: import('../types.ts').EsmeraldaReference[];
      referencesNotice?: string;
    }) => void;
    onVisuals?: (visuals: import('../types.ts').EsmeraldaVisual[]) => void;
  },
): Promise<{
  userMessage: import('../types.ts').EsmeraldaMessage;
  assistantMessage: import('../types.ts').EsmeraldaMessage;
  session: import('../types.ts').EsmeraldaSession;
}> {
  const res = await fetch(`/api/esmeralda/sessions/${encodeURIComponent(sessionId)}/message-stream`, {
    method: 'POST',
    headers: {
      ...authHeaders(idToken),
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let msg = 'Esmeralda n’a pas pu répondre à votre question.';
    try {
      const parsed = JSON.parse(errText) as { error?: string };
      if (parsed?.error) msg = parsed.error;
    } catch {
      // keep default
    }
    throw new Error(msg);
  }

  if (!res.body) {
    return sendEsmeraldaMessage(idToken, sessionId, payload);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let donePayload: {
    userMessage: import('../types.ts').EsmeraldaMessage;
    assistantMessage: import('../types.ts').EsmeraldaMessage;
    session: import('../types.ts').EsmeraldaSession;
  } | null = null;
  let streamError: string | null = null;

  const dispatchBlock = (block: string) => {
    const lines = block.split('\n');
    let eventName = 'message';
    const dataLines: string[] = [];
    for (const raw of lines) {
      if (raw.startsWith('event:')) {
        eventName = raw.slice(6).trim();
      } else if (raw.startsWith('data:')) {
        dataLines.push(raw.slice(5).trim());
      }
    }
    if (dataLines.length === 0) return;
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
    } catch {
      return;
    }

    if (eventName === 'user_saved' && parsed.userMessage) {
      handlers.onUserSaved?.(parsed.userMessage as import('../types.ts').EsmeraldaMessage);
    } else if (eventName === 'delta' && typeof parsed.text === 'string') {
      handlers.onDelta?.(parsed.text);
    } else if (eventName === 'references') {
      handlers.onReferences?.({
        references: (parsed.references as import('../types.ts').EsmeraldaReference[]) || [],
        referencesNotice: typeof parsed.referencesNotice === 'string' ? parsed.referencesNotice : undefined,
      });
    } else if (eventName === 'visuals' && Array.isArray(parsed.visuals)) {
      handlers.onVisuals?.(parsed.visuals as import('../types.ts').EsmeraldaVisual[]);
    } else if (eventName === 'done') {
      donePayload = parsed as typeof donePayload;
    } else if (eventName === 'error') {
      streamError = typeof parsed.error === 'string' ? parsed.error : 'Erreur de streaming IA.';
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx = buffer.indexOf('\n\n');
    while (idx !== -1) {
      const block = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 2);
      if (block) dispatchBlock(block);
      idx = buffer.indexOf('\n\n');
    }
  }
  if (buffer.trim()) dispatchBlock(buffer.trim());

  if (streamError) {
    throw new Error(streamError);
  }
  if (!donePayload) {
    throw new Error('Réponse interrompue. Veuillez réessayer.');
  }
  return donePayload;
}

export async function closeEsmeraldaSessionApi(
  idToken: string,
  sessionId: string,
  reason: 'manual' | 'auto_disconnect' = 'manual',
): Promise<{ session: import('../types.ts').EsmeraldaSession }> {
  return fetchJson(
    `/api/esmeralda/sessions/${encodeURIComponent(sessionId)}/close`,
    {
      method: 'POST',
      headers: authHeaders(idToken),
      body: JSON.stringify({ reason }),
      keepalive: true,
    },
    'Impossible de fermer la session Esmeralda.',
  );
}

export function beaconCloseEsmeraldaSession(sessionId: string, closeToken: string) {
  const url = `/api/esmeralda/sessions/${encodeURIComponent(sessionId)}/beacon-close`;
  const body = JSON.stringify({ closeToken });
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      navigator.sendBeacon(url, blob);
      return;
    }
  } catch {
    // fallback below
  }
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {});
}

export async function fetchEsmeraldaSessionDetail(
  idToken: string,
  sessionId: string,
): Promise<{ session: import('../types.ts').EsmeraldaSession }> {
  return fetchJson(
    `/api/esmeralda/sessions/${encodeURIComponent(sessionId)}`,
    { headers: authHeaders(idToken) },
    'Impossible de charger cette ancienne conversation.',
  );
}

export async function downloadEsmeraldaSessionPdf(
  idToken: string,
  sessionId: string,
  sessionSnapshot?: import('../types.ts').EsmeraldaSession,
): Promise<void> {
  const res = await fetch(`/api/pdf/esmeralda/${encodeURIComponent(sessionId)}`, {
    method: 'POST',
    headers: authHeaders(idToken),
    body: JSON.stringify(sessionSnapshot ? { sessionSnapshot } : {}),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let msg = 'Impossible de télécharger le PDF de cette conversation.';
    try {
      const parsed = JSON.parse(errText) as { error?: string };
      if (parsed?.error) msg = parsed.error;
    } catch {
      // keep default
    }
    throw new Error(msg);
  }
  const blob = await res.blob();
  const numPart = sessionSnapshot?.sessionNumber
    ? `Session-${sessionSnapshot.sessionNumber}`
    : sessionId.slice(-6).replace(/[^a-zA-Z0-9_-]/g, '');
  triggerBlobDownload(blob, `DR-BALO-ESMERALDA-${numPart}.pdf`);
}

// ── MON UNIVERSITÉ AI case generation ──

export async function generateUniversityCasesApi(
  idToken: string,
  payload: {
    yearLevel: import('../types.ts').AcademicYear;
    subjectName: string;
    description?: string;
    existingTitles: string[];
    count: number;
  },
): Promise<{
  themes: string[];
  cases: {
    theme: string;
    titleFr: string;
    difficulty: import('../types.ts').DifficultyLevel;
    patientProfileFr: string;
    observationFr: string;
    antecedentsFr: string[];
    functionalSignsFr: string[];
    clinicalExamFr: string[];
    vitals: import('../types.ts').VitalSign[];
    labsAvailable?: { titleFr: string; rows: import('../types.ts').LabResultRow[] }[];
    imagingSummaryFr?: string[];
    questions: string[];
    correction11: import('../types.ts').Correction11Sections;
  }[];
}> {
  return fetchJson(
    '/api/university/generate-cases',
    {
      method: 'POST',
      headers: authHeaders(idToken),
      body: JSON.stringify(payload),
    },
    'Impossible de générer les cas cliniques pour cette matière.',
  );
}

// ── Admin AI: 11-section correction & full case proposal ──

export async function generateAiCorrection11Api(
  idToken: string,
  draft: {
    titleFr: string;
    academicYear?: import('../types.ts').AcademicYear;
    specialtyNameFr: string;
    chapterNameFr: string;
    difficulty: import('../types.ts').DifficultyLevel;
    patientIdentityFr?: string;
    chiefComplaintFr?: string;
    historyFr?: string;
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
  correction11: import('../types.ts').Correction11Sections;
  referencesFr: string[];
  aiWarningNoteFr: string;
}> {
  return fetchJson(
    '/api/admin/generate-correction-11',
    {
      method: 'POST',
      headers: authHeaders(idToken),
      body: JSON.stringify(draft),
    },
    'Échec de la génération de la correction en 11 rubriques.',
  );
}

export async function generateAiFullCaseProposalApi(
  idToken: string,
  params: {
    academicYear: import('../types.ts').AcademicYear;
    specialtyNameFr: string;
    chapterNameFr: string;
    difficulty: import('../types.ts').DifficultyLevel;
    topicHint?: string;
  },
): Promise<{
  proposal: {
    titleFr: string;
    patientIdentityFr: string;
    patientProfileFr: string;
    chiefComplaintFr: string;
    historyFr: string;
    observationFr: string;
    antecedentsFr: string[];
    functionalSignsFr: string[];
    clinicalExamFr: string[];
    vitals: import('../types.ts').VitalSign[];
    labTitleFr: string;
    labRows: import('../types.ts').LabResultRow[];
    imagingSummaryFr: string[];
    questions: {
      id: string;
      order: number;
      promptFr: string;
      maxPoints: number;
      expectedAnswerFr: string;
      rubricKeywordsFr: string[];
      rubricCriteriaFr: string;
    }[];
    correction11: import('../types.ts').Correction11Sections;
    referencesFr: string[];
  };
  correctionStatus: 'ai_draft';
}> {
  return fetchJson(
    '/api/admin/generate-full-case',
    {
      method: 'POST',
      headers: authHeaders(idToken),
      body: JSON.stringify(params),
    },
    'Impossible de générer la proposition complète de cas clinique.',
  );
}

// ── SUPER_ADMIN ONLY: Founder portrait upload (Firebase Storage first, server fallback if bucket 404) ──

export async function uploadFounderPhotoWithFallback(
  idToken: string,
  file: File,
): Promise<{ url: string; storageProvider: 'firebase_storage' | 'server_disk'; warning?: string }> {
  try {
    const safeName = (file.name || 'founder.jpg').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-60);
    const storagePath = `founder/${Date.now()}_${safeName}`;
    const fileRef = storageRef(storage, storagePath);
    const task = uploadBytesResumable(fileRef, file, {
      contentType: file.type || 'image/jpeg',
    });
    await new Promise<void>((resolve, reject) => {
      task.on(
        'state_changed',
        undefined,
        (err) => reject(err),
        () => resolve(),
      );
    });
    const downloadUrl = await getDownloadURL(task.snapshot.ref);
    return { url: downloadUrl, storageProvider: 'firebase_storage' };
  } catch (storageErr) {
    const mapped = mapFirebaseStorageError(storageErr);
    if (!mapped.canFallbackToServer) {
      throw new Error(mapped.message);
    }
    const formData = new FormData();
    formData.append('photo', file, file.name || 'founder.jpg');
    const data = await fetchJson<{
      url: string;
      storageProvider: 'server_disk';
      warning?: string;
    }>(
      '/api/admin/founder-photo',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
        body: formData,
      },
      'Impossible d’importer la photo du fondateur.',
    );
    return data;
  }
}

