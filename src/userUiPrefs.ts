/**
 * Ustawienia UI per użytkownik i per gra (układ okien Pas Snów itd.).
 */
import {
  GAME_PAS_SNOW,
  loadGameUserPrefsJson,
  saveGameUserPrefsJson,
} from "./games.js";

/** Domyślnie Pas Snów — klient site może później podać inną grę. */
export function loadUserUiPrefsJson(
  userId: string,
  gameId: string = GAME_PAS_SNOW,
): string | null {
  return loadGameUserPrefsJson(gameId, userId);
}

export function saveUserUiPrefsJson(
  userId: string,
  prefsJson: string,
  gameId: string = GAME_PAS_SNOW,
): { ok: true; updatedAt: string } {
  return saveGameUserPrefsJson(gameId, userId, prefsJson);
}
