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
import {
  ALL_ROLES,
  roleDeckLabel,
  rolesForPlayerCount,
  validateRoleDeck,
} from "./game/roles.js";
import type { GameState, PlayerId, Role } from "./game/types.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  bumpUserStats,
  changePassword,
  loginUser,
  logoutSession,
  publicUser,
  registerUser,
  resetUserStats,
  userFromToken,
  type StatsPatch,
} from "./auth.js";
import { dbPath } from "./db.js";
import { assertPasSnowAvatarIds } from "./pasSnowAvatarCatalog.js";
import {
  addCustomTile,
  deleteCustomTile,
  hideBuiltinTile,
  loadMapLibrary,
  readCustomTilePng,
  restoreBuiltinTiles,
} from "./pasSnowMapAssets.js";
import {
  createPost,
  deletePost,
  listAllPosts,
  listPublishedPosts,
  postsFilePath,
  updatePost,
} from "./postsStore.js";
import {
  loadPasSnowCharactersJson,
  savePasSnowCharactersJson,
} from "./pasSnowCharacters.js";
import {
  assignPasSnowTableGm,
  createPasSnowTable,
  listAccountNames,
  listTablesForUser,
  setPasSnowTablePlayers,
  tableRole,
} from "./pasSnowTables.js";
import {
  applyPasSnowPlayerMove,
  applyPasSnowPlayerRoll,
  loadPasSnowSessionJson,
  savePasSnowSessionJson,
} from "./pasSnowSession.js";
import {
  createPasSnowDevNote,
  listPasSnowDevNotes,
  updatePasSnowDevNote,
} from "./pasSnowNotes.js";
import {
  createPasSnowPartyNote,
  deletePasSnowPartyNote,
  listPasSnowPartyNotes,
  updatePasSnowPartyNote,
} from "./pasSnowPartyNotes.js";
import {
  loadUserUiPrefsJson,
  saveUserUiPrefsJson,
} from "./userUiPrefs.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "../public");
/** Prefer Vite build when present (deploy); fall back to legacy public/. */
const webDistDir = path.join(__dirname, "../web/dist");
const staticRoot = fs.existsSync(path.join(webDistDir, "index.html"))
  ? webDistDir
  : publicDir;

function json(
  res: http.ServerResponse,
  status: number,
  body: unknown,
  extraHeaders: Record<string, string> = {},
) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, X-FC-Token, X-Pas-Snow-Table",
    "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    ...extraHeaders,
  });
  res.end(payload);
}

function requireAdmin(req: http.IncomingMessage) {
  const user = userFromToken(bearerToken(req));
  if (!user) return { ok: false as const, status: 401, error: "nie zalogowany" };
  const pub = publicUser(user);
  if (!pub.isAdmin) {
    return { ok: false as const, status: 403, error: "tylko admin" };
  }
  return { ok: true as const, user, pub };
}

function requestedTableId(req: http.IncomingMessage): string {
  const header = req.headers["x-pas-snow-table"];
  if (typeof header === "string" && header.trim()) return header.trim();
  const url = new URL(req.url ?? "/", "http://localhost");
  return (url.searchParams.get("table") ?? "").trim();
}

/** Stół Pas Snów: gracz z listy MG, sam MG albo admin. */
function requirePasSnowTable(
  req: http.IncomingMessage,
  need: "member" | "gm",
) {
  const user = userFromToken(bearerToken(req));
  if (!user) return { ok: false as const, status: 401, error: "nie zalogowany" };
  const visible = listTablesForUser(user);
  let tableId = requestedTableId(req);
  if (!tableId) {
    if (visible.length === 1) tableId = visible[0]!.id;
    else if (visible.length === 0) {
      return { ok: false as const, status: 403, error: "brak sesji dla tego konta" };
    } else {
      return { ok: false as const, status: 409, error: "wybierz sesję" };
    }
  }
  const role = tableRole(user, tableId);
  if (!role) {
    return { ok: false as const, status: 403, error: "brak dostępu do tej sesji" };
  }
  if (need === "gm" && role === "player") {
    return { ok: false as const, status: 403, error: "tylko mistrz gry" };
  }
  return { ok: true as const, user, tableId, role };
}

/** MG otwartego stołu albo admin. */
function requirePasSnowGm(req: http.IncomingMessage) {
  return requirePasSnowTable(req, "gm");
}

function readJson(
  req: http.IncomingMessage,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (c) => chunks.push(c as Buffer));
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8") || "{}";
        resolve(JSON.parse(raw) as Record<string, unknown>);
      } catch {
        reject(new Error("zły JSON"));
      }
    });
    req.on("error", reject);
  });
}

function bearerToken(req: http.IncomingMessage): string | null {
  const h = req.headers.authorization;
  if (h?.startsWith("Bearer ")) {
    const t = h.slice("Bearer ".length).trim();
    if (t) return t;
  }
  // Fallback gdy proxy ucina Authorization (np. część konfiguracji Cloudflare).
  const alt = req.headers["x-fc-token"];
  if (typeof alt === "string" && alt.trim()) return alt.trim();
  if (Array.isArray(alt) && alt[0]?.trim()) return alt[0].trim();
  return null;
}


type ClientMsg =
  | {
      type: "create";
      name: string;
      maxPlayers?: number;
      roles?: Role[];
    }
  | { type: "auth"; token: string }
  | { type: "join"; roomId: string; name: string }
  | { type: "list_rooms" }
  | { type: "leave" }
  | { type: "delete_room" }
  | { type: "kick"; playerId: string }
  | { type: "admin_delete_room"; roomId: string }
  | { type: "setup"; maxPlayers: number; roles: Role[] }
  | { type: "start" }
  | { type: "propose"; team: string[] }
  | { type: "team_vote"; vote: "approve" | "reject" }
  | { type: "mission_vote"; vote: "success" | "fail" }
  | { type: "assassin_guess"; targetId: string };

type Seat = { id: PlayerId; name: string; socket: WebSocket };

type GameLogEntry = { t: number; text: string };

type Room = {
  id: string;
  hostId: PlayerId;
  seats: Seat[];
  game: GameState | null;
  maxPlayers: number;
  roleDeck: Role[];
  /** Pełna historia pokoju — widoczna dla graczy */
  log: GameLogEntry[];
};

function envMinPlayers(): number {
  return Math.max(2, Number(process.env.FC_MIN_PLAYERS) || 5);
}

