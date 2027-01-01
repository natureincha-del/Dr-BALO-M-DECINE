export type ParsedVideoKind = 'youtube' | 'vimeo' | 'gdrive' | 'direct' | 'iframe';

export interface ParsedVideoUrl {
  ok: true;
  kind: ParsedVideoKind;
  embedUrl: string;
  watchUrl: string;
  sourceLabel: string;
  badgeFr: string;
}

export interface ParsedVideoUrlError {
  ok: false;
  error: string;
}

const DIRECT_VIDEO_EXT_RE = /\.(mp4|m4v|webm|mov|ogv|ogg|3gp)(\?|#|$)/i;

function isSafeHttpUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!u.hostname) return null;
    return u;
  } catch {
    return null;
  }
}

function extractYouTubeId(u: URL): string | null {
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtu.be') {
    const id = u.pathname.split('/').filter(Boolean)[0] || '';
    return /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
  }
  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    const vParam = u.searchParams.get('v');
    if (vParam && /^[a-zA-Z0-9_-]{6,20}$/.test(vParam)) return vParam;

    const parts = u.pathname.split('/').filter(Boolean);
    if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
      const id = parts[1];
      return /^[a-zA-Z0-9_-]{6,20}$/.test(id) ? id : null;
    }
  }
  return null;
}

function extractVimeoId(u: URL): string | null {
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  if (host !== 'vimeo.com' && host !== 'player.vimeo.com') return null;
  const parts = u.pathname.split('/').filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    if (/^\d{5,15}$/.test(parts[i])) return parts[i];
  }
  return null;
}

function extractGoogleDriveId(u: URL): string | null {
  const host = u.hostname.replace(/^www\./, '').toLowerCase();
  if (host !== 'drive.google.com') return null;

  const parts = u.pathname.split('/').filter(Boolean);
  // /file/d/<ID>/view or /preview
  const dIdx = parts.indexOf('d');
  if (dIdx >= 0 && parts[dIdx + 1] && /^[a-zA-Z0-9_-]{10,120}$/.test(parts[dIdx + 1])) {
    return parts[dIdx + 1];
  }
  const idParam = u.searchParams.get('id');
  if (idParam && /^[a-zA-Z0-9_-]{10,120}$/.test(idParam)) {
    return idParam;
  }
  return null;
}

/**
 * Safely parses and normalizes any user-pasted video URL (YouTube, Vimeo,
 * Google Drive, direct .mp4/.webm/.mov, or generic HTTPS embed URL).
 */
export function parseVideoUrl(rawInput: string): ParsedVideoUrl | ParsedVideoUrlError {
  const cleaned = String(rawInput || '').trim();
  if (!cleaned) {
    return { ok: false, error: 'Veuillez coller l’URL d’une vidéo.' };
  }
  if (!/^https?:\/\//i.test(cleaned)) {
    return { ok: false, error: 'Le lien vidéo doit commencer par https:// (ou http://).' };
  }
  const u = isSafeHttpUrl(cleaned);
  if (!u) {
    return { ok: false, error: 'URL vidéo invalide. Vérifiez le lien collé.' };
  }
  // Enforce HTTPS for external video embeds/streams whenever possible
  if (u.protocol !== 'https:') {
    return { ok: false, error: 'Par sécurité, le lien vidéo doit commencer par https://' };
  }

  const ytId = extractYouTubeId(u);
  if (ytId) {
    return {
      ok: true,
      kind: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?rel=0`,
      watchUrl: `https://www.youtube.com/watch?v=${ytId}`,
      sourceLabel: 'YouTube',
      badgeFr: 'YouTube (lecteur intégré)',
    };
  }

  const vimeoId = extractVimeoId(u);
  if (vimeoId) {
    return {
      ok: true,
      kind: 'vimeo',
      embedUrl: `https://player.vimeo.com/video/${vimeoId}`,
      watchUrl: `https://vimeo.com/${vimeoId}`,
      sourceLabel: 'Vimeo',
      badgeFr: 'Vimeo (lecteur intégré)',
    };
  }

  const driveId = extractGoogleDriveId(u);
  if (driveId) {
    return {
      ok: true,
      kind: 'gdrive',
      embedUrl: `https://drive.google.com/file/d/${driveId}/preview`,
      watchUrl: `https://drive.google.com/file/d/${driveId}/view`,
      sourceLabel: 'Google Drive',
      badgeFr: 'Google Drive (lecteur intégré)',
    };
  }

  if (DIRECT_VIDEO_EXT_RE.test(u.pathname + u.search)) {
    return {
      ok: true,
      kind: 'direct',
      embedUrl: u.toString(),
      watchUrl: u.toString(),
      sourceLabel: 'Lien vidéo direct',
      badgeFr: 'Fichier vidéo direct (.mp4 / flux HTML5)',
    };
  }

  return {
    ok: true,
    kind: 'iframe',
    embedUrl: u.toString(),
    watchUrl: u.toString(),
    sourceLabel: 'Lien externe',
    badgeFr: 'Lien externe HTTPS (iframe)',
  };
}

export function isDirectVideoFileUrl(url?: string | null): boolean {
  if (!url) return false;
  return DIRECT_VIDEO_EXT_RE.test(url);
}

export function validateSafeImageUrl(rawInput: string): { ok: true; url: string } | { ok: false; error: string } {
  const cleaned = String(rawInput || '').trim();
  if (!cleaned) return { ok: true, url: '' };
  if (cleaned.startsWith('/api/founder-photo/')) {
    return { ok: true, url: cleaned };
  }
  const u = isSafeHttpUrl(cleaned);
  if (!u || u.protocol !== 'https:') {
    return { ok: false, error: 'L’URL de l’image doit commencer par https://' };
  }
  return { ok: true, url: u.toString() };
}
