# LazyChat — Onboarding & Real-Time Inbox (Frontend)

React app implementing the LazyChat flow from your Executive Summary:

1. **Landing page** → Get Started / Log In
2. **Login** (simulated — swap in real auth when you're ready)
3. **Connect channels** → one click, real Facebook OAuth, connects both the
   Page (Messenger) and any linked Instagram Business account
4. **Inbox** → unified message list across Facebook + Instagram, with
   messages arriving live over WebSocket the instant Meta calls your
   webhook — no polling, no refresh

This frontend talks to the companion **`lazychat-backend`** project, which
handles the real Meta OAuth exchange, the webhook receiver, and the
WebSocket broadcast. See that project's README for full setup including
how to register a Meta App.

## Run it locally

```bash
npm install
cp .env.example .env   # point VITE_API_URL at your backend if not localhost:3001
npm run dev
```

Then open the printed local URL (usually `http://localhost:5173`). The
backend must be running for the Connect and Inbox screens to do anything
real — see `../lazychat-backend/README.md`.

## Build for production

```bash
npm run build
```

Output goes to `dist/` — deployable to Vercel, Netlify, or any static host.
Remember to set `VITE_API_URL` to your deployed backend's URL at build time.

## File structure

```
lazychat/
├── index.html
├── package.json
├── vite.config.js
└── src/
    ├── main.jsx     # React entry point
    ├── api.js       # REST + WebSocket client for the backend
    └── App.jsx       # Landing, Auth, ConnectChannels, Inbox
```

