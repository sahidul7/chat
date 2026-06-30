# LazyChat — Full Stack

Real-time social commerce inbox: connect a Facebook Page (and linked
Instagram Business account), receive customer messages live, reply from one
unified inbox.

```
lazychat-fullstack/
├── frontend/   React + Vite app (landing, login, connect, inbox)
└── backend/    Express server (Meta OAuth, webhook receiver, WebSocket)
```

## Quick start

**1. Backend first** — it needs a Meta App and an HTTPS tunnel before
anything real can happen. Full walkthrough in `backend/README.md`.

```bash
cd backend
npm install
cp .env.example .env   # fill in your Meta App credentials
npm run dev
```

**2. Frontend**

```bash
cd frontend
npm install
cp .env.example .env   # point at the backend if not localhost:3001
npm run dev
```

Open the frontend's local URL, click through Get Started → Log In → Connect
with Facebook → you'll land on Facebook's real login dialog. Approve, and
you're redirected back into the inbox. Send your connected Page a message
from another account and watch it arrive live.

## What's real here

Both ends are fully wired: real Facebook OAuth, a real webhook endpoint that
Meta calls, real signature verification, real message storage, and a real
WebSocket pushing new messages into the inbox the instant they arrive — no
simulation, no setTimeout fakery. The one thing you supply is a Meta App
(free, but does require a Meta developer account and, before going live, App
Review for the `pages_messaging` permission) — see `backend/README.md` for
that setup.
