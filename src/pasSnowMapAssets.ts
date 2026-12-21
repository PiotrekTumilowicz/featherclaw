/**
 * Biblioteka map Pas Snów: ukryte wbudowane kafelki + własne PNG na dysku.
 * Pliki: data/pas-snow-tiles/<id>.png — trwały wolumen obok SQLite.
 */
import fs from "node:fs";
import path from "node:path";
import { dataDir, db } from "./db.js";
import { GAME_PAS_SNOW, loadGameKv, saveGameKv } from "./games.js";
import { decodePng32 } from "./pasSnowTileValidate.js";

const LIBRARY_KEY = "map-library-v1";
export const PAS_SNOW_TILE_DIR = path.join(dataDir, "pas-snow-tiles");

export type MapAssetLayer = "terrain" | "object";

export type CustomMapAsset = {
  id: string;
  name: string;
  layer: MapAssetLayer;
  group: "Własne";
};

export type MapLibraryState = {
  hidden: string[];
  custom: CustomMapAsset[];
};

const BUILTIN_TILE_IDS = new Set(
  Array.from({ length: 48 }, (_, i) => "ps-" + (101 + i)),
);

function emptyLibrary(): MapLibraryState {
  return { hidden: [], custom: [] };
}

export function loadMapLibrary(): MapLibraryState {
  const raw = loadGameKv(GAME_PAS_SNOW, LIBRARY_KEY);
  if (!raw) return emptyLibrary();
  try {
    const parsed = JSON.parse(raw) as Partial<MapLibraryState>;
    return {
      hidden: Array.isArray(parsed.hidden)
        ? parsed.hidden.filter((id) => typeof id === "string")
        : [],
      custom: Array.isArray(parsed.custom)
        ? parsed.custom.filter(
            (a): a is CustomMapAsset =>
              Boolean(a && typeof a.id === "string" && typeof a.name === "string"),
          )
        : [],
    };
  } catch {
    return emptyLibrary();
  }
}

function saveMapLibrary(state: MapLibraryState): MapLibraryState {
  saveGameKv(GAME_PAS_SNOW, LIBRARY_KEY, JSON.stringify(state));
  return state;
}

function tilePath(id: string): string {
  return path.join(PAS_SNOW_TILE_DIR, id + ".png");
}

export function readCustomTilePng(id: string): Buffer | null {
  if (!/^custom-[a-z0-9]+$/.test(id)) return null;
  const file = tilePath(id);
  if (!fs.existsSync(file)) return null;
  return fs.readFileSync(file);
}

function sessionJsonUsesAsset(raw: string | null, id: string): boolean {
  if (!raw) return false;
  try {
    const data = JSON.parse(raw) as {
      scenes?: Array<{
        terrain?: Array<[string, unknown]>;
        objects?: Record<string, string>;
      }>;
    };
    for (const scene of data.scenes ?? []) {
      for (const entry of scene.terrain ?? []) {
        const value = entry?.[1];
        const tileId =
          typeof value === "string"
            ? value
            : value && typeof value === "object" && "id" in value
              ? String((value as { id: string }).id)
              : "";
        if (tileId === id) return true;
      }
      for (const tileId of Object.values(scene.objects ?? {})) {
        if (tileId === id) return true;
      }
    }
  } catch {
    return true;
  }
  return false;
}

function sessionUsesAsset(id: string): boolean {
  const legacy = loadGameKv(GAME_PAS_SNOW, "session-v1");
  if (sessionJsonUsesAsset(legacy, id)) return true;
  const rows = db
    .prepare(`SELECT session_json FROM pas_snow_tables`)
    .all() as Array<{ session_json: string | null }>;
  return rows.some((row) => sessionJsonUsesAsset(row.session_json, id));
}

export function hideBuiltinTile(id: string): MapLibraryState {
  if (!BUILTIN_TILE_IDS.has(id)) throw new Error("nieznany kafelek");
  const state = loadMapLibrary();
  if (!state.hidden.includes(id)) state.hidden.push(id);
  return saveMapLibrary(state);
}

export function restoreBuiltinTiles(): MapLibraryState {
  const state = loadMapLibrary();
  state.hidden = [];
  return saveMapLibrary(state);
}

export function addCustomTile(input: {
  name: string;
  layer: MapAssetLayer;
  png: Buffer;
}): { library: MapLibraryState; asset: CustomMapAsset } {
  decodePng32(input.png);
  fs.mkdirSync(PAS_SNOW_TILE_DIR, { recursive: true });
  const id = "custom-" + Date.now().toString(36);
  fs.writeFileSync(tilePath(id), input.png);
  const asset: CustomMapAsset = {
    id,
    name: input.name.slice(0, 30) || "Własny",
    layer: input.layer === "terrain" ? "terrain" : "object",
    group: "Własne",
  };
  const state = loadMapLibrary();
  state.custom.push(asset);
  return { library: saveMapLibrary(state), asset };
}

export function deleteCustomTile(id: string): MapLibraryState {
  const state = loadMapLibrary();
  if (!state.custom.some((a) => a.id === id)) throw new Error("brak grafiki");
  if (sessionUsesAsset(id)) {
    throw new Error("Grafika jest używana w scenie.");
  }
  state.custom = state.custom.filter((a) => a.id !== id);
  const file = tilePath(id);
  if (fs.existsSync(file)) fs.unlinkSync(file);
  return saveMapLibrary(state);
}
