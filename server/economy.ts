import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  AdminUserSummary,
  CoinTransaction,
  EconomySnapshot,
  ExamResultSummary,
  LessonCompletion,
  MeritCertificate,
  ProgressionLevel,
  SemesterId,
  UserBadge,
  VideoPurchase,
  VideoResource,
} from '../src/types.ts';
import { SUPER_ADMIN_EMAIL } from './auth.ts';
import { INITIAL_SPECIALTIES, INITIAL_VIDEOS } from './data/curriculum.ts';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const ECONOMY_FILE = path.join(DATA_DIR, 'economy-store.json');
const VIDEOS_FILE = path.join(DATA_DIR, 'videos-store.json');
export const UPLOAD_VIDEOS_DIR = path.resolve(process.cwd(), 'server', 'uploads', 'videos');
export const UPLOAD_COVERS_DIR = path.resolve(process.cwd(), 'server', 'uploads', 'covers');
export const UPLOAD_FOUNDER_DIR = path.resolve(process.cwd(), 'server', 'uploads', 'founder');

const SUPER_ADMIN_INITIAL_GRANT = 1_000_000;
const COURSE_COMPLETION_BONUS = 1_000;
const SEMESTER_PASS_BONUS = 20_000;

interface UserEconomyState {
  uid: string;
  email: string;
  displayName?: string;
  coins: number;
  totalCoinsEarned: number;
  totalCoinsSpent: number;
  initialGrantClaimed: boolean;
  blueBadge: boolean;
  blueBadgeSource?: 'auto' | 'manual';
  blueBadgeGrantedBy?: string;
  blueBadgeUpdatedAt?: string;
  completedLessons: Record<string, LessonCompletion>;
  completedSpecialtyCourses: string[];
  badges: UserBadge[];
  purchasedVideos: Record<string, VideoPurchase>;
  transactions: CoinTransaction[];
  examHistory: ExamResultSummary[];
  certificates: MeritCertificate[];
  semesterBonusClaimed: string[];
  lastActiveAt: string;
}

interface EconomyStoreData {
  users: Record<string, UserEconomyState>;
  auditLog: CoinTransaction[];
  certificatesByCode: Record<string, MeritCertificate>;
  superAdminGrantIssuedOnce: boolean;
}

export interface StoredVideoRecord extends VideoResource {
  localFilename?: string;
  coverFilename?: string;
  storageProvider?: 'firebase_storage' | 'server_disk' | 'external';
  storagePath?: string;
  updatedAt?: string;
  uploadedBy?: string;
  hidden?: boolean;
}

function ensureDirs() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_VIDEOS_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_COVERS_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_FOUNDER_DIR, { recursive: true });
}

