/**
 * Sync kart postaci z /api/pas-snow/characters (także dla gracza, nie tylko MG panel).
 */
import { authHeaders } from '../site/authSession'
import {
  loadCharactersState,
  saveCharactersState,
  type CharactersState,
} from './characters'

export async function pullCharactersFromServer(): Promise<CharactersState | null> {
  try {
    const res = await fetch('/api/pas-snow/characters', {
      headers: authHeaders(),
    })
    if (!res.ok) return null
    const data = (await res.json()) as { charactersJson?: string | null }
    if (!data.charactersJson) return null
    const parsed = JSON.parse(data.charactersJson) as CharactersState
    if (!parsed?.heroes || !parsed.templates) return null
    saveCharactersState(parsed)
    return parsed
  } catch {
    return null
  }
}

export function charactersLocal(): CharactersState {
  return loadCharactersState()
}
