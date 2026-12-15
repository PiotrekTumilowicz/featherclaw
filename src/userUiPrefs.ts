/**
 * Ustawienia UI per użytkownik (układ okien Pas Snów itd.) — SQLite.
 */
import { db } from "./db.js";

db.exec(`
  CREATE TABLE IF NOT EXISTS user_ui_prefs (
    user_id TEXT PRIMARY KEY,
    prefs_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

export function loadUserUiPrefsJson(userId: string): string | null {
  const row = db
    .prepare(`SELECT prefs_json FROM user_ui_prefs WHERE user_id = ?`)
    .get(userId) as { prefs_json?: string } | undefined;
  return row?.prefs_json ?? null;
}

export function saveUserUiPrefsJson(
  userId: string,
  prefsJson: string,
): { ok: true; updatedAt: string } {
  const updatedAt = new Date().toISOString();
  db.prepare(
    `INSERT INTO user_ui_prefs (user_id, prefs_json, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       prefs_json = excluded.prefs_json,
       updated_at = excluded.updated_at`,
  ).run(userId, prefsJson, updatedAt);
  return { ok: true, updatedAt };
}
