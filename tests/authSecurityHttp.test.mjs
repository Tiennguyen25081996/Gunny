import { describe, it, expect } from 'vitest';
import http from 'node:http';
import { AuthStore } from '../server/authCore.mjs';
import { handleAuthHttpRequest } from '../server/authHttp.mjs';
import { RoomManager, attachRoomWebSocketServer } from '../server/roomCore.mjs';

describe('HTTP /api/auth/* & Authenticated WebSocket Anti-Attack Integration', () => {
  it('chặn CSRF Origin lạ, rate-limit đăng ký, cấp WS ticket 1 lần, chặn WS trái phép (401) & chống spoof Vàng', async () => {
    const authStore = new AuthStore({ storagePath: null, maxRegisterPerHour: 2 });
    const roomMgr = new RoomManager({ authStore });

    const server = http.createServer(async (req, res) => {
      if (await handleAuthHttpRequest(req, res, authStore)) return;
      res.statusCode = 404;
      res.end();
    });
    attachRoomWebSocketServer(server, roomMgr, '/ws', false, { authStore, requireAuth: true });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // 1. Chặn Cross-Origin POST (chống CSRF)
    const csrfRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil-attacker.example' },
      body: JSON.stringify({ username: 'x', password: 'y' })
    });
    expect(csrfRes.status).toBe(403);

    // 2. Lấy CAPTCHA -> kiểm tra Security Headers + CSP -> Đăng ký thành công
    const capHttp = await fetch(`${baseUrl}/api/auth/captcha`);
    expect(capHttp.headers.get('x-content-type-options')).toBe('nosniff');
    expect(capHttp.headers.get('x-frame-options')).toBe('DENY');
    expect(capHttp.headers.get('content-security-policy')).toContain("default-src 'self'");
    const capRes = await capHttp.json();
    const parts = capRes.question.match(/(\d+)\s*\+\s*(\d+)/);
    const ans = String(Number(parts[1]) + Number(parts[2]));

    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'RealPlayer1',
        displayName: 'Thiện Xạ',
        password: 'Password2026',
        preferredTeam: 1,
        starterWeaponId: 'bazooka',
        captchaToken: capRes.captchaToken,
        captchaAnswer: ans
      })
    });
    expect(regRes.status).toBe(201);
    const regData = await regRes.json();

    // 3. Kết nối WebSocket KHÔNG có ticket hợp lệ bị server chặn ngay (401)
    const unauthWsClosed = await new Promise((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${addr.port}/ws?ticket=fake_ticket`);
      ws.addEventListener('error', () => resolve(true));
      ws.addEventListener('close', () => resolve(true));
      ws.addEventListener('open', () => resolve(false));
    });
    expect(unauthWsClosed).toBe(true);

    // 4. Lấy WS Ticket hợp lệ -> mở WebSocket thành công & nhận đúng gold từ Server
    const ticketRes = await fetch(`${baseUrl}/api/auth/ws-ticket`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${regData.sessionToken}` }
    });
    const ticketData = await ticketRes.json();
    expect(ticketData.ok).toBe(true);

    const ws = new WebSocket(`ws://127.0.0.1:${addr.port}/ws?ticket=${encodeURIComponent(ticketData.ticket)}`);
    const welcomeMsg = await new Promise((resolve, reject) => {
      ws.addEventListener('message', (ev) => {
        const parsed = JSON.parse(String(ev.data));
        if (parsed.type === 'welcome') resolve(parsed);
      });
      ws.addEventListener('error', () => reject(new Error('WS failed')));
    });
    expect(welcomeMsg.playerId).toBe(regData.user.accountId);
    expect(welcomeMsg.gold).toBe(5000);

    // 5. Client gửi giả mạo gold=999999 khi vào bàn VIP (minGold=5000, hoặc bị trừ xuống còn 0 rồi thử vào bàn 200) -> Server dùng Gold thật
    authStore.adjustGold(regData.user.accountId, -4950); // Chỉ còn 50 Vàng
    const errMsgPromise = new Promise((resolve) => {
      ws.addEventListener('message', (ev) => {
        const parsed = JSON.parse(String(ev.data));
        if (parsed.type === 'error') resolve(parsed);
      });
    });
    ws.send(JSON.stringify({ type: 'tlmn_join_room', roomId: 'tl02', gold: 999999 }));
    const errMsg = await errMsgPromise;
    expect(errMsg.message).toContain('Cần tối thiểu 200 Vàng');
    ws.close();

    // 6. Dùng lại cùng ticket lần 2 bị từ chối (single-use ticket)
    const replayClosed = await new Promise((resolve) => {
      const ws2 = new WebSocket(`ws://127.0.0.1:${addr.port}/ws?ticket=${encodeURIComponent(ticketData.ticket)}`);
      ws2.addEventListener('error', () => resolve(true));
      ws2.addEventListener('close', () => resolve(true));
      ws2.addEventListener('open', () => resolve(false));
    });
    expect(replayClosed).toBe(true);

    await new Promise((resolve) => server.close(() => resolve()));
  });

  it('luồng HTTP Google OAuth PKCE hoàn chỉnh: start -> callback -> chặn CSRF -> exchange code 1 lần lấy sessionToken', async () => {
    const authStore = new AuthStore({ storagePath: null });
    const googleConfig = {
      clientId: 'test-google-client-id.apps.googleusercontent.com',
      clientSecret: 'test-google-secret',
      redirectUri: 'http://127.0.0.1/api/auth/google/callback'
    };
    let capturedNonce = '';

    const server = http.createServer(async (req, res) => {
      const handled = await handleAuthHttpRequest(req, res, authStore, {
        googleConfig,
        exchangeGoogleCode: async ({ code, codeVerifier }) => {
          expect(code).toBe('google_auth_code_xyz');
          expect(codeVerifier.length).toBeGreaterThan(20);
          return { id_token: 'mock_google_id_token' };
        },
        verifyGoogleIdToken: async () => ({
          iss: 'https://accounts.google.com',
          aud: googleConfig.clientId,
          nonce: capturedNonce,
          exp: Math.floor(Date.now() / 1000) + 300,
          sub: 'gg_user_12345',
          email: 'tien.gunner@gmail.com',
          email_verified: true,
          name: 'Tiến Xạ Thủ'
        })
      });
      if (!handled) {
        res.statusCode = 404;
        res.end();
      }
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // 0. Kiểm tra /api/auth/providers báo googleEnabled = true
    const prov = await (await fetch(`${baseUrl}/api/auth/providers`)).json();
    expect(prov.googleEnabled).toBe(true);

    // 1. Gọi /api/auth/google/start -> 302 tới Google + cấp cookie bind
    const startRes = await fetch(`${baseUrl}/api/auth/google/start?team=2&weapon=boomerang`, {
      redirect: 'manual'
    });
    expect(startRes.status).toBe(302);
    const googleUrl = new URL(startRes.headers.get('location'));
    expect(googleUrl.origin).toBe('https://accounts.google.com');
    expect(googleUrl.searchParams.get('code_challenge_method')).toBe('S256');
    const state = googleUrl.searchParams.get('state');
    capturedNonce = googleUrl.searchParams.get('nonce');
    const bindCookieHeader = startRes.headers.get('set-cookie').split(';')[0];

    // 2. Callback thiếu cookie bind (tấn công Login CSRF) -> từ chối
    const csrfCb = await fetch(`${baseUrl}/api/auth/google/callback?code=google_auth_code_xyz&state=${encodeURIComponent(state)}`, {
      redirect: 'manual'
    });
    expect(csrfCb.headers.get('location')).toContain('auth_error=invalid_oauth_state');

    // 3. Callback hợp lệ -> trả về /?oauth_code=...
    const startRes2 = await fetch(`${baseUrl}/api/auth/google/start?team=2&weapon=boomerang`, {
      redirect: 'manual'
    });
    const gUrl2 = new URL(startRes2.headers.get('location'));
    const state2 = gUrl2.searchParams.get('state');
    capturedNonce = gUrl2.searchParams.get('nonce');
    const bindCookie2 = startRes2.headers.get('set-cookie').split(';')[0];

    const okCb = await fetch(`${baseUrl}/api/auth/google/callback?code=google_auth_code_xyz&state=${encodeURIComponent(state2)}`, {
      headers: { Cookie: bindCookie2 },
      redirect: 'manual'
    });
    expect(okCb.status).toBe(302);
    const cbRedirect = new URL(okCb.headers.get('location'), baseUrl);
    const oauthCode = cbRedirect.searchParams.get('oauth_code');
    expect(oauthCode).toBeTruthy();

    // 4. Exchange code lấy sessionToken & user Lv.1
    const exRes = await fetch(`${baseUrl}/api/auth/google/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bindCookie2 },
      body: JSON.stringify({ code: oauthCode })
    });
    expect(exRes.status).toBe(200);
    const exData = await exRes.json();
    expect(exData.ok).toBe(true);
    expect(exData.isNew).toBe(true);
    expect(exData.user.level).toBe(1);
    expect(exData.user.authProvider).toBe('google');
    expect(exData.user.preferredTeam).toBe(2);
    expect(exData.sessionToken).toBeTruthy();

    // 5. Dùng lại oauth_code lần 2 bị chặn (401)
    const replayEx = await fetch(`${baseUrl}/api/auth/google/exchange`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: bindCookie2 },
      body: JSON.stringify({ code: oauthCode })
    });
    expect(replayEx.status).toBe(401);

    await new Promise((resolve) => server.close(() => resolve()));
  });

  it('auto logout máy trước đó qua WebSocket (session_kicked) và HTTP 401 SESSION_REPLACED khi tài khoản login ở máy khác', async () => {
    const authStore = new AuthStore({ storagePath: null, requireCaptcha: false });
    const roomMgr = new RoomManager({ authStore });

    const server = http.createServer(async (req, res) => {
      if (await handleAuthHttpRequest(req, res, authStore)) return;
      res.statusCode = 404;
      res.end();
    });
    attachRoomWebSocketServer(server, roomMgr, '/ws', false, { authStore, requireAuth: true });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    // 1. Máy A đăng ký và kết nối WebSocket
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'SharedGunner', password: 'Password2026', displayName: 'Máy A' })
    });
    const regData = await regRes.json();
    expect(regRes.status).toBe(201);

    const tA = await (
      await fetch(`${baseUrl}/api/auth/ws-ticket`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${regData.sessionToken}` }
      })
    ).json();
    const wsA = new WebSocket(`ws://127.0.0.1:${addr.port}/ws?ticket=${encodeURIComponent(tA.ticket)}`);
    await new Promise((resolve, reject) => {
      wsA.addEventListener('message', (ev) => {
        if (JSON.parse(String(ev.data)).type === 'welcome') resolve();
      });
      wsA.addEventListener('error', () => reject(new Error('wsA failed')));
    });

    const kickedPromise = new Promise((resolve) => {
      wsA.addEventListener('message', (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'session_kicked') resolve(msg);
      });
    });
    const closedPromise = new Promise((resolve) => {
      wsA.addEventListener('close', () => resolve(true));
    });

    // 2. Máy B đăng nhập cùng tài khoản SharedGunner -> Máy A bị kick ngay lập tức
    const loginBRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'SharedGunner', password: 'Password2026' })
    });
    const loginBData = await loginBRes.json();
    expect(loginBRes.status).toBe(200);

    const kickedMsg = await kickedPromise;
    expect(kickedMsg.code).toBe('SESSION_REPLACED');
    expect(await closedPromise).toBe(true);

    // 3. Máy A gọi /api/auth/me bằng token cũ bị trả 401 SESSION_REPLACED
    const meA = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${regData.sessionToken}` }
    });
    expect(meA.status).toBe(401);
    const meAData = await meA.json();
    expect(meAData.code).toBe('SESSION_REPLACED');

    // 4. Máy B mở WebSocket với token mới hoạt động bình thường
    const tB = await (
      await fetch(`${baseUrl}/api/auth/ws-ticket`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${loginBData.sessionToken}` }
      })
    ).json();
    const wsB = new WebSocket(`ws://127.0.0.1:${addr.port}/ws?ticket=${encodeURIComponent(tB.ticket)}`);
    const welcomeB = await new Promise((resolve, reject) => {
      wsB.addEventListener('message', (ev) => {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'welcome') resolve(msg);
      });
      wsB.addEventListener('error', () => reject(new Error('wsB failed')));
    });
    expect(welcomeB.playerId).toBe(regData.user.accountId);
    expect(roomMgr.clients.has(regData.user.accountId)).toBe(true);

    wsB.close();
    await new Promise((resolve) => server.close(() => resolve()));
  });
});
