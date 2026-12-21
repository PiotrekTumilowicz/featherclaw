/**
 * Sesje Pas Snów należą do mistrza gry.
 * Gracze widzą tylko stół, do którego MG ich dopisał.
 * Admin widzi każdy stół. Stary klucz session-v1 zostaje kopią pierwszego stołu.
 */
import { randomBytes } from "node:crypto";
import { db } from "./db.js";
import { GAME_PAS_SNOW, loadGameKv, saveGameKv } from "./games.js";
import { ensureGameMember } from "./games.js";

db.exec(`
  CREATE TABLE IF NOT EXISTS pas_snow_tables (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    gm_user_id TEXT NOT NULL,
    session_json TEXT,
    characters_json TEXT,
    legacy_mirror INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS pas_snow_table_players (
    table_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    PRIMARY KEY (table_id, user_id)
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS pas_snow_party_notes (
    id TEXT PRIMARY KEY,
    game_id TEXT NOT NULL DEFAULT 'pas-snow',
    author TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT
  );
  CREATE TABLE IF NOT EXISTS pas_snow_dev_notes (
    id TEXT PRIMARY KEY,
    author TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    done_at TEXT
  );
`);

const partyCols = db
  .prepare("PRAGMA table_info(pas_snow_party_notes)")
  .all() as Array<{ name: string }>;
if (!partyCols.some((c) => c.name === "table_id")) {
  db.exec(`ALTER TABLE pas_snow_party_notes ADD COLUMN table_id TEXT`);
}

const devCols = db
  .prepare("PRAGMA table_info(pas_snow_dev_notes)")
  .all() as Array<{ name: string }>;
if (!devCols.some((c) => c.name === "table_id")) {
  db.exec(`ALTER TABLE pas_snow_dev_notes ADD COLUMN table_id TEXT`);
}

export type PasSnowTableRole = "gm" | "player" | "admin";

export type PasSnowTableSummary = {
  id: string;
  title: string;
  gmName: string;
  role: PasSnowTableRole;
  players: string[];
};

type TableRow = {
  id: string;
  title: string;
  gm_user_id: string;
  session_json: string | null;
  characters_json: string | null;
  legacy_mirror: number;
  updated_at: string;
};

function nowIso(): string {
  return new Date().toISOString();
}

function userByName(name: string): { id: string; name: string } | null {
  const row = db
    .prepare(`SELECT id, name FROM users WHERE name = ? COLLATE NOCASE`)
    .get(name.trim()) as { id?: string; name?: string } | undefined;
  if (!row?.id || !row.name) return null;
  return { id: String(row.id), name: String(row.name) };
}

function userName(id: string): string {
  const row = db
    .prepare(`SELECT name FROM users WHERE id = ?`)
    .get(id) as { name?: string } | undefined;
  return row?.name ? String(row.name) : "";
}

function isAdminUser(user: { name: string; is_admin: number }): boolean {
  return user.is_admin === 1 || user.name.toLowerCase() === "admin";
}

function tableRow(id: string): TableRow | null {
  const row = db
    .prepare(
      `SELECT id, title, gm_user_id, session_json, characters_json, legacy_mirror, updated_at
       FROM pas_snow_tables WHERE id = ?`,
    )
    .get(id) as TableRow | undefined;
  return row ?? null;
}

function playerNames(tableId: string): string[] {
  const rows = db
    .prepare(
      `SELECT u.name AS name
       FROM pas_snow_table_players p
       JOIN users u ON u.id = p.user_id
       WHERE p.table_id = ?
       ORDER BY u.name COLLATE NOCASE`,
    )
    .all(tableId) as Array<{ name: string }>;
  return rows.map((r) => String(r.name));
}

