import { stripUnsafeKeys } from './authCore.mjs';
import {
  buildSessionCookieHeader,
  extractBearerOrCookieToken,
  verifyHttpSession
} from './authMiddleware.mjs';

const MAX_BODY_BYTES = 16 * 1024; // 16 KB chống payload bombing
const CSP_HEADER_VALUE = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "connect-src 'self' ws: wss:",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'"
].join('; ');

export function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', CSP_HEADER_VALUE);
}

export function isSameOriginRequest(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin) return true; // Non-browser clients (curl/vitest) hoặc same-origin GET
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

export function extractRequestIp(req) {
  const raw = req.socket?.remoteAddress || '127.0.0.1';
  if (raw.startsWith('::ffff:')) return raw.slice(7);
  if (raw === '::1') return '127.0.0.1';
  return raw;
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    let aborted = false;

    req.on('data', (chunk) => {
      if (aborted) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        aborted = true;
        reject(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (aborted) return;
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        const parsed = JSON.parse(text);
        resolve(stripUnsafeKeys(parsed));
      } catch {
        reject(new Error('INVALID_JSON'));
      }
    });

    req.on('error', () => {
      if (!aborted) reject(new Error('READ_ERROR'));
    });
  });
}

function sendJson(res, status, payload, extraHeaders = {}) {
  applySecurityHeaders(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end(JSON.stringify(payload));
}

/**
 * Xử lý toàn bộ API /api/auth/* cho cả Vite dev/preview server và Node RoomServer độc lập.
 * Trả về true nếu route khớp /api/auth/*, ngược lại false để middleware tiếp theo xử lý.
 */
export async function handleAuthHttpRequest(req, res, authStore) {
  const rawUrl = req.url || '';
  const pathname = rawUrl.split('?')[0];
  if (!pathname.startsWith('/api/auth/')) return false;

  if (!isSameOriginRequest(req)) {
    sendJson(res, 403, { ok: false, message: 'Nguồn truy cập không hợp lệ (CSRF blocked)!' });
    return true;
  }

  const method = (req.method || 'GET').toUpperCase();
  const ip = extractRequestIp(req);
  const isHttps = req.headers['x-forwarded-proto'] === 'https';

  if (method === 'GET' && pathname === '/api/auth/captcha') {
    const cap = authStore.createCaptcha();
    sendJson(res, 200, { ok: true, ...cap });
    return true;
  }

  if (method === 'GET' && pathname === '/api/auth/me') {
    const verified = verifyHttpSession(req, authStore);
    if (!verified) {
      sendJson(res, 401, { ok: false, message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn!' });
      return true;
    }
    sendJson(res, 200, { ok: true, user: authStore.toPublicUser(verified.account) });
    return true;
  }

  if (method === 'POST' && pathname === '/api/auth/register') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      const code = err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
      sendJson(res, code, { ok: false, message: 'Dữ liệu đăng ký không hợp lệ!' });
      return true;
    }
    const result = authStore.register(body, ip);
    if (!result.ok) {
      sendJson(res, result.status, { ok: false, message: result.message });
      return true;
    }
    sendJson(
      res,
      201,
      { ok: true, user: result.user, sessionToken: result.sessionToken },
      { 'Set-Cookie': buildSessionCookieHeader(result.sessionToken, 86400, isHttps) }
    );
    return true;
  }

  if (method === 'POST' && pathname === '/api/auth/login') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      const code = err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
      sendJson(res, code, { ok: false, message: 'Dữ liệu đăng nhập không hợp lệ!' });
      return true;
    }
    const result = authStore.login(body, ip);
    if (!result.ok) {
      const headers = result.retryAfterSec ? { 'Retry-After': String(result.retryAfterSec) } : {};
      sendJson(res, result.status, { ok: false, message: result.message, retryAfterSec: result.retryAfterSec }, headers);
      return true;
    }
    sendJson(
      res,
      200,
      { ok: true, user: result.user, sessionToken: result.sessionToken },
      { 'Set-Cookie': buildSessionCookieHeader(result.sessionToken, 86400, isHttps) }
    );
    return true;
  }

  if (method === 'POST' && pathname === '/api/auth/logout') {
    const token = extractBearerOrCookieToken(req);
    if (token) authStore.revokeToken(token);
    sendJson(res, 200, { ok: true }, { 'Set-Cookie': buildSessionCookieHeader('', 0, isHttps) });
    return true;
  }

  if (method === 'POST' && pathname === '/api/auth/ws-ticket') {
    const verified = verifyHttpSession(req, authStore);
    if (!verified) {
      sendJson(res, 401, { ok: false, message: 'Chưa đăng nhập hợp lệ để kết nối phòng!' });
      return true;
    }
    const ticket = authStore.issueWsTicket(verified.account.accountId);
    sendJson(res, 200, { ok: true, ticket, user: authStore.toPublicUser(verified.account) });
    return true;
  }

  if (method === 'POST' && pathname === '/api/auth/preferences') {
    const verified = verifyHttpSession(req, authStore);
    if (!verified) {
      sendJson(res, 401, { ok: false, message: 'Chưa đăng nhập hợp lệ!' });
      return true;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { ok: false, message: 'Dữ liệu không hợp lệ!' });
      return true;
    }
    const updated = authStore.updatePreferences(verified.account.accountId, body);
    sendJson(res, 200, { ok: true, user: updated });
    return true;
  }

  if (method === 'POST' && pathname === '/api/auth/add-exp') {
    const verified = verifyHttpSession(req, authStore);
    if (!verified) {
      sendJson(res, 401, { ok: false, message: 'Chưa đăng nhập hợp lệ!' });
      return true;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { ok: false, message: 'Dữ liệu không hợp lệ!' });
      return true;
    }
    const amount = Math.max(0, Math.min(250, Math.round(Number(body.amount) || 0)));
    if (amount <= 0) {
      sendJson(res, 400, { ok: false, message: 'Số EXP cộng thêm phải > 0!' });
      return true;
    }
    const resExp = authStore.grantExp(verified.account.accountId, amount);
    if (!resExp) {
      sendJson(res, 400, { ok: false, message: 'Không thể cập nhật EXP!' });
      return true;
    }
    sendJson(res, 200, { ok: true, ...resExp });
    return true;
  }

  sendJson(res, 404, { ok: false, message: 'Không tìm thấy endpoint auth!' });
  return true;
}
