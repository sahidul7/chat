import { Router } from "express";
import {
  listConnectedPages,
  listMessages,
  listMessagesForSender,
  insertMessage,
  getConnectedPageByPageId,
} from "../db/index.js";
import { sendMessengerText, sendInstagramText } from "../services/metaGraph.js";
import { broadcast } from "../services/wsHub.js";

export const apiRouter = Router();

/** GET /api/channels — which Pages/IG accounts are connected. */
apiRouter.get("/api/channels", (req, res) => {
  const pages = listConnectedPages().map((p) => ({
    pageId: p.page_id,
    pageName: p.page_name,
    igUsername: p.ig_username,
    connectedAt: p.connected_at,
  }));
  res.json({ channels: pages });
});

/** GET /api/messages — recent inbound+outbound messages across all channels. */
apiRouter.get("/api/messages", (req, res) => {
  const { pageId, limit } = req.query;
  const rows = listMessages({ pageId, limit: limit ? Number(limit) : 100 });
  res.json({ messages: rows });
});

/** GET /api/messages/thread — full conversation with one customer. */
apiRouter.get("/api/messages/thread", (req, res) => {
  const { pageId, senderPsid, limit } = req.query;
  if (!pageId || !senderPsid) {
    return res.status(400).json({ error: "pageId and senderPsid are required." });
  }
  const rows = listMessagesForSender({ pageId, senderPsid, limit: limit ? Number(limit) : 200 });
  res.json({ messages: rows });
});

/**
 * POST /api/messages/reply
 * Sends a reply back to the customer through the right platform's Send API,
 * then stores + broadcasts it so the sender's own UI updates immediately too.
 */
apiRouter.post("/api/messages/reply", async (req, res) => {
  const { pageId, senderPsid, platform, text } = req.body ?? {};
  if (!pageId || !senderPsid || !platform || !text) {
    return res.status(400).json({ error: "pageId, senderPsid, platform, and text are required." });
  }

  const page = getConnectedPageByPageId(pageId);
  if (!page) {
    return res.status(404).json({ error: `No connected page with id ${pageId}.` });
  }

  try {
    if (platform === "facebook") {
      await sendMessengerText({ pageAccessToken: page.page_access_token, recipientPsid: senderPsid, text });
    } else if (platform === "instagram") {
      await sendInstagramText({ pageAccessToken: page.page_access_token, recipientIgsid: senderPsid, text });
    } else {
      return res.status(400).json({ error: `Unknown platform "${platform}".` });
    }

    const saved = insertMessage({
      platform,
      pageId,
      senderPsid,
      senderName: null,
      text,
      direction: "outbound",
      rawPayload: null,
    });

    broadcast("new_message", { ...saved, pageName: page.page_name });

    res.json({ ok: true, message: saved });
  } catch (err) {
    console.error("Failed to send reply:", err);
    res.status(502).json({ error: "Failed to send message via Meta API.", detail: err.message });
  }
});
