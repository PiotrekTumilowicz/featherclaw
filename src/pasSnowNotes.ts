/**
 * Notatki MG → autor gry. Scoped do game_id (Pas Snów).
 */
import { randomBytes } from "node:crypto";
import { db } from "./db.js";
import { GAME_PAS_SNOW } from "./games.js";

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

const noteCols = db
  .prepare("PRAGMA table_info(pas_snow_dev_notes)")
  .all() as Array<{ name: string }>;
if (!noteCols.some((c) => c.name === "kind")) {
  db.exec(
    `ALTER TABLE pas_snow_dev_notes ADD COLUMN kind TEXT NOT NULL DEFAULT 'feedback'`,
  );
}
if (!noteCols.some((c) => c.name === "title")) {
  db.exec(
    `ALTER TABLE pas_snow_dev_notes ADD COLUMN title TEXT NOT NULL DEFAULT ''`,
  );
}
if (!noteCols.some((c) => c.name === "updated_at")) {
  db.exec(`ALTER TABLE pas_snow_dev_notes ADD COLUMN updated_at TEXT`);
}
if (!noteCols.some((c) => c.name === "game_id")) {
  db.exec(
    `ALTER TABLE pas_snow_dev_notes ADD COLUMN game_id TEXT NOT NULL DEFAULT 'pas-snow'`,
  );
}
db.prepare(
  `UPDATE pas_snow_dev_notes SET game_id = ? WHERE game_id IS NULL OR game_id = ''`,
).run(GAME_PAS_SNOW);

export const NOTE_KINDS = ["feedback", "lore", "bestiary", "notes"] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

export type PasSnowDevNote = {
  id: string;
  author: string;
  title: string;
  kind: NoteKind;
  body: string;
  createdAt: string;
  updatedAt: string | null;
  done: boolean;
  doneAt: string | null;
};

function normalizeKind(raw: unknown): NoteKind {
  const k = String(raw ?? "feedback").toLowerCase();
  return (NOTE_KINDS as readonly string[]).includes(k)
    ? (k as NoteKind)
    : "feedback";
}

function rowToNote(row: Record<string, unknown>): PasSnowDevNote {
  return {
    id: String(row.id),
    author: String(row.author),
    title: String(row.title ?? ""),
    kind: normalizeKind(row.kind),
    body: String(row.body),
    createdAt: String(row.created_at),
    updatedAt: row.updated_at ? String(row.updated_at) : null,
    done: Number(row.done) === 1,
    doneAt: row.done_at ? String(row.done_at) : null,
  };
}

export function listPasSnowDevNotes(tableId: string): PasSnowDevNote[] {
  const rows = db
    .prepare(
      `SELECT * FROM pas_snow_dev_notes
       WHERE game_id = ? AND table_id = ?
       ORDER BY done ASC, created_at DESC`,
    )
    .all(GAME_PAS_SNOW, tableId) as Array<Record<string, unknown>>;
  return rows.map(rowToNote);
}

export function createPasSnowDevNote(
  author: string,
  bodyRaw: string,
  opts: { title?: string; kind?: string } = {},
  tableId = "",
): { ok: true; note: PasSnowDevNote } | { ok: false; error: string } {
  const body = bodyRaw.trim();
  if (body.length < 2) return { ok: false, error: "notatka za krótka" };
  if (body.length > 20000)
    return { ok: false, error: "notatka max 20000 znaków" };
  const title = String(opts.title ?? "").trim().slice(0, 120);
  const kind = normalizeKind(opts.kind);
  const id = randomBytes(8).toString("hex");
  const createdAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO pas_snow_dev_notes
      (id, author, body, created_at, done, kind, title, updated_at, game_id, table_id)
     VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    author.trim() || "MG",
    body,
    createdAt,
    kind,
    title,
    createdAt,
    GAME_PAS_SNOW,
    tableId,
  );
  const row = db
    .prepare(`SELECT * FROM pas_snow_dev_notes WHERE id = ?`)
    .get(id) as Record<string, unknown>;
  return { ok: true, note: rowToNote(row) };
}

export function updatePasSnowDevNote(
  id: string,
  patch: {
    body?: string;
    title?: string;
    kind?: string;
    done?: boolean;
  },
  tableId = "",
): { ok: true; note: PasSnowDevNote } | { ok: false; error: string } {
  const existing = db
    .prepare(`SELECT * FROM pas_snow_dev_notes WHERE id = ? AND table_id = ?`)
    .get(id, tableId) as Record<string, unknown> | undefined;
  if (!existing) return { ok: false, error: "brak notatki" };

  const body =
    patch.body !== undefined ? String(patch.body).trim() : String(existing.body);
  if (body.length < 2) return { ok: false, error: "notatka za krótka" };
  if (body.length > 20000)
    return { ok: false, error: "notatka max 20000 znaków" };

  const title =
    patch.title !== undefined
      ? String(patch.title).trim().slice(0, 120)
      : String(existing.title ?? "");
  const kind =
    patch.kind !== undefined
      ? normalizeKind(patch.kind)
      : normalizeKind(existing.kind);
  const done =
    patch.done !== undefined ? Boolean(patch.done) : Number(existing.done) === 1;
  const doneAt = done
    ? existing.done_at
      ? String(existing.done_at)
      : new Date().toISOString()
    : null;
  const updatedAt = new Date().toISOString();

  db.prepare(
    `UPDATE pas_snow_dev_notes
     SET body = ?, title = ?, kind = ?, done = ?, done_at = ?, updated_at = ?
     WHERE id = ?`,
  ).run(body, title, kind, done ? 1 : 0, doneAt, updatedAt, id);

  const row = db
    .prepare(`SELECT * FROM pas_snow_dev_notes WHERE id = ?`)
    .get(id) as Record<string, unknown>;
  return { ok: true, note: rowToNote(row) };
}

export function setPasSnowDevNoteDone(
  id: string,
  done: boolean,
): { ok: true; note: PasSnowDevNote } | { ok: false; error: string } {
  return updatePasSnowDevNote(id, { done }, "");
}
