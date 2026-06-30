// Base URL of the Express backend. In dev this is http://localhost:3001.
// Set VITE_API_URL in a .env file to point at a deployed backend instead.
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";
const WS_URL = API_URL.replace(/^http/, "ws") + "/ws";

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request to ${path} failed with ${res.status}`);
  }
  return res.json();
}

/** Kicks off real Facebook OAuth — full page redirect, not a fetch. */
export function startFacebookConnect() {
  window.location.href = `${API_URL}/auth/facebook`;
}

export function getChannels() {
  return request("/api/channels").then((d) => d.channels);
}

export function getMessages({ pageId, limit } = {}) {
  const params = new URLSearchParams();
  if (pageId) params.set("pageId", pageId);
  if (limit) params.set("limit", limit);
  return request(`/api/messages?${params.toString()}`).then((d) => d.messages);
}

export function getThread({ pageId, senderPsid, limit }) {
  const params = new URLSearchParams({ pageId, senderPsid });
  if (limit) params.set("limit", limit);
  return request(`/api/messages/thread?${params.toString()}`).then((d) => d.messages);
}

export function sendReply({ pageId, senderPsid, platform, text }) {
  return request("/api/messages/reply", {
    method: "POST",
    body: JSON.stringify({ pageId, senderPsid, platform, text }),
  });
}

/**
 * Opens a WebSocket to the backend and calls `onEvent({ type, payload })`
 * for every message the server pushes — most importantly `new_message`,
 * fired the instant a webhook event arrives from Meta.
 * Returns a cleanup function to close the socket.
 */
export function connectRealtime(onEvent) {
  let socket;
  let reconnectTimer;
  let closedByCaller = false;

  function open() {
    socket = new WebSocket(WS_URL);
    socket.onmessage = (e) => {
      try {
        onEvent(JSON.parse(e.data));
      } catch {
        // ignore malformed frames
      }
    };
    socket.onclose = () => {
      if (!closedByCaller) {
        reconnectTimer = setTimeout(open, 2000);
      }
    };
    socket.onerror = () => socket.close();
  }

  open();

  return () => {
    closedByCaller = true;
    clearTimeout(reconnectTimer);
    socket?.close();
  };
}
