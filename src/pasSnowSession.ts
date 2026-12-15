/**
 * Sesja Pas Snów (sceny, pionki, ekwipunek…) — JSON w SQLite, scoped do gry.
 */
import { GAME_PAS_SNOW, loadGameKv, saveGameKv } from "./games.js";

const SESSION_KEY = "session-v1";

export function loadPasSnowSessionJson(): string | null {
  return loadGameKv(GAME_PAS_SNOW, SESSION_KEY);
}

export function savePasSnowSessionJson(json: string): {
  ok: true;
  updatedAt: string;
} {
  return saveGameKv(GAME_PAS_SNOW, SESSION_KEY, json);
}
