import { stripUnsafeKeys } from './authCore.mjs';

export const SESSION_COOKIE_NAME = 'gunny_sid';

export function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    out[k] = decodeURIComponent(v);
  }
  return out;
}

export function extractBearerOrCookieToken(req) {
  const authHeader = String(req.headers.authorization || '');
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || '';
}

export function verifyHttpSession(req, authStore) {
  const token = extractBearerOrCookieToken(req);
  if (!token) return null;
  const verified = authStore.verifySessionToken(token);
  if (!verified) return null;
  return { token, ...verified };
}

export function buildSessionCookieHeader(token, maxAgeSec, isHttps) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${maxAgeSec}`
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

export function sanitizeWhitelistFields(raw, allowedKeys) {
  const clean = stripUnsafeKeys(raw);
  const out = {};
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(clean, key)) {
      out[key] = clean[key];
    }
  }
  return out;
}
