import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { db, type DbUser } from "./db.js";
import {
  ensureGameMember,
  GAME_PAS_SNOW,
  isGameGm,
  listMemberships,
} from "./games.js";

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

/** GM Pas Snów = membership gry (nie flaga na całym koncie). */
function isPasSnowGm(u: DbUser): boolean {
  if (u.is_admin === 1 || u.name.toLowerCase() === "admin") return true;
  return isGameGm(u.id, GAME_PAS_SNOW);
}

export function publicUser(u: DbUser) {
  const memberships = listMemberships(u.id);
  return {
    id: u.id,
    name: u.name,
    isAdmin: u.is_admin === 1 || u.name.toLowerCase() === "admin",
    /** Kompatybilność: isGm = MG Pas Snów (główna gra stołowa). */
    isGm: isPasSnowGm(u),
    memberships: memberships.map((m) => ({
      gameId: m.gameId,
      role: m.role,
    })),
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
  const isGmLegacy =
    nick === "konrad" || nick === "luko" || nick === "admin" ? 1 : 0;
  db.prepare(
    `INSERT INTO users (id, name, password_hash, password_salt, created_at, is_gm)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    name,
    hash.toString("hex"),
    salt.toString("hex"),
    createdAt,
    isGmLegacy,
  );

  const user = getUserById(id)!;
  // Rola per gra — nie globalne „MG całej strony”.
  if (isGmLegacy) {
    ensureGameMember(user.id, GAME_PAS_SNOW, "gm");
  } else {
    ensureGameMember(user.id, GAME_PAS_SNOW, "player");
  }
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

  if (!passwordMatchesRow(row, password)) {
    return { ok: false, error: "zły nick lub hasło" };
  }

  const user = rowToUser(row);
  // Upewnij membership Pas Snów (stare konta sprzed migracji).
  const nick = user.name.toLowerCase();
  if (
    user.is_gm === 1 ||
    user.is_admin === 1 ||
    nick === "luko" ||
    nick === "konrad" ||
    nick === "admin"
  ) {
    ensureGameMember(user.id, GAME_PAS_SNOW, "gm");
  } else {
    ensureGameMember(user.id, GAME_PAS_SNOW, "player");
  }
  const token = createSession(user.id);
  return { ok: true, user, token };
}

function passwordMatchesRow(
  row: Record<string, unknown>,
  password: string,
): boolean {
  const saltHex = String(row.password_salt ?? "");
  const hashHex = String(row.password_hash ?? "");
  if (!/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(hashHex)) {
    return false;
  }
  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  if (salt.length < 8 || expected.length !== SCRYPT_KEYLEN) return false;
  const actual = hashPassword(password, salt);
  return (
    expected.length === actual.length && timingSafeEqual(expected, actual)
  );
}

/**
 * Zmiana hasła zalogowanego użytkownika.
 * Weryfikuje stary hash (scrypt + timingSafeEqual), zapisuje nowy salt/hash,
 * potem odczytuje wiersz i sprawdza, że nowe hasło faktycznie przechodzi.
 * Nigdy nie loguj plaintext — ta funkcja też nic nie loguje.
 */
export function changePassword(
  userId: string,
  currentPasswordRaw: string,
  newPasswordRaw: string,
): { ok: true } | { ok: false; error: string } {
  const currentPassword = currentPasswordRaw.trim();
  const newPassword = newPasswordRaw.trim();
  if (!currentPassword || !newPassword) {
    return { ok: false, error: "podaj obecne i nowe hasło" };
  }
  if (newPassword.length < 4) return { ok: false, error: "hasło min. 4 znaki" };
  if (currentPassword === newPassword) {
    return { ok: false, error: "nowe hasło musi być inne" };
  }

  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return { ok: false, error: "nie zalogowany" };

  if (!passwordMatchesRow(row, currentPassword)) {
    return { ok: false, error: "złe obecne hasło" };
  }

  const nextSalt = randomBytes(16);
  const nextHash = hashPassword(newPassword, nextSalt);
  const nextHashHex = nextHash.toString("hex");
  const nextSaltHex = nextSalt.toString("hex");
  const updated = db
    .prepare(
      `UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?`,
    )
    .run(nextHashHex, nextSaltHex, userId);
  if (!updated.changes) {
    return { ok: false, error: "nie udało się zapisać hasła" };
  }

  const verify = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as
    | Record<string, unknown>
    | undefined;
  if (!verify || !passwordMatchesRow(verify, newPassword)) {
    // Przywróć poprzedni hash, żeby konto nie zostało zablokowane.
    db.prepare(
      `UPDATE users SET password_hash = ?, password_salt = ? WHERE id = ?`,
    ).run(String(row.password_hash), String(row.password_salt), userId);
    return { ok: false, error: "zapis hasła nie przeszedł weryfikacji" };
  }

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
