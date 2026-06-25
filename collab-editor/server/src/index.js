import http from 'http';
import { WebSocketServer } from 'ws';
import { setupWSConnection } from 'y-websocket/bin/utils';
import { createClient } from 'redis';
import { RoomManager } from './roomManager.js';
import dotenv from 'dotenv';

dotenv.config();

const PORT = process.env.PORT || 1234;
const REDIS_URL = process.env.REDIS_URL;

let redis = null;
if (REDIS_URL) {
  redis = createClient({ url: REDIS_URL });
  redis.on('error', (err) => console.error('[redis] error:', err.message));
  await redis.connect();
  console.log('[redis] Connected to', REDIS_URL);
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');

  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'ok',
      rooms: RoomManager.count(),
      stats: RoomManager.getStats(),
      uptime: Math.floor(process.uptime()),
      redis: redis?.isReady ?? false,
    }));
    return;
  }

  if (req.url === '/ping') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ts: Date.now() }));
    return;
  }

  res.writeHead(404);
  res.end();
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws, req) => {
  const roomName = req.url?.slice(1).split('?')[0];
  if (!roomName) { ws.close(1008, 'Room name required'); return; }

  const connId = RoomManager.join(roomName);
  console.log(`[${new Date().toISOString()}] +join room=${roomName} clients=${RoomManager.getClients(roomName)}`);

  setupWSConnection(ws, req, {
    docName: roomName,
    gc: true,
  });

  ws.on('close', () => {
    RoomManager.leave(roomName, connId);
    console.log(`[${new Date().toISOString()}] -leave room=${roomName} clients=${RoomManager.getClients(roomName)}`);
  });
});

server.listen(PORT, () => {
  console.log(`WebSocket server ready on port ${PORT}`);
});

process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down...');
  server.close(() => process.exit(0));
});
