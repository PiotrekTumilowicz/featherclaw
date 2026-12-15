import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { db, type DbUser } from "./db.js";

const SCRYPT_KEYLEN = 64;

function hashPassword(password: string, salt: Buffer): Buffer {
  return scryptSync(password, salt, SCRYPT_KEYLEN);
}

function rowToUser(row: Record<string, unknown>): DbUser {
  return {
    id: String(row.id),
    name: String(row.name),
    rooms_created: Number(row.rooms_created) || 0,
    rooms_joined: Number(row.rooms_joined) || 0,
    games_played: Number(row.games_played) || 0,
    wins: Number(row.wins) || 0,
    is_admin: Number(row.is_admin) || 0,
    is_gm: Number(row.is_gm) || 0,
  };
}

function isGmUser(u: DbUser): boolean {
  const nick = u.name.toLowerCase();
  return (
    u.is_gm === 1 ||
    u.is_admin === 1 ||
    nick === "admin" ||
    nick === "konrad" ||
    nick === "luko"
  );
}

export function publicUser(u: DbUser) {
  return {
    id: u.id,
    name: u.name,
    isAdmin: u.is_admin === 1 || u.name.toLowerCase() === "admin",
    isGm: isGmUser(u),
    stats: {
      roomsCreated: u.rooms_created,
      roomsJoined: u.rooms_joined,
      gamesPlayed: u.games_played,
      wins: u.wins,
    },
  };
}

export function registerUser(
  nameRaw: string,
  password: string,
): { ok: true; user: DbUser; token: string } | { ok: false; error: string } {
  const name = nameRaw.trim();
  if (name.length < 2) return { ok: false, error: "nick min. 2 znaki" };
  if (name.length > 24) return { ok: false, error: "nick max. 24 znaki" };
  if (password.length < 4) return { ok: false, error: "hasło min. 4 znaki" };

  const existing = db
    .prepare("SELECT id FROM users WHERE name = ? COLLATE NOCASE")
    .get(name);
  if (existing) return { ok: false, error: "nick zajęty" };

  const id = randomBytes(8).toString("hex");
  const salt = randomBytes(16);
  const hash = hashPassword(password, salt);
  const createdAt = new Date().toISOString();

  const nick = name.toLowerCase();
  const isGm =
    nick === "konrad" || nick === "luko" || nick === "admin" ? 1 : 0;
  db.prepare(
    `INSERT INTO users (id, name, password_hash, password_salt, created_at, is_gm)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(id, name, hash.toString("hex"), salt.toString("hex"), createdAt, isGm);

  const user = getUserById(id)!;
  const token = createSession(user.id);
  return { ok: true, user, token };
}

export function loginUser(
  nameRaw: string,
  password: string,
): { ok: true; user: DbUser; token: string } | { ok: false; error: string } {
  const name = nameRaw.trim();
  const row = db
    .prepare("SELECT * FROM users WHERE name = ? COLLATE NOCASE")
    .get(name) as Record<string, unknown> | undefined;
  if (!row) return { ok: false, error: "zły nick lub hasło" };

  const salt = Buffer.from(String(row.password_salt), "hex");
  const expected = Buffer.from(String(row.password_hash), "hex");
  const actual = hashPassword(password, salt);
  if (
    expected.length !== actual.length ||
    !timingSafeEqual(expected, actual)
  ) {
    return { ok: false, error: "zły nick lub hasło" };
  }

  const user = rowToUser(row);
  const token = createSession(user.id);
  return { ok: true, user, token };
}

/**
 * Zmiana hasła zalogowanego użytkownika.
 * Weryfikuje stary hash (scrypt + timingSafeEqual), zapisuje nowy salt/hash.
 * Nigdy nie loguj plaintext — ta funkcja też nic nie loguje.
 */
export function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): { ok: true } | { ok: false; error: string } {
  if (newPassword.length < 4) return { ok: false, error: "hasło min. 4 znaki" };
  if (currentPassword === newPassword) {
    return { ok: false, error: "nowe hasło musi być inne" };
  }

  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return { ok: false, error: "nie zalogowany" };

  const salt = Buffer.from(String(row.password_salt), "hex");
  const expected = Buffer.from(String(row.password_hash), "hex");
  const actual = hashPassword(currentPassword, salt);
  if (
    expected.length !== actual.length ||
    !timingSafeEqual(expected, actual)
  ) {
    return { ok: false, error: "złe obecne hasło" };
  }

  const nextSalt = randomBytes(16);
  const nextHash = hashPassword(newPassword, nextSalt);
  db.prepare(
    `UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?`,
  ).run(nextHash.toString("hex"), nextSalt.toString("hex"), userId);

  return { ok: true };
}

export function createSession(userId: string): string {
  const token = randomBytes(24).toString("hex");
  db.prepare(
    "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
  ).run(token, userId, new Date().toISOString());
  return token;
}

export function logoutSession(token: string): void {
  db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
}

export function getUserById(id: string): DbUser | null {
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(id) as
    | Record<string, unknown>
    | undefined;
  return row ? rowToUser(row) : null;
}

export function userFromToken(token: string | null | undefined): DbUser | null {
  if (!token) return null;
  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`,
    )
    .get(token) as Record<string, unknown> | undefined;
  return row ? rowToUser(row) : null;
}

export type StatsPatch = {
  roomsCreated?: number;
  roomsJoined?: number;
  gamesPlayed?: number;
  wins?: number;
};

export function bumpUserStats(userId: string, patch: StatsPatch): DbUser | null {
  const u = getUserById(userId);
  if (!u) return null;
  const next = {
    rooms_created: u.rooms_created + (patch.roomsCreated ?? 0),
    rooms_joined: u.rooms_joined + (patch.roomsJoined ?? 0),
    games_played: u.games_played + (patch.gamesPlayed ?? 0),
    wins: u.wins + (patch.wins ?? 0),
  };
  db.prepare(
    `UPDATE users SET
      rooms_created = ?, rooms_joined = ?, games_played = ?, wins = ?
     WHERE id = ?`,
  ).run(
    next.rooms_created,
    next.rooms_joined,
    next.games_played,
    next.wins,
    userId,
  );
  return getUserById(userId);
}

export function resetUserStats(userId: string): DbUser | null {
  db.prepare(
    `UPDATE users SET rooms_created = 0, rooms_joined = 0, games_played = 0, wins = 0
     WHERE id = ?`,
  ).run(userId);
  return getUserById(userId);
}
