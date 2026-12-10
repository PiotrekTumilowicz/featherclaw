/**
 * Osobny klucz localStorage — nie miesza się z makietą `pas-snow-makieta-v1`.
 * Dlaczego: migracja bez gubienia istniejących zapisów sesji mapy/dziennika.
 */
import {
  DEFAULT_CLASSES,
  DEFAULT_TEMPLATES,
} from './defaults'
import type { BestiaryTemplate, ClassModifier, Hero } from './types'

export const CHARACTERS_STORAGE_KEY = 'pas-snow-characters-v1'

export type CharactersState = {
  templates: BestiaryTemplate[]
  classes: ClassModifier[]
  heroes: Hero[]
}

export function defaultCharactersState(): CharactersState {
  return {
    templates: structuredClone(DEFAULT_TEMPLATES),
    classes: structuredClone(DEFAULT_CLASSES),
    heroes: [],
  }
}

export function loadCharactersState(): CharactersState {
  try {
    const raw = localStorage.getItem(CHARACTERS_STORAGE_KEY)
    if (!raw) return defaultCharactersState()
    const parsed = JSON.parse(raw) as Partial<CharactersState>
    const base = defaultCharactersState()
    return {
      templates: parsed.templates?.length ? parsed.templates : base.templates,
      classes: parsed.classes?.length ? parsed.classes : base.classes,
      heroes: Array.isArray(parsed.heroes) ? parsed.heroes : [],
    }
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