function loadEconomyStore(): EconomyStoreData {
  ensureDirs();
  if (!fs.existsSync(ECONOMY_FILE)) {
    return {
      users: {},
      auditLog: [],
      certificatesByCode: {},
      superAdminGrantIssuedOnce: false,
    };
  }
  try {
    const raw = fs.readFileSync(ECONOMY_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<EconomyStoreData>;
    return {
      users: parsed.users || {},
      auditLog: parsed.auditLog || [],
      certificatesByCode: parsed.certificatesByCode || {},
      superAdminGrantIssuedOnce: Boolean(parsed.superAdminGrantIssuedOnce),
    };
  } catch {
    return {
      users: {},
      auditLog: [],
      certificatesByCode: {},
      superAdminGrantIssuedOnce: false,
    };
  }
}

let economyState: EconomyStoreData = loadEconomyStore();

function saveEconomyStore() {
  ensureDirs();
  const tmp = `${ECONOMY_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(economyState, null, 2), 'utf8');
  fs.renameSync(tmp, ECONOMY_FILE);
}

function loadVideosStore(): StoredVideoRecord[] {
  ensureDirs();
  if (!fs.existsSync(VIDEOS_FILE)) return [];
  try {
    const raw = fs.readFileSync(VIDEOS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoredVideoRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let customVideos: StoredVideoRecord[] = loadVideosStore();

function saveVideosStore() {
  ensureDirs();
  const tmp = `${VIDEOS_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(customVideos, null, 2), 'utf8');
  fs.renameSync(tmp, VIDEOS_FILE);
}

export function computeProgressionLevel(
  difficulty: 'debutant' | 'intermediaire' | 'avance',
  indexInSpecialty: number,
  totalInSpecialty: number,
): ProgressionLevel {
  if (totalInSpecialty <= 2) {
    return difficulty === 'debutant' ? 1 : difficulty === 'intermediaire' ? 2 : 3;
  }
  const ratio = indexInSpecialty / Math.max(1, totalInSpecialty - 1);
  if (difficulty === 'debutant') {
    return ratio < 0.65 ? 1 : 2;
  }
  if (difficulty === 'intermediaire') {
    return ratio < 0.5 ? 2 : 3;
  }
  return ratio < 0.35 ? 3 : 4;
}

export function getLessonRewardCoins(specialtyId: string, chapterId: string): number {
  const sp = INITIAL_SPECIALTIES.find((s) => s.id === specialtyId);
  if (sp) {
    for (let pIdx = 0; pIdx < sp.parts.length; pIdx++) {
      const part = sp.parts[pIdx];
      const cIdx = part.chapters.findIndex((c) => c.id === chapterId);
      if (cIdx !== -1) {
        if (pIdx >= 1) return 100;
        if (part.chapters.length > 4 && cIdx >= 3) return 85;
        return 60;
      }
    }
  }
  return 75;
}

function getAllSpecialtyChapters(specialtyId: string): { id: string; nameFr: string }[] {
  const sp = INITIAL_SPECIALTIES.find((s) => s.id === specialtyId);
  if (!sp) return [];
  const out: { id: string; nameFr: string }[] = [];
  for (const p of sp.parts) {
    for (const c of p.chapters) {
      out.push({ id: c.id, nameFr: c.nameFr });
    }
  }
  return out;
}

export function isProtectedOwnerEmail(email: string): boolean {
  return email.trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
}

export function ensureUserEconomy(
  uid: string,
  email: string,
  emailVerified: boolean,
  displayName?: string,
): UserEconomyState {
  const normalizedEmail = email.trim().toLowerCase();
  const isOwner = emailVerified && isProtectedOwnerEmail(normalizedEmail);
  const now = new Date().toISOString();

  let state = economyState.users[uid];
  let dirty = false;

  if (!state) {
    state = {
      uid,
      email: normalizedEmail,
      displayName: displayName || undefined,
      coins: 0,
      totalCoinsEarned: 0,
      totalCoinsSpent: 0,
      initialGrantClaimed: false,
      blueBadge: isOwner,
      blueBadgeSource: isOwner ? 'auto' : undefined,
      blueBadgeUpdatedAt: isOwner ? now : undefined,
      completedLessons: {},
      completedSpecialtyCourses: [],
      badges: [],
      purchasedVideos: {},
      transactions: [],
      examHistory: [],
      certificates: [],
      semesterBonusClaimed: [],
      lastActiveAt: now,
    };
    economyState.users[uid] = state;
    dirty = true;
  } else {
    state.email = normalizedEmail || state.email;
    if (displayName) state.displayName = displayName;
    state.lastActiveAt = now;
    if (isOwner && (!state.blueBadge || state.blueBadgeSource !== 'auto')) {
      state.blueBadge = true;
      state.blueBadgeSource = 'auto';
      state.blueBadgeUpdatedAt = now;
      dirty = true;
    }
  }

  // Strictly one-time 1,000,000 coin grant for SUPER_ADMIN principal account
  if (isOwner && !state.initialGrantClaimed && !economyState.superAdminGrantIssuedOnce) {
    const txId = `initial_superadmin_grant_${uid}`;
    const alreadyExists = state.transactions.some((t) => t.id === txId);
    if (!alreadyExists) {
      state.coins += SUPER_ADMIN_INITIAL_GRANT;
      state.totalCoinsEarned += SUPER_ADMIN_INITIAL_GRANT;
      state.initialGrantClaimed = true;
      economyState.superAdminGrantIssuedOnce = true;
      const tx: CoinTransaction = {
        id: txId,
        uid,
        type: 'initial_admin_grant',
        amount: SUPER_ADMIN_INITIAL_GRANT,
        balanceAfter: state.coins,
        reason: 'Crédit initial unique du compte administrateur principal DR BALO MÉDECINE',
        createdAt: now,
      };
      state.transactions.unshift(tx);
      economyState.auditLog.unshift(tx);
      dirty = true;
    }
  }

  if (dirty) saveEconomyStore();
  return state;
}

export function getEconomySnapshot(
  uid: string,
  email: string,
  emailVerified: boolean,
  displayName?: string,
): EconomySnapshot {
  const s = ensureUserEconomy(uid, email, emailVerified, displayName);
  return {
    uid: s.uid,
    email: s.email,
    coins: s.coins,
    totalCoinsEarned: s.totalCoinsEarned,
    totalCoinsSpent: s.totalCoinsSpent,
    initialGrantClaimed: s.initialGrantClaimed,
    blueBadge: s.blueBadge,
    blueBadgeSource: s.blueBadgeSource,
    completedLessons: Object.values(s.completedLessons).sort((a, b) =>
      b.completedAt.localeCompare(a.completedAt),
    ),
    completedSpecialtyCourses: [...s.completedSpecialtyCourses],
    badges: [...s.badges].sort((a, b) => b.earnedAt.localeCompare(a.earnedAt)),
    purchasedVideos: Object.values(s.purchasedVideos).sort((a, b) =>
      b.purchasedAt.localeCompare(a.purchasedAt),
    ),
    transactions: s.transactions.slice(0, 120),
    examHistory: s.examHistory.slice(0, 60),
    certificates: [...s.certificates].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt)),
  };
}