function heroNicks(charactersJson: string | null): string[] {
  if (!charactersJson) return [];
  try {
    const parsed = JSON.parse(charactersJson) as {
      heroes?: Array<{ accountNick?: string }>;
    };
    return (parsed.heroes ?? [])
      .map((h) => (h.accountNick || "").trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}

/** Pierwszy stół przejmuje obecną sesję. Nic z session-v1 nie kasujemy. */
export function migrateLegacyPasSnowTable(): void {
  const count = db
    .prepare(`SELECT COUNT(*) AS n FROM pas_snow_tables`)
    .get() as { n: number };
  if (Number(count.n) > 0) return;

  const sessionJson = loadGameKv(GAME_PAS_SNOW, "session-v1");
  const charactersJson = loadGameKv(GAME_PAS_SNOW, "characters-v1");
  if (!sessionJson && !charactersJson) return;

  const gm =
    userByName("LuKo") ||
    userByName("konrad") ||
    userByName("luko");
  if (!gm) return;

  const id = "legacy-v1";
  const at = nowIso();
  db.prepare(
    `INSERT INTO pas_snow_tables
      (id, title, gm_user_id, session_json, characters_json, legacy_mirror, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?)`,
  ).run(id, "Stół", gm.id, sessionJson, charactersJson, at, at);

  const seen = new Set<string>();
  for (const nick of heroNicks(charactersJson)) {
    const user = userByName(nick);
    if (!user || user.id === gm.id || seen.has(user.id)) continue;
    seen.add(user.id);
    db.prepare(
      `INSERT OR IGNORE INTO pas_snow_table_players (table_id, user_id) VALUES (?, ?)`,
    ).run(id, user.id);
  }

  db.prepare(
    `UPDATE pas_snow_party_notes SET table_id = ? WHERE table_id IS NULL OR table_id = ''`,
  ).run(id);
  db.prepare(
    `UPDATE pas_snow_dev_notes SET table_id = ? WHERE table_id IS NULL OR table_id = ''`,
  ).run(id);
}

migrateLegacyPasSnowTable();

export function tableRole(
  user: { id: string; name: string; is_admin: number },
  tableId: string,
): PasSnowTableRole | null {
  const table = tableRow(tableId);
  if (!table) return null;
  if (isAdminUser(user)) return "admin";
  if (table.gm_user_id === user.id) return "gm";
  const player = db
    .prepare(
      `SELECT 1 AS ok FROM pas_snow_table_players WHERE table_id = ? AND user_id = ?`,
    )
    .get(tableId, user.id) as { ok?: number } | undefined;
  return player ? "player" : null;
}

export function listTablesForUser(user: {
  id: string;
  name: string;
  is_admin: number;
}): PasSnowTableSummary[] {
  const rows = db
    .prepare(
      `SELECT id, title, gm_user_id, session_json, characters_json, legacy_mirror, updated_at
       FROM pas_snow_tables
       ORDER BY updated_at DESC`,
    )
    .all() as TableRow[];
  const out: PasSnowTableSummary[] = [];
  for (const row of rows) {
    const role = tableRole(user, row.id);
    if (!role) continue;
    out.push({
      id: row.id,
      title: row.title,
      gmName: userName(row.gm_user_id),
      role,
      players: playerNames(row.id),
    });
  }
  return out;
}

export function loadTableSessionJson(tableId: string): string | null {
  return tableRow(tableId)?.session_json ?? null;
}

export function loadTableCharactersJson(tableId: string): string | null {
  return tableRow(tableId)?.characters_json ?? null;
}

export function saveTableSessionJson(
  tableId: string,
  json: string,
): { ok: true; updatedAt: string } {
  const at = nowIso();
  db.prepare(
    `UPDATE pas_snow_tables SET session_json = ?, updated_at = ? WHERE id = ?`,
  ).run(json, at, tableId);
  const row = tableRow(tableId);
  if (row?.legacy_mirror === 1) saveGameKv(GAME_PAS_SNOW, "session-v1", json);
  return { ok: true, updatedAt: at };
}

export function saveTableCharactersJson(
  tableId: string,
  json: string,
): { ok: true; updatedAt: string } {
  const at = nowIso();
  db.prepare(
    `UPDATE pas_snow_tables SET characters_json = ?, updated_at = ? WHERE id = ?`,
  ).run(json, at, tableId);
  const row = tableRow(tableId);
  if (row?.legacy_mirror === 1) {
    saveGameKv(GAME_PAS_SNOW, "characters-v1", json);
  }
  return { ok: true, updatedAt: at };
}

export function createPasSnowTable(opts: {
  title: string;
  gmName: string;
}):
  | { ok: true; table: PasSnowTableSummary }
  | { ok: false; error: string } {
  const title = opts.title.trim().slice(0, 48) || "Nowa sesja";
  const gm = userByName(opts.gmName);
  if (!gm) return { ok: false, error: "nie ma takiego konta mistrza" };
  const id = randomBytes(6).toString("hex");
  const at = nowIso();
  db.prepare(
    `INSERT INTO pas_snow_tables
      (id, title, gm_user_id, session_json, characters_json, legacy_mirror, created_at, updated_at)
     VALUES (?, ?, ?, NULL, NULL, 0, ?, ?)`,
  ).run(id, title, gm.id, at, at);
  ensureGameMember(gm.id, GAME_PAS_SNOW, "gm");
  return {
    ok: true,
    table: {
      id,
      title,
      gmName: gm.name,
      role: "admin",
      players: [],
    },
  };
}

export function setPasSnowTablePlayers(
  tableId: string,
  names: string[],
):
  | { ok: true; players: string[] }
  | { ok: false; error: string } {
  const table = tableRow(tableId);
  if (!table) return { ok: false, error: "brak sesji" };
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const raw of names) {
    const user = userByName(String(raw ?? ""));
    if (!user) return { ok: false, error: "nie ma konta " + String(raw) };
    if (user.id === table.gm_user_id || seen.has(user.id)) continue;
    seen.add(user.id);
    ids.push(user.id);
  }
  db.prepare(`DELETE FROM pas_snow_table_players WHERE table_id = ?`).run(
    tableId,
  );
  const insert = db.prepare(
    `INSERT INTO pas_snow_table_players (table_id, user_id) VALUES (?, ?)`,
  );
  for (const id of ids) insert.run(tableId, id);
  db.prepare(`UPDATE pas_snow_tables SET updated_at = ? WHERE id = ?`).run(
    nowIso(),
    tableId,
  );
  return { ok: true, players: playerNames(tableId) };
}

export function listAccountNames(): string[] {
  const rows = db
    .prepare(`SELECT name FROM users ORDER BY name COLLATE NOCASE`)
    .all() as Array<{ name: string }>;
  return rows.map((r) => String(r.name));
}

export function assignPasSnowTableGm(
  tableId: string,
  gmName: string,
): { ok: true; gmName: string } | { ok: false; error: string } {
  const table = tableRow(tableId);
  if (!table) return { ok: false, error: "brak sesji" };
  const gm = userByName(gmName);
  if (!gm) return { ok: false, error: "nie ma takiego konta mistrza" };
  db.prepare(
    `UPDATE pas_snow_tables SET gm_user_id = ?, updated_at = ? WHERE id = ?`,
  ).run(gm.id, nowIso(), tableId);
  db.prepare(
    `DELETE FROM pas_snow_table_players WHERE table_id = ? AND user_id = ?`,
  ).run(tableId, gm.id);
  ensureGameMember(gm.id, GAME_PAS_SNOW, "gm");
  return { ok: true, gmName: gm.name };
}
