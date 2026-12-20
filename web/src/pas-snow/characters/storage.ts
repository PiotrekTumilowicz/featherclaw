/**
 * Osobny klucz localStorage — nie miesza się z makietą `pas-snow-makieta-v1`.
 * Seed Gustaw/Imogen zawsze obecny (merge po id).
 */
import {
  DEFAULT_CLASSES,
  DEFAULT_HEROES,
  DEFAULT_TEMPLATES,
} from './defaults'
import type { BestiaryTemplate, ClassModifier, Hero } from './types'

export const CHARACTERS_STORAGE_KEY = 'pas-snow-characters-v1'

export type CharactersState = {
  templates: BestiaryTemplate[]
  classes: ClassModifier[]
  heroes: Hero[]
}

function mergeById<T extends { id: string }>(saved: T[], seed: T[]): T[] {
  const map = new Map<string, T>()
  for (const item of seed) map.set(item.id, structuredClone(item))
  for (const item of saved) {
    const base = map.get(item.id)
    map.set(item.id, base ? { ...base, ...item } : item)
  }
  return [...map.values()]
}

export function defaultCharactersState(): CharactersState {
  return {
    templates: structuredClone(DEFAULT_TEMPLATES),
    classes: structuredClone(DEFAULT_CLASSES),
    heroes: structuredClone(DEFAULT_HEROES),
  }
}

/** Stare karty bez avatarId zostają; brakujące karty katalogu v4 dochodzą po id. */
export function mergeCharactersWithDefaults(
  parsed: Partial<CharactersState> | null | undefined,
): CharactersState {
  const base = defaultCharactersState()
  if (!parsed) return base
  return {
    templates: mergeById(parsed.templates ?? [], base.templates),
    classes: mergeById(parsed.classes ?? [], base.classes),
    heroes: mergeById(parsed.heroes ?? [], base.heroes),
  }
}

export function loadCharactersState(): CharactersState {
  try {
    const raw = localStorage.getItem(CHARACTERS_STORAGE_KEY)
    if (!raw) return defaultCharactersState()
    return mergeCharactersWithDefaults(
      JSON.parse(raw) as Partial<CharactersState>,
    )
  } catch {
    return defaultCharactersState()
  }
}

export function saveCharactersState(state: CharactersState): void {
  try {
    localStorage.setItem(CHARACTERS_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Prototyp: brak storage nie blokuje UI.
  }
}

export function heroForAccount(
  state: CharactersState,
  nick: string | null | undefined,
): Hero | null {
  if (!nick) return null
  const n = nick.trim().toLowerCase()
  return (
    state.heroes.find((h) => h.accountNick?.toLowerCase() === n) ?? null
  )
}
