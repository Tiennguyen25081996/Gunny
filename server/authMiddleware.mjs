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

export function verifyHttpSessionDetailed(req, authStore) {
  const token = extractBearerOrCookieToken(req);
  if (!token) return { ok: false, reason: 'missing' };
  const verified =
    typeof authStore.verifySessionTokenDetailed === 'function'
      ? authStore.verifySessionTokenDetailed(token)
      : (() => {
          const legacy = authStore.verifySessionToken(token);
          return legacy ? { ok: true, ...legacy } : { ok: false, reason: 'invalid' };
        })();
  if (!verified.ok) {
    return { ok: false, reason: verified.reason || 'invalid' };
  }
  return { ok: true, token, account: verified.account, payload: verified.payload };
}

export function verifyHttpSession(req, authStore) {
  const res = verifyHttpSessionDetailed(req, authStore);
  if (!res.ok) return null;
  return { token: res.token, account: res.account, payload: res.payload };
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
