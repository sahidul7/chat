import "dotenv/config";
import express from "express";
import cors from "cors";
import http from "node:http";

import { authRouter } from "./routes/auth.js";
import { webhookRouter } from "./routes/webhook.js";
import { apiRouter } from "./routes/api.js";
import { initWebSocketServer, connectedClientCount } from "./services/wsHub.js";
import "./db/index.js"; // ensures tables exist on boot

const app = express();

app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:5173" }));

// The webhook route needs the *raw* body to verify Meta's signature, so it
// gets its own raw-body parser, registered BEFORE the global json() parser
// (Express matches routes in order; once express.json() consumes the body,
// the raw bytes are gone).
app.use(
  "/webhook",
  express.raw({ type: "application/json" }),
  (req, res, next) => {
    req.rawBody = req.body; // Buffer, used for HMAC verification
    next();
  }
);

app.use(express.json());

app.use(authRouter);
app.use(webhookRouter);
app.use(apiRouter);

app.get("/health", (req, res) => {
  res.json({ ok: true, wsClients: connectedClientCount() });
});

const PORT = process.env.PORT || 3001;
const server = http.createServer(app);

initWebSocketServer(server);

server.listen(PORT, () => {
  console.log(`LazyChat backend listening on http://localhost:${PORT}`);
  console.log(`WebSocket endpoint: ws://localhost:${PORT}/ws`);
  if (!process.env.META_APP_ID || process.env.META_APP_ID === "your_meta_app_id") {
    console.warn(
      "\n⚠️  META_APP_ID is not set. Copy .env.example to .env and fill in your Meta App credentials before connecting real Facebook/Instagram accounts.\n"
    );
  }
});
