/**
 * Model postaci: Bestiariusz (szablon) + klasy (modyfikatory) → Bohater.
 * Dlaczego kompozycja zamiast dziedziczenia: wiele klas naraz, sumowanie modów
 * (notatki Konrada + decyzja Piotra). Insight: `computeStats` jest czystą funkcją —
 * UI tylko wyświetla wynik, nie trzyma „rozszytych” atrybutów.
 */

export type Attributes = {
  sila: number
  zrecznosc: number
  inteligencja: number
  charyzma: number
}

/** 0 brak … 4 arcymistrzowski (jak w notatkach). */
export type SkillRank = 0 | 1 | 2 | 3 | 4

export const SKILL_LABELS: Record<SkillRank, string> = {
  0: 'brak',
  1: 'adept',
  2: 'profesjonalny',
  3: 'mistrzowski',
  4: 'arcymistrzowski',
}

export type SkillMap = Record<string, SkillRank>

/** Rasa / gatunek (Człowiek, Elf, Wilk…) — baza atrybutów, nie „zawsze człowiek”. */
export type BestiaryTemplate = {
  id: string
  name: string
  description: string
  /** Średnio ~100 pkt na atrybut u ras humanoidalnych. */
  attributes: Attributes
  skills: SkillMap
}

/** Klasa = modyfikator (można mieć wiele naraz). */
export type ClassModifier = {
  id: string
  name: string
  description: string
  attributes: Partial<Attributes>
  /** Przyrost rangi umiejętności (np. +1). */
  skills: Record<string, number>
}

export type Hero = {
  id: string
  name: string
  templateId: string
  /** Id klas (bez „nowoprzybyły” — ten jest zawsze doliczany). */
  classIds: string[]
  /** Nick konta BezaSpace (np. Piter → Gustaw, Imogen → Imogen). */
  accountNick?: string
  /** Klucz pionka na mapie (G, I, …). */
  tokenKey?: string
  notes?: string
  hp?: number
  hpMax?: number
  /** Ręczna korekta atrybutów po kompozycji (MG uzupełnia kartę). */
  attributeOverrides?: Partial<Attributes>
  /** Extra umiejętności wpisane przez MG: nazwa → ranga. */
  skillOverrides?: SkillMap
  /** MG odebrał umiejętność (z szablonu/klasy/override) — nie wchodzi na kartę. */
  skillRemovals?: string[]
  /** Ekwipunek widoczny dla gracza (źródło prawdy = karta MG). */
  inventory?: string[]
  /** player | npc | monster — karta w zeszycie postaci. */
  role?: 'player' | 'npc' | 'monster'
  /** Stałe ID z catalog.json — portret i pionek. Brak = domyślny wygląd. */
  avatarId?: string
}

export type ComputedStats = {
  attributes: Attributes
  skills: SkillMap
  /** Jakie klasy weszły w sumę (w tym nowoprzybyły). */
  appliedClassIds: string[]
}