function parseSetup(
  maxPlayersRaw: unknown,
  rolesRaw: unknown,
): { maxPlayers: number; roleDeck: Role[] } {
  const min = envMinPlayers();
  const maxPlayers = Math.min(
    10,
    Math.max(min, Math.floor(Number(maxPlayersRaw) || min)),
  );
  let roleDeck: Role[];
  if (Array.isArray(rolesRaw) && rolesRaw.length > 0) {
    roleDeck = rolesRaw.filter((r): r is Role =>
      ALL_ROLES.includes(r as Role),
    );
  } else {
    roleDeck = rolesForPlayerCount(maxPlayers);
  }
  validateRoleDeck(roleDeck, maxPlayers);
  return { maxPlayers, roleDeck };
}

const rooms = new Map<string, Room>();

function send(socket: WebSocket, data: unknown) {
  socket.send(JSON.stringify(data));
}

function appendLog(room: Room, text: string) {
  const entry: GameLogEntry = { t: Date.now(), text };
  room.log.push(entry);
  console.log(`[room ${room.id}] ${text}`);
}

function nameOf(game: GameState, id: string): string {
  return game.players.find((p) => p.id === id)?.name ?? id;
}

function namesOf(game: GameState, ids: string[]): string {
  return ids.map((id) => nameOf(game, id)).join(", ");
}

/** Wyrzuć martwe sockety; pusty pokój → kasuj. */
function pruneRoom(room: Room): boolean {
  room.seats = room.seats.filter((s) => s.socket.readyState === 1);
  if (room.seats.length === 0) {
    rooms.delete(room.id);
    return true;
  }
  if (!room.seats.some((s) => s.id === room.hostId)) {
    room.hostId = room.seats[0]!.id;
  }
  return false;
}

function pruneAllRooms() {
  for (const room of [...rooms.values()]) pruneRoom(room);
}

/** Publiczna lista pokoi — bez sekretów gry; do lobby (nie wpisywać ID z pamięci). */
function roomListPayload() {
  pruneAllRooms();
  return [...rooms.values()].map((room) => {
    const host = room.seats.find((s) => s.id === room.hostId);
    return {
      id: room.id,
      players: room.seats.length,
      maxPlayers: room.maxPlayers,
      hostName: host?.name ?? "?",
      open: room.game === null && room.seats.length < room.maxPlayers,
      seatNames: room.seats.map((s) => s.name),
      roles: room.roleDeck,
    };
  });
}

function broadcastRoomList() {
  const payload = { type: "rooms" as const, rooms: roomListPayload() };
  for (const client of wss.clients) {
    if (client.readyState === 1) send(client, payload);
  }
}

function destroyRoom(roomId: string, reason: string) {
  const room = rooms.get(roomId);
  if (!room) return;
  for (const seat of room.seats) {
    if (seat.socket.readyState === 1) {
      send(seat.socket, { type: "left", roomId, reason });
    }
  }
  rooms.delete(roomId);
  broadcastRoomList();
}

function publicGame(state: GameState, room: Room) {
  // Bez ról/drużyn — to sekret; log = pełna historia publiczna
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
    log: room.log,
  };
}

function pushToRoom(room: Room) {
  for (const seat of room.seats) {
    if (seat.socket.readyState !== 1) continue;
    if (!room.game) {
      send(seat.socket, {
        type: "state",
        roomId: room.id,
        hostId: room.hostId,
        players: room.seats.map((s) => ({ id: s.id, name: s.name })),
        game: null,
        maxPlayers: room.maxPlayers,
        roles: room.roleDeck,
        log: room.log,
        you: {
          id: seat.id,
          name: seat.name,
          isHost: seat.id === room.hostId,
        },
      });
      continue;
    }
    const me = room.game.players.find((p) => p.id === seat.id);
    send(seat.socket, {
      type: "state",
      roomId: room.id,
      hostId: room.hostId,
      players: room.game.players.map((p) => ({ id: p.id, name: p.name })),
      game: publicGame(room.game, room),
      maxPlayers: room.maxPlayers,
      roles: room.roleDeck,
      log: room.log,
      you: {
        id: seat.id,
        name: seat.name,
        role: me?.role,
        team: me?.team,
        vision: visionFor(room.game, seat.id),
        // tylko Twój głos — publicGame celowo bez missionVotes (tajemnica Avalonu)
        missionVote: room.game.missionVotes[seat.id],
        isHost: seat.id === room.hostId,
      },
    });
  }
}

/**
 * Wyjście gracza.
 * - host wychodzi → kasujemy cały pokój (reszta dostaje left)
 * - ostatni gracz / pusto po prune → kasujemy pokój
 * - inaczej: zostaje stół, nowy host jeśli trzeba
 */
function leaveRoom(
  roomId: string,
  seatId: PlayerId,
  socket: WebSocket,
): void {
  const room = rooms.get(roomId);
  if (!room) {
    if (socket.readyState === 1) {
      send(socket, { type: "left", roomId });
    }
    broadcastRoomList();
    return;
  }

  const wasHost = room.hostId === seatId;
  const leaving = room.seats.find((s) => s.id === seatId);
  room.seats = room.seats.filter((s) => s.id !== seatId);

  if (socket.readyState === 1) {
    send(socket, { type: "left", roomId, reason: "left" });
  }

  if (wasHost || room.seats.length === 0) {
    appendLog(
      room,
      wasHost
        ? `${leaving?.name ?? "host"} wychodzi — pokój zamknięty`
        : `Pokój pusty — zamknięty`,
    );
    destroyRoom(roomId, wasHost ? "host_left" : "empty");
    return;
  }

  appendLog(room, `${leaving?.name ?? "gracz"} wychodzi z gniazda`);
  pruneRoom(room);
  if (!rooms.has(roomId)) {
    broadcastRoomList();
    return;
  }
  pushToRoom(room);
  broadcastRoomList();
}

function kickFromRoom(
  room: Room,
  targetId: PlayerId,
  reason: string,
): boolean {
  const seat = room.seats.find((s) => s.id === targetId);
  if (!seat) return false;
  if (seat.id === room.hostId) {
    // kick hosta = zamknij pokój
    destroyRoom(room.id, reason);
    return true;
  }
  room.seats = room.seats.filter((s) => s.id !== targetId);
  appendLog(room, `${seat.name} wyrzucony z gniazda`);
  if (seat.socket.readyState === 1) {
    send(seat.socket, { type: "left", roomId: room.id, reason });
  }
  if (pruneRoom(room) || room.seats.length === 0) {
    broadcastRoomList();
    return true;
  }
  pushToRoom(room);
  broadcastRoomList();
  return true;
}

