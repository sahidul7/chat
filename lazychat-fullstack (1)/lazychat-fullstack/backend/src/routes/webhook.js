import { Router } from "express";
import crypto from "node:crypto";
import { getConnectedPageByPageId, getConnectedPageByIgId, insertMessage } from "../db/index.js";
import { broadcast } from "../services/wsHub.js";

export const webhookRouter = Router();

/**
 * GET /webhook
 * Meta calls this once, when you register the webhook URL in the App
 * Dashboard, to confirm you control the endpoint. Respond with the
 * hub.challenge value if hub.verify_token matches what you configured.
 */
webhookRouter.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === process.env.META_VERIFY_TOKEN) {
    console.log("Webhook verified by Meta.");
    return res.status(200).send(challenge);
  }
  console.warn("Webhook verification failed — token mismatch.");
  return res.sendStatus(403);
});

/**
 * POST /webhook
 * Meta calls this every time a customer sends a message (and for delivery
 * receipts, postbacks, etc). This is the real-time entry point: every event
 * that arrives here gets stored and immediately broadcast over WebSocket to
 * the connected frontend.
 *
 * IMPORTANT: this route must receive the *raw* request body (not pre-parsed
 * JSON) so the signature check below can verify it byte-for-byte — see the
 * express.raw() middleware wired up in server.js for this path.
 */
webhookRouter.post("/webhook", (req, res) => {
  // Acknowledge immediately. Meta requires a fast 200 OK and will retry
  // (and eventually disable the webhook) if you take too long or 4xx/5xx.
  res.status(200).send("EVENT_RECEIVED");

  if (!verifySignature(req)) {
    console.warn("Webhook signature verification failed — ignoring payload.");
    return;
  }

  let body;
  try {
    body = JSON.parse(req.rawBody.toString("utf8"));
  } catch {
    console.warn("Webhook payload was not valid JSON.");
    return;
  }

  if (body.object === "page") {
    handlePageEntries(body.entry ?? []);
  } else if (body.object === "instagram") {
    handleInstagramEntries(body.entry ?? []);
  }
});

function verifySignature(req) {
  const signature = req.get("x-hub-signature-256");
  if (!signature || !req.rawBody) return false;

  const expected =
    "sha256=" +
    crypto.createHmac("sha256", process.env.META_APP_SECRET).update(req.rawBody).digest("hex");

  try {
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    // Buffers of different length -> timingSafeEqual throws
    return false;
  }
}

function handlePageEntries(entries) {
  for (const entry of entries) {
    const pageId = entry.id;
    const page = getConnectedPageByPageId(pageId);
    if (!page) {
      console.warn(`Received webhook for unknown page ${pageId} — ignoring.`);
      continue;
    }

    for (const event of entry.messaging ?? []) {
      // Skip echoes of our own outbound messages — Meta sends those too.
      if (event.message?.is_echo) continue;
      if (!event.message?.text) continue;

      const senderPsid = event.sender.id;
      const text = event.message.text;

      const saved = insertMessage({
        platform: "facebook",
        pageId,
        senderPsid,
        senderName: null, // resolving the customer's display name needs an
                           // extra Graph API call (GET /{psid}) — add it here
                           // if you want names instead of PSIDs in the UI.
        text,
        direction: "inbound",
        rawPayload: event,
      });

      broadcast("new_message", {
        ...saved,
        pageName: page.page_name,
      });
    }
  }
}

function handleInstagramEntries(entries) {
  for (const entry of entries) {
    for (const event of entry.messaging ?? []) {
      if (event.message?.is_echo) continue;
      if (!event.message?.text) continue;

      const igBusinessId = entry.id;
      const page = getConnectedPageByIgId(igBusinessId);
      if (!page) {
        console.warn(`Received webhook for unknown IG account ${igBusinessId} — ignoring.`);
        continue;
      }

      const senderIgsid = event.sender.id;
      const text = event.message.text;

      const saved = insertMessage({
        platform: "instagram",
        pageId: page.page_id,
        senderPsid: senderIgsid,
        senderName: null,
        text,
        direction: "inbound",
        rawPayload: event,
      });

      broadcast("new_message", {
        ...saved,
        pageName: page.ig_username ?? page.page_name,
      });
    }
  }
}
