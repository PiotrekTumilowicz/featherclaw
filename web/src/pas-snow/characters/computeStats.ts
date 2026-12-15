/**
 * Wylicza finalne atrybuty/umiejętności bohatera.
 * Dlaczego czysta funkcja: łatwy test + ten sam wynik w UI i (później) DB.
 * Insight: rangi umiejętności clampujemy do 0–4 po zsumowaniu bonusów klas.
 */
import { NEWCOMER_CLASS_ID } from './defaults'
import type {
  Attributes,
  BestiaryTemplate,
  ClassModifier,
  ComputedStats,
  Hero,
  SkillMap,
  SkillRank,
} from './types'

const ATTR_KEYS: (keyof Attributes)[] = [
  'sila',
  'zrecznosc',
  'inteligencja',
  'charyzma',
]

function clampSkill(n: number): SkillRank {
  if (n <= 0) return 0
  if (n >= 4) return 4
  return n as SkillRank
}

export function computeStats(
  hero: Hero,
  templates: BestiaryTemplate[],
  classes: ClassModifier[],
): ComputedStats {
  const template = templates.find((t) => t.id === hero.templateId)
  if (!template) {
    throw new Error('Nieznany szablon bestiariusza: ' + hero.templateId)
  }

  const appliedIds = [
    NEWCOMER_CLASS_ID,
    ...hero.classIds.filter((id) => id !== NEWCOMER_CLASS_ID),
  ]
  const applied = appliedIds
    .map((id) => classes.find((c) => c.id === id))
    .filter((c): c is ClassModifier => Boolean(c))

  const attributes = { ...template.attributes }
  for (const key of ATTR_KEYS) {
    for (const mod of applied) {
      attributes[key] += mod.attributes[key] ?? 0
    }
    if (hero.attributeOverrides?.[key] != null) {
      attributes[key] = hero.attributeOverrides[key]!
    }
  }

  const skills: SkillMap = { ...template.skills }
  for (const mod of applied) {
    for (const [name, delta] of Object.entries(mod.skills)) {
      const prev = skills[name] ?? 0
      skills[name] = clampSkill(prev + delta)
    }
  }
  if (hero.skillOverrides) {
    for (const [name, rank] of Object.entries(hero.skillOverrides)) {
      skills[name] = clampSkill(rank)
    }
  }
  if (hero.skillRemovals?.length) {
    for (const name of hero.skillRemovals) {
      delete skills[name]
    }
  }

  return {
    attributes,
    skills,
    appliedClassIds: applied.map((c) => c.id),
  }
}
