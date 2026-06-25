# Real-Time Collaborative Code Editor — Full Build Guide

> **Stack:** React + Monaco Editor + Y.js (CRDT) + Node.js + WebSockets + Redis + Docker  
> **Resume Impact:** Demonstrates distributed systems, concurrency, data structures, and production SWE thinking

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Tech Stack Rationale](#2-tech-stack-rationale)
3. [Project Structure](#3-project-structure)
4. [Phase 1 — WebSocket Server (Day 1)](#4-phase-1--websocket-server-day-1)
5. [Phase 2 — Monaco Editor Frontend (Day 1–2)](#5-phase-2--monaco-editor-frontend-day-12)
6. [Phase 3 — CRDT with Y.js (Day 2–3)](#6-phase-3--crdt-with-yjs-day-23)
7. [Phase 4 — Redis Pub/Sub for Scaling (Day 3–4)](#7-phase-4--redis-pubsub-for-scaling-day-34)
8. [Phase 5 — Presence & Cursor Tracking (Day 4)](#8-phase-5--presence--cursor-tracking-day-4)
9. [Phase 6 — Room Management & Auth (Day 5)](#9-phase-6--room-management--auth-day-5)
10. [Phase 7 — Docker & Deployment (Day 6)](#10-phase-7--docker--deployment-day-6)
11. [Resume-Worthy Numbers to Hit](#11-resume-worthy-numbers-to-hit)
12. [Common Pitfalls](#12-common-pitfalls)
13. [Resume Bullets (Final)](#13-resume-bullets-final)

---

## 1. Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                     CLIENT (React)                       │
│   Monaco Editor ←──→ Y.js Doc ←──→ y-websocket provider │
└──────────────────────────┬──────────────────────────────┘
                           │  WebSocket (ws://)
┌──────────────────────────▼──────────────────────────────┐
│              NODE.JS WS SERVER (y-websocket)             │
│   Room Manager │ Auth Middleware │ Awareness Handler     │
└──────────────────────────┬──────────────────────────────┘
                           │  Redis Pub/Sub
┌──────────────────────────▼──────────────────────────────┐
│                     REDIS LAYER                          │
│   Pub/Sub (cross-instance sync) │ Doc persistence        │
└─────────────────────────────────────────────────────────┘
```

**Data Flow for a single keystroke:**

```
User types "x"
   → Y.js creates an Insert operation (CRDT delta)
   → Encoded as Uint8Array update
   → Sent via WebSocket to server
   → Server broadcasts to all peers in the room
   → Server publishes to Redis (for other server instances)
   → Each peer's Y.js doc merges the update (idempotent)
   → Monaco editor reflects the change
```

---

## 2. Tech Stack Rationale

| Component | Choice | Why |
|-----------|--------|-----|
| Editor | Monaco Editor | VS Code's engine; 80+ languages, built-in syntax highlight |
| CRDT Library | Y.js | Industry standard, battle-tested, has Monaco binding (`y-monaco`) |
| Transport | WebSockets (ws) | Full-duplex, low-latency; right fit for real-time sync |
| Backend | Node.js + y-websocket | y-websocket is the official Y.js server package |
| State Sync | Redis Pub/Sub | Enables horizontal scaling across multiple server instances |
| Containerization | Docker + Docker Compose | Production-grade deployment in one command |

**Why Y.js over writing your own CRDT?**  
Writing a correct CRDT from scratch takes weeks. Y.js is used in production by Notion, Liveblocks, and Linear. For a resume project, using it shows you understand *when to use existing infrastructure* — a key SWE judgment call.

---

## 3. Project Structure

```
collab-editor/
├── client/                    # React frontend
│   ├── src/
│   │   ├── App.jsx
│   │   ├── components/
│   │   │   ├── Editor.jsx     # Monaco + Y.js binding
│   │   │   ├── RoomJoin.jsx   # Landing / room selection
│   │   │   ├── Toolbar.jsx    # Language selector, share link
│   │   │   └── UserPresence.jsx # Online users list
│   │   ├── hooks/
│   │   │   ├── useCollabDoc.js   # Y.js document setup
│   │   │   └── useAwareness.js   # Cursor/user presence
│   │   └── utils/
│   │       └── roomUtils.js   # Room ID generation
│   ├── package.json
│   └── Dockerfile
│
├── server/                    # Node.js WebSocket server
│   ├── src/
│   │   ├── index.js           # Entry point
│   │   ├── wsHandler.js       # y-websocket setup
│   │   ├── roomManager.js     # Room lifecycle management
│   │   ├── redisAdapter.js    # Redis Pub/Sub bridge
│   │   └── auth.js            # Token validation middleware
│   ├── package.json
│   └── Dockerfile
│
├── docker-compose.yml
├── docker-compose.dev.yml
└── README.md
```

---

## 4. Phase 1 — WebSocket Server (Day 1)

### 4.1 Initialize the server

```bash
mkdir collab-editor && cd collab-editor
mkdir server && cd server
npm init -y
npm install ws y-websocket yjs dotenv redis
npm install --save-dev nodemon
```

### 4.2 Basic WebSocket server (`server/src/index.js`)

```javascript
import http from 'http';
import { WebSocketServer } from 'ws';
import { setupWSConnection } from 'y-websocket/bin/utils.js';
import { RoomManager } from './roomManager.js';
import dotenv from 'dotenv';

dotenv.config();

const PORT = process.env.PORT || 1234;
const server = http.createServer((req, res) => {
  // Health check endpoint — important for Docker/cloud health probes
  if (req.url === '/health') {
    res.writeHead(200);
    res.end(JSON.stringify({ status: 'ok', rooms: RoomManager.count() }));
    return;
  }
  res.writeHead(404);
  res.end();
});

const wss = new WebSocketServer({ server });

wss.on('connection', (ws, req) => {
  // Extract room name from URL: ws://server/my-room-id
  const roomName = req.url.slice(1).split('?')[0];

  if (!roomName) {
    ws.close(1008, 'Room name required');
    return;
  }

  console.log(`[${new Date().toISOString()}] Client joined room: ${roomName}`);
  
  RoomManager.join(roomName);

  // y-websocket handles all the CRDT sync protocol
  setupWSConnection(ws, req, { docName: roomName });

  ws.on('close', () => {
    RoomManager.leave(roomName);
    console.log(`[${new Date().toISOString()}] Client left room: ${roomName}`);
  });
});

server.listen(PORT, () => {
  console.log(`WebSocket server running on port ${PORT}`);
});
```

### 4.3 Room Manager (`server/src/roomManager.js`)

```javascript
// Tracks active rooms and client counts for observability
const rooms = new Map(); // roomName → Set of connection timestamps

export const RoomManager = {
  join(roomName) {
    if (!rooms.has(roomName)) rooms.set(roomName, new Set());
    const ts = Date.now();
    rooms.get(roomName).add(ts);
    return ts;
  },

  leave(roomName, ts) {
    if (rooms.has(roomName)) {
      rooms.get(roomName).delete(ts);
      if (rooms.get(roomName).size === 0) {
        rooms.delete(roomName);
      }
    }
  },

  count() {
    return rooms.size;
  },

  getClients(roomName) {
    return rooms.get(roomName)?.size ?? 0;
  },

  // For /stats endpoint — shows all active rooms and client counts
  getStats() {
    const stats = {};
    for (const [room, clients] of rooms.entries()) {
      stats[room] = clients.size;
    }
    return stats;
  }
};
```

### 4.4 Test the server

```bash
# Start server
node src/index.js

# In another terminal, test WebSocket connection
npx wscat -c ws://localhost:1234/test-room
# You should see it connect without errors
```

---

## 5. Phase 2 — Monaco Editor Frontend (Day 1–2)

### 5.1 Initialize React app

```bash
cd ..
npm create vite@latest client -- --template react
cd client
npm install @monaco-editor/react yjs y-websocket y-protocols
```

### 5.2 Basic Editor Component (`client/src/components/Editor.jsx`)

```jsx
import { useEffect, useRef } from 'react';
import MonacoEditor from '@monaco-editor/react';
import { useCollabDoc } from '../hooks/useCollabDoc';

export function Editor({ roomId, username }) {
  const editorRef = useRef(null);
  const { yText, provider, isConnected } = useCollabDoc(roomId, username);

  const handleEditorDidMount = (editor, monaco) => {
    editorRef.current = editor;

    if (!yText) return;

    // Bind Y.js text type to Monaco model
    // This is the key integration — y-monaco handles all sync
    import('y-monaco').then(({ MonacoBinding }) => {
      new MonacoBinding(
        yText,                        // Y.js shared text
        editor.getModel(),            // Monaco text model
        new Set([editor]),            // Monaco editor instances
        provider?.awareness           // Awareness for cursor sharing
      );
    });
  };

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      {/* Connection status indicator */}
      <div style={{
        padding: '4px 12px',
        background: isConnected ? '#22c55e' : '#ef4444',
        color: 'white',
        fontSize: '12px'
      }}>
        {isConnected ? `Connected — Room: ${roomId}` : 'Reconnecting...'}
      </div>

      <MonacoEditor
        height="100%"
        defaultLanguage="javascript"
        theme="vs-dark"
        onMount={handleEditorDidMount}
        options={{
          fontSize: 14,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,    // Handles resize events
        }}
      />
    </div>
  );
}
```

### 5.3 Y.js document hook (`client/src/hooks/useCollabDoc.js`)

```javascript
import { useEffect, useState, useRef } from 'react';
import * as Y from 'yjs';
import { WebsocketProvider } from 'y-websocket';

const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:1234';

// Color palette for user cursors
const USER_COLORS = [
  '#3b82f6', '#ef4444', '#22c55e', '#f59e0b',
  '#8b5cf6', '#06b6d4', '#ec4899', '#14b8a6'
];

export function useCollabDoc(roomId, username) {
  const [yText, setYText] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const docRef = useRef(null);
  const providerRef = useRef(null);

  useEffect(() => {
    if (!roomId) return;

    // Create Y.js document — the shared state container
    const ydoc = new Y.Doc();
    docRef.current = ydoc;

    // Get the shared text type (the actual shared document content)
    const text = ydoc.getText('codemirror');
    setYText(text);

    // Connect to the WebSocket server
    const provider = new WebsocketProvider(WS_URL, roomId, ydoc, {
      connect: true,
      // Exponential backoff reconnection
      WebSocketPolyfill: WebSocket,
      resyncInterval: 10000,   // Re-sync every 10s to handle missed updates
    });
    providerRef.current = provider;

    // Set local user's awareness state (used for cursor colors and names)
    const userColor = USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)];
    provider.awareness.setLocalStateField('user', {
      name: username || `Guest-${Math.floor(Math.random() * 1000)}`,
      color: userColor,
    });

    // Track connection status
    provider.on('status', ({ status }) => {
      setIsConnected(status === 'connected');
    });

    // Cleanup on unmount or room change
    return () => {
      provider.disconnect();
      ydoc.destroy();
    };
  }, [roomId, username]);

  return {
    yText,
    provider: providerRef.current,
    isConnected,
  };
}
```

---

## 6. Phase 3 — CRDT with Y.js (Day 2–3)

### 6.1 What is a CRDT? (Quick theory)

A **Conflict-free Replicated Data Type (CRDT)** is a data structure where concurrent operations from different clients can always be merged without conflicts, guaranteeing eventual consistency.

**The problem CRDTs solve:**

```
Initial state: "Hello"

Client A (at position 5):  inserts "!"  → "Hello!"
Client B (at position 5):  inserts "?"  → "Hello?"

Without CRDT: Result depends on which arrives first → diverged state
With CRDT:    Both operations have unique IDs → "Hello!?" or "Hello?!" consistently on ALL clients
```

**Y.js's approach (YATA — Yet Another Transformation Approach):**

Every character insertion is assigned a globally unique ID: `(clientID, clock)`. When merging concurrent inserts at the same position, Y.js uses a deterministic tie-breaking rule based on clientID to order them identically on every peer.

### 6.2 How Y.js works in your code

```javascript
// Each Y.Doc has a unique clientID (auto-generated UUID)
const ydoc = new Y.Doc();
console.log(ydoc.clientID); // e.g., 3842938492

// Y.Text is a CRDT-backed string
const yText = ydoc.getText('document');

// Inserting at position 0
yText.insert(0, 'Hello');

// Y.js encodes this as:
// { id: [clientID, 0], content: 'Hello', origin: null }

// When synced to peer, peer's Y.js merges it using the CRDT algorithm
// This is fully handled by y-websocket and y-monaco — you don't write this
```

### 6.3 Observing Y.js updates (useful for debugging)

```javascript
// In your dev tools or a debug panel
yText.observe(event => {
  console.log('Delta:', event.changes.delta);
  // Example output:
  // [{ retain: 5 }, { insert: '!' }]
  // This is the Y.js delta format — similar to Quill.js delta
});

// You can also observe raw binary updates (what gets sent over the wire)
ydoc.on('update', (update, origin) => {
  console.log('Update size (bytes):', update.byteLength);
  // Typical keystroke: ~20-50 bytes
});
```

### 6.4 Persistence (persisting docs in Redis)

By default, when all users leave a room, the Y.js document is lost. Add persistence:

```javascript
// server/src/persistence.js
import * as Y from 'yjs';
import { createClient } from 'redis';

const redis = createClient({ url: process.env.REDIS_URL });
await redis.connect();

const DOC_TTL = 60 * 60 * 24 * 7; // 7 days in seconds

export async function persistDoc(roomName, ydoc) {
  const update = Y.encodeStateAsUpdate(ydoc);
  // Store as binary in Redis with TTL
  await redis.set(
    `doc:${roomName}`,
    Buffer.from(update).toString('base64'),
    { EX: DOC_TTL }
  );
}

export async function loadDoc(roomName, ydoc) {
  const stored = await redis.get(`doc:${roomName}`);
  if (stored) {
    const update = Buffer.from(stored, 'base64');
    Y.applyUpdate(ydoc, update);
    console.log(`Loaded persisted doc for room: ${roomName}`);
  }
}
```

---

## 7. Phase 4 — Redis Pub/Sub for Scaling (Day 3–4)

Without Redis, if you run 2+ server instances behind a load balancer, users on different instances can't communicate because WebSocket connections are instance-local.

```
Without Redis:
  User A → Server 1 → broadcasts to Server 1's clients only
  User B → Server 2 → doesn't receive User A's updates!

With Redis Pub/Sub:
  User A → Server 1 → publishes to Redis channel "room:abc"
  Server 2 → subscribed to "room:abc" → receives update → broadcasts to Server 2's clients ✓
```

### 7.1 Redis Pub/Sub adapter (`server/src/redisAdapter.js`)

```javascript
import { createClient } from 'redis';
import * as Y from 'yjs';
import * as encoding from 'lib0/encoding';
import * as decoding from 'lib0/decoding';

// Two separate clients: one for publishing, one for subscribing
// (Redis requires separate clients for pub and sub)
const pub = createClient({ url: process.env.REDIS_URL });
const sub = createClient({ url: process.env.REDIS_URL });

await Promise.all([pub.connect(), sub.connect()]);

const subscribedRooms = new Set();

export async function setupRedisSync(roomName, ydoc, broadcastToRoom) {
  const channel = `yjs:${roomName}`;

  if (!subscribedRooms.has(channel)) {
    subscribedRooms.add(channel);

    // Subscribe to updates from OTHER server instances
    await sub.subscribe(channel, (message) => {
      try {
        const data = JSON.parse(message);

        if (data.origin === process.env.SERVER_ID) return; // Skip own messages

        // Apply the update to our local Y.js doc
        const update = Buffer.from(data.update, 'base64');
        Y.applyUpdate(ydoc, update, 'redis');

        // Broadcast to our local WebSocket clients
        broadcastToRoom(update);
      } catch (err) {
        console.error('Redis message parse error:', err);
      }
    });
  }

  // When our local doc gets an update, publish to Redis
  ydoc.on('update', async (update, origin) => {
    if (origin === 'redis') return; // Don't re-publish Redis updates (avoid loops)

    await pub.publish(channel, JSON.stringify({
      update: Buffer.from(update).toString('base64'),
      origin: process.env.SERVER_ID,  // Tag with our instance ID
      timestamp: Date.now(),
    }));
  });
}
```

### 7.2 Add a SERVER_ID to your environment

```env
# server/.env
PORT=1234
REDIS_URL=redis://localhost:6379
SERVER_ID=server-1   # Change per instance: server-1, server-2, etc.
```

---

## 8. Phase 5 — Presence & Cursor Tracking (Day 4)

This is the feature that makes the editor feel collaborative. Each user's cursor appears in real-time with their name and color.

### 8.1 Y.js Awareness protocol

Y.js includes an **Awareness** protocol — a lightweight pub/sub layer for ephemeral state (cursors, user info, online status) that's separate from the document's persistent CRDT state.

### 8.2 Awareness hook (`client/src/hooks/useAwareness.js`)

```javascript
import { useState, useEffect } from 'react';

export function useAwareness(provider) {
  const [users, setUsers] = useState([]);

  useEffect(() => {
    if (!provider?.awareness) return;

    const updateUsers = () => {
      const states = Array.from(provider.awareness.getStates().entries())
        .filter(([clientId]) => clientId !== provider.awareness.clientID)
        .map(([clientId, state]) => ({
          clientId,
          name: state.user?.name || 'Anonymous',
          color: state.user?.color || '#gray',
          cursor: state.cursor || null,
        }));
      setUsers(states);
    };

    provider.awareness.on('change', updateUsers);
    updateUsers(); // Initial state

    return () => provider.awareness.off('change', updateUsers);
  }, [provider]);

  return users;
}
```

### 8.3 Display online users (`client/src/components/UserPresence.jsx`)

```jsx
import { useAwareness } from '../hooks/useAwareness';

export function UserPresence({ provider }) {
  const users = useAwareness(provider);

  return (
    <div style={{ display: 'flex', gap: '8px', padding: '8px 12px', alignItems: 'center' }}>
      <span style={{ fontSize: '12px', color: '#6b7280' }}>
        {users.length + 1} online
      </span>
      {users.map(user => (
        <div
          key={user.clientId}
          title={user.name}
          style={{
            width: 28,
            height: 28,
            borderRadius: '50%',
            background: user.color,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            fontSize: '11px',
            fontWeight: 'bold',
          }}
        >
          {user.name[0].toUpperCase()}
        </div>
      ))}
    </div>
  );
}
```

---

## 9. Phase 6 — Room Management & Auth (Day 5)

### 9.1 Room join screen (`client/src/components/RoomJoin.jsx`)

```jsx
import { useState } from 'react';
import { nanoid } from 'nanoid';

export function RoomJoin({ onJoin }) {
  const [roomId, setRoomId] = useState('');
  const [username, setUsername] = useState('');

  const handleCreate = () => {
    const newRoomId = nanoid(8); // Short random ID like "xK9mP2qL"
    onJoin(newRoomId, username || `User-${nanoid(4)}`);
  };

  const handleJoin = () => {
    if (roomId.trim()) onJoin(roomId.trim(), username || `User-${nanoid(4)}`);
  };

  return (
    <div style={{ /* centered card styles */ }}>
      <h1>Collab Editor</h1>
      <input
        placeholder="Your name (optional)"
        value={username}
        onChange={e => setUsername(e.target.value)}
      />
      <hr />
      <button onClick={handleCreate}>
        Create New Room
      </button>
      <p>or join existing:</p>
      <input
        placeholder="Room ID"
        value={roomId}
        onChange={e => setRoomId(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && handleJoin()}
      />
      <button onClick={handleJoin}>Join Room</button>
    </div>
  );
}
```

### 9.2 Share link logic

```javascript
// utils/roomUtils.js
export function getRoomUrl(roomId) {
  return `${window.location.origin}?room=${roomId}`;
}

export function getRoomFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get('room');
}

// In App.jsx — parse room from URL on load
const initialRoom = getRoomFromUrl();
if (initialRoom) onJoin(initialRoom, username);
```

---

## 10. Phase 7 — Docker & Deployment (Day 6)

### 10.1 Server Dockerfile (`server/Dockerfile`)

```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY src/ ./src/

EXPOSE 1234

# Use dumb-init to handle signals properly in containers
RUN apk add --no-cache dumb-init
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "src/index.js"]
```

### 10.2 Client Dockerfile (`client/Dockerfile`)

```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG VITE_WS_URL
ENV VITE_WS_URL=$VITE_WS_URL
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
# React Router support
RUN echo 'server { listen 80; location / { try_files $uri $uri/ /index.html; } }' \
    > /etc/nginx/conf.d/default.conf
EXPOSE 80
```

### 10.3 Docker Compose (`docker-compose.yml`)

```yaml
version: '3.9'

services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    command: redis-server --appendonly yes  # Persistence
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5

  server:
    build: ./server
    ports:
      - "1234:1234"
    environment:
      - PORT=1234
      - REDIS_URL=redis://redis:6379
      - SERVER_ID=server-1
    depends_on:
      redis:
        condition: service_healthy
    restart: unless-stopped

  # Scale to 2 instances to demo Redis sync
  server-2:
    build: ./server
    ports:
      - "1235:1234"
    environment:
      - PORT=1234
      - REDIS_URL=redis://redis:6379
      - SERVER_ID=server-2
    depends_on:
      redis:
        condition: service_healthy
    restart: unless-stopped

  client:
    build:
      context: ./client
      args:
        VITE_WS_URL: ws://localhost:1234
    ports:
      - "3000:80"
    depends_on:
      - server

volumes:
  redis_data:
```

### 10.4 One-command startup

```bash
# Build and start everything
docker-compose up --build

# App is now at: http://localhost:3000
# WS server at:  ws://localhost:1234
# Health check:  http://localhost:1234/health
```

---

## 11. Resume-Worthy Numbers to Hit

These are the specific metrics you can measure and put in your resume:

| Metric | Target | How to Measure |
|--------|--------|----------------|
| **Concurrent users** | 50+ | Use `wscat` or a load test script to open 50 connections |
| **Sync latency** | <40ms | `performance.now()` before send, log receipt time on server |
| **Languages supported** | 80+ | Monaco Editor supports this out of the box — just mention it |
| **Cache retrieval** | <10ms | Redis `TIME` command before and after `GET` |
| **Server instances** | 2+ | Run docker-compose with server and server-2 |
| **Document persistence** | 7 days | Set Redis TTL to `60*60*24*7` |
| **Reconnection** | Automatic | Kill server, restart, verify state is preserved |

### Load test script (to hit 50 concurrent connections)

```javascript
// load-test.js — run with: node load-test.js
import WebSocket from 'ws';

const ROOM = 'load-test-room';
const NUM_CLIENTS = 50;
const WS_URL = `ws://localhost:1234/${ROOM}`;

let connected = 0;

for (let i = 0; i < NUM_CLIENTS; i++) {
  const ws = new WebSocket(WS_URL);
  ws.on('open', () => {
    connected++;
    console.log(`Connected: ${connected}/${NUM_CLIENTS}`);
  });
  ws.on('error', (err) => console.error(`Client ${i} error:`, err.message));
}

// After all connect, log the health endpoint
setTimeout(async () => {
  const res = await fetch('http://localhost:1234/health');
  const data = await res.json();
  console.log('Server stats:', data);
}, 3000);
```

---

## 12. Common Pitfalls

### 1. Monaco Editor SSR issues
Monaco doesn't work with SSR (Next.js default). If using Next.js, use dynamic import:
```javascript
const MonacoEditor = dynamic(() => import('@monaco-editor/react'), { ssr: false });
```

### 2. Y.js update loops
When you apply an update from Redis, it triggers another `ydoc.on('update')` event. **Always tag the origin** and skip re-publishing tagged updates (shown in Phase 4).

### 3. WebSocket connections and load balancers
If using a cloud load balancer (AWS ALB, nginx), enable **sticky sessions** (session affinity) so a client always reconnects to the same instance. Without this, reconnections may hit a different instance that doesn't have the WebSocket state.

### 4. Monaco needs a fixed height
Monaco won't render if its container has no height. Always set an explicit height on the container:
```css
.editor-container { height: calc(100vh - 48px); }
```

### 5. Memory leaks on cleanup
Always destroy the Y.js doc and disconnect the provider on component unmount:
```javascript
return () => {
  provider.disconnect();
  ydoc.destroy();
};
```

---

## 13. Resume Bullets (Final)

Use the project name + dates format of your existing resume. Add this entry:

---

**Real-Time Collaborative Code Editor** | React, Node.js, WebSockets, Y.js (CRDT), Redis, Docker — *Month'26*

- Engineered a real-time collaborative code editor supporting **50+ concurrent users** across isolated rooms, achieving **<40ms sync latency** via WebSocket-based delta streaming over a Node.js server
- Implemented **CRDT-based conflict resolution** (Y.js/YATA algorithm) ensuring eventual consistency across concurrent edit sessions with zero data loss under network partition and reconnection scenarios
- Integrated **Monaco Editor** (VS Code's engine) with Y.js bindings for syntax highlighting across **80+ languages**, live multi-cursor presence tracking, and per-user color-coded selections via the Awareness protocol
- Built **Redis Pub/Sub state synchronization** enabling horizontal scaling across **2+ server instances**, with persistent document state (7-day TTL) and sub-10ms cache retrieval on room rejoin
- Containerized the full stack with **Docker Compose**, reducing environment setup to a single command; validated scaling by running simultaneous edit sessions across independent server instances

---

> **GitHub README tip:** Add a GIF of 2 browser windows editing the same document simultaneously. This is the single most effective thing you can do — recruiters spend <30 seconds on a README and a live demo GIF does all the talking.