const server = http.createServer((req, res) => {
  const rawUrl = req.url ?? "/";
  const pathname = rawUrl.split("?")[0] ?? "/";

  // CORS preflight (Vite :5173 → API :3000)
  if (req.method === "OPTIONS" && pathname.startsWith("/api/")) {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers":
        "Content-Type, Authorization, X-FC-Token, X-Pas-Snow-Table",
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    });
    res.end();
    return;
  }

  void (async () => {
    try {
      if (pathname === "/api/health" && req.method === "GET") {
        json(res, 200, { ok: true, db: dbPath });
        return;
      }

      if (pathname === "/api/register" && req.method === "POST") {
        const body = await readJson(req);
        const result = registerUser(
          String(body.name ?? ""),
          String(body.password ?? ""),
        );
        if (!result.ok) {
          json(res, 400, { error: result.error });
          return;
        }
        json(res, 201, {
          token: result.token,
          user: publicUser(result.user),
        });
        return;
      }

      if (pathname === "/api/login" && req.method === "POST") {
        const body = await readJson(req);
        const result = loginUser(
          String(body.name ?? ""),
          String(body.password ?? ""),
        );
        if (!result.ok) {
          json(res, 401, { error: result.error });
          return;
        }
        json(res, 200, {
          token: result.token,
          user: publicUser(result.user),
        });
        return;
      }

      if (pathname === "/api/logout" && req.method === "POST") {
        const token = bearerToken(req);
        if (token) logoutSession(token);
        json(res, 200, { ok: true });
        return;
      }

      if (pathname === "/api/me" && req.method === "GET") {
        const user = userFromToken(bearerToken(req));
        if (!user) {
          json(res, 401, { error: "nie zalogowany" });
          return;
        }
        json(res, 200, { user: publicUser(user) });
        return;
      }

      // Wiki admina. Treść nie jest serwowana jako plik publiczny.
      if (pathname === "/api/wiki" && req.method === "GET") {
        const admin = requireAdmin(req);
        if (!admin.ok) {
          json(res, admin.status, { error: admin.error });
          return;
        }
        const doc = new URL(req.url ?? "/", "http://localhost").searchParams.get("doc");
        const file =
          doc === "pas-snow"
            ? "pas-snow-instrukcja.md"
            : doc === "handoff"
              ? "przekazanie-dla-agenta.md"
              : doc && doc !== "wiki"
                ? null
                : "wiki.md";
        if (!file) {
          json(res, 404, { error: "nieznany dokument" });
          return;
        }
        const wikiPath = path.join(__dirname, "../docs", file);
        if (!fs.existsSync(wikiPath)) {
          json(res, 404, { error: "brak wiki" });
          return;
        }
        json(res, 200, {
          markdown: fs.readFileSync(wikiPath, "utf8"),
          path: `docs/${file}`,
        });
        return;
      }

      // Ustawienia UI użytkownika (układ okien Pas Snów, skala mapy…).
      if (pathname === "/api/me/ui-prefs" && req.method === "GET") {
        const user = userFromToken(bearerToken(req));
        if (!user) {
          json(res, 401, { error: "nie zalogowany" });
          return;
        }
        const raw = loadUserUiPrefsJson(user.id);
        let prefs: unknown = null;
        if (raw) {
          try {
            prefs = JSON.parse(raw);
          } catch {
            prefs = null;
          }
        }
        json(res, 200, { prefs });
        return;
      }

      if (pathname === "/api/me/ui-prefs" && req.method === "PUT") {
        const user = userFromToken(bearerToken(req));
        if (!user) {
          json(res, 401, { error: "nie zalogowany" });
          return;
        }
        let body: Record<string, unknown>;
        try {
          body = await readJson(req);
        } catch {
          json(res, 400, { error: "zły JSON" });
          return;
        }
        const prefs = body.prefs ?? body;
        let prefsJson: string;
        try {
          prefsJson = JSON.stringify(prefs);
          JSON.parse(prefsJson);
        } catch {
          json(res, 400, { error: "zły JSON prefs" });
          return;
        }
        if (prefsJson.length > 200_000) {
          json(res, 400, { error: "prefs za duże" });
          return;
        }
        const saved = saveUserUiPrefsJson(user.id, prefsJson);
        json(res, 200, { ok: true, updatedAt: saved.updatedAt });
        return;
      }

      // Zmiana hasła — Bearer/X-FC-Token + obecne + nowe + confirm. Bez logowania plaintext.
      if (pathname === "/api/change-password" && req.method === "POST") {
        let body: Record<string, unknown>;
        try {
          body = await readJson(req);
        } catch {
          json(res, 400, { error: "zły JSON" });
          return;
        }
        const token =
          bearerToken(req) ||
          (typeof body.token === "string" ? body.token.trim() : "") ||
          null;
        const user = userFromToken(token);
        if (!user) {
          json(res, 401, { error: "nie zalogowany — zaloguj się ponownie" });
          return;
        }
        const currentPassword = String(
          body.currentPassword ?? body.oldPassword ?? "",
        ).trim();
        const newPassword = String(body.newPassword ?? "").trim();
        const confirmPassword = String(
          body.confirmPassword ?? body.newPasswordConfirm ?? "",
        ).trim();
        if (!currentPassword || !newPassword) {
          json(res, 400, { error: "podaj obecne i nowe hasło" });
          return;
        }
        if (!confirmPassword) {
          json(res, 400, { error: "potwierdź nowe hasło" });
          return;
        }
        if (confirmPassword !== newPassword) {
          json(res, 400, { error: "potwierdzenie nie pasuje" });
          return;
        }
        const result = changePassword(user.id, currentPassword, newPassword);
        if (!result.ok) {
          json(res, 400, { error: result.error });
          return;
        }
        json(res, 200, { ok: true });
        return;
      }

      if (pathname === "/api/stats/bump" && req.method === "POST") {
        const user = userFromToken(bearerToken(req));
        if (!user) {
          json(res, 401, { error: "nie zalogowany" });
          return;
        }
        const body = await readJson(req);
        const patch: StatsPatch = {
          roomsCreated: Number(body.roomsCreated) || 0,
          roomsJoined: Number(body.roomsJoined) || 0,
          gamesPlayed: Number(body.gamesPlayed) || 0,
          wins: Number(body.wins) || 0,
        };
        const updated = bumpUserStats(user.id, patch);
        json(res, 200, { user: publicUser(updated!) });
        return;
      }

      if (pathname === "/api/stats/reset" && req.method === "POST") {
        const user = userFromToken(bearerToken(req));
        if (!user) {
          json(res, 401, { error: "nie zalogowany" });
          return;
        }
        const updated = resetUserStats(user.id);
        json(res, 200, { user: publicUser(updated!) });
        return;
      }

      // Pas Snów — karty postaci (Gustaw / Imogen / NPC / potwory)
      if (pathname === "/api/pas-snow/characters" && req.method === "GET") {
        // Gracze i MG mogą czytać karty (swoje HP/atrybuty).
        const user = userFromToken(bearerToken(req));
        if (!user) {
          json(res, 401, { error: "nie zalogowany" });
          return;
        }
        const gate = requirePasSnowTable(req, "member");
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        json(res, 200, {
          charactersJson: loadPasSnowCharactersJson(gate.tableId),
        });
        return;
      }

      if (pathname === "/api/pas-snow/characters" && req.method === "PUT") {
        const gate = requirePasSnowGm(req);
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        let body: Record<string, unknown>;
        try {
          body = await readJson(req);
        } catch {
          json(res, 400, { error: "zły JSON" });
          return;
        }
        const raw = body.charactersJson ?? body.state;
        const jsonText =
          typeof raw === "string" ? raw : JSON.stringify(raw ?? null);
        if (!jsonText || jsonText === "null") {
          json(res, 400, { error: "brak danych postaci" });
          return;
        }
        try {
          JSON.parse(jsonText);
          assertPasSnowAvatarIds(jsonText);
        } catch (err) {
          json(res, 400, {
            error: err instanceof Error ? err.message : "zły JSON postaci",
          });
          return;
        }
        const saved = savePasSnowCharactersJson(gate.tableId, jsonText);
        json(res, 200, saved);
        return;
      }

      // Pas Snów — sesja / sceny / pionki (makieta)
      if (pathname === "/api/pas-snow/map-assets" && req.method === "GET") {
        const gate = requirePasSnowTable(req, "member");
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        json(res, 200, loadMapLibrary());
        return;
      }

      if (
        pathname.startsWith("/api/pas-snow/map-assets/file/") &&
        req.method === "GET"
      ) {
        const file = pathname.slice("/api/pas-snow/map-assets/file/".length);
        const id = file.endsWith(".png") ? file.slice(0, -4) : file;
        const png = readCustomTilePng(decodeURIComponent(id));
        if (!png) {
          res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          res.end("brak kafelka\n");
          return;
        }
        res.writeHead(200, {
          "Content-Type": "image/png",
          "Cache-Control": "no-store",
        });
        res.end(png);
        return;
      }

      if (pathname === "/api/pas-snow/map-assets" && req.method === "POST") {
        const gate = requirePasSnowGm(req);
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        let body: Record<string, unknown>;
        try {
          body = await readJson(req);
        } catch {
          json(res, 400, { error: "zły JSON" });
          return;
        }
        const b64 = typeof body.pngBase64 === "string" ? body.pngBase64 : "";
        const name = typeof body.name === "string" ? body.name : "Własny";
        const layer = body.layer === "terrain" ? "terrain" : "object";
        try {
          const png = Buffer.from(b64, "base64");
          const saved = addCustomTile({ name, layer, png });
          json(res, 200, saved.library);
        } catch (err) {
          json(res, 400, {
            error: err instanceof Error ? err.message : "zły PNG",
          });
        }
        return;
      }

      if (pathname === "/api/pas-snow/map-assets/hide" && req.method === "POST") {
        const gate = requirePasSnowGm(req);
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        let body: Record<string, unknown>;
        try {
          body = await readJson(req);
        } catch {
          json(res, 400, { error: "zły JSON" });
          return;
        }
        try {
          json(res, 200, hideBuiltinTile(String(body.id ?? "")));
        } catch (err) {
          json(res, 400, {
            error: err instanceof Error ? err.message : "nie ukryto",
          });
        }
        return;
      }

      if (
        pathname === "/api/pas-snow/map-assets/restore" &&
        req.method === "POST"
      ) {
        const gate = requirePasSnowGm(req);
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        json(res, 200, restoreBuiltinTiles());
        return;
      }

      if (
        pathname.startsWith("/api/pas-snow/map-assets/") &&
        req.method === "DELETE"
      ) {
        const gate = requirePasSnowGm(req);
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        const id = decodeURIComponent(
          pathname.slice("/api/pas-snow/map-assets/".length),
        );
        try {
          json(res, 200, deleteCustomTile(id));
        } catch (err) {
          json(res, 400, {
            error: err instanceof Error ? err.message : "nie usunięto",
          });
        }
        return;
      }

      if (pathname === "/api/pas-snow/tables" && req.method === "GET") {
        const user = userFromToken(bearerToken(req));
        if (!user) {
          json(res, 401, { error: "nie zalogowany" });
          return;
        }
        const pub = publicUser(user);
        json(res, 200, {
          tables: listTablesForUser(user),
          accounts: pub.isAdmin ? listAccountNames() : undefined,
        });
        return;
      }

      if (pathname === "/api/pas-snow/tables" && req.method === "POST") {
        const admin = requireAdmin(req);
        if (!admin.ok) {
          json(res, admin.status, { error: admin.error });
          return;
        }
        const body = await readJson(req);
        const created = createPasSnowTable({
          title: String(body.title ?? ""),
          gmName: String(body.gmName ?? ""),
        });
        if (!created.ok) {
          json(res, 400, { error: created.error });
          return;
        }
        json(res, 201, { table: created.table });
        return;
      }

      if (
        pathname === "/api/pas-snow/tables/players" &&
        req.method === "PUT"
      ) {
        const gate = requirePasSnowGm(req);
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        const body = await readJson(req);
        const names = Array.isArray(body.players)
          ? body.players.map((n) => String(n))
          : [];
        const saved = setPasSnowTablePlayers(gate.tableId, names);
        if (!saved.ok) {
          json(res, 400, { error: saved.error });
          return;
        }
        json(res, 200, { players: saved.players });
        return;
      }

      if (pathname === "/api/pas-snow/tables/gm" && req.method === "PUT") {
        const admin = requireAdmin(req);
        if (!admin.ok) {
          json(res, admin.status, { error: admin.error });
          return;
        }
        const gate = requirePasSnowTable(req, "gm");
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        const body = await readJson(req);
        const saved = assignPasSnowTableGm(
          gate.tableId,
          String(body.gmName ?? ""),
        );
        if (!saved.ok) {
          json(res, 400, { error: saved.error });
          return;
        }
        json(res, 200, { gmName: saved.gmName });
        return;
      }

      if (pathname === "/api/pas-snow/tables/accounts" && req.method === "GET") {
        const gate = requirePasSnowGm(req);
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        json(res, 200, { accounts: listAccountNames() });
        return;
      }

      if (pathname === "/api/pas-snow/session" && req.method === "GET") {
        const gate = requirePasSnowTable(req, "member");
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        json(res, 200, {
          sessionJson: loadPasSnowSessionJson(gate.tableId),
          tableId: gate.tableId,
        });
        return;
      }

      if (pathname === "/api/pas-snow/session" && req.method === "PUT") {
        const gate = requirePasSnowGm(req);
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        let body: Record<string, unknown>;
        try {
          body = await readJson(req);
        } catch {
          json(res, 400, { error: "zły JSON" });
          return;
        }
        const raw = body.sessionJson ?? body.state ?? body.session;
        const jsonText =
          typeof raw === "string" ? raw : JSON.stringify(raw ?? null);
        if (!jsonText || jsonText === "null") {
          json(res, 400, { error: "brak danych sesji" });
          return;
        }
        try {
          JSON.parse(jsonText);
        } catch {
          json(res, 400, { error: "zły JSON sesji" });
          return;
        }
        const saved = savePasSnowSessionJson(gate.tableId, jsonText);
        json(res, 200, saved);
        return;
      }

      // Gracz: własny pionek na scenie live (MG nadal blokuje przez moveBlocked).
      if (pathname === "/api/pas-snow/session/player-move" && req.method === "POST") {
        const gate = requirePasSnowTable(req, "member");
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        const user = gate.user;
        let body: Record<string, unknown>;
        try {
          body = await readJson(req);
        } catch {
          json(res, 400, { error: "zły JSON" });
          return;
        }
        const cellKey = typeof body.cellKey === "string" ? body.cellKey : "";
        const result = applyPasSnowPlayerMove({
          accountNick: user.name,
          cellKey,
          tableId: gate.tableId,
        });
        if (!result.ok) {
          json(res, result.status, { error: result.error });
          return;
        }
        json(res, 200, {
          ok: true,
          updatedAt: result.updatedAt,
          sessionJson: result.sessionJson,
        });
        return;
      }

      // Gracz: wykonaj zlecony rzut (zapis na serwerze — bez pętli polla).
      if (pathname === "/api/pas-snow/session/player-roll" && req.method === "POST") {
        const gate = requirePasSnowTable(req, "member");
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        const user = gate.user;
        const result = applyPasSnowPlayerRoll({
          accountNick: user.name,
          tableId: gate.tableId,
        });
        if (!result.ok) {
          json(res, result.status, { error: result.error });
          return;
        }
        json(res, 200, {
          ok: true,
          updatedAt: result.updatedAt,
          sessionJson: result.sessionJson,
        });
        return;
      }

      // Pas Snów — wspólne notatki stołu (gracze + MG)
      if (pathname === "/api/pas-snow/party-notes" && req.method === "GET") {
        const gate = requirePasSnowTable(req, "member");
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        json(res, 200, { notes: listPasSnowPartyNotes(gate.tableId) });
        return;
      }

      if (pathname === "/api/pas-snow/party-notes" && req.method === "POST") {
        const gate = requirePasSnowTable(req, "member");
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        const user = gate.user;
        const body = await readJson(req);
        const result = createPasSnowPartyNote(
          user.name,
          String(body.body ?? body.message ?? ""),
          gate.tableId,
        );
        if (!result.ok) {
          json(res, 400, { error: result.error });
          return;
        }
        json(res, 201, { note: result.note });
        return;
      }

      if (
        pathname.startsWith("/api/pas-snow/party-notes/") &&
        req.method === "PATCH"
      ) {
        const gate = requirePasSnowTable(req, "member");
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        const id = decodeURIComponent(
          pathname.slice("/api/pas-snow/party-notes/".length),
        );
        const body = await readJson(req);
        const result = updatePasSnowPartyNote(
          id,
          String(body.body ?? body.message ?? ""),
          gate.tableId,
        );
        if (!result.ok) {
          json(res, 404, { error: result.error });
          return;
        }
        json(res, 200, { note: result.note });
        return;
      }

      if (
        pathname.startsWith("/api/pas-snow/party-notes/") &&
        req.method === "DELETE"
      ) {
        const gate = requirePasSnowTable(req, "member");
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        const id = decodeURIComponent(
          pathname.slice("/api/pas-snow/party-notes/".length),
        );
        const result = deletePasSnowPartyNote(id, gate.tableId);
        if (!result.ok) {
          json(res, 404, { error: result.error });
          return;
        }
        json(res, 200, { ok: true });
        return;
      }

      // Pas Snów — notatki MG → autor (Konrad zostawia, Piotr czyta)
      if (pathname === "/api/pas-snow/dev-notes" && req.method === "GET") {
        const gate = requirePasSnowGm(req);
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        json(res, 200, { notes: listPasSnowDevNotes(gate.tableId) });
        return;
      }

      if (pathname === "/api/pas-snow/dev-notes" && req.method === "POST") {
        const gate = requirePasSnowGm(req);
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        const body = await readJson(req);
        const createOpts: { title?: string; kind?: string } = {};
        if (body.title != null) createOpts.title = String(body.title);
        if (body.kind != null) createOpts.kind = String(body.kind);
        const result = createPasSnowDevNote(
          gate.user.name,
          String(body.body ?? body.message ?? ""),
          createOpts,
          gate.tableId,
        );
        if (!result.ok) {
          json(res, 400, { error: result.error });
          return;
        }
        json(res, 201, { note: result.note });
        return;
      }

      if (
        pathname.startsWith("/api/pas-snow/dev-notes/") &&
        req.method === "PATCH"
      ) {
        const gate = requirePasSnowGm(req);
        if (!gate.ok) {
          json(res, gate.status, { error: gate.error });
          return;
        }
        const id = decodeURIComponent(
          pathname.slice("/api/pas-snow/dev-notes/".length),
        );
        const body = await readJson(req);
        const patch: {
          body?: string;
          title?: string;
          kind?: string;
          done?: boolean;
        } = {};
        if (body.body != null) patch.body = String(body.body);
        if (body.title != null) patch.title = String(body.title);
        if (body.kind != null) patch.kind = String(body.kind);
        if (body.done !== undefined) patch.done = Boolean(body.done);
        const result = updatePasSnowDevNote(id, patch, gate.tableId);
        if (!result.ok) {
          json(res, 404, { error: result.error });
          return;
        }
        json(res, 200, { note: result.note });
        return;
      }

      // BezaSpace posts — public list; write = admin (SQLite auth na Pi)
      if (pathname === "/api/posts" && req.method === "GET") {
        const admin = requireAdmin(req);
        if (admin.ok) {
          json(res, 200, {
            posts: listAllPosts(),
            store: postsFilePath(),
            admin: true,
          });
          return;
        }
        json(res, 200, {
          posts: listPublishedPosts(),
          admin: false,
        });
        return;
      }

      if (pathname === "/api/posts" && req.method === "POST") {
        const admin = requireAdmin(req);
        if (!admin.ok) {
          json(res, admin.status, { error: admin.error });
          return;
        }
        const body = await readJson(req);
        const createInput: Parameters<typeof createPost>[0] = {
          title: String(body.title ?? ""),
          published:
            body.published === undefined ? true : Boolean(body.published),
        };
        if (body.excerpt !== undefined) createInput.excerpt = String(body.excerpt);
        if (body.body !== undefined) createInput.body = String(body.body);
        if (body.href !== undefined) createInput.href = String(body.href);
        if (body.date !== undefined) createInput.date = String(body.date);
        if (body.slug !== undefined) createInput.slug = String(body.slug);
        if (body.words !== undefined && body.words !== null) {
          createInput.words = Number(body.words);
        }
        const result = createPost(createInput);
        if (!result.ok) {
          json(res, 400, { error: result.error });
          return;
        }
        json(res, 201, { post: result.post });
        return;
      }

      if (pathname.startsWith("/api/posts/") && req.method === "PUT") {
        const admin = requireAdmin(req);
        if (!admin.ok) {
          json(res, admin.status, { error: admin.error });
          return;
        }
        const id = decodeURIComponent(pathname.slice("/api/posts/".length));
        if (!id) {
          json(res, 400, { error: "brak id" });
          return;
        }
        const body = await readJson(req);
        const patch: Parameters<typeof updatePost>[1] = {};
        if (body.title !== undefined) patch.title = String(body.title);
        if (body.excerpt !== undefined) patch.excerpt = String(body.excerpt);
        if (body.body !== undefined) patch.body = String(body.body);
        if (body.href !== undefined) patch.href = String(body.href);
        if (body.date !== undefined) patch.date = String(body.date);
        if (body.slug !== undefined) patch.slug = String(body.slug);
        if (body.words !== undefined && body.words !== null) {
          patch.words = Number(body.words);
        }
        if (body.published !== undefined) patch.published = Boolean(body.published);
        const result = updatePost(id, patch);
        if (!result.ok) {
          json(res, 400, { error: result.error });
          return;
        }
        json(res, 200, { post: result.post });
        return;
      }

      if (pathname.startsWith("/api/posts/") && req.method === "DELETE") {
        const admin = requireAdmin(req);
        if (!admin.ok) {
          json(res, admin.status, { error: admin.error });
          return;
        }
        const id = decodeURIComponent(pathname.slice("/api/posts/".length));
        if (!id) {
          json(res, 400, { error: "brak id" });
          return;
        }
        const result = deletePost(id);
        if (!result.ok) {
          json(res, 404, { error: result.error });
          return;
        }
        json(res, 200, { ok: true });
        return;
      }

      // Wiki i inne dokumenty repo nie są plikami publicznymi.
      if (pathname === "/docs" || pathname.startsWith("/docs/")) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("not found\n");
        return;
      }

      // SPA: web/dist (prefer) albo legacy public/
      const url = pathname === "/" ? "/index.html" : pathname;
      let filePath = path.join(
        staticRoot,
        path.normalize(url).replace(/^(\.\.[/\\])+/, ""),
      );
      if (!filePath.startsWith(staticRoot)) {
        res.writeHead(403);
        res.end("forbidden");
        return;
      }
      // SPA fallback — nie-API ścieżki bez pliku → index.html
      // NIE dla /assets/*: brakujący hashowany JS/CSS musi dać 404,
      // inaczej stary klient dostaje HTML pod URL .js i trzyma zepsuty cache.
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        const isAsset = pathname.startsWith("/assets/");
        if (
          !isAsset &&
          !pathname.startsWith("/api") &&
          !pathname.startsWith("/ws")
        ) {
          filePath = path.join(staticRoot, "index.html");
        } else if (isAsset) {
          res.writeHead(404, {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "no-store",
          });
          res.end("asset not found\n");
          return;
        }
      }
      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.writeHead(404, {
            "Content-Type": "text/plain; charset=utf-8",
          });
          res.end("featherclaw — brak pliku (albo zbuduj web/dist)\n");
          return;
        }
        const ext = path.extname(filePath);
        const type =
          ext === ".html"
            ? "text/html; charset=utf-8"
            : ext === ".js"
              ? "text/javascript; charset=utf-8"
              : ext === ".css"
                ? "text/css; charset=utf-8"
                : ext === ".svg"
                  ? "image/svg+xml"
                  : ext === ".png"
                    ? "image/png"
                    : ext === ".jpg" || ext === ".jpeg"
                      ? "image/jpeg"
                      : ext === ".webp"
                        ? "image/webp"
                        : ext === ".woff2"
                          ? "font/woff2"
                          : "application/octet-stream";
        // HTML nigdy nie cache'uj — inaczej domena trzyma stary bundle (localhost WS).
        // Hashowane assety z Vite wolno cache'ować długo.
        const cacheControl =
          ext === ".html"
            ? "no-store, no-cache, must-revalidate"
            : ext === ".js" || ext === ".css" || ext === ".woff2"
              ? "public, max-age=31536000, immutable"
              : "public, max-age=86400";
        res.writeHead(200, {
          "Content-Type": type,
          "Cache-Control": cacheControl,
        });
        res.end(data);
      });
    } catch (e) {
      json(res, 500, {
        error: e instanceof Error ? e.message : "server error",
      });
    }
  })();
});