export function validateLessonCompletion(
  uid: string,
  email: string,
  emailVerified: boolean,
  specialtyId: string,
  lessonId: string,
  lessonTitleFr: string,
): {
  alreadyValidated: boolean;
  coinsAwarded: number;
  courseBonusAwarded: number;
  courseBadgeAwarded: UserBadge | null;
  snapshot: EconomySnapshot;
} {
  const state = ensureUserEconomy(uid, email, emailVerified);
  if (state.completedLessons[lessonId]) {
    return {
      alreadyValidated: true,
      coinsAwarded: 0,
      courseBonusAwarded: 0,
      courseBadgeAwarded: null,
      snapshot: getEconomySnapshot(uid, email, emailVerified),
    };
  }

  const now = new Date().toISOString();
  const reward = getLessonRewardCoins(specialtyId, lessonId);
  state.completedLessons[lessonId] = {
    lessonId,
    specialtyId,
    titleFr: lessonTitleFr.slice(0, 200),
    coinsAwarded: reward,
    completedAt: now,
  };
  state.coins += reward;
  state.totalCoinsEarned += reward;

  const lessonTx: CoinTransaction = {
    id: `lesson_${uid}_${lessonId}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
    uid,
    type: 'lesson_reward',
    amount: reward,
    balanceAfter: state.coins,
    reason: `Leçon validée : ${lessonTitleFr.slice(0, 120)}`,
    meta: { specialtyId, lessonId },
    createdAt: now,
  };
  state.transactions.unshift(lessonTx);

  // Check if complete specialty course is now validated -> Honor Badge + 1,000 coins ONCE
  let courseBonusAwarded = 0;
  let courseBadgeAwarded: UserBadge | null = null;
  const chapters = getAllSpecialtyChapters(specialtyId);
  const sp = INITIAL_SPECIALTIES.find((s) => s.id === specialtyId);
  if (
    chapters.length > 0 &&
    !state.completedSpecialtyCourses.includes(specialtyId) &&
    chapters.every((ch) => Boolean(state.completedLessons[ch.id]))
  ) {
    state.completedSpecialtyCourses.push(specialtyId);
    courseBonusAwarded = COURSE_COMPLETION_BONUS;
    state.coins += COURSE_COMPLETION_BONUS;
    state.totalCoinsEarned += COURSE_COMPLETION_BONUS;

    courseBadgeAwarded = {
      id: `badge_course_${specialtyId}`,
      code: `HONNEUR-${specialtyId.toUpperCase().slice(0, 8)}`,
      titleFr: `Badge d’honneur — ${sp?.nameFr || specialtyId}`,
      descriptionFr: `Toutes les leçons obligatoires de ${sp?.nameFr || specialtyId} ont été validées.`,
      category: 'course',
      specialtyId,
      earnedAt: now,
    };
    state.badges.unshift(courseBadgeAwarded);

    const bonusTx: CoinTransaction = {
      id: `course_complete_${uid}_${specialtyId}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
      uid,
      type: 'course_completion_bonus',
      amount: COURSE_COMPLETION_BONUS,
      balanceAfter: state.coins,
      reason: `Fin complète du cours : ${sp?.nameFr || specialtyId} (+ badge d’honneur)`,
      meta: { specialtyId },
      createdAt: now,
    };
    state.transactions.unshift(bonusTx);
  }

  saveEconomyStore();
  return {
    alreadyValidated: false,
    coinsAwarded: reward,
    courseBonusAwarded,
    courseBadgeAwarded,
    snapshot: getEconomySnapshot(uid, email, emailVerified),
  };
}

