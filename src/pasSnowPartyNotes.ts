/**
 * Wspólne notatki stołu Pas Snów — gracze + MG: CRUD, najnowsze na górze.
 */
import { randomBytes } from "node:crypto";
import { db } from "./db.js";
import { GAME_PAS_SNOW } from "./games.js";

db.exec(`
  CREATE TABLE IF NOT EXISTS pas_snow_party_notes (
    id TEXT PRIMARY KEY,
    game_id TEXT NOT NULL DEFAULT 'pas-snow',
    author TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT
  );
`);

db.exec(
  `CREATE INDEX IF NOT EXISTS idx_pas_snow_party_notes_sort
   ON pas_snow_party_notes (game_id, updated_at DESC, created_at DESC)`,
);

export type PasSnowPartyNote = {
  id: string;
  author: string;
  body: string;
  createdAt: string;
  updatedAt: string | null;
};

function rowToNote(row: Record<string, unknown>): PasSnowPartyNote {
  return {
    id: String(row.id),
    author: String(row.author),
    body: String(row.body),
    createdAt: String(row.created_at),
    updatedAt: row.updated_at ? String(row.updated_at) : null,
  };
}

/** Najnowsza aktywność na górze (edycja podnosi wpis). */
export function listPasSnowPartyNotes(tableId: string): PasSnowPartyNote[] {
  const rows = db
    .prepare(
      `SELECT * FROM pas_snow_party_notes
       WHERE game_id = ? AND table_id = ?
       ORDER BY COALESCE(updated_at, created_at) DESC, created_at DESC`,
    )
    .all(GAME_PAS_SNOW, tableId) as Array<Record<string, unknown>>;
  return rows.map(rowToNote);
}

export function createPasSnowPartyNote(
  author: string,
  bodyRaw: string,
  tableId: string,
): { ok: true; note: PasSnowPartyNote } | { ok: false; error: string } {
  const body = bodyRaw.trim();
  if (body.length < 1) return { ok: false, error: "notatka pusta" };
  if (body.length > 8000)
    return { ok: false, error: "notatka max 8000 znaków" };
  const id = randomBytes(8).toString("hex");
  const createdAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO pas_snow_party_notes
     (id, game_id, author, body, created_at, updated_at, table_id)
     VALUES (?, ?, ?, ?, ?, NULL, ?)`,
  ).run(
    id,
    GAME_PAS_SNOW,
    author.trim().slice(0, 48) || "?",
    body,
    createdAt,
    tableId,
  );
  const row = db
    .prepare(`SELECT * FROM pas_snow_party_notes WHERE id = ?`)
    .get(id) as Record<string, unknown>;
  return { ok: true, note: rowToNote(row) };
}

export function updatePasSnowPartyNote(
  id: string,
  bodyRaw: string,
  tableId: string,
): { ok: true; note: PasSnowPartyNote } | { ok: false; error: string } {
  const existing = db
    .prepare(
      `SELECT * FROM pas_snow_party_notes WHERE id = ? AND game_id = ? AND table_id = ?`,
    )
    .get(id, GAME_PAS_SNOW, tableId) as Record<string, unknown> | undefined;
  if (!existing) return { ok: false, error: "brak notatki" };
  const body = bodyRaw.trim();
  if (body.length < 1) return { ok: false, error: "notatka pusta" };
  if (body.length > 8000)
    return { ok: false, error: "notatka max 8000 znaków" };
  const updatedAt = new Date().toISOString();
  db.prepare(
    `UPDATE pas_snow_party_notes SET body = ?, updated_at = ? WHERE id = ?`,
  ).run(body, updatedAt, id);
  const row = db
    .prepare(`SELECT * FROM pas_snow_party_notes WHERE id = ?`)
    .get(id) as Record<string, unknown>;
  return { ok: true, note: rowToNote(row) };
}

export function deletePasSnowPartyNote(
  id: string,
  tableId: string,
): { ok: true } | { ok: false; error: string } {
  const info = db
    .prepare(
      `DELETE FROM pas_snow_party_notes WHERE id = ? AND game_id = ? AND table_id = ?`,
    )
    .run(id, GAME_PAS_SNOW, tableId);
  if (info.changes === 0) return { ok: false, error: "brak notatki" };
  return { ok: true };
}
