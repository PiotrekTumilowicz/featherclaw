import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
/** Plik SQLite obok repo — prosta baza „na serwerze”, bez Postgresa. */
export const dataDir = path.join(__dirname, "../data");
export const dbPath = path.join(dataDir, "featherclaw.db");

fs.mkdirSync(dataDir, { recursive: true });

export const db = new DatabaseSync(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    rooms_created INTEGER NOT NULL DEFAULT 0,
    rooms_joined INTEGER NOT NULL DEFAULT 0,
    games_played INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

/** Migracja: flaga admin (stare bazy bez kolumny). */
const userCols = db.prepare("PRAGMA table_info(users)").all() as Array<{
  name: string;
}>;
if (!userCols.some((c) => c.name === "is_admin")) {
  db.exec("ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0");
}

/** Konto o nicku admin → uprawnienia (dev / Twój operator). */
db.prepare(
  "UPDATE users SET is_admin = 1 WHERE name = ? COLLATE NOCASE",
).run("admin");

/**
 * Legacy: flaga is_gm na users (przed modelem User→Game).
 * Źródłem prawdy jest teraz game_members (patrz games.ts).
 * Kolumnę zostawiamy i seedujemy, żeby migracja przy starcie miała dane.
 */
if (!userCols.some((c) => c.name === "is_gm")) {
  db.exec("ALTER TABLE users ADD COLUMN is_gm INTEGER NOT NULL DEFAULT 0");
}

db.prepare(
  "UPDATE users SET is_gm = 1 WHERE name = ? COLLATE NOCASE",
).run("konrad");
db.prepare(
  "UPDATE users SET is_gm = 1 WHERE name = ? COLLATE NOCASE",
).run("luko");
db.prepare(
  "UPDATE users SET is_gm = 1 WHERE is_admin = 1 OR name = ? COLLATE NOCASE",
).run("admin");

export type DbUser = {
  id: string;
  name: string;
  rooms_created: number;
  rooms_joined: number;
  games_played: number;
  wins: number;
  is_admin: number;
  is_gm: number;
};
