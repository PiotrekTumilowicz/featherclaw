/**
 * Stan postaci Pas Snów (JSON w SQLite) — wspólny dla MG i graczy.
 */
import { db } from "./db.js";

db.exec(`
  CREATE TABLE IF NOT EXISTS pas_snow_kv (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

const CHARACTERS_KEY = "characters-v1";

export function loadPasSnowCharactersJson(): string | null {
  const row = db
    .prepare(`SELECT value FROM pas_snow_kv WHERE key = ?`)
    .get(CHARACTERS_KEY) as { value?: string } | undefined;
  return row?.value ?? null;
}

export function savePasSnowCharactersJson(json: string): {
  ok: true;
  updatedAt: string;
} {
  const updatedAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO pas_snow_kv (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).run(CHARACTERS_KEY, json, updatedAt);
  return { ok: true, updatedAt };
}
