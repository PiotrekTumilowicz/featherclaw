/**
 * Stan postaci Pas Snów (JSON w SQLite) — wspólny dla MG i graczy, scoped do gry.
 */
import {
  loadTableCharactersJson,
  saveTableCharactersJson,
} from "./pasSnowTables.js";

export function loadPasSnowCharactersJson(tableId: string): string | null {
  return loadTableCharactersJson(tableId);
}

export function savePasSnowCharactersJson(
  tableId: string,
  json: string,
): {
  ok: true;
  updatedAt: string;
} {
  return saveTableCharactersJson(tableId, json);
}
