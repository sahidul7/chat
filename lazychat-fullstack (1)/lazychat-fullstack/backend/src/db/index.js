import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataPath = path.join(__dirname, "..", "..", "lazychat-data.json");

// ── tiny file-backed store ───────────────────────────────────────────────
// This is intentionally simple: a JSON file, read into memory, written back
// on every mutation. It needs no native compilation (unlike better-sqlite3)
// so it runs anywhere Node runs, which matters for getting this prototype
// working fast. For real production traffic, swap this module out for
// Postgres or SQLite (better-sqlite3, or a hosted Postgres via `pg`) — the
// function signatures below are the contract the rest of the app relies on,
// so a swap only touches this one file.

function load() {
  if (!fs.existsSync(dataPath)) {
    return { connectedPages: [], messages: [], nextPageRowId: 1, nextMessageId: 1 };
  }
  try {
    return JSON.parse(fs.readFileSync(dataPath, "utf8"));
  } catch {
    return { connectedPages: [], messages: [], nextPageRowId: 1, nextMessageId: 1 };
  }
}

function save(state) {
  fs.writeFileSync(dataPath, JSON.stringify(state, null, 2));
}

let state = load();

export function upsertConnectedPage({ pageId, pageName, pageAccessToken, igBusinessId, igUsername }) {
  const existingIdx = state.connectedPages.findIndex((p) => p.page_id === pageId);
  const row = {
    id: existingIdx >= 0 ? state.connectedPages[existingIdx].id : state.nextPageRowId++,
    page_id: pageId,
    page_name: pageName ?? null,
    page_access_token: pageAccessToken,
    ig_business_id: igBusinessId ?? null,
    ig_username: igUsername ?? null,
    connected_at: existingIdx >= 0 ? state.connectedPages[existingIdx].connected_at : new Date().toISOString(),
  };
  if (existingIdx >= 0) {
    state.connectedPages[existingIdx] = row;
  } else {
    state.connectedPages.push(row);
  }
  save(state);
  return row;
}

export function getConnectedPageByPageId(pageId) {
  return state.connectedPages.find((p) => p.page_id === pageId) ?? null;
}

export function getConnectedPageByIgId(igBusinessId) {
  return state.connectedPages.find((p) => p.ig_business_id === igBusinessId) ?? null;
}

export function listConnectedPages() {
  return [...state.connectedPages].sort((a, b) => (a.connected_at < b.connected_at ? 1 : -1));
}

export function insertMessage({ platform, pageId, senderPsid, senderName, text, direction, rawPayload }) {
  const row = {
    id: state.nextMessageId++,
    platform,
    page_id: pageId,
    sender_psid: senderPsid,
    sender_name: senderName ?? null,
    text: text ?? null,
    direction,
    raw_payload: rawPayload ? JSON.stringify(rawPayload) : null,
    created_at: new Date().toISOString(),
  };
  state.messages.push(row);
  save(state);
  return row;
}

export function listMessages({ pageId, limit = 100 } = {}) {
  let rows = state.messages;
  if (pageId) rows = rows.filter((m) => m.page_id === pageId);
  return [...rows].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, limit);
}

export function listMessagesForSender({ pageId, senderPsid, limit = 100 }) {
  return state.messages
    .filter((m) => m.page_id === pageId && m.sender_psid === senderPsid)
    .sort((a, b) => (a.created_at > b.created_at ? 1 : -1))
    .slice(0, limit);
}
