# CodeSync — Real-Time Collaborative Code Editor

A production-grade collaborative code editor built for low-latency multi-user editing. Multiple users can edit the same document simultaneously with live cursors, conflict-free sync via CRDT, and a VS Code-inspired workspace.

## Features

- **Real-time collaboration** — CRDT-powered (Y.js) conflict-free sync across all connected clients
- **Live remote cursors** — see every collaborator's cursor position and name in real time
- **40 programming languages** — Monaco Editor with full syntax highlighting
- **8 editor themes** — VS Code Dark/Light, Monokai, Dracula, Nord, GitHub Light, High Contrast, Solarized Dark
- **Host management** — room creator is host; can kick users, transfer host role, auto-succession on leave
- **Leave confirmation dialog** — export your work before leaving; host can transfer ownership
- **Error diagnostics** — live error count in status bar (JavaScript / TypeScript / JSON / CSS / HTML)
- **Export & Import** — download code with the correct file extension; import files (restricted by workspace language)
- **Persistent language** — workspace language synced via Y.js meta map; preserved when sharing link
- **Shareable links** — `?room=ID&lang=python` URLs let joiners enter with the correct language pre-filled
- **Mandatory username** — required before creating or joining any room
- **Theme selection on landing** — pick your preferred theme before entering the workspace
- **Scalable backend** — optional Redis Pub/Sub for horizontal scaling across multiple server instances
- **Docker Compose** — one-command full-stack deployment

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite |
| Editor | Monaco Editor (`@monaco-editor/react`) |
| CRDT sync | Y.js + y-monaco + y-websocket |
| Real-time | WebSockets (native `ws`) |
| Backend | Node.js (ESM), HTTP + WS on same port |
| Scaling | Redis Pub/Sub (optional) |
| Container | Docker + Docker Compose |

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Browser                              │
│                                                             │
│  ┌──────────────┐    Y.js CRDT     ┌──────────────────┐    │
│  │ Monaco Editor│◄────────────────►│  y-websocket     │    │
│  │  (editing)   │                  │  provider        │    │
│  └──────────────┘                  └────────┬─────────┘    │
│                                             │ WebSocket     │
└─────────────────────────────────────────────┼─────────────-┘
                                              │
                              ┌───────────────▼───────────────┐
                              │      Node.js WS Server        │
                              │  (y-websocket/bin/utils)      │
                              │                               │
                              │  In-memory Y.js doc store     │
                              └───────────────┬───────────────┘
                                              │ (optional)
                                    ┌─────────▼──────────┐
                                    │   Redis Pub/Sub     │
                                    │  (multi-instance)  │
                                    └────────────────────┘
```

**Key design decisions:**
- Y.js CRDTs guarantee convergence without a central lock — any two clients always reach the same document state regardless of network order
- Language and host are stored in `ydoc.getMap('meta')` — a shared persistent map that survives reconnects and propagates to joiners
- Host succession is deterministic: when the host disconnects, all remaining clients independently pick `Math.min(...clientIDs)` — they all choose the same client, so there are no write conflicts on the meta map

## Project Structure

```
collab-editor/
├── client/                        # Vite + React frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── Editor.jsx         # Main workspace (Monaco + Y.js binding)
│   │   │   ├── Toolbar.jsx        # Top bar: export/import/theme/share + presence
│   │   │   ├── StatusBar.jsx      # Bottom bar: chars/latency/room/errors/leave
│   │   │   ├── RoomJoin.jsx       # Animated landing page
│   │   │   ├── UserPresence.jsx   # Avatar cluster + user panel popover
│   │   │   └── LeaveDialog.jsx    # Leave confirmation modal
│   │   ├── hooks/
│   │   │   ├── useCollabDoc.js    # Y.js setup, awareness, host logic, kick/transfer
│   │   │   └── useAwareness.js    # Awareness state → user list
│   │   └── utils/
│   │       ├── constants.js       # 40 languages, 8 themes, EXT_TO_LANG map
│   │       └── roomUtils.js       # URL helpers (room ID, lang param)
│   ├── Dockerfile
│   └── package.json
│
├── server/                        # Node.js WebSocket server
│   ├── src/
│   │   ├── index.js               # WS server + HTTP /health /ping endpoints
│   │   └── roomManager.js         # Room tracking (join/leave/count)
│   ├── Dockerfile
│   └── package.json
│
├── docker-compose.yml             # Production: redis + 2× server + client
├── docker-compose.dev.yml         # Dev: redis only
└── .gitignore
```

## Live Demo

| Service | URL |
|---------|-----|
| App (GitHub Pages) | https://kalpitphogat.github.io/Real-Time-Collaborative-Code-Editor/ |
| WebSocket Server (Fly.io) | wss://codesync-ws-server.fly.dev |

> Fly.io keeps the server running permanently — no cold starts, instant connections.

## Deployment

| Layer | Host | Notes |
|-------|------|-------|
| Client (React) | GitHub Pages | Auto-deploys from `main` via GitHub Actions |
| Server (Node.js WS) | Fly.io (free) | Always-on, no cold start, auto-deploys from `main` |

### One-time Setup

**1. Create a Fly.io account and app**

```bash
# Install flyctl
curl -L https://fly.io/install.sh | sh   # macOS/Linux
# or on Windows: iwr https://fly.io/install.ps1 -useb | iex

