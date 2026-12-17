/**
 * Sesja Pas Snów (sceny, pionki, ekwipunek…) — JSON w SQLite, scoped do gry.
 */
import { GAME_PAS_SNOW, loadGameKv, saveGameKv } from "./games.js";
import { loadPasSnowCharactersJson } from "./pasSnowCharacters.js";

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
};

/** Token postaci powiązanej z nickiem konta (Bohaterowie.accountNick). */
export function tokenKeyForAccountNick(nick: string): string | null {
  const raw = loadPasSnowCharactersJson();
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
}):
  | { ok: true; updatedAt: string; sessionJson: string }
  | { ok: false; error: string; status: number } {
  const tokenKey = tokenKeyForAccountNick(opts.accountNick);
  if (!tokenKey) {
    return { ok: false, error: "brak postaci powiązanej z kontem", status: 403 };
  }
  if (!/^\d+,\d+$/.test(opts.cellKey)) {
    return { ok: false, error: "złe pole", status: 400 };
  }

  const raw = loadPasSnowSessionJson();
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
  const saved = savePasSnowSessionJson(sessionJson);
  return { ok: true, updatedAt: saved.updatedAt, sessionJson };
}
