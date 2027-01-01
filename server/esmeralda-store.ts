import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  EsmeraldaMessage,
  EsmeraldaReference,
  EsmeraldaSession,
  EsmeraldaVisual,
} from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const ESMERALDA_FILE = path.join(DATA_DIR, 'esmeralda-store.json');
const CLOSE_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export const ESMERALDA_SESSION_COST = 100;

interface StoredEsmeraldaData {
  sessions: Record<string, EsmeraldaSession>;
  idempotencyMap: Record<string, string>; // idempotencyKey -> sessionId
}

function ensureDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadStore(): StoredEsmeraldaData {
  ensureDir();
  if (!fs.existsSync(ESMERALDA_FILE)) {
    return { sessions: {}, idempotencyMap: {} };
  }
  try {
    const raw = fs.readFileSync(ESMERALDA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoredEsmeraldaData>;
    return {
      sessions: parsed.sessions || {},
      idempotencyMap: parsed.idempotencyMap || {},
    };
  } catch {
    return { sessions: {}, idempotencyMap: {} };
  }
}

let store: StoredEsmeraldaData = loadStore();

function saveStore() {
  ensureDir();
  const tmp = `${ESMERALDA_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmp, ESMERALDA_FILE);
}

export function signEsmeraldaCloseToken(sessionId: string, uid: string): string {
  const payload = Buffer.from(JSON.stringify({ sessionId, uid })).toString('base64url');
  const sig = crypto.createHmac('sha256', CLOSE_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyEsmeraldaCloseToken(
  token: string,
  expectedSessionId: string,
): { sessionId: string; uid: string } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', CLOSE_SECRET).update(payload).digest('base64url');
  try {
    if (sig.length !== expectedSig.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sessionId: string;
      uid: string;
    };
    if (decoded.sessionId !== expectedSessionId) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function findSessionByIdempotencyKey(uid: string, idempotencyKey: string): EsmeraldaSession | null {
  if (!idempotencyKey) return null;
  const key = `${uid}::${idempotencyKey}`;
  const existingId = store.idempotencyMap[key];
  if (!existingId) return null;
  const sess = store.sessions[existingId];
  return sess && sess.uid === uid ? sess : null;
}

export function closeAnyOpenSessionsForUser(
  uid: string,
  reason: 'manual' | 'auto_disconnect' | 'replaced',
): number {
  const now = new Date().toISOString();
  let closedCount = 0;
  for (const sess of Object.values(store.sessions)) {
    if (sess.uid === uid && sess.status === 'open') {
      sess.status = 'closed';
      sess.closedAt = now;
      sess.closedReason = reason;
      closedCount += 1;
    }
  }
  if (closedCount > 0) saveStore();
  return closedCount;
}

export function createEsmeraldaSessionRecord(params: {
  uid: string;
  costCoins: number;
  isFreeAdmin: boolean;
  idempotencyKey?: string;
}): { session: EsmeraldaSession; closeToken: string } {
  // Always auto-close any stale open sessions for this user (prevents reuse across tabs/refreshes)
  closeAnyOpenSessionsForUser(params.uid, 'replaced');

  const now = new Date().toISOString();
  const id = `esm_${Date.now()}_${crypto.randomBytes(5).toString('hex')}`;
  const existingCount = Object.values(store.sessions).filter((s) => s.uid === params.uid).length;
  const session: EsmeraldaSession = {
    id,
    uid: params.uid,
    sessionNumber: existingCount + 1,
    status: 'open',
    costCoins: params.costCoins,
    isFreeAdmin: params.isFreeAdmin,
    openedAt: now,
    messageCount: 0,
    messages: [],
  };

  store.sessions[id] = session;
  if (params.idempotencyKey) {
    store.idempotencyMap[`${params.uid}::${params.idempotencyKey}`] = id;
    // Bound idempotency map size
    const keys = Object.keys(store.idempotencyMap);
    if (keys.length > 5000) {
      delete store.idempotencyMap[keys[0]];
    }
  }
  saveStore();

  return {
    session,
    closeToken: signEsmeraldaCloseToken(id, params.uid),
  };
}

export function getEsmeraldaSession(sessionId: string): EsmeraldaSession | null {
  return store.sessions[sessionId] || null;
}

export function appendEsmeraldaMessage(
  sessionId: string,
  uid: string,
  role: 'user' | 'assistant',
  content: string,
  extras?: {
    references?: EsmeraldaReference[];
    referencesNotice?: string;
    visuals?: EsmeraldaVisual[];
  },
): EsmeraldaMessage {
  const sess = store.sessions[sessionId];
  if (!sess) throw new Error('SESSION_NOT_FOUND');
  if (sess.uid !== uid) throw new Error('SESSION_FORBIDDEN');
  if (sess.status !== 'open') throw new Error('SESSION_CLOSED');

  const msg: EsmeraldaMessage = {
    id: `msg_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    role,
    content: content.slice(0, 16000),
    createdAt: new Date().toISOString(),
    ...(extras?.references && extras.references.length > 0 ? { references: extras.references } : {}),
    ...(extras?.referencesNotice ? { referencesNotice: extras.referencesNotice } : {}),
    ...(extras?.visuals && extras.visuals.length > 0 ? { visuals: extras.visuals } : {}),
  };
  if (role === 'user' && !sess.title) {
    sess.title = content.trim().replace(/\s+/g, ' ').slice(0, 90);
  }
  sess.messages.push(msg);
  sess.messageCount = sess.messages.length;
  saveStore();
  return msg;
}

export function closeEsmeraldaSession(
  sessionId: string,
  uid: string,
  reason: 'manual' | 'auto_disconnect' | 'replaced',
): EsmeraldaSession {
  const sess = store.sessions[sessionId];
  if (!sess) throw new Error('SESSION_NOT_FOUND');
  if (sess.uid !== uid) throw new Error('SESSION_FORBIDDEN');
  if (sess.status === 'open') {
    sess.status = 'closed';
    sess.closedAt = new Date().toISOString();
    sess.closedReason = reason;
    saveStore();
  }
  return sess;
}

export function listUserEsmeraldaHistory(uid: string): Omit<EsmeraldaSession, 'messages'>[] {
  return Object.values(store.sessions)
    .filter((s) => s.uid === uid)
    .sort((a, b) => b.openedAt.localeCompare(a.openedAt))
    .slice(0, 40)
    .map(({ messages: _messages, ...rest }) => rest);
}

/**
 * Utility used strictly by isolated unit tests to remove temporary test sessions.
 */
export function purgeTestEsmeraldaSessionsForUid(uid: string) {
  if (!uid.startsWith('test_esm_')) return;
  for (const [id, sess] of Object.entries(store.sessions)) {
    if (sess.uid === uid) delete store.sessions[id];
  }
  for (const key of Object.keys(store.idempotencyMap)) {
    if (key.startsWith(`${uid}::`)) delete store.idempotencyMap[key];
  }
  saveStore();
}
