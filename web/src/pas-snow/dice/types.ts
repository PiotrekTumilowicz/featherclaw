/**
 * Typy kości Pas Snów.
 * Dlaczego osobny plik: UI, dziennik i testy dzielą ten sam kształt wyniku.
 * Insight: `Rng` to funkcja — wstrzykujemy ją w testach zamiast mockować Math.random.
 */

/** Generator [0, 1) — jak Math.random; testy podają deterministyczny ciąg. */
export type Rng = () => number

export type DieMark = '' | 'negative' | 'bonus'

export type K64DieType = 'standard' | 'negative' | 'bonus'

export type K64RollFace = {
  value: number
  mark: DieMark
}

export type K64DieResult = {
  type: K64DieType
  rolls: K64RollFace[]
}

export type K64RollResult = {
  system: 'k6-4'
  diceCount: number
  total: number
  dice: K64DieResult[]
}

/** Klasyczny system: do 99 kości, różne ścianki (K2, K4, K6…). */
export type ClassicDieSpec = {
  sides: number
  count: number
}

export type ClassicDieFace = {
  sides: number
  value: number
}

export type ClassicRollResult = {
  system: 'classic'
  total: number
  faces: ClassicDieFace[]
}

export type DescriptionClass = 'average' | 'above' | 'below'

export type RollDescription = {
  text: string
  className: DescriptionClass
}

export const CLASSIC_SIDES = [2, 4, 6, 8, 10, 12, 20, 100] as const