// ── Videos Catalog & Purchases ──

export function getAllVideosMerged(includeCorrectionOnly = false): StoredVideoRecord[] {
  const customMap = new Map<string, StoredVideoRecord>();
  for (const v of customVideos) customMap.set(v.id, v);

  const merged: StoredVideoRecord[] = [];
  for (const base of INITIAL_VIDEOS) {
    const ov = customMap.get(base.id);
    if (ov) {
      customMap.delete(base.id);
      if (!ov.hidden && (includeCorrectionOnly || !ov.isCorrectionOnly)) {
        merged.push(ov);
      }
    } else if (includeCorrectionOnly || !base.isCorrectionOnly) {
      merged.push({
        ...base,
        isPaid: false,
        priceCoins: 0,
        downloadable: false,
        isUploaded: false,
      });
    }
  }
  for (const extra of customMap.values()) {
    if (!extra.hidden && (includeCorrectionOnly || !extra.isCorrectionOnly)) {
      merged.push(extra);
    }
  }
  return merged;
}

export function findVideoById(videoId: string): StoredVideoRecord | undefined {
  return getAllVideosMerged(true).find((v) => v.id === videoId);
}

export function toPublicVideo(v: StoredVideoRecord): VideoResource {
  const isFirebaseStored = v.storageProvider === 'firebase_storage' || Boolean(v.storagePath);
  const isServerStored = Boolean(v.localFilename);
  const isUploaded = isFirebaseStored || isServerStored || Boolean(v.isUploaded);
  const isPaid = Boolean(v.isPaid && Number(v.priceCoins || 0) > 0);
  const provider: 'firebase_storage' | 'server_disk' | 'external' = isFirebaseStored
    ? 'firebase_storage'
    : isServerStored
      ? 'server_disk'
      : 'external';

  // Hide direct URLs for paid videos in public catalog responses; served only via /api/videos/:id/access-token
  const publicEmbed = isPaid && isFirebaseStored ? '' : v.embedUrl || '';
  const publicWatch = isPaid && isFirebaseStored ? '' : v.watchUrl || '';

  return {
    id: v.id,
    titleFr: v.titleFr,
    titleEn: v.titleEn || v.titleFr,
    descriptionFr: v.descriptionFr,
    descriptionEn: v.descriptionEn || v.descriptionFr,
    specialtyId: v.specialtyId,
    chapterId: v.chapterId,
    caseId: v.caseId,
    duration: v.duration || '—',
    source: v.source || (isUploaded ? 'Vidéo DR BALO MÉDECINE' : 'Ressource pédagogique'),
    embedUrl: publicEmbed,
    watchUrl: publicWatch,
    isCorrectionOnly: Boolean(v.isCorrectionOnly),
    relatedResourcesFr: v.relatedResourcesFr,
    priceCoins: Math.max(0, Number(v.priceCoins || 0)),
    isPaid,
    prerequisiteLessonIds: Array.isArray(v.prerequisiteLessonIds) ? v.prerequisiteLessonIds : [],
    thumbnailUrl: v.coverFilename ? `/api/videos/cover/${encodeURIComponent(v.id)}` : v.thumbnailUrl,
    downloadable: Boolean(v.downloadable),
    isUploaded,
    mimeType: v.mimeType,
    fileSize: v.fileSize,
    streamUrl: isUploaded ? `/api/videos/stream/${encodeURIComponent(v.id)}` : undefined,
    downloadUrl: isUploaded && v.downloadable ? `/api/videos/download/${encodeURIComponent(v.id)}` : undefined,
    storageProvider: provider,
    storagePath: v.storagePath,
    createdAt: v.createdAt || v.updatedAt,
  };
}

