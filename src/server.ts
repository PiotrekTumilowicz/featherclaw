import http from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import { randomBytes } from "node:crypto";
import { createGame } from "./game/createGame.js";
import { startGame } from "./game/startGame.js";
import { visionFor } from "./game/vision.js";
import { proposeTeam } from "./game/proposeTeam.js";
import { castTeamVote } from "./game/castTeamVote.js";
import { missionSize } from "./game/missionSize.js";
import { castMissionVote } from "./game/castMissionVote.js";
import { assassinGuess } from "./game/assassinGuess.js";
import type { GameState, PlayerId } from "./game/types.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "../public");


type ClientMsg =
  | { type: "create"; name: string }
  | { type: "join"; roomId: string; name: string }
  | { type: "start" }
  | { type: "propose"; team: string[] }
  | { type: "team_vote"; vote: "approve" | "reject" }
  | { type: "mission_vote"; vote: "success" | "fail" }
  | { type: "assassin_guess"; targetId: string };

type Seat = { id: PlayerId; name: string; socket: WebSocket };

type Room = {
  id: string;
  hostId: PlayerId;
  seats: Seat[];
  game: GameState | null;
};

const rooms = new Map<string, Room>();

function send(socket: WebSocket, data: unknown) {
  socket.send(JSON.stringify(data));
}

function publicGame(state: GameState) {
  // Bez ról/drużyn — to sekret
  return {
    phase: state.phase,
    leaderIndex: state.leaderIndex,
    missionIndex: state.missionIndex,
    proposedTeam: state.proposedTeam,
    teamVotes: state.teamVotes,
    missionResults: state.missionResults,
    rejectStreak: state.rejectStreak,
    winner: state.winner,
    players: state.players.map((p) => ({ id: p.id, name: p.name })),
    missionNeed: missionSize(state.players.length, state.missionIndex),
  };
}

function pushToRoom(room: Room) {
  for (const seat of room.seats) {
    if (seat.socket.readyState !== 1) continue;
    if (!room.game) {
      send(seat.socket, {
        type: "state",
        roomId: room.id,
        players: room.seats.map((s) => ({ id: s.id, name: s.name })),
        game: null,
      });
      continue;
    }
    const me = room.game.players.find((p) => p.id === seat.id);
    send(seat.socket, {
      type: "state",
      roomId: room.id,
      game: publicGame(room.game),
      you: {
        id: seat.id,
        name: seat.name,
        role: me?.role,
        team: me?.team,
        vision: visionFor(room.game, seat.id),
        // tylko Twój głos — publicGame celowo bez missionVotes (tajemnica Avalonu)
        missionVote: room.game.missionVotes[seat.id],
      },
    });
  }
}

const server = http.createServer((req, res) => {
    const url = req.url === "/" ? "/index.html" : (req.url ?? "/");
    const filePath = path.join(publicDir, path.normalize(url).replace(/^(\.\.[/\\])+/, ""));
    if (!filePath.startsWith(publicDir)) {
      res.writeHead(403);
      res.end("forbidden");
      return;
    }
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("featherclaw — brak pliku (albo idź na /)\n");
        return;
      }
      const ext = path.extname(filePath);
      const type =
        ext === ".html" ? "text/html; charset=utf-8" :
        ext === ".js" ? "text/javascript; charset=utf-8" :
        ext === ".css" ? "text/css; charset=utf-8" :
        "application/octet-stream";
      res.writeHead(200, { "Content-Type": type });
      res.end(data);
    });
  });

const wss = new WebSocketServer({ server });

wss.on("connection", (socket) => {
  let myRoomId: string | null = null;
  let myId: PlayerId | null = null;

  socket.on("message", (buf) => {
    let msg: ClientMsg;
    try {
      msg = JSON.parse(buf.toString()) as ClientMsg;
    } catch {
      send(socket, { type: "error", message: "zły JSON" });
      return;
    }

    if (msg.type === "create") {
        const nick = msg.name.trim();
        if (!nick) {
          send(socket, { type: "error", message: "podaj nick" });
          return;
        }
        const roomId = randomBytes(3).toString("hex");
        const id = randomBytes(4).toString("hex");
        const room: Room = {
          id: roomId,
          hostId: id,
          seats: [{ id, name: nick, socket }],
          game: null,
        };
        rooms.set(roomId, room);
        myRoomId = roomId;
        myId = id;
        send(socket, { type: "joined", roomId, you: { id, name: nick } });
        pushToRoom(room);
        return;
      }
      
      if (msg.type === "join") {
        const nick = msg.name.trim();
        if (!nick) {
          send(socket, { type: "error", message: "podaj nick" });
          return;
        }
        const room = rooms.get(msg.roomId);
        if (!room) {
          send(socket, { type: "error", message: "brak pokoju" });
          return;
        }
        if (room.game) {
          send(socket, { type: "error", message: "gra już trwa" });
          return;
        }
        const taken = room.seats.some(
          (s) => s.name.toLowerCase() === nick.toLowerCase(),
        );
        if (taken) {
          send(socket, {
            type: "error",
            message: "taki nick już jest w pokoju — wybierz inny",
          });
          return;
        }
        const id = randomBytes(4).toString("hex");
        room.seats.push({ id, name: nick, socket });
        myRoomId = room.id;
        myId = id;
        send(socket, { type: "joined", roomId: room.id, you: { id, name: nick } });
        pushToRoom(room);
        return;
      }

    if (msg.type === "start") {
      if (!myRoomId || !myId) {
        send(socket, { type: "error", message: "najpierw create/join" });
        return;
      }
      const room = rooms.get(myRoomId);
      if (!room) return;
      if (myId !== room.hostId) {
        send(socket, { type: "error", message: "tylko host startuje" });
        return;
      }
      try {
        // createGame wymaga 5–10 graczy — to reguła Avalon z Etapu A
        let game = createGame(
          room.seats.map((s) => ({ id: s.id, name: s.name })),
        );
        game = startGame(game);
        room.game = game;
        pushToRoom(room);
      } catch (e) {
        send(socket, {
          type: "error",
          message: e instanceof Error ? e.message : "start failed",
        });
      }
    }
    if (
        msg.type === "propose" ||
        msg.type === "team_vote" ||
        msg.type === "mission_vote" ||
        msg.type === "assassin_guess"
      ) {
        if (!myRoomId || !myId) {
          send(socket, { type: "error", message: "najpierw create/join" });
          return;
        }
        const room = rooms.get(myRoomId);
        if (!room?.game) {
          send(socket, { type: "error", message: "brak gry" });
          return;
        }
        try {
          if (msg.type === "propose") {
            room.game = proposeTeam(room.game, myId, msg.team);
          } else if (msg.type === "team_vote") {
            room.game = castTeamVote(room.game, myId, msg.vote);
          } else if (msg.type === "mission_vote") {
            room.game = castMissionVote(room.game, myId, msg.vote);
          } else {
            room.game = assassinGuess(room.game, myId, msg.targetId);
          }
          pushToRoom(room);
        } catch (e) {
          send(socket, {
            type: "error",
            message: e instanceof Error ? e.message : "akcja failed",
          });
        }
      }
  });

  socket.on("close", () => {
    if (!myRoomId) return;
    const room = rooms.get(myRoomId);
    if (!room) return;
    room.seats = room.seats.filter((s) => s.socket !== socket);
    if (room.seats.length === 0) rooms.delete(myRoomId);
    else pushToRoom(room);
  });
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`HTTP+WS na http://localhost:${PORT}`);
});