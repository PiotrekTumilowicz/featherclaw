/**
 * Stan postaci Pas Snów (JSON w SQLite) — wspólny dla MG i graczy, scoped do gry.
 */
import { GAME_PAS_SNOW, loadGameKv, saveGameKv } from "./games.js";

const CHARACTERS_KEY = "characters-v1";

export function loadPasSnowCharactersJson(): string | null {
  return loadGameKv(GAME_PAS_SNOW, CHARACTERS_KEY);
}

export function savePasSnowCharactersJson(json: string): {
  ok: true;
  updatedAt: string;
} {
  return saveGameKv(GAME_PAS_SNOW, CHARACTERS_KEY, json);
}
