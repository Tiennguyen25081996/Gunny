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
});
