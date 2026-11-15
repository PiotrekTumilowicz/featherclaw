import http from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import { randomBytes } from "node:crypto";

type ClientMsg =
  | { type: "create"; name: string }
  | { type: "join"; roomId: string; name: string };

type Room = {
  id: string;
  players: { name: string; socket: WebSocket }[];
};

// Pamięć procesu — proste na start; SQLite później (Etap D)
const rooms = new Map<string, Room>();

function send(socket: WebSocket, data: unknown) {
  socket.send(JSON.stringify(data));
}

function broadcast(room: Room, data: unknown) {
  const raw = JSON.stringify(data);
  for (const p of room.players) {
    if (p.socket.readyState === 1) p.socket.send(raw);
  }
}

function publicState(room: Room) {
  return {
    type: "state",
    roomId: room.id,
    players: room.players.map((p) => p.name),
  };
}

const server = http.createServer((_req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("featherclaw serwer OK\n");
});

const wss = new WebSocketServer({ server });

wss.on("connection", (socket) => {
  let myRoomId: string | null = null;

  socket.on("message", (buf) => {
    let msg: ClientMsg;
    try {
      msg = JSON.parse(buf.toString()) as ClientMsg;
    } catch {
      send(socket, { type: "error", message: "zły JSON" });
      return;
    }

    if (msg.type === "create") {
      const id = randomBytes(3).toString("hex"); // krótki kod pokoju
      const room: Room = { id, players: [{ name: msg.name, socket }] };
      rooms.set(id, room);
      myRoomId = id;
      send(socket, { type: "joined", roomId: id, you: msg.name });
      broadcast(room, publicState(room));
      return;
    }

    if (msg.type === "join") {
      const room = rooms.get(msg.roomId);
      if (!room) {
        send(socket, { type: "error", message: "brak pokoju" });
        return;
      }
      room.players.push({ name: msg.name, socket });
      myRoomId = room.id;
      send(socket, { type: "joined", roomId: room.id, you: msg.name });
      broadcast(room, publicState(room));
    }
  });

  socket.on("close", () => {
    if (!myRoomId) return;
    const room = rooms.get(myRoomId);
    if (!room) return;
    room.players = room.players.filter((p) => p.socket !== socket);
    if (room.players.length === 0) rooms.delete(myRoomId);
    else broadcast(room, publicState(room));
  });
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`HTTP+WS na http://localhost:${PORT}`);
});