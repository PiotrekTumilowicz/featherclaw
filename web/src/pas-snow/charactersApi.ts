/**
 * Sync kart postaci z /api/pas-snow/characters (także dla gracza, nie tylko MG panel).
 * Event `pas-snow-characters-updated` — UI odświeża kartę bez F5.
 */
import { authHeaders } from '../site/authSession'
import {
  loadCharactersState,
  mergeCharactersWithDefaults,
  saveCharactersState,
  type CharactersState,
} from './characters'

export const CHARACTERS_UPDATED_EVENT = 'pas-snow-characters-updated'

export function notifyCharactersUpdated(state?: CharactersState) {
  if (state) saveCharactersState(state)
  if (typeof window === 'undefined') return
  window.dispatchEvent(
    new CustomEvent(CHARACTERS_UPDATED_EVENT, {
      detail: { at: Date.now() },
    }),
  )
}

export async function pullCharactersFromServer(opts?: {
  /** Gdy ten sam fingerprint co lokalnie — bez eventu (cisza przy pollu). */
  quietIfUnchanged?: boolean
}): Promise<CharactersState | null> {
  try {
    const res = await fetch('/api/pas-snow/characters', {
      headers: authHeaders(),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { charactersJson?: string | null }
    if (!data.charactersJson) return null
    const parsed = JSON.parse(data.charactersJson) as CharactersState
    if (!parsed?.heroes || !parsed.templates) return null
    const merged = mergeCharactersWithDefaults(parsed)
    const prevFp = charactersFingerprint(loadCharactersState())
    const nextFp = charactersFingerprint(merged)
    saveCharactersState(merged)
    if (!(opts?.quietIfUnchanged && prevFp === nextFp)) {
      notifyCharactersUpdated(merged)
    }
    return merged
  } catch {
    return null
  }
}

export async function pushCharactersToServer(
  state: CharactersState,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/pas-snow/characters', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ charactersJson: JSON.stringify(state) }),
    })
    const raw = await res.text()
    let data: { error?: string } = {}
    try {
      data = raw ? (JSON.parse(raw) as { error?: string }) : {}
    } catch {
      return {
        ok: false,
        error: res.ok
          ? 'serwer zwrócił nie-JSON'
          : `błąd serwera (HTTP ${res.status})`,
      }
    }
    if (!res.ok) {
      return {
        ok: false,
        error:
          data.error ||
          (res.status === 401
            ? 'nie zalogowany'
            : `Nie udało się zapisać (${res.status})`),
      }
    }
    saveCharactersState(state)
    notifyCharactersUpdated(state)
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'błąd sieci',
    }
  }
}

export function charactersFingerprint(state: CharactersState): string {
  try {
    return JSON.stringify({
      heroes: state.heroes.map((h) => ({
        id: h.id,
        skillOverrides: h.skillOverrides ?? {},
        skillRemovals: h.skillRemovals ?? [],
        attributeOverrides: h.attributeOverrides ?? {},
        hp: h.hp,
        hpMax: h.hpMax,
        classIds: h.classIds,
        notes: h.notes ?? '',
        inventory: h.inventory ?? [],
      })),
    })
  } catch {
    return String(Date.now())
  }
}

export function charactersLocal(): CharactersState {
  return loadCharactersState()
}
