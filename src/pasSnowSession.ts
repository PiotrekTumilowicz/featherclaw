/**
 * Sesja Pas Snów (sceny, pionki, ekwipunek…) — JSON w SQLite.
 * Wspólny zapis dla MG; gracze mogą odczytać aktualny stan.
 */
import { db } from "./db.js";

db.exec(`
  CREATE TABLE IF NOT EXISTS pas_snow_kv (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

const SESSION_KEY = "session-v1";

export function loadPasSnowSessionJson(): string | null {
  const row = db
    .prepare(`SELECT value FROM pas_snow_kv WHERE key = ?`)
    .get(SESSION_KEY) as { value?: string } | undefined;
  return row?.value ?? null;
}

export function savePasSnowSessionJson(json: string): {
  ok: true;
  updatedAt: string;
} {
  const updatedAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO pas_snow_kv (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  ).run(SESSION_KEY, json, updatedAt);
  return { ok: true, updatedAt };
}
