import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { NextFunction, Request, Response } from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const SUPER_ADMIN_EMAIL = 'coriapayafrica@gmail.com';
export const SECONDARY_ADMIN_EMAILS = ['natureincha@gmail.com'];
const CERTS_URL = 'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

export type ServerAdminRole = 'SUPER_ADMIN' | 'admin' | 'editor';

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isSuperAdmin: boolean;
  role: ServerAdminRole;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      adminUser?: VerifiedFirebaseUser;
      authUser?: {
        uid: string;
        email: string;
        emailVerified: boolean;
        isSuperAdmin: boolean;
        isAdmin: boolean;
        isEditor: boolean;
      };
    }
  }
}

let cachedProjectId: string | null = null;
function getFirebaseProjectId(): string {
  if (cachedProjectId) return cachedProjectId;
  if (process.env.FIREBASE_PROJECT_ID) {
    cachedProjectId = process.env.FIREBASE_PROJECT_ID;
    return cachedProjectId;
  }
  try {
    const configPath = path.resolve(__dirname, '..', 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as { projectId?: string };
    if (parsed.projectId) {
      cachedProjectId = parsed.projectId;
      return cachedProjectId;
    }
  } catch {
    // Fallback below
  }
  return '';
}

let certCache: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (certCache && Date.now() < certCache.expiresAt) {
    return certCache.certs;
  }
  const res = await fetch(CERTS_URL);
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase public signing certificates.');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600_000;
  const certs = (await res.json()) as Record<string, string>;
  certCache = { certs, expiresAt: Date.now() + Math.min(ttlMs, 6 * 3600_000) };
  return certs;
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

function getExtraAdminEmails(): Set<string> {
  const raw = process.env.ADMIN_EMAILS || '';
  const set = new Set<string>(SECONDARY_ADMIN_EMAILS.map((e) => e.toLowerCase()));
  for (const item of raw.split(',')) {
    const trimmed = item.trim().toLowerCase();
    if (trimmed) set.add(trimmed);
  }
  return set;
}

function getExtraAdminUids(): Set<string> {
  const raw = process.env.ADMIN_UIDS || '';
  const set = new Set<string>();
  for (const item of raw.split(',')) {
    const trimmed = item.trim();
    if (trimmed) set.add(trimmed);
  }
  return set;
}

function getPinnedSuperAdminUid(): string {
  return (process.env.SUPER_ADMIN_UID || '').trim();
}

export async function verifyFirebaseIdToken(token: string): Promise<{
  uid: string;
  email: string;
  emailVerified: boolean;
  customRole?: string;
} | null> {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: {
    iss?: string;
    aud?: string;
    exp?: number;
    iat?: number;
    sub?: string;
    user_id?: string;
    email?: string;
    email_verified?: boolean;
    role?: string;
  };

  try {
    header = JSON.parse(decodeBase64Url(headerB64).toString('utf8'));
    payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8'));
  } catch {
    return null;
  }

  if (header.alg !== 'RS256' || !header.kid) return null;

  const projectId = getFirebaseProjectId();
  if (!projectId) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== projectId) return null;
  if (payload.iss !== `https://securetoken.google.com/${projectId}`) return null;
  if (!payload.exp || payload.exp <= nowSec) return null;
  if (!payload.iat || payload.iat > nowSec + 300) return null;
  const uid = payload.sub || payload.user_id || '';
  if (!uid) return null;

  const certs = await getGooglePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) return null;

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = decodeBase64Url(sigB64);
  if (!verifier.verify(certPem, signature)) return null;

  return {
    uid,
    email: String(payload.email || '').toLowerCase(),
    emailVerified: Boolean(payload.email_verified),
    customRole: typeof payload.role === 'string' ? payload.role : undefined,
  };
}

// Lightweight in-memory rate limiter for admin endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function adminRateLimit(maxRequests = 40, windowMs = 60_000) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    bucket.count += 1;
    if (bucket.count > maxRequests) {
      res.status(429).json({ error: 'Trop de tentatives. Veuillez patienter avant de réessayer.' });
      return;
    }
    next();
  };
}

