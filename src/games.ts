/**
 * Model: User (konto strony) → Game → rzeczy gry.
 * Hasło jest jedno na konto; rola GM / dane są per gra.
 */
import { db } from "./db.js";

export const GAME_PAS_SNOW = "pas-snow";
export const GAME_FEATHERCLAW = "featherclaw";

export type GameRole = "player" | "gm";

export type GameRow = {
  id: string;
  slug: string;
  name: string;
};

export type GameMembership = {
  gameId: string;
  role: GameRole;
};

db.exec(`
  CREATE TABLE IF NOT EXISTS games (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE COLLATE NOCASE,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS game_members (
    game_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'player',
    created_at TEXT NOT NULL,
    PRIMARY KEY (game_id, user_id),
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS game_kv (
    game_id TEXT NOT NULL,
    key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (game_id, key),
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS game_user_prefs (
    game_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    prefs_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (game_id, user_id),
    FOREIGN KEY (game_id) REFERENCES games(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

function nowIso(): string {
  return new Date().toISOString();
}

function ensureGame(id: string, slug: string, name: string): void {
  db.prepare(
    `INSERT INTO games (id, slug, name, created_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(id) DO NOTHING`,
  ).run(id, slug, name, nowIso());
}

ensureGame(GAME_PAS_SNOW, "pas-snow", "Pas Snów");
ensureGame(GAME_FEATHERCLAW, "featherclaw", "Featherclaw");

/** Stara tabela KV Pas Snów → game_kv. */
db.exec(`
  CREATE TABLE IF NOT EXISTS pas_snow_kv (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

const legacyKv = db
  .prepare(`SELECT key, value, updated_at FROM pas_snow_kv`)
  .all() as Array<{ key: string; value: string; updated_at: string }>;
for (const row of legacyKv) {
  db.prepare(
    `INSERT INTO game_kv (game_id, key, value, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(game_id, key) DO NOTHING`,
  ).run(GAME_PAS_SNOW, row.key, row.value, row.updated_at);
}

/** Stare user_ui_prefs (bez gry) → prefs Pas Snów. */
db.exec(`
  CREATE TABLE IF NOT EXISTS user_ui_prefs (
    user_id TEXT PRIMARY KEY,
    prefs_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);
const legacyPrefs = db
  .prepare(`SELECT user_id, prefs_json, updated_at FROM user_ui_prefs`)
  .all() as Array<{
  user_id: string;
  prefs_json: string;
  updated_at: string;
}>;
for (const row of legacyPrefs) {
  db.prepare(
    `INSERT INTO game_user_prefs (game_id, user_id, prefs_json, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(game_id, user_id) DO NOTHING`,
  ).run(GAME_PAS_SNOW, row.user_id, row.prefs_json, row.updated_at);
}

function upsertMember(gameId: string, userId: string, role: GameRole): void {
  const existing = db
    .prepare(
      `SELECT role FROM game_members WHERE game_id = ? AND user_id = ?`,
    )
    .get(gameId, userId) as { role?: string } | undefined;
  if (!existing) {
    db.prepare(
      `INSERT INTO game_members (game_id, user_id, role, created_at)
       VALUES (?, ?, ?, ?)`,
    ).run(gameId, userId, role, nowIso());
    return;
  }
  // Nie degraduj GM → player przy ponownym starcie serwera.
  if (existing.role !== "gm" && role === "gm") {
    db.prepare(
      `UPDATE game_members SET role = ? WHERE game_id = ? AND user_id = ?`,
    ).run(role, gameId, userId);
  }
}

/** Migracja ról z users.is_gm + znane nicki Pas Snów. */
const allUsers = db
  .prepare(`SELECT id, name, is_gm, is_admin FROM users`)
  .all() as Array<{
  id: string;
  name: string;
  is_gm: number;
  is_admin: number;
}>;

const PAS_SNOW_GM_NICKS = new Set(["luko", "konrad", "admin"]);
const PAS_SNOW_PLAYER_NICKS = new Set(["piter", "imogen", "gustaw"]);

for (const u of allUsers) {
  const nick = String(u.name).toLowerCase();
  const isGm =
    Number(u.is_gm) === 1 ||
    Number(u.is_admin) === 1 ||
    PAS_SNOW_GM_NICKS.has(nick);
  if (isGm) {
    upsertMember(GAME_PAS_SNOW, u.id, "gm");
  } else if (PAS_SNOW_PLAYER_NICKS.has(nick)) {
    upsertMember(GAME_PAS_SNOW, u.id, "player");
  }
}

export function listGames(): GameRow[] {
  return (
    db.prepare(`SELECT id, slug, name FROM games ORDER BY name`).all() as Array<{
      id: string;
      slug: string;
      name: string;
    }>
  ).map((r) => ({ id: r.id, slug: r.slug, name: r.name }));
}

export function getMembership(
  userId: string,
  gameId: string,
): GameMembership | null {
  const row = db
    .prepare(
      `SELECT game_id, role FROM game_members WHERE user_id = ? AND game_id = ?`,
    )
    .get(userId, gameId) as { game_id?: string; role?: string } | undefined;
  if (!row?.game_id) return null;
  const role = row.role === "gm" ? "gm" : "player";
  return { gameId: String(row.game_id), role };
}

export function listMemberships(userId: string): GameMembership[] {
  const rows = db
    .prepare(
      `SELECT game_id, role FROM game_members WHERE user_id = ? ORDER BY game_id`,
    )
    .all(userId) as Array<{ game_id: string; role: string }>;
  return rows.map((r) => ({
    gameId: r.game_id,
    role: r.role === "gm" ? "gm" : "player",
  }));
}

export function isGameGm(userId: string, gameId: string): boolean {
  const m = getMembership(userId, gameId);
  return m?.role === "gm";
}

export function ensureGameMember(
  userId: string,
  gameId: string,
  role: GameRole = "player",
): void {
  upsertMember(gameId, userId, role);
}

export function loadGameKv(gameId: string, key: string): string | null {
  const row = db
    .prepare(`SELECT value FROM game_kv WHERE game_id = ? AND key = ?`)
    .get(gameId, key) as { value?: string } | undefined;
  return row?.value ?? null;
}

export function saveGameKv(
  gameId: string,
  key: string,
  value: string,
): { ok: true; updatedAt: string } {
  const updatedAt = nowIso();
  db.prepare(
    `INSERT INTO game_kv (game_id, key, value, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(game_id, key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`,
  ).run(gameId, key, value, updatedAt);
  return { ok: true, updatedAt };
}

export function loadGameUserPrefsJson(
  gameId: string,
  userId: string,
): string | null {
  const row = db
    .prepare(
      `SELECT prefs_json FROM game_user_prefs WHERE game_id = ? AND user_id = ?`,
    )
    .get(gameId, userId) as { prefs_json?: string } | undefined;
  return row?.prefs_json ?? null;
}

export function saveGameUserPrefsJson(
  gameId: string,
  userId: string,
  prefsJson: string,
): { ok: true; updatedAt: string } {
  const updatedAt = nowIso();
  db.prepare(
    `INSERT INTO game_user_prefs (game_id, user_id, prefs_json, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(game_id, user_id) DO UPDATE SET
       prefs_json = excluded.prefs_json,
       updated_at = excluded.updated_at`,
  ).run(gameId, userId, prefsJson, updatedAt);
  return { ok: true, updatedAt };
}
