import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { AuthStore } from './authCore.mjs';
import { applySecurityHeaders, handleAuthHttpRequest } from './authHttp.mjs';
import { RoomManager, attachRoomWebSocketServer } from './roomCore.mjs';

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '0.0.0.0';
const DIST_DIR = path.resolve(process.cwd(), 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.bin': 'application/octet-stream',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

function getLanIpv4Addresses() {
  const ifaces = os.networkInterfaces();
  const ips = [];
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === 'IPv4' && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  return ips;
}

function tryServeDistFile(reqUrl, res) {
  if (!fs.existsSync(DIST_DIR)) return false;
  let pathname = '/';
  try {
    pathname = decodeURIComponent(String(reqUrl || '/').split('?')[0]);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return true;
  }
  const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const candidate = path.resolve(DIST_DIR, relPath);
  if (candidate !== DIST_DIR && !candidate.startsWith(DIST_DIR + path.sep)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return true;
  }

  let filePath = candidate;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    // SPA fallback về index.html cho các route trình duyệt
    if (!path.extname(relPath)) {
      filePath = path.join(DIST_DIR, 'index.html');
    } else {
      return false;
    }
  }

  if (!fs.existsSync(filePath)) return false;
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

const authStore = new AuthStore();
const roomManager = new RoomManager({ authStore });

const server = http.createServer(async (req, res) => {
  applySecurityHeaders(res);
  if (await handleAuthHttpRequest(req, res, authStore)) return;

  const pathname = String(req.url || '/').split('?')[0];
  if (pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, online: roomManager.clients.size, rooms: roomManager.rooms.size }));
    return;
  }
  if (pathname === '/rooms') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ onlineCount: roomManager.clients.size, rooms: roomManager.listRooms() }));
    return;
  }
  if (pathname === '/api/lan-ip') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ips: getLanIpv4Addresses(), port: PORT }));
    return;
  }

  if (tryServeDistFile(req.url, res)) return;

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Gunny Online Auth & Room WebSocket Server (/ws)\n');
});

attachRoomWebSocketServer(server, roomManager, '/ws', true, { authStore, requireAuth: true });

server.listen(PORT, HOST, () => {
  console.log(`[GunnyRoomServer] Đang chạy tại http://${HOST}:${PORT} (WebSocket /ws, Auth Enabled)`);
});