function resolveVerifiedRole(verified: {
  uid: string;
  email: string;
  emailVerified: boolean;
  customRole?: string;
}): { isSuperAdmin: boolean; role: ServerAdminRole } | null {
  const pinnedSuperUid = getPinnedSuperAdminUid();
  const matchesSuperEmail =
    verified.emailVerified && verified.email === SUPER_ADMIN_EMAIL.toLowerCase();
  const matchesSuperClaim =
    verified.emailVerified && verified.customRole === 'SUPER_ADMIN';
  const matchesPinnedUid = Boolean(pinnedSuperUid && verified.uid === pinnedSuperUid);

  if (matchesSuperEmail || matchesSuperClaim || matchesPinnedUid) {
    return { isSuperAdmin: true, role: 'SUPER_ADMIN' };
  }

  const allowedEmails = getExtraAdminEmails();
  const allowedUids = getExtraAdminUids();
  const isAdminClaim = verified.emailVerified && verified.customRole === 'admin';
  const isAllowedEmail = verified.emailVerified && allowedEmails.has(verified.email);
  const isAllowedUid = allowedUids.has(verified.uid);

  if (isAdminClaim || isAllowedEmail || isAllowedUid) {
    return { isSuperAdmin: false, role: 'admin' };
  }

  if (verified.emailVerified && verified.customRole === 'editor') {
    return { isSuperAdmin: false, role: 'editor' };
  }

  return null;
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentification administrateur requise.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Jeton d’authentification manquant.' });
    return;
  }

  try {
    const verified = await verifyFirebaseIdToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Session expirée ou jeton invalide.' });
      return;
    }

    if (!verified.emailVerified && !getExtraAdminUids().has(verified.uid) && verified.uid !== getPinnedSuperAdminUid()) {
      res.status(403).json({
        error: 'Adresse e-mail non vérifiée. Cliquez sur le lien de vérification reçu par e-mail ou utilisez « Continuer avec Google ».',
      });
      return;
    }

    const resolved = resolveVerifiedRole(verified);
    if (!resolved) {
      res.status(403).json({
        error: 'Accès refusé : ce compte ne dispose pas des droits administrateur vérifiés.',
      });
      return;
    }

    req.adminUser = {
      uid: verified.uid,
      email: verified.email,
      emailVerified: verified.emailVerified,
      isSuperAdmin: resolved.isSuperAdmin,
      role: resolved.role,
    };
    next();
  } catch (err) {
    console.error('Admin auth verification error:', err);
    res.status(503).json({ error: 'Vérification d’identité temporairement indisponible.' });
  }
}

export async function requireSuperAdmin(req: Request, res: Response, next: NextFunction) {
  await requireAdmin(req, res, () => {
    if (!req.adminUser?.isSuperAdmin || req.adminUser.role !== 'SUPER_ADMIN') {
      res.status(403).json({
        error: 'Opération réservée exclusivement au compte SUPER_ADMIN principal.',
      });
      return;
    }
    next();
  });
}

export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Connexion requise pour effectuer cette opération.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Jeton d’authentification manquant.' });
    return;
  }
  try {
    const verified = await verifyFirebaseIdToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Session expirée ou jeton invalide.' });
      return;
    }
    const resolved = resolveVerifiedRole(verified);
    req.authUser = {
      uid: verified.uid,
      email: verified.email,
      emailVerified: verified.emailVerified,
      isSuperAdmin: Boolean(resolved?.isSuperAdmin),
      isAdmin: resolved?.role === 'SUPER_ADMIN' || resolved?.role === 'admin',
      isEditor: Boolean(resolved),
    };
    next();
  } catch (err) {
    console.error('User auth verification error:', err);
    res.status(503).json({ error: 'Vérification d’identité temporairement indisponible.' });
  }
}
