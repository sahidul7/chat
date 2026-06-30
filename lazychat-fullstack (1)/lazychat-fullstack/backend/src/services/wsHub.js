import { WebSocketServer } from "ws";

let wss = null;
const clients = new Set();

export function initWebSocketServer(httpServer) {
  wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (socket) => {
    clients.add(socket);
    socket.send(JSON.stringify({ type: "connected", payload: { ok: true } }));

    socket.on("close", () => clients.delete(socket));
    socket.on("error", () => clients.delete(socket));

    // Heartbeat so dead connections (e.g. laptop sleep) get cleaned up
    // instead of silently piling up in `clients`.
    socket.isAlive = true;
    socket.on("pong", () => { socket.isAlive = true; });
  });

  const heartbeat = setInterval(() => {
    for (const socket of clients) {
      if (socket.isAlive === false) {
        clients.delete(socket);
        socket.terminate();
        continue;
      }
      socket.isAlive = false;
      socket.ping();
    }
  }, 30_000);

  wss.on("close", () => clearInterval(heartbeat));

  return wss;
}

/** Broadcasts an event to every connected frontend client. */
export function broadcast(type, payload) {
  const data = JSON.stringify({ type, payload });
  for (const socket of clients) {
    if (socket.readyState === socket.OPEN) {
      socket.send(data);
    }
  }
}

export function connectedClientCount() {
  return clients.size;
}