export function upsertStoredVideo(record: StoredVideoRecord): StoredVideoRecord {
  const idx = customVideos.findIndex((v) => v.id === record.id);
  const now = new Date().toISOString();
  const next: StoredVideoRecord = { ...record, updatedAt: now };
  if (idx >= 0) {
    customVideos[idx] = { ...customVideos[idx], ...next };
  } else {
    customVideos.unshift(next);
  }
  saveVideosStore();
  return idx >= 0 ? customVideos[idx] : next;
}

export function deleteStoredVideo(videoId: string): boolean {
  const idx = customVideos.findIndex((v) => v.id === videoId);
  if (idx >= 0) {
    const existing = customVideos[idx];
    if (existing.localFilename) {
      const f = path.join(UPLOAD_VIDEOS_DIR, path.basename(existing.localFilename));
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
    if (existing.coverFilename) {
      const c = path.join(UPLOAD_COVERS_DIR, path.basename(existing.coverFilename));
      if (fs.existsSync(c)) fs.unlinkSync(c);
    }
    const isInitial = INITIAL_VIDEOS.some((v) => v.id === videoId);
    if (isInitial) {
      customVideos[idx] = { ...existing, hidden: true, localFilename: undefined, coverFilename: undefined };
    } else {
      customVideos.splice(idx, 1);
    }
    saveVideosStore();
    return true;
  }
  const initial = INITIAL_VIDEOS.find((v) => v.id === videoId);
  if (initial) {
    customVideos.push({ ...initial, hidden: true });
    saveVideosStore();
    return true;
  }
  return false;
}

export function userCanWatchVideo(
  uid: string | null,
  email: string | null,
  emailVerified: boolean,
  isAdmin: boolean,
  video: StoredVideoRecord,
): { allowed: boolean; reason?: string } {
  if (isAdmin) return { allowed: true };
  if (!video.isPaid || !video.priceCoins || video.priceCoins <= 0) {
    return { allowed: true };
  }
  if (!uid || !email) {
    return { allowed: false, reason: 'Connectez-vous pour acheter ou lire cette vidéo.' };
  }
  const state = ensureUserEconomy(uid, email, emailVerified);
  if (state.purchasedVideos[video.id]) {
    return { allowed: true };
  }
  return { allowed: false, reason: 'Cette vidéo payante n’a pas encore été achetée.' };
}

export function purchaseVideoWithCoins(
  uid: string,
  email: string,
  emailVerified: boolean,
  videoId: string,
): {
  alreadyOwned: boolean;
  charged: number;
  snapshot: EconomySnapshot;
} {
  const video = findVideoById(videoId);
  if (!video || video.hidden) {
    throw new Error('VIDEO_NOT_FOUND');
  }
  const state = ensureUserEconomy(uid, email, emailVerified);

  // Never double-charge an already purchased video
  if (state.purchasedVideos[video.id]) {
    return {
      alreadyOwned: true,
      charged: 0,
      snapshot: getEconomySnapshot(uid, email, emailVerified),
    };
  }

  const price = Math.max(0, Number(video.priceCoins || 0));
  if (!video.isPaid || price === 0) {
    const now = new Date().toISOString();
    state.purchasedVideos[video.id] = {
      videoId: video.id,
      titleFr: video.titleFr,
      pricePaid: 0,
      purchasedAt: now,
    };
    saveEconomyStore();
    return {
      alreadyOwned: false,
      charged: 0,
      snapshot: getEconomySnapshot(uid, email, emailVerified),
    };
  }

  // Server-side prerequisite lesson verification
  const prereqs = Array.isArray(video.prerequisiteLessonIds) ? video.prerequisiteLessonIds : [];
  const missing = prereqs.filter((lid) => !state.completedLessons[lid]);
  if (missing.length > 0) {
    const err = new Error('PREREQUISITES_MISSING') as Error & { missingLessonIds?: string[] };
    err.missingLessonIds = missing;
    throw err;
  }

  // Verify sufficient balance
  if (state.coins < price) {
    const err = new Error('INSUFFICIENT_BALANCE') as Error & { missingCoins?: number; balance?: number; price?: number };
    err.missingCoins = price - state.coins;
    err.balance = state.coins;
    err.price = price;
    throw err;
  }

  const now = new Date().toISOString();
  state.coins -= price;
  state.totalCoinsSpent += price;
  state.purchasedVideos[video.id] = {
    videoId: video.id,
    titleFr: video.titleFr,
    pricePaid: price,
    purchasedAt: now,
  };

  const tx: CoinTransaction = {
    id: `vid_buy_${uid}_${video.id}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
    uid,
    type: 'video_purchase',
    amount: -price,
    balanceAfter: state.coins,
    reason: `Achat vidéo permanent : ${video.titleFr.slice(0, 120)}`,
    meta: { videoId: video.id },
    createdAt: now,
  };
  state.transactions.unshift(tx);
  saveEconomyStore();

  return {
    alreadyOwned: false,
    charged: price,
    snapshot: getEconomySnapshot(uid, email, emailVerified),
  };
}

// ── Admin Rewards, Blue Badge & Audit Log ──

export function adminGrantCoins(
  targetUid: string,
  targetEmail: string,
  targetDisplayName: string | undefined,
  amount: number,
  reason: string,
  adminUid: string,
  adminEmail: string,
): { transaction: CoinTransaction; user: AdminUserSummary } {
  const cleanAmount = Math.round(Number(amount));
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0 || cleanAmount > 1_000_000) {
    throw new Error('INVALID_AMOUNT');
  }
  const cleanReason = reason.trim().slice(0, 240);
  if (cleanReason.length < 3) {
    throw new Error('REASON_REQUIRED');
  }

  const state = ensureUserEconomy(targetUid, targetEmail, false, targetDisplayName);
  const now = new Date().toISOString();
  state.coins += cleanAmount;
  state.totalCoinsEarned += cleanAmount;

  const tx: CoinTransaction = {
    id: `admin_grant_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    uid: targetUid,
    type: 'admin_grant',
    amount: cleanAmount,
    balanceAfter: state.coins,
    reason: cleanReason,
    grantedBy: adminUid,
    grantedByEmail: adminEmail,
    meta: { targetEmail: state.email },
    createdAt: now,
  };
  state.transactions.unshift(tx);
  economyState.auditLog.unshift(tx);
  saveEconomyStore();

  return {
    transaction: tx,
    user: toAdminUserSummary(state),
  };
}

export function adminSetBlueBadge(
  targetUid: string,
  targetEmail: string,
  targetDisplayName: string | undefined,
  granted: boolean,
  adminUid: string,
): AdminUserSummary {
  if (isProtectedOwnerEmail(targetEmail) && !granted) {
    throw new Error('CANNOT_REVOKE_OWNER_BADGE');
  }
  const state = ensureUserEconomy(targetUid, targetEmail, false, targetDisplayName);
  const now = new Date().toISOString();
  if (isProtectedOwnerEmail(state.email) && !granted) {
    throw new Error('CANNOT_REVOKE_OWNER_BADGE');
  }
  state.blueBadge = granted;
  state.blueBadgeSource = isProtectedOwnerEmail(state.email) ? 'auto' : 'manual';
  state.blueBadgeGrantedBy = adminUid;
  state.blueBadgeUpdatedAt = now;
  saveEconomyStore();
  return toAdminUserSummary(state);
}

function toAdminUserSummary(s: UserEconomyState): AdminUserSummary {
  return {
    uid: s.uid,
    email: s.email,
    displayName: s.displayName,
    coins: s.coins,
    totalCoinsEarned: s.totalCoinsEarned,
    totalCoinsSpent: s.totalCoinsSpent,
    blueBadge: s.blueBadge,
    blueBadgeSource: s.blueBadgeSource,
    lessonsCompletedCount: Object.keys(s.completedLessons).length,
    badgesCount: s.badges.length,
    purchasesCount: Object.keys(s.purchasedVideos).length,
    certificatesCount: s.certificates.length,
    lastActiveAt: s.lastActiveAt,
  };
}

export function listAdminEconomyUsers(): { users: AdminUserSummary[]; auditLog: CoinTransaction[] } {
  const users = Object.values(economyState.users)
    .map(toAdminUserSummary)
    .sort((a, b) => (b.lastActiveAt || '').localeCompare(a.lastActiveAt || ''));
  return {
    users,
    auditLog: economyState.auditLog.slice(0, 150),
  };
}

// ── Exams & Merit Certificates ──

export function recordExamResultAndMaybeAwardBadge(
  uid: string,
  email: string,
  emailVerified: boolean,
  result: ExamResultSummary,
): { badgeAwarded: UserBadge | null; snapshot: EconomySnapshot } {
  const state = ensureUserEconomy(uid, email, emailVerified);
  let badgeAwarded: UserBadge | null = null;
  const now = new Date().toISOString();

  if (result.kind === 'final' && result.passed) {
    const badgeId = `badge_final_exam_${result.specialtyId}`;
    if (!state.badges.some((b) => b.id === badgeId)) {
      badgeAwarded = {
        id: badgeId,
        code: `EXAM-${result.specialtyId.toUpperCase().slice(0, 8)}`,
        titleFr: `Examen final réussi — ${result.specialtyNameFr}`,
        descriptionFr: `Validation de l’examen final de ${result.specialtyNameFr} avec ${result.scoreOn20}/20.`,
        category: 'exam',
        specialtyId: result.specialtyId,
        earnedAt: now,
      };
      state.badges.unshift(badgeAwarded);
    }
  }

  state.examHistory.unshift({ ...result, badgeAwarded });
  saveEconomyStore();
  return { badgeAwarded, snapshot: getEconomySnapshot(uid, email, emailVerified) };
}

export function issueSemesterCertificateIfQualified(
  uid: string,
  email: string,
  emailVerified: boolean,
  studentName: string,
  semesterId: SemesterId,
  specialtyScores: { specialtyId: string; specialtyNameFr: string; scoreOn20: number }[],
): {
  qualified: boolean;
  averageOn20: number;
  certificate: MeritCertificate | null;
  bonusCoinsAwarded: number;
  badgeAwarded: UserBadge | null;
  snapshot: EconomySnapshot;
} {
  const state = ensureUserEconomy(uid, email, emailVerified, studentName);
  const avg =
    specialtyScores.length > 0
      ? Math.round(
          (specialtyScores.reduce((acc, s) => acc + s.scoreOn20, 0) / specialtyScores.length) * 100,
        ) / 100
      : 0;

  if (avg < 15 || specialtyScores.length < 4) {
    return {
      qualified: false,
      averageOn20: avg,
      certificate: null,
      bonusCoinsAwarded: 0,
      badgeAwarded: null,
      snapshot: getEconomySnapshot(uid, email, emailVerified, studentName),
    };
  }

  const now = new Date().toISOString();
  const mention: MeritCertificate['mention'] =
    avg >= 18 ? 'Excellent' : avg >= 16.5 ? 'Très Bien' : 'Bien';

  const existingCert = state.certificates.find(
    (c) => c.semesterId === semesterId && Math.abs(c.scoreOn20 - avg) < 0.05,
  );
  let cert: MeritCertificate;
  if (existingCert) {
    cert = existingCert;
  } else {
    const year = new Date().getFullYear();
    const randomCode = crypto.randomBytes(4).toString('hex').toUpperCase();
    const verificationCode = `BALO-${semesterId}-${year}-${randomCode}`;
    cert = {
      id: `cert_${semesterId}_${Date.now()}_${randomCode}`,
      verificationCode,
      uid,
      studentName: studentName.trim().slice(0, 120) || email.split('@')[0],
      semesterId,
      scoreOn20: avg,
      mention,
      specialtyScores,
      issuedAt: now,
    };
    state.certificates.unshift(cert);
    economyState.certificatesByCode[verificationCode] = cert;
  }

  let bonusCoinsAwarded = 0;
  let badgeAwarded: UserBadge | null = null;
  if (!state.semesterBonusClaimed.includes(semesterId)) {
    state.semesterBonusClaimed.push(semesterId);
    bonusCoinsAwarded = SEMESTER_PASS_BONUS;
    state.coins += SEMESTER_PASS_BONUS;
    state.totalCoinsEarned += SEMESTER_PASS_BONUS;

    badgeAwarded = {
      id: `badge_semester_${semesterId}`,
      code: `MERITE-${semesterId}`,
      titleFr: `Badge d’excellence — Semestre ${semesterId === 'S1' ? '1' : '2'}`,
      descriptionFr: `Examen blanc semestriel ${semesterId} réussi avec la mention ${mention} (${avg}/20).`,
      category: 'semester',
      semesterId,
      earnedAt: now,
    };
    state.badges.unshift(badgeAwarded);

    const tx: CoinTransaction = {
      id: `sem_bonus_${uid}_${semesterId}`,
      uid,
      type: 'semester_exam_bonus',
      amount: SEMESTER_PASS_BONUS,
      balanceAfter: state.coins,
      reason: `Réussite examen blanc ${semesterId} (${avg}/20 — mention ${mention})`,
      meta: { semesterId, scoreOn20: avg },
      createdAt: now,
    };
    state.transactions.unshift(tx);
  }

  saveEconomyStore();
  return {
    qualified: true,
    averageOn20: avg,
    certificate: cert,
    bonusCoinsAwarded,
    badgeAwarded,
    snapshot: getEconomySnapshot(uid, email, emailVerified, studentName),
  };
}

export function findCertificateById(certId: string): MeritCertificate | undefined {
  for (const u of Object.values(economyState.users)) {
    const found = u.certificates.find((c) => c.id === certId);
    if (found) return found;
  }
  return undefined;
}

export function verifyCertificateByCode(code: string): MeritCertificate | undefined {
  return economyState.certificatesByCode[code.trim().toUpperCase()];
}

// ── Short-lived HMAC token for mobile <video src="..."> streaming ──

const VIDEO_STREAM_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export function signStreamAccessToken(uid: string, email: string, emailVerified: boolean, isAdmin: boolean, videoId: string): string {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const payload = Buffer.from(JSON.stringify({ uid, email, emailVerified, isAdmin, videoId, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', VIDEO_STREAM_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyStreamAccessToken(token: string): {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
  videoId: string;
} | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', VIDEO_STREAM_SECRET).update(payload).digest('base64url');
  try {
    if (sig.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      uid: string;
      email: string;
      emailVerified: boolean;
      isAdmin: boolean;
      videoId: string;
      exp: number;
    };
    if (!data.exp || data.exp < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

export function debitEsmeraldaSessionCoins(params: {
  uid: string;
  email: string;
  emailVerified: boolean;
  isSuperAdmin: boolean;
  costCoins: number;
  sessionId: string;
}): { debited: number; snapshot: EconomySnapshot } {
  const { uid, email, emailVerified, isSuperAdmin, costCoins, sessionId } = params;
  const state = ensureUserEconomy(uid, email, emailVerified);

  if (isSuperAdmin) {
    return {
      debited: 0,
      snapshot: getEconomySnapshot(uid, email, emailVerified),
    };
  }

  if (state.coins < costCoins) {
    const err = new Error(
      `Solde insuffisant (${state.coins} pièces disponibles). Il faut ${costCoins} pièces pour ouvrir une session Esmeralda.`,
    ) as Error & { code?: string };
    err.code = 'INSUFFICIENT_COINS';
    throw err;
  }

  const now = new Date().toISOString();
  state.coins -= costCoins;
  state.totalCoinsSpent += costCoins;
  state.lastActiveAt = now;

  const tx: CoinTransaction = {
    id: `esm_tx_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    uid,
    type: 'esmeralda_session',
    amount: -costCoins,
    balanceAfter: state.coins,
    reason: 'Ouverture d’une session assistante médicale Esmeralda',
    meta: { sessionId, costCoins },
    createdAt: now,
  };
  state.transactions.unshift(tx);
  economyState.auditLog.unshift(tx);
  if (economyState.auditLog.length > 1000) economyState.auditLog.length = 1000;
  saveEconomyStore();

  return {
    debited: costCoins,
    snapshot: getEconomySnapshot(uid, email, emailVerified),
  };
}

export function grantTestEconomyCoinsForUid(uid: string, email: string, amount: number) {
  if (!uid.startsWith('test_esm_')) return;
  const state = ensureUserEconomy(uid, email, true);
  state.coins = amount;
  state.totalCoinsEarned = Math.max(state.totalCoinsEarned, amount);
  saveEconomyStore();
}

export function purgeTestEconomyUser(uid: string) {
  if (!uid.startsWith('test_esm_')) return;
  delete economyState.users[uid];
  economyState.auditLog = economyState.auditLog.filter((t) => t.uid !== uid);
  saveEconomyStore();
}

