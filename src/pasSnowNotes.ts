/**
 * Notatki MG (Konrad) → autor gry (Piotr).
 * Trzymane w SQLite na Pi, żeby działały między urządzeniami.
 */
import { randomBytes } from "node:crypto";
import { db } from "./db.js";

db.exec(`
  CREATE TABLE IF NOT EXISTS pas_snow_dev_notes (
    id TEXT PRIMARY KEY,
    author TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    done_at TEXT
  );
`);

export type PasSnowDevNote = {
  id: string;
  author: string;
  body: string;
  createdAt: string;
  done: boolean;
  doneAt: string | null;
};

function rowToNote(row: Record<string, unknown>): PasSnowDevNote {
  return {
    id: String(row.id),
    author: String(row.author),
    body: String(row.body),
    createdAt: String(row.created_at),
    done: Number(row.done) === 1,
    doneAt: row.done_at ? String(row.done_at) : null,
  };
}

export function listPasSnowDevNotes(): PasSnowDevNote[] {
  const rows = db
    .prepare(
      `SELECT * FROM pas_snow_dev_notes
       ORDER BY done ASC, created_at DESC`,
    )
    .all() as Array<Record<string, unknown>>;
  return rows.map(rowToNote);
}

export function createPasSnowDevNote(
  author: string,
  bodyRaw: string,
): { ok: true; note: PasSnowDevNote } | { ok: false; error: string } {
  const body = bodyRaw.trim();
  if (body.length < 2) return { ok: false, error: "notatka za krótka" };
  if (body.length > 4000) return { ok: false, error: "notatka max 4000 znaków" };
  const id = randomBytes(8).toString("hex");
  const createdAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO pas_snow_dev_notes (id, author, body, created_at, done)
     VALUES (?, ?, ?, ?, 0)`,
  ).run(id, author.trim() || "MG", body, createdAt);
  const row = db
    .prepare(`SELECT * FROM pas_snow_dev_notes WHERE id = ?`)
    .get(id) as Record<string, unknown>;
  return { ok: true, note: rowToNote(row) };
}

export function setPasSnowDevNoteDone(
  id: string,
  done: boolean,
): { ok: true; note: PasSnowDevNote } | { ok: false; error: string } {
  const existing = db
    .prepare(`SELECT id FROM pas_snow_dev_notes WHERE id = ?`)
    .get(id);
  if (!existing) return { ok: false, error: "brak notatki" };
  const doneAt = done ? new Date().toISOString() : null;
  db.prepare(
    `UPDATE pas_snow_dev_notes SET done = ?, done_at = ? WHERE id = ?`,
  ).run(done ? 1 : 0, doneAt, id);
  const row = db
    .prepare(`SELECT * FROM pas_snow_dev_notes WHERE id = ?`)
    .get(id) as Record<string, unknown>;
  return { ok: true, note: rowToNote(row) };
}
