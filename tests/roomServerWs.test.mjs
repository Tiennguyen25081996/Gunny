import { describe, it, expect } from 'vitest';
import http from 'node:http';
import { RoomManager, attachRoomWebSocketServer } from '../server/roomCore.mjs';

describe('Online Room WebSocket Loopback Integration', () => {
  it('nhiều client kết nối WebSocket thật tới /ws cùng thấy phòng vừa tạo', async () => {
    const server = http.createServer();
    const mgr = attachRoomWebSocketServer(server, new RoomManager(), '/ws');

    await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();
    const wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

    const ws1 = new WebSocket(wsUrl);
    const ws2 = new WebSocket(wsUrl);

    const waitMsg = (ws, predicate) =>
      new Promise((resolve) => {
        const handler = (ev) => {
          const parsed = JSON.parse(String(ev.data));
          if (predicate(parsed)) {
            ws.removeEventListener('message', handler);
            resolve(parsed);
          }
        };
        ws.addEventListener('message', handler);
      });

    await Promise.all([
      waitMsg(ws1, (d) => d.type === 'welcome'),
      waitMsg(ws2, (d) => d.type === 'welcome')
    ]);

    const seenByClient2 = waitMsg(
      ws2,
      (d) => d.type === 'rooms_list' && Array.isArray(d.rooms) && d.rooms.length === 1
    );
    ws1.send(JSON.stringify({ type: 'create_room', name: 'Phòng Loopback', mode: '1v1', mapId: 'windy_canyon' }));
    const listPayload = await seenByClient2;
    expect(listPayload.rooms[0].name).toBe('Phòng Loopback');
    expect(mgr.rooms.size).toBe(1);

    ws1.close();
    ws2.close();
    await new Promise((resolve) => server.close(() => resolve()));
  });

  it('không cướp kết nối WebSocket HMR ở đường dẫn "/" khi gắn vào Vite dev server', async () => {
    const server = http.createServer();
    attachRoomWebSocketServer(server, new RoomManager(), '/ws', false);

    let hmrReached = false;
    server.on('upgrade', (req, socket) => {
      if ((req.url || '').startsWith('/?token=')) {
        hmrReached = true;
        socket.write('HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n');
        socket.end();
      }
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address();

    await new Promise((resolve) => {
      const req = http.request({
        host: '127.0.0.1',
        port: addr.port,
        path: '/?token=vite-hmr',
        headers: {
          Connection: 'Upgrade',
          Upgrade: 'websocket',
          'Sec-WebSocket-Key': 'dGhlIHNhbXBsZSBub25jZQ==',
          'Sec-WebSocket-Version': '13'
        }
      });
      req.on('upgrade', (_res, sock) => {
        sock.destroy();
        resolve();
      });
      req.on('error', () => resolve());
      req.end();
    });

    expect(hmrReached).toBe(true);
    await new Promise((resolve) => server.close(() => resolve()));
  });
});
