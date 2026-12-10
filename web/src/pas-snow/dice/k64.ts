/**
 * System k6-4 — 1:1 z Apps Script Konrada (`docs/zrodla/k64.txt`).
 * Dlaczego wierna kopia: Piotr: „k6-4 DOKŁADNIE jak w skrypcie”; poprawki później.
 * Insight: kończąca kość serii (nie-1 / nie-6) NIE dostaje marki bonus/negative —
 * nawet gdy to 6 po jedynkach (bez bonusu) albo 1 po szóstkach.
 */
import type { K64DieResult, K64RollFace, K64RollResult, Rng } from './types'

function rollD6(rng: Rng): number {
  return Math.floor(rng() * 6) + 1
}

/** Wkład jednej kości do sumy (do asercji w testach bez RNG). */
export function contributionOfK64Die(die: K64DieResult): number {
  if (die.type === 'standard') return die.rolls[0]?.value ?? 0

  if (die.type === 'negative') {
    let ones = 0
    for (const face of die.rolls) {
      if (face.value === 1) ones++
      else return face.value - 5 * ones
    }
    return -5 * ones
  }

  let sixes = 0
  for (const face of die.rolls) {
    if (face.value === 6) sixes++
    else return face.value + 5 * sixes
  }
  return 5 * sixes
}

/**
 * Pełna próba k6-4 (domyślnie 4 kości).
 * Logika pętli skopiowana ze `rollDice` w k64.txt — total liczony w trakcie.
 */
export function rollK64(
  diceCount = 4,
  rng: Rng = Math.random,
): K64RollResult {
  if (!Number.isInteger(diceCount) || diceCount < 1 || diceCount > 100) {
    throw new Error('Liczba kości musi być liczbą całkowitą od 1 do 100.')
  }

  let total = 0
  const dice: K64DieResult[] = []

  for (let d = 0; d < diceCount; d++) {
    const sequence: K64RollFace[] = []
    let type: K64DieResult['type'] = 'standard'

    const first = rollD6(rng)
    sequence.push({ value: first, mark: '' })

    if (first >= 2 && first <= 5) {
      total += first
    } else if (first === 1) {
      type = 'negative'
      let ones = 1
      sequence[0].mark = 'negative'
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const value = rollD6(rng)
        const mark: K64RollFace['mark'] = value === 1 ? 'negative' : ''
        sequence.push({ value, mark })
        if (value === 1) {
          ones++
        } else {
          total += value - 5 * ones
          break
        }
      }
    } else {
      type = 'bonus'
      let sixes = 1
      sequence[0].mark = 'bonus'
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const value = rollD6(rng)
        const mark: K64RollFace['mark'] = value === 6 ? 'bonus' : ''
        sequence.push({ value, mark })
        if (value === 6) {
          sixes++
        } else {
          total += value + 5 * sixes
          break
        }
      }
    }

    dice.push({ type, rolls: sequence })
  }

  return { system: 'k6-4', diceCount, total, dice }
}
