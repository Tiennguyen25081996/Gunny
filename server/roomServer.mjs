import http from 'node:http';
import { AuthStore } from './authCore.mjs';
import { applySecurityHeaders, handleAuthHttpRequest } from './authHttp.mjs';
import { RoomManager, attachRoomWebSocketServer } from './roomCore.mjs';

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0';

const authStore = new AuthStore();
const roomManager = new RoomManager({ authStore });

const server = http.createServer(async (req, res) => {
  applySecurityHeaders(res);
  if (await handleAuthHttpRequest(req, res, authStore)) return;

  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, online: roomManager.clients.size, rooms: roomManager.rooms.size }));
    return;
  }
  if (req.url === '/rooms') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ onlineCount: roomManager.clients.size, rooms: roomManager.listRooms() }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Gunny Online Auth & Room WebSocket Server (/ws)\n');
});

attachRoomWebSocketServer(server, roomManager, '/ws', true, { authStore, requireAuth: true });

server.listen(PORT, HOST, () => {
  console.log(`[GunnyRoomServer] Đang chạy tại ws://${HOST}:${PORT}/ws (Auth Enabled)`);
});
