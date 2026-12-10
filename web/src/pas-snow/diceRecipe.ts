/**
 * Przepis rzutu zleconego przez MG.
 * Insight: gracz nie wybiera systemu — tylko wykonuje `recipe` z requestu.
 */
import {
  CLASSIC_SIDES,
  describeTotal,
  rollClassic,
  rollK64,
  type ClassicDieSpec,
  type ClassicRollResult,
  type K64RollResult,
} from './dice'

export type DiceRecipe =
  | { kind: 'k6-4'; count: number }
  | { kind: 'classic'; specs: ClassicDieSpec[] }

export type RollOutcome =
  | { kind: 'k6-4'; result: K64RollResult; summary: string }
  | { kind: 'classic'; result: ClassicRollResult; summary: string }

export function defaultRecipe(): DiceRecipe {
  return { kind: 'k6-4', count: 4 }
}

export function defaultClassicSpecs(): ClassicDieSpec[] {
  return CLASSIC_SIDES.map((sides) => ({
    sides,
    count: sides === 6 ? 1 : 0,
  }))
}

/** Krótki opis dla UI gracza — bez nazwy systemu „Klasyczny”. */
export function recipeLabel(recipe: DiceRecipe): string {
  if (recipe.kind === 'k6-4') {
    return recipe.count === 4 ? 'K6-4' : `${recipe.count}×k6`
  }
  const parts = recipe.specs
    .filter((s) => s.count > 0)
    .map((s) => (s.count === 1 ? `k${s.sides}` : `${s.count}×k${s.sides}`))
  return parts.length ? parts.join(' + ') : 'brak kości'
}

export function executeRecipe(recipe: DiceRecipe): RollOutcome {
  if (recipe.kind === 'k6-4') {
    const result = rollK64(recipe.count)
    const desc = describeTotal(result.total)
    const faces = result.dice
      .flatMap((d) => d.rolls.map((r) => r.value))
      .join(', ')
    return {
      kind: 'k6-4',
      result,
      summary: `suma ${result.total} · ${desc.text} · [${faces}]`,
    }
  }
  const result = rollClassic(recipe.specs)
  const faces = result.faces.map((f) => `k${f.sides}:${f.value}`).join(' · ')
  return {
    kind: 'classic',
    result,
    summary: `suma ${result.total} · ${faces}`,
  }
}

/** Migracja starego requestu makiety `{ dice: number[] }`. */
export function recipeFromLegacyDice(dice: number[]): DiceRecipe {
  const counts = new Map<number, number>()
  for (const size of dice.filter(Boolean)) {
    counts.set(size, (counts.get(size) ?? 0) + 1)
  }
  return {
    kind: 'classic',
    specs: CLASSIC_SIDES.map((sides) => ({
      sides,
      count: counts.get(sides) ?? 0,
    })),
  }
}

export function parseStoredRecipe(raw: unknown): DiceRecipe | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as {
    kind?: string
    count?: number
    specs?: ClassicDieSpec[]
    dice?: number[]
  }
  if (r.kind === 'k6-4' && typeof r.count === 'number') {
    return { kind: 'k6-4', count: Math.max(1, Math.min(100, r.count)) }
  }
  if (r.kind === 'classic' && Array.isArray(r.specs)) {
    return { kind: 'classic', specs: r.specs }
  }
  // legacy RollRequest.dice
  if (Array.isArray(r.dice)) return recipeFromLegacyDice(r.dice)
  return null
}
