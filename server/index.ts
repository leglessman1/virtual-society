import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer, type WebSocket } from "ws";
import { SNAPSHOT_HZ, TICK_HZ } from "../shared/constants";
import type { ClientMessage } from "../shared/types";
import { TownGame } from "./game";

const PORT = Number(process.env.PORT ?? 2567);
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DIST = join(ROOT, "dist");

const game = new TownGame();
const sockets = new Map<string, WebSocket>();

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

const server = createServer(async (req, res) => {
  const url = req.url ?? "/";
  if (url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, town: game.townState() }));
    return;
  }

  if (!existsSync(DIST)) {
    res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
    res.end("Virtual Society server is running. Start the Vite client with npm run dev.");
    return;
  }

  const safe = normalize(url.split("?")[0] ?? "/").replace(/^(\.\.[/\\])+/, "");
  let filePath = join(DIST, safe === "/" ? "index.html" : safe);
  if (!filePath.startsWith(DIST)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }
  if (!existsSync(filePath)) filePath = join(DIST, "index.html");
  try {
    const body = await readFile(filePath);
    res.writeHead(200, { "content-type": MIME[extname(filePath)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
});

const wss = new WebSocketServer({ server, path: "/ws" });

game.onPlayerMessage((playerId, message) => {
  const socket = sockets.get(playerId);
  if (socket && socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify(message));
  }
});

game.onBroadcast((message) => {
  const raw = JSON.stringify(message);
  for (const socket of sockets.values()) {
    if (socket.readyState === socket.OPEN) socket.send(raw);
  }
});

wss.on("connection", (socket) => {
  let playerId: string | null = null;

  socket.on("message", (data) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(String(data)) as ClientMessage;
    } catch {
      socket.send(JSON.stringify({ type: "error", text: "Bad message." }));
      return;
    }

    if (msg.type === "join") {
      if (playerId) return;
      const result = game.join(msg.name);
      if (result.error) {
        socket.send(JSON.stringify({ type: "error", text: result.error }));
        return;
      }
      playerId = result.citizen.id;
      sockets.set(playerId, socket);
      socket.send(JSON.stringify(game.welcomeFor(result.citizen)));
      return;
    }

    if (!playerId) {
      socket.send(JSON.stringify({ type: "error", text: "Join first." }));
      return;
    }

    if (msg.type === "pose") {
      game.setPose(playerId, msg.x, msg.y, msg.z, msg.yaw);
    } else if (msg.type === "interact") {
      game.interact(playerId, msg.targetId);
    } else if (msg.type === "eat") {
      game.eat(playerId);
    }
  });

  socket.on("close", () => {
    if (!playerId) return;
    sockets.delete(playerId);
    game.leave(playerId);
  });
});

let last = Date.now();
setInterval(() => {
  const now = Date.now();
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  game.tick(dt);
}, 1000 / TICK_HZ);

setInterval(() => {
  for (const id of sockets.keys()) {
    const snap = game.snapshotFor(id);
    const socket = sockets.get(id);
    if (snap && socket && socket.readyState === socket.OPEN) {
      socket.send(JSON.stringify(snap));
    }
  }
}, 1000 / SNAPSHOT_HZ);

server.listen(PORT, () => {
  console.log(`Virtual Society server listening on http://localhost:${PORT}`);
});