const wss = new WebSocketServer({ server });

wss.on("connection", (socket) => {
  let myRoomId: string | null = null;
  let myId: PlayerId | null = null;
  let myUserId: string | null = null;
  let myUserName: string | null = null;
  let myIsAdmin = false;

  function requireLogin(): boolean {
    if (myUserId && myUserName) return true;
    send(socket, {
      type: "error",
      message: "zaloguj się, żeby grać",
    });
    return false;
  }

  // od razu lista pokoi — lobby nie musi znać ID z pamięci
  send(socket, { type: "rooms", rooms: roomListPayload() });

  socket.on("message", (buf) => {
    let msg: ClientMsg;
    try {
      msg = JSON.parse(buf.toString()) as ClientMsg;
    } catch {
      send(socket, { type: "error", message: "zły JSON" });
      return;
    }

    // pokój mógł zniknąć — wyczyść lokalny binding
    if (myRoomId && !rooms.has(myRoomId)) {
      myRoomId = null;
      myId = null;
    }

    if (msg.type === "auth") {
      const user = userFromToken(msg.token);
      if (!user) {
        myUserId = null;
        myUserName = null;
        myIsAdmin = false;
        send(socket, { type: "auth_ok", ok: false });
        return;
      }
      myUserId = user.id;
      myUserName = user.name;
      myIsAdmin =
        user.is_admin === 1 || user.name.toLowerCase() === "admin";
      send(socket, {
        type: "auth_ok",
        ok: true,
        isAdmin: myIsAdmin,
        name: user.name,
      });
      return;
    }

    if (msg.type === "admin_delete_room") {
      if (!myIsAdmin) {
        send(socket, { type: "error", message: "tylko admin" });
        return;
      }
      if (!rooms.has(msg.roomId)) {
        send(socket, { type: "error", message: "brak pokoju" });
        return;
      }
      destroyRoom(msg.roomId, "admin_deleted");
      return;
    }

    if (msg.type === "create") {
        if (!requireLogin()) return;
        let setup: { maxPlayers: number; roleDeck: Role[] };
        try {
          setup = parseSetup(msg.maxPlayers, msg.roles);
        } catch (e) {
          send(socket, {
            type: "error",
            message: e instanceof Error ? e.message : "zły setup",
          });
          return;
        }
        const nick = myUserName!;
        const roomId = randomBytes(3).toString("hex");
        const id = randomBytes(4).toString("hex");
        const room: Room = {
          id: roomId,
          hostId: id,
          seats: [{ id, name: nick, socket }],
          game: null,
          maxPlayers: setup.maxPlayers,
          roleDeck: setup.roleDeck,
          log: [],
        };
        rooms.set(roomId, room);
        myRoomId = roomId;
        myId = id;
        appendLog(
          room,
          `${nick} tworzy pokój ${roomId} (max ${setup.maxPlayers}). Talía: ${roleDeckLabel(setup.roleDeck)}`,
        );
        send(socket, {
          type: "joined",
          roomId,
          hostId: id,
          you: { id, name: nick, isHost: true },
        });
        pushToRoom(room);
        broadcastRoomList();
        return;
      }

      if (msg.type === "setup") {
        if (!requireLogin()) return;
        if (!myRoomId || !myId) {
          send(socket, { type: "error", message: "najpierw create/join" });
          return;
        }
        const room = rooms.get(myRoomId);
        if (!room) return;
        if (myId !== room.hostId) {
          send(socket, { type: "error", message: "tylko host ustawia stół" });
          return;
        }
        if (room.game) {
          send(socket, { type: "error", message: "gra już trwa" });
          return;
        }
        try {
          const setup = parseSetup(msg.maxPlayers, msg.roles);
          if (room.seats.length > setup.maxPlayers) {
            send(socket, {
              type: "error",
              message: `Za dużo graczy w pokoju (${room.seats.length}/${setup.maxPlayers})`,
            });
            return;
          }
          room.maxPlayers = setup.maxPlayers;
          room.roleDeck = setup.roleDeck;
          appendLog(
            room,
            `Host zmienia stół: max ${setup.maxPlayers}. Talía: ${roleDeckLabel(setup.roleDeck)}`,
          );
          pushToRoom(room);
          broadcastRoomList();
        } catch (e) {
          send(socket, {
            type: "error",
            message: e instanceof Error ? e.message : "zły setup",
          });
        }
        return;
      }

      if (msg.type === "list_rooms") {
        send(socket, { type: "rooms", rooms: roomListPayload() });
        return;
      }

      if (msg.type === "leave") {
        if (!myRoomId || !myId) {
          send(socket, { type: "error", message: "nie jesteś w pokoju" });
          return;
        }
        const rid = myRoomId;
        const sid = myId;
        myRoomId = null;
        myId = null;
        leaveRoom(rid, sid, socket);
        return;
      }

      if (msg.type === "delete_room") {
        if (!myRoomId || !myId) {
          send(socket, { type: "error", message: "nie jesteś w pokoju" });
          return;
        }
        const room = rooms.get(myRoomId);
        if (!room) return;
        if (myId !== room.hostId && !myIsAdmin) {
          send(socket, { type: "error", message: "tylko host/admin usuwa pokój" });
          return;
        }
        const rid = myRoomId;
        myRoomId = null;
        myId = null;
        destroyRoom(rid, "room_deleted");
        return;
      }

      if (msg.type === "kick") {
        if (!myRoomId || !myId) {
          send(socket, { type: "error", message: "nie jesteś w pokoju" });
          return;
        }
        const room = rooms.get(myRoomId);
        if (!room) return;
        if (myId !== room.hostId && !myIsAdmin) {
          send(socket, { type: "error", message: "tylko host/admin kickuje" });
          return;
        }
        if (msg.playerId === myId) {
          send(socket, { type: "error", message: "nie kickuj siebie — użyj Cofnij" });
          return;
        }
        kickFromRoom(room, msg.playerId, "kicked");
        return;
      }
      
      if (msg.type === "join") {
        if (!requireLogin()) return;
        const nick = myUserName!;
        const room = rooms.get(msg.roomId);
        if (!room) {
          send(socket, { type: "error", message: "brak pokoju" });
          return;
        }
        if (room.game) {
          send(socket, { type: "error", message: "gra już trwa" });
          return;
        }
        if (room.seats.length >= room.maxPlayers) {
          send(socket, {
            type: "error",
            message: `pokój pełny (${room.maxPlayers})`,
          });
          return;
        }
        const taken = room.seats.some(
          (s) => s.name.toLowerCase() === nick.toLowerCase(),
        );
        if (taken) {
          send(socket, {
            type: "error",
            message: "to konto już siedzi w tym pokoju",
          });
          return;
        }
        const id = randomBytes(4).toString("hex");
        room.seats.push({ id, name: nick, socket });
        myRoomId = room.id;
        myId = id;
        appendLog(
          room,
          `${nick} dołącza (${room.seats.length}/${room.maxPlayers})`,
        );
        send(socket, {
          type: "joined",
          roomId: room.id,
          hostId: room.hostId,
          you: { id, name: nick, isHost: false },
        });
        pushToRoom(room);
        broadcastRoomList();
        return;
      }

    if (msg.type === "start") {
      if (!requireLogin()) return;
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
        if (room.seats.length !== room.roleDeck.length) {
          throw new Error(
            `Do startu potrzeba ${room.roleDeck.length} graczy (jest ${room.seats.length})`,
          );
        }
        let game = createGame(
          room.seats.map((s) => ({ id: s.id, name: s.name })),
        );
        game = startGame(game, room.roleDeck);
        room.game = game;
        const leader = game.players[game.leaderIndex]!;
        const order = game.players.map((p) => p.name).join(" → ");
        appendLog(
          room,
          `START — losowy stół: ${order}. Talía: ${roleDeckLabel(room.roleDeck)}. Pierwszy układa: ${leader.name}`,
        );
        pushToRoom(room);
        broadcastRoomList();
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
        if (!requireLogin()) return;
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
          const before = room.game;
          const actor = nameOf(before, myId);
          if (msg.type === "propose") {
            room.game = proposeTeam(room.game, myId, msg.team);
            appendLog(
              room,
              `${actor} układa wylot ${(before.missionIndex + 1)}: ${namesOf(room.game, msg.team)} — stado głosuje`,
            );
          } else if (msg.type === "team_vote") {
            const voteSnap = {
              ...before.teamVotes,
              [myId]: msg.vote,
            } as Record<string, "approve" | "reject">;
            const teamSnap = [...before.proposedTeam];
            room.game = castTeamVote(room.game, myId, msg.vote);
            const after = room.game;
            if (after.phase === "team_vote") {
              appendLog(
                room,
                `${actor} oddał głos o skład (${Object.keys(after.teamVotes).length}/${after.players.length})`,
              );
            } else if (after.phase === "mission") {
              const yes = Object.values(voteSnap).filter(
                (v) => v === "approve",
              ).length;
              const no = after.players.length - yes;
              const tally = after.players
                .map((p) => {
                  const v = voteSnap[p.id];
                  return `${p.name}:${v === "approve" ? "OK" : "NIE"}`;
                })
                .join(" · ");
              appendLog(
                room,
                `Skład PUŚZCZONY ${yes}:${no} — ${tally}. Lecą: ${namesOf(after, teamSnap)}`,
              );
            } else if (after.phase === "ended") {
              appendLog(room, `5 odrzuceń pod rząd — EVIL wygrywa`);
            } else if (after.phase === "team_propose") {
              const yes = Object.values(voteSnap).filter(
                (v) => v === "approve",
              ).length;
              const no = before.players.length - yes;
              const tally = before.players
                .map((p) => {
                  const v = voteSnap[p.id];
                  return `${p.name}:${v === "approve" ? "OK" : "NIE"}`;
                })
                .join(" · ");
              const leader = after.players[after.leaderIndex]!;
              appendLog(
                room,
                `Skład ODRZUCONY ${yes}:${no} — ${tally} (seria ${after.rejectStreak}/5). Następny układa: ${leader.name}`,
              );
            }
          } else if (msg.type === "mission_vote") {
            const missionNo = before.missionIndex + 1;
            const voteSnap = {
              ...before.missionVotes,
              [myId]: msg.vote,
            } as Record<string, "success" | "fail">;
            room.game = castMissionVote(room.game, myId, msg.vote);
            const after = room.game;
            if (after.phase === "mission") {
              const got = Object.keys(after.missionVotes).length;
              const need = after.proposedTeam.length;
              appendLog(
                room,
                `${actor} oddał kartę wylotu ${missionNo} (${got}/${need})`,
              );
            } else {
              const result = after.missionResults[before.missionIndex];
              const fails = Object.values(voteSnap).filter(
                (v) => v === "fail",
              ).length;
              appendLog(
                room,
                result === "success"
                  ? `Wylot ${missionNo}: UDANY (sabotaży: ${fails})`
                  : `Wylot ${missionNo}: SPALONY (sabotaży: ${fails})`,
              );
              if (after.phase === "assassin") {
                appendLog(
                  room,
                  `3 udane wyloty — Assassin szuka Merlina`,
                );
              } else if (after.phase === "ended") {
                appendLog(room, `3 spalone wyloty — EVIL wygrywa`);
              } else if (after.phase === "team_propose") {
                const leader = after.players[after.leaderIndex]!;
                appendLog(
                  room,
                  `Następny wylot ${after.missionIndex + 1}. Układa: ${leader.name}`,
                );
              }
            }
          } else {
            const target = nameOf(before, msg.targetId);
            room.game = assassinGuess(room.game, myId, msg.targetId);
            const after = room.game;
            appendLog(
              room,
              after.winner === "evil"
                ? `Assassin (${actor}) trafia Merlina (${target}) — EVIL wygrywa`
                : `Assassin (${actor}) pudłuje (${target}) — GOOD wygrywa`,
            );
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
    if (!myRoomId || !myId) return;
    leaveRoom(myRoomId, myId, socket);
    myRoomId = null;
    myId = null;
  });
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`HTTP+WS na http://localhost:${PORT}`);
  console.log(`SQLite: ${dbPath}`);
});