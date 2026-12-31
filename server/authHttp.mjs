import { stripUnsafeKeys } from './authCore.mjs';
import {
  buildSessionCookieHeader,
  extractBearerOrCookieToken,
  parseCookies,
  verifyHttpSession
} from './authMiddleware.mjs';

const MAX_BODY_BYTES = 16 * 1024; // 16 KB chống payload bombing
const OAUTH_BIND_COOKIE = 'gunny_oauth_bind';
const VALID_GOOGLE_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);
const CSP_HEADER_VALUE = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  // Three.js reads images embedded in local GLB files through fetch(blobURL).
  "connect-src 'self' ws: wss: blob:",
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
  if (process.env.TRUST_PROXY === 'true') {
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
      const first = xff.split(',')[0].trim();
      if (first.startsWith('::ffff:')) return first.slice(7);
      return first;
    }
  }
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

function resolveGoogleConfig(opts = {}) {
  const cfg = opts.googleConfig;
  const clientId = String(cfg?.clientId || process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = String(cfg?.clientSecret || process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const redirectUri = String(cfg?.redirectUri || process.env.GOOGLE_REDIRECT_URI || '').trim();
  if (!clientId || !clientSecret) return null;
  return { clientId, clientSecret, redirectUri };
}

function buildOAuthBindCookie(value, maxAgeSec, isHttps) {
  const parts = [
    `${OAUTH_BIND_COOKIE}=${encodeURIComponent(value)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/api/auth',
    `Max-Age=${maxAgeSec}`
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function sendRedirect(res, location, extraHeaders = {}) {
  applySecurityHeaders(res);
  res.statusCode = 302;
  res.setHeader('Location', location);
  for (const [k, v] of Object.entries(extraHeaders)) {
    res.setHeader(k, v);
  }
  res.end();
}

async function defaultExchangeGoogleCode({ code, codeVerifier, redirectUri, clientId, clientSecret }) {
  const form = new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: redirectUri,
    grant_type: 'authorization_code',
    code_verifier: codeVerifier
  });
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString()
  });
  if (!tokenRes.ok) {
    throw new Error('GOOGLE_TOKEN_EXCHANGE_FAILED');
  }
  return tokenRes.json();
}

async function defaultVerifyGoogleIdToken(idToken) {
  const infoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
  if (!infoRes.ok) {
    throw new Error('GOOGLE_TOKEN_VERIFY_FAILED');
  }
  return infoRes.json();
}

/**
 * Xử lý toàn bộ API /api/auth/* cho cả Vite dev/preview server và Node RoomServer độc lập.
 * Trả về true nếu route khớp /api/auth/*, ngược lại false để middleware tiếp theo xử lý.
 */
export async function handleAuthHttpRequest(req, res, authStore, opts = {}) {
  const rawUrl = req.url || '';
  const qIdx = rawUrl.indexOf('?');
  const pathname = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
  if (!pathname.startsWith('/api/auth/')) return false;

  if (!isSameOriginRequest(req)) {
    sendJson(res, 403, { ok: false, message: 'Nguồn truy cập không hợp lệ (CSRF blocked)!' });
    return true;
  }

  const method = (req.method || 'GET').toUpperCase();
  const ip = extractRequestIp(req);
  const protoHdr = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const isHttps = protoHdr === 'https';
  const searchParams = new URLSearchParams(qIdx >= 0 ? rawUrl.slice(qIdx + 1) : '');
  const googleConfig = resolveGoogleConfig(opts);

  if (method === 'GET' && pathname === '/api/auth/providers') {
    const host = req.headers.host || '127.0.0.1:3000';
    const proto = isHttps ? 'https' : 'http';
    const callbackUrl = googleConfig?.redirectUri || `${proto}://${host}/api/auth/google/callback`;
    sendJson(res, 200, {
      ok: true,
      googleEnabled: Boolean(googleConfig),
      googleCallbackUrl: callbackUrl
    });
    return true;
  }

  if (method === 'GET' && pathname === '/api/auth/google/start') {
    if (!googleConfig) {
      sendJson(res, 503, {
        ok: false,
        message: 'Chưa cấu hình GOOGLE_CLIENT_ID và GOOGLE_CLIENT_SECRET trên máy chủ!'
      });
      return true;
    }
    const host = req.headers.host || '127.0.0.1:3000';
    const proto = isHttps ? 'https' : 'http';
    const redirectUri = googleConfig.redirectUri || `${proto}://${host}/api/auth/google/callback`;
    const team = Number(searchParams.get('team')) === 2 ? 2 : 1;
    const weapon = searchParams.get('weapon') || 'bazooka';

    const tx = authStore.createGoogleOAuthTransaction({
      preferredTeam: team,
      starterWeaponId: weapon
    });

    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', googleConfig.clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', 'openid email profile');
    authUrl.searchParams.set('state', tx.state);
    authUrl.searchParams.set('nonce', tx.nonce);
    authUrl.searchParams.set('code_challenge', tx.codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
    authUrl.searchParams.set('prompt', 'select_account');

    sendRedirect(res, authUrl.toString(), {
      'Set-Cookie': buildOAuthBindCookie(tx.bindSecret, 300, isHttps)
    });
    return true;
  }

  if (method === 'GET' && pathname === '/api/auth/google/callback') {
    if (!googleConfig) {
      sendRedirect(res, '/?auth_error=google_not_configured');
      return true;
    }
    const errParam = searchParams.get('error');
    if (errParam) {
      sendRedirect(res, `/?auth_error=${encodeURIComponent(errParam)}`);
      return true;
    }

    const code = searchParams.get('code') || '';
    const state = searchParams.get('state') || '';
    const cookies = parseCookies(req.headers.cookie);
    const bindCookie = cookies[OAUTH_BIND_COOKIE] || '';
    const tx = authStore.consumeGoogleOAuthTransaction(state, bindCookie);
    if (!tx || !code) {
      sendRedirect(res, '/?auth_error=invalid_oauth_state', {
        'Set-Cookie': buildOAuthBindCookie('', 0, isHttps)
      });
      return true;
    }

    try {
      const host = req.headers.host || '127.0.0.1:3000';
      const proto = isHttps ? 'https' : 'http';
      const redirectUri = googleConfig.redirectUri || `${proto}://${host}/api/auth/google/callback`;
      const exchangeFn = opts.exchangeGoogleCode || defaultExchangeGoogleCode;
      const verifyFn = opts.verifyGoogleIdToken || defaultVerifyGoogleIdToken;

      const tokenPayload = await exchangeFn({
        code,
        codeVerifier: tx.codeVerifier,
        redirectUri,
        clientId: googleConfig.clientId,
        clientSecret: googleConfig.clientSecret
      });
      const idToken = String(tokenPayload?.id_token || '');
      if (!idToken) throw new Error('MISSING_ID_TOKEN');

      const claims = await verifyFn(idToken);
      const nowSec = Math.floor(Date.now() / 1000);
      const iss = String(claims?.iss || '');
      const aud = String(claims?.aud || '');
      const exp = Number(claims?.exp || 0);
      const nonce = String(claims?.nonce || '');

      if (!VALID_GOOGLE_ISSUERS.has(iss) || aud !== googleConfig.clientId || (exp > 0 && exp < nowSec) || nonce !== tx.nonce) {
        sendRedirect(res, '/?auth_error=invalid_google_token', {
          'Set-Cookie': buildOAuthBindCookie('', 0, isHttps)
        });
        return true;
      }

      const authRes = authStore.loginOrRegisterWithGoogle(
        claims,
        { preferredTeam: tx.preferredTeam, starterWeaponId: tx.starterWeaponId },
        ip
      );
      if (!authRes.ok) {
        sendRedirect(res, `/?auth_error=${encodeURIComponent(authRes.message || 'google_auth_failed')}`, {
          'Set-Cookie': buildOAuthBindCookie('', 0, isHttps)
        });
        return true;
      }

      const exchangeCode = authStore.issueGoogleExchangeCode(
        authRes.user.accountId,
        tx.bindSecret,
        Boolean(authRes.isNew)
      );
      sendRedirect(res, `/?oauth_code=${encodeURIComponent(exchangeCode)}`, {
        'Set-Cookie': buildOAuthBindCookie(tx.bindSecret, 60, isHttps)
      });
      return true;
    } catch {
      sendRedirect(res, '/?auth_error=google_exchange_failed', {
        'Set-Cookie': buildOAuthBindCookie('', 0, isHttps)
      });
      return true;
    }
  }

  if (method === 'POST' && pathname === '/api/auth/google/exchange') {
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { ok: false, message: 'Dữ liệu xác thực Google không hợp lệ!' });
      return true;
    }
    const cookies = parseCookies(req.headers.cookie);
    const bindCookie = cookies[OAUTH_BIND_COOKIE] || '';
    const redeemed = authStore.redeemGoogleExchangeCode(String(body.code || ''), bindCookie);
    if (!redeemed) {
      sendJson(res, 401, { ok: false, message: 'Mã đăng nhập Google đã hết hạn hoặc không hợp lệ!' });
      return true;
    }
    sendJson(
      res,
      200,
      { ok: true, isNew: redeemed.isNew, user: redeemed.user, sessionToken: redeemed.sessionToken },
      {
        'Set-Cookie': [
          buildSessionCookieHeader(redeemed.sessionToken, 86400, isHttps),
          buildOAuthBindCookie('', 0, isHttps)
        ]
      }
    );
    return true;
  }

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

  if (method === 'POST' && (pathname === '/api/auth/farm-delta' || pathname === '/api/auth/shop')) {
    const verified = verifyHttpSession(req, authStore);
    if (!verified) {
      sendJson(res, 401, { ok: false, message: 'Chưa đăng nhập hợp lệ!' });
      return true;
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      sendJson(res, 400, { ok: false, message: 'Dữ liệu giao dịch không hợp lệ!' });
      return true;
    }
    const accountId = verified.account.accountId;
    if (pathname === '/api/auth/shop') {
      const result = authStore.buyShopOffer(accountId, body?.offerId, body?.expectedCount);
      sendJson(res, result.status, result);
      return true;
    }
    const result = authStore.applyFarmGoldDelta(accountId, body?.delta, body?.exp, body?.operationId);
    sendJson(res, result?.status ?? (result?.ok ? 200 : 400), result ?? { ok: false, message: 'Giao dịch không hợp lệ!' });
    return true;
  }

  sendJson(res, 404, { ok: false, message: 'Không tìm thấy endpoint auth!' });
  return true;
}
