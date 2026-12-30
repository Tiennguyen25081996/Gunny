import os from 'node:os';
import { defineConfig, Plugin } from 'vite';
import { AuthStore } from './server/authCore.mjs';
import { applySecurityHeaders, handleAuthHttpRequest } from './server/authHttp.mjs';
import { RoomManager, attachRoomWebSocketServer } from './server/roomCore.mjs';

function getLanIpv4Addresses(): string[] {
  const ifaces = os.networkInterfaces();
  const ips: string[] = [];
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

function gunnyRoomServerPlugin(): Plugin {
  const authStore = new AuthStore();
  const sharedManager = new RoomManager({ authStore });

  const registerMiddlewares = (
    middlewares: { use: (fn: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, next: () => void) => void) => void },
    port: number
  ) => {
    middlewares.use((req, res, next) => {
      applySecurityHeaders(res);
      if (req.url?.startsWith('/api/auth/')) {
        void handleAuthHttpRequest(req, res, authStore).then((handled) => {
          if (!handled) next();
        });
        return;
      }
      if (req.url?.split('?')[0] === '/api/lan-ip') {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ ips: getLanIpv4Addresses(), port }));
        return;
      }
      next();
    });
  };

  return {
    name: 'gunny-room-ws',
    configureServer(server) {
      registerMiddlewares(server.middlewares, 3000);
      if (server.httpServer) {
        attachRoomWebSocketServer(server.httpServer, sharedManager, '/ws', false, {
          authStore,
          requireAuth: true
        });
      }
    },
    configurePreviewServer(server) {
      registerMiddlewares(server.middlewares, 4173);
      if (server.httpServer) {
        attachRoomWebSocketServer(server.httpServer, sharedManager, '/ws', false, {
          authStore,
          requireAuth: true
        });
      }
    }
  };
}

export default defineConfig({
  plugins: [gunnyRoomServerPlugin()],
  build: { rolldownOptions: { input: { index: 'index.html', battlefield: 'battlefield.html' } } },
  server: {
    port: 3000,
    host: '0.0.0.0',
    strictPort: false,
    open: false
  },
  preview: {
    port: 4173,
    host: '0.0.0.0'
  }
});
