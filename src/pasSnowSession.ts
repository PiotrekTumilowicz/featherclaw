/**
 * Sesja Pas Snów (sceny, pionki, ekwipunek…) — JSON w SQLite, scoped do gry.
 */
import { executeRecipeSummary, parseRecipe } from "./pasSnowDice.js";
import {
  loadTableCharactersJson,
  loadTableSessionJson,
  saveTableSessionJson,
} from "./pasSnowTables.js";

export function loadPasSnowSessionJson(tableId: string): string | null {
  return loadTableSessionJson(tableId);
}

export function savePasSnowSessionJson(
  tableId: string,
  json: string,
): {
  ok: true;
  updatedAt: string;
} {
  return saveTableSessionJson(tableId, json);
}

type SessionShape = {
  liveScene?: number;
  scenes?: Array<{
    positions?: Record<string, string>;
    cast?: string[];
  }>;
  moveBlocked?: string[];
  movePermit?: string[];
  names?: Record<string, string>;
  kinds?: Record<string, string>;
  entries?: Array<{
    category?: string;
    message?: string;
    author?: string;
    private?: boolean;
    time?: string;
  }>;
  roll?: {
    order?: string[];
    request?: {
      title?: string;
      recipe?: unknown;
      queue?: string[];
      dice?: number[];
    } | null;
    recipe?: unknown;
    result?: string;
  };
};

/** Token postaci powiązanej z nickiem konta (Bohaterowie.accountNick). */
export function tokenKeyForAccountNick(
  nick: string,
  tableId: string,
): string | null {
  const raw = loadTableCharactersJson(tableId);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      heroes?: Array<{ accountNick?: string; tokenKey?: string; name?: string }>;
    };
    const n = nick.trim().toLowerCase();
    const hero = (parsed.heroes ?? []).find(
      (h) => (h.accountNick || "").trim().toLowerCase() === n,
    );
    if (!hero) return null;
    const key = (hero.tokenKey || hero.name?.slice(0, 1) || "").trim();
    return key ? key.toUpperCase() : null;
  } catch {
    return null;
  }
}

function playerMoveAllowed(session: SessionShape, tokenKey: string): boolean {
  const blocked = session.moveBlocked;
  if (Array.isArray(blocked)) return !blocked.includes(tokenKey);
  // Legacy allow-list: brak pola albo pusta lista → ruch wolny (nowe default).
  const permit = session.movePermit;
  if (!Array.isArray(permit) || permit.length === 0) return true;
  return permit.includes(tokenKey);
}

/**
 * Gracz przesuwa własny pionek na scenie live.
 * Zwraca zaktualizowany JSON albo błąd.
 */
export function applyPasSnowPlayerMove(opts: {
  accountNick: string;
  cellKey: string;
  tableId: string;
}):
  | { ok: true; updatedAt: string; sessionJson: string }
  | { ok: false; error: string; status: number } {
  const tokenKey = tokenKeyForAccountNick(opts.accountNick, opts.tableId);
  if (!tokenKey) {
    return { ok: false, error: "brak postaci powiązanej z kontem", status: 403 };
  }
  if (!/^\d+,\d+$/.test(opts.cellKey)) {
    return { ok: false, error: "złe pole", status: 400 };
  }

  const raw = loadPasSnowSessionJson(opts.tableId);
  if (!raw) {
    return { ok: false, error: "brak sesji", status: 404 };
  }

  let session: SessionShape;
  try {
    session = JSON.parse(raw) as SessionShape;
  } catch {
    return { ok: false, error: "zła sesja", status: 500 };
  }

  if (!playerMoveAllowed(session, tokenKey)) {
    return { ok: false, error: "ruch zablokowany przez MG", status: 403 };
  }

  const liveIdx = session.liveScene ?? 0;
  const scenes = session.scenes;
  if (!Array.isArray(scenes) || !scenes[liveIdx]) {
    return { ok: false, error: "brak sceny na żywo", status: 400 };
  }
  const scene = scenes[liveIdx]!;
  const cast = scene.cast;
  if (Array.isArray(cast) && cast.length > 0 && !cast.includes(tokenKey)) {
    return { ok: false, error: "postać poza obsadą sceny", status: 403 };
  }

  const positions = { ...(scene.positions ?? {}) };
  // Pole zajęte przez kogoś innego?
  for (const [k, cell] of Object.entries(positions)) {
    if (cell === opts.cellKey && k !== tokenKey) {
      return { ok: false, error: "pole zajęte", status: 409 };
    }
  }
  positions[tokenKey] = opts.cellKey;
  scene.positions = positions;
  scenes[liveIdx] = scene;
  session.scenes = scenes;

  const sessionJson = JSON.stringify(session);
  const saved = savePasSnowSessionJson(opts.tableId, sessionJson);
  return { ok: true, updatedAt: saved.updatedAt, sessionJson };
}

/**
 * Gracz wykonuje zlecony rzut (kolejka[0] = jego token).
 * Serwer losuje, skraca kolejkę i zapisuje wynik — inaczej poll MG/gracza
 * przywracał request i rzut szedł w nieskończoność.
 */
export function applyPasSnowPlayerRoll(opts: {
  accountNick: string;
  tableId: string;
}):
  | { ok: true; updatedAt: string; sessionJson: string }
  | { ok: false; error: string; status: number } {
  const tokenKey = tokenKeyForAccountNick(opts.accountNick, opts.tableId);
  if (!tokenKey) {
    return { ok: false, error: "brak postaci powiązanej z kontem", status: 403 };
  }

  const raw = loadPasSnowSessionJson(opts.tableId);
  if (!raw) {
    return { ok: false, error: "brak sesji", status: 404 };
  }

  let session: SessionShape;
  try {
    session = JSON.parse(raw) as SessionShape;
  } catch {
    return { ok: false, error: "zła sesja", status: 500 };
  }

  const roll = session.roll;
  const req = roll?.request;
  const queue = req?.queue ?? [];
  const active = (queue[0] || "").toUpperCase();
  if (!req || !active) {
    return { ok: false, error: "brak zleconego rzutu", status: 409 };
  }
  if (active !== tokenKey) {
    return { ok: false, error: "to nie Twoja kolej rzutu", status: 403 };
  }

  const recipe = parseRecipe(req.recipe) ?? parseRecipe(req) ?? parseRecipe(roll?.recipe);
  if (!recipe) {
    return { ok: false, error: "zły przepis rzutu", status: 400 };
  }

  let summary: string;
  try {
    summary = executeRecipeSummary(recipe);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "błąd rzutu",
      status: 400,
    };
  }

  const playerName = session.names?.[tokenKey] || tokenKey;
  const title = req.title || "Rzut";
  const result = `${playerName} · ${summary}`;
  const nextQueue = queue.slice(1).map((k) => k.toUpperCase());
  session.roll = {
    ...(roll ?? {}),
    result,
    request: nextQueue.length
      ? { ...req, queue: nextQueue }
      : null,
  };

  const time = new Intl.DateTimeFormat("pl", { timeStyle: "medium" }).format(
    new Date(),
  );
  const entry = {
    category: "Kości",
    message: `${title} · ${summary}`,
    author: playerName,
    private: false,
    time,
  };
  session.entries = [entry, ...(session.entries ?? [])];

  const sessionJson = JSON.stringify(session);
  const saved = savePasSnowSessionJson(opts.tableId, sessionJson);
  return { ok: true, updatedAt: saved.updatedAt, sessionJson };
}
