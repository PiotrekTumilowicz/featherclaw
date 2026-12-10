/**
 * Klasyczny system kości z notatek Konrada (obok k6-4).
 * Dlaczego osobno: notatki — „99 kości… K2/K4/K6…” jako drugi system, wybór w UI.
 * Insight: `count` per sides; suma `count` ≤ 99 — walidacja zanim losujemy.
 */
import { CLASSIC_SIDES, type ClassicDieSpec, type ClassicRollResult, type Rng } from './types'

export function totalClassicDice(specs: ClassicDieSpec[]): number {
  return specs.reduce((sum, s) => sum + Math.max(0, s.count), 0)
}

function rollDie(sides: number, rng: Rng): number {
  return Math.floor(rng() * sides) + 1
}

/**
 * Rzut klasyczny: lista { sides, count }.
 * Puste / zerowe count pomijamy; łącznie 1–99 kości.
 */
export function rollClassic(
  specs: ClassicDieSpec[],
  rng: Rng = Math.random,
): ClassicRollResult {
  const active = specs.filter((s) => s.count > 0 && s.sides > 1)
  const n = totalClassicDice(active)
  if (!Number.isInteger(n) || n < 1 || n > 99) {
    throw new Error('Klasyczny rzut: łącznie od 1 do 99 kości.')
  }
  for (const s of active) {
    if (!CLASSIC_SIDES.includes(s.sides as (typeof CLASSIC_SIDES)[number])) {
      throw new Error('Niedozwolona liczba ścianek: k' + s.sides)
    }
    if (!Number.isInteger(s.count) || s.count < 0) {
      throw new Error('Liczba kości musi być nieujemną liczbą całkowitą.')
    }
  }

  const faces: ClassicRollResult['faces'] = []
  let total = 0
  for (const s of active) {
    for (let i = 0; i < s.count; i++) {
      const value = rollDie(s.sides, rng)
      faces.push({ sides: s.sides, value })
      total += value
    }
  }
  return { system: 'classic', total, faces }
}