# Login
fly auth login

# Launch the server app (run once from the server directory)
cd collab-editor/server
fly launch --name codesync-ws-server --region sin --no-deploy
```

Copy the API token for CI:
```bash
fly tokens create deploy -x 999999h
```

**2. Add GitHub repository secrets**

Go to repo → **Settings → Secrets and variables → Actions → New repository secret**:

| Secret name | Value |
|-------------|-------|
| `FLY_API_TOKEN` | _(token from step 1)_ |
| `VITE_WS_URL` | `wss://codesync-ws-server.fly.dev` |
| `VITE_HTTP_URL` | `https://codesync-ws-server.fly.dev` |

**3. Enable GitHub Pages**

Go to repo → **Settings → Pages → Source: Deploy from a branch → Branch: `gh-pages` → Save**

**4. Push to main**

GitHub Actions automatically deploys both the server (Fly.io) and client (GitHub Pages) on every push to `main`.

---

## Getting Started

### Prerequisites

- Node.js 18+
- npm 9+

### Local Development

```bash
# 1. Clone the repo
git clone https://github.com/kalpitphogat/Real-Time-Collaborative-Code-Editor.git
cd Real-Time-Collaborative-Code-Editor/collab-editor

# 2. Install server dependencies
cd server
npm install

# 3. Install client dependencies
cd ../client
npm install

# 4. Start the server (in one terminal)
cd ../server
node src/index.js

# 5. Start the client dev server (in another terminal)
cd ../client
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

To test collaboration: open the same room URL in two different browser tabs or windows.

### Docker (Full Stack)

```bash
cd collab-editor
docker-compose up --build
```

This starts:
- Redis on port `6379`
- Two WebSocket server instances on ports `1234` and `1235`
- React client (Nginx) on port `3000`

### Environment Variables

**Server** (`server/.env`):

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `1234` | WebSocket server port |
| `REDIS_URL` | _(unset)_ | Redis connection string — enables horizontal scaling |

**Client** (`client/.env`):

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_WS_URL` | `ws://localhost:1234` | WebSocket server URL |
| `VITE_HTTP_URL` | `http://localhost:1234` | HTTP server URL (for latency pings) |

## How It Works

### CRDT Sync (Y.js)

Every keystroke is encoded as a Y.js operation and broadcast over WebSocket. Operations are commutative and idempotent — two clients editing the same region concurrently will always converge to the same result without server-side conflict resolution.

```
User types "hello" at position 3
    → Y.js Op: Insert("hello", pos=3, clientID=42, clock=7)
    → Broadcast to all peers via y-websocket
    → Each peer applies op to their local Y.Doc
    → All docs converge to same state
```

### Awareness (Ephemeral State)

Cursor positions, user names, and host-transfer signals use Y.js Awareness — a separate channel for ephemeral (non-persisted) state. This powers live cursors without polluting the document history.

### Host Succession

When the host disconnects, every remaining client fires the same deterministic logic:

```javascript
const newHostId = Math.min(...remainingClientIDs);
if (myClientId === newHostId) {
  metaMap.set('hostClientId', newHostId); // Only I write this
}
```

All clients agree on `Math.min`, so only one client writes — no conflict.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Server health, room count, Redis status |
| `GET` | `/ping` | Latency probe (returns `{ ts: Date.now() }`) |
| `WS` | `/:roomId` | Y.js WebSocket connection |

## Supported Languages

JavaScript · TypeScript · Python · Java · C++ · C · C# · Go · Rust · Ruby · PHP · Swift · Kotlin · Scala · Dart · R · Lua · Perl · SQL · HTML · CSS · SCSS · LESS · JSON · YAML · XML · Markdown · Shell/Bash · PowerShell · Dockerfile · GraphQL · Protobuf · Terraform/HCL · F# · Julia · Clojure · Elixir · PostgreSQL · Visual Basic · Objective-C

## License

MIT
