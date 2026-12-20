import type { MapMood } from './mapTiles'

export type SceneTemplate = {
  id: string
  title: string
  description: string
  mapMood: MapMood
  terrain: Record<string, string>
  objects: Record<string, string>
}

const TITLES = [
  'Zimowa osada',
  'Szlak karawany',
  'Rynek',
  'Grota lawy',
  'Leśna polana',
  'Sala tronowa',
] as const

const DESCRIPTIONS = [
  'Śnieg tłumi kroki.',
  'W oddali widać oazę.',
  'Kupcy otwierają stragany.',
  'Skały drżą od gorąca.',
  'W trawie szeleści jeż.',
  'Za drzwiami panuje cisza.',
] as const

const MOODS: MapMood[] = ['winter', 'day', 'morning', 'cave', 'day', 'dusk']

/** Sześć szablonów z makiety v4 — ID z tiles.json, nie numery pędzli. */
export const SCENE_TEMPLATES: SceneTemplate[] = TITLES.map((title, j) => {
  const base = 101 + j * 8
  const terrain: Record<string, string> = {}
  const objects: Record<string, string> = {}
  for (let n = 0; n < 96; n++) {
    const x = n % 12
    const y = Math.floor(n / 12)
    const accent = j === 3 ? x === 8 : y === 4
    terrain[x + ',' + y] = 'ps-' + (base + (accent ? 1 : 0))
  }
  ;[13, 16, 19, 22, 74, 81].forEach((n, k) => {
    const x = n % 12
    const y = Math.floor(n / 12)
    objects[x + ',' + y] = 'ps-' + (base + 2 + k)
  })
  return {
    id: 'tpl-' + j,
    title,
    description: DESCRIPTIONS[j]!,
    mapMood: MOODS[j]!,
    terrain,
    objects,
  }
})
