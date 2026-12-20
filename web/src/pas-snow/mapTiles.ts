/**
 * Katalog kafelków mapy Pas Snów — pixel art 16×16 + transformacje / łączenie.
 *
 * Insight: pojedyncze sprite'y z ramką (dywan, ściana) „gryą się” obok siebie.
 * Przy sąsiadach o tym samym id przycinamy ~2px wspólnej krawędzi (join),
 * a pędzel może odbić / obrócić kafelek bez osobnych assetów.
 */

import v4Manifest from './tiles.json'
import {
  MOCK_PROP_BLOCK,
  MOCK_PROP_LABELS,
  mockPropId,
  mockPropPreview,
  terrainPreview,
} from './mockArt'

export type TerrainId = string

export type TileDef = {
  id: TerrainId
  label: string
  /** Ścieżka publiczna /tiles/... albo data URL (własne). */
  src: string
  /** Kolor fallback gdy brak sprite'a */
  color: string
  /** Blokuje ruch pionków */
  blocksMove?: boolean
  /** Przycinaj wspólne krawędzie (tylko tile z ramką — dywan/ściana/lawa). */
  joins?: boolean
  /** Losowe odbicie/obrót wg pozycji komórki (podłoże bez „kratki”). */
  vary?: 'flip' | 'rot'
}

export type TileCategory = {
  id: string
  label: string
  tiles: TileDef[]
}

/** Zapis komórki: string = legacy / bez transformacji. */
export type TerrainCell = {
  id: TerrainId
  flipX?: boolean
  flipY?: boolean
  rot?: 0 | 90 | 180 | 270
}

export type TerrainValue = TerrainId | TerrainCell

/** Klimat / pora — lekki overlay na całą planszę (nie ciężki filter per-kafelek). */
export const MAP_MOODS = [
  { id: 'day', label: 'Dzień' },
  { id: 'morning', label: 'Poranek' },
  { id: 'dusk', label: 'Zmierzch' },
  { id: 'night', label: 'Noc' },
  { id: 'cave', label: 'Jaskinia' },
  { id: 'winter', label: 'Zima' },
] as const

export type MapMood = (typeof MAP_MOODS)[number]['id']

export const DEFAULT_MAP_MOOD: MapMood = 'day'

/** Płaskie top-down 16×16 — organiczne (nie paski H/V); joins = ramka jak dywan. */
const T = (file: string) => `/tiles/${file}.png?v=td4`

type V4Tile = {
  id: string
  file: string
  name: string
  group: string
  layer: 'terrain' | 'object'
}

const V4_BLOCK = new Set([
  'ps-102',
  'ps-103',
  'ps-106',
  'ps-108',
  'ps-111',
  'ps-112',
  'ps-114',
  'ps-119',
  'ps-120',
  'ps-121',
  'ps-123',
  'ps-126',
  'ps-127',
  'ps-128',
  'ps-130',
  'ps-134',
  'ps-135',
  'ps-136',
  'ps-137',
  'ps-143',
  'ps-144',
  'ps-145',
  'ps-146',
  'ps-148',
])

function v4Categories(): TileCategory[] {
  const manifest = v4Manifest as V4Tile[]
  const groups = new Map<string, TileDef[]>()
  for (const entry of manifest) {
    const tile: TileDef = {
      id: entry.id,
      label: entry.name,
      src: '/pas-snow-tiles/' + entry.id + '.png',
      color: '#3f4a3c',
      blocksMove: V4_BLOCK.has(entry.id),
    }
    const list = groups.get(entry.group) ?? []
    list.push(tile)
    groups.set(entry.group, list)
  }
  return [...groups.entries()].map(([label, tiles]) => ({
    id: 'v4-' + label,
    label,
    tiles,
  }))
}

const V4_TILE_CATEGORIES = v4Categories()

export function tileLayerOf(id: string): 'terrain' | 'object' {
  if (id.startsWith('mv-')) return 'object'
  const entry = (v4Manifest as V4Tile[]).find((t) => t.id === id)
  return entry?.layer ?? 'terrain'
}

function mockPropCategories(): TileCategory {
  return {
    id: 'mock-props',
    label: 'Rekwizyty v4',
    tiles: MOCK_PROP_LABELS.map((label, index) => {
      const id = mockPropId(index)
      return {
        id,
        label,
        src: mockPropPreview(id),
        color: '#3f4a3c',
        blocksMove: MOCK_PROP_BLOCK.has(id),
      }
    }),
  }
}

export const TILE_CATEGORIES: TileCategory[] = [
  {
    id: 'ground',
    label: 'Podłoże',
    tiles: [
      { id: 'ground', label: 'Ziemia', src: T('ground'), color: '#70563a', vary: 'flip' },
      { id: 'grass', label: 'Trawa', src: T('grass'), color: '#46703c', vary: 'flip' },
      { id: 'dirt', label: 'Glina', src: T('dirt'), color: '#624a36', vary: 'flip' },
      { id: 'path', label: 'Ścieżka', src: T('path'), color: '#947a54', vary: 'flip' },
      { id: 'sand', label: 'Piasek', src: T('sand'), color: '#c2a86a', vary: 'flip' },
      { id: 'snow', label: 'Śnieg', src: T('snow'), color: '#d8e2ea', vary: 'flip' },
      { id: 'ice', label: 'Lód', src: T('ice'), color: '#a0c4d6', vary: 'flip' },
      { id: 'wood', label: 'Deski', src: T('wood'), color: '#865e32', joins: true },
      { id: 'shipdeck', label: 'Pokład', src: T('shipdeck'), color: '#5c442a', joins: true },
      { id: 'stonefloor', label: 'Kamień', src: T('stonefloor'), color: '#6a6e74', joins: true, vary: 'rot' },
      { id: 'cobble', label: 'Bruk', src: T('cobble'), color: '#5a5e62', vary: 'rot' },
      { id: 'carpet', label: 'Dywan', src: T('carpet'), color: '#8a3030', joins: true },
      { id: 'farm', label: 'Pole', src: T('farm'), color: '#7a6a40', vary: 'flip' },
      { id: 'cave', label: 'Jaskinia', src: T('cave'), color: '#2c3038', joins: true, blocksMove: false },
    ],
  },
  {
    id: 'water',
    label: 'Woda',
    tiles: [
      { id: 'water', label: 'Woda', src: T('water'), color: '#28587c', blocksMove: true, vary: 'flip' },
      { id: 'deepwater', label: 'Głębia', src: T('deepwater'), color: '#16344e', blocksMove: true, vary: 'flip' },
      { id: 'swamp', label: 'Bagagnisko', src: T('swamp'), color: '#3e5030', blocksMove: true, vary: 'flip' },
      { id: 'lava', label: 'Lawa', src: T('lava'), color: '#be4c16', blocksMove: true, joins: true, vary: 'flip' },
    ],
  },
  {
    id: 'obstacles',
    label: 'Przeszkody',
    tiles: [
      { id: 'wall', label: 'Ściana', src: T('wall'), color: '#4e5258', blocksMove: true, joins: true },
      { id: 'rock', label: 'Skała', src: T('rock'), color: '#787470', blocksMove: true, vary: 'rot' },
      { id: 'cliff', label: 'Urwisko', src: T('cliff'), color: '#6c604c', blocksMove: true, joins: true },
      { id: 'rubble', label: 'Gruz', src: T('rubble'), color: '#6c6864', blocksMove: true, vary: 'rot' },
      { id: 'fence', label: 'Płot', src: T('fence'), color: '#5a4030', blocksMove: true },
      { id: 'crystal', label: 'Kryształ', src: T('crystal'), color: '#4a80c0', blocksMove: true, vary: 'rot' },
    ],
  },
  {
    id: 'structures',
    label: 'Budowle',
    tiles: [
      { id: 'bridge', label: 'Most', src: T('bridge'), color: '#826032' },
      { id: 'door', label: 'Drzwi', src: T('door'), color: '#5a4030' },
      { id: 'stairs', label: 'Schody', src: T('stairs'), color: '#6a6e74' },
      { id: 'roof', label: 'Dach', src: T('roof'), color: '#8c3838', blocksMove: true, joins: true },
      { id: 'house', label: 'Dom', src: T('house'), color: '#a85848', blocksMove: true },
      { id: 'castle', label: 'Zamek', src: T('castle'), color: '#70747c', blocksMove: true },
      { id: 'well', label: 'Studnia', src: T('well'), color: '#4a5050', blocksMove: true },
    ],
  },
  {
    id: 'nature',
    label: 'Natura',
    tiles: [
      { id: 'bush', label: 'Krzak', src: T('bush'), color: '#3a5040', vary: 'flip' },
      { id: 'tree', label: 'Drzewo', src: T('tree'), color: '#2e4034', blocksMove: true, vary: 'flip' },
      { id: 'flower', label: 'Kwiat', src: T('flower'), color: '#6a5a48', vary: 'rot' },
    ],
  },
  {
    id: 'props',
    label: 'Rekwizyty',
    tiles: [
      { id: 'chest', label: 'Skrzynia', src: T('chest'), color: '#846032', blocksMove: true },
      { id: 'barrel', label: 'Beczka', src: T('barrel'), color: '#805a34', blocksMove: true, vary: 'rot' },
      { id: 'crate', label: 'Skrzynka', src: T('crate'), color: '#927044', blocksMove: true, vary: 'rot' },
      { id: 'bookshelf', label: 'Półka', src: T('bookshelf'), color: '#583e26', blocksMove: true },
      { id: 'torch', label: 'Pochodnia', src: T('torch'), color: '#c08030' },
      { id: 'sign', label: 'Znak', src: T('sign'), color: '#6a5030' },
      { id: 'gravestone', label: 'Nagrobek', src: T('gravestone'), color: '#808488', blocksMove: true },
      { id: 'anchor', label: 'Kotwica', src: T('anchor'), color: '#646a72', blocksMove: true, vary: 'flip' },
    ],
  },
  mockPropCategories(),
  ...V4_TILE_CATEGORIES,
]

const TILE_BY_ID: Record<string, TileDef> = {}
for (const cat of TILE_CATEGORIES) {
  for (const t of cat.tiles) TILE_BY_ID[t.id] = t
}

export const ALL_TERRAIN_IDS = Object.keys(TILE_BY_ID)

export function terrainIdOf(t: TerrainValue | null | undefined): TerrainId {
  if (!t) return 'ground'
  return typeof t === 'string' ? t : t.id
}

export function parseTerrain(raw: unknown): TerrainValue {
  if (typeof raw === 'string' && raw) return raw
  if (raw && typeof raw === 'object' && typeof (raw as TerrainCell).id === 'string') {
    const c = raw as TerrainCell
    const rot =
      c.rot === 90 || c.rot === 180 || c.rot === 270 ? c.rot : (0 as const)
    const out: TerrainCell = { id: c.id }
    if (c.flipX) out.flipX = true
    if (c.flipY) out.flipY = true
    if (rot) out.rot = rot
    if (!out.flipX && !out.flipY && !out.rot) return out.id
    return out
  }
  return 'ground'
}

export function makeTerrain(
  id: TerrainId,
  opts?: { flipX?: boolean; flipY?: boolean; rot?: 0 | 90 | 180 | 270 },
): TerrainValue {
  const flipX = Boolean(opts?.flipX)
  const flipY = Boolean(opts?.flipY)
  const rot =
    opts?.rot === 90 || opts?.rot === 180 || opts?.rot === 270 ? opts.rot : 0
  if (!flipX && !flipY && !rot) return id
  return {
    id,
    ...(flipX ? { flipX: true } : {}),
    ...(flipY ? { flipY: true } : {}),
    ...(rot ? { rot } : {}),
  }
}

export function terrainEquals(a: TerrainValue, b: TerrainValue): boolean {
  const ao = typeof a === 'object' ? a : null
  const bo = typeof b === 'object' ? b : null
  return (
    terrainIdOf(a) === terrainIdOf(b) &&
    Boolean(ao?.flipX) === Boolean(bo?.flipX) &&
    Boolean(ao?.flipY) === Boolean(bo?.flipY) &&
    (ao?.rot || 0) === (bo?.rot || 0)
  )
}

function withLivePreview(tile: TileDef): TileDef {
  if (tile.id.startsWith('mv-')) {
    const src = mockPropPreview(tile.id)
    return src ? { ...tile, src } : tile
  }
  const drawn = terrainPreview(tile.id)
  return drawn ? { ...tile, src: drawn } : tile
}

export function getTile(id: string | undefined | null, custom: TileDef[] = []): TileDef {
  const tile = TILE_BY_ID[id || ''] ?? custom.find((t) => t.id === id) ?? TILE_BY_ID.ground
  return withLivePreview(tile)
}

export function findTile(
  id: string | undefined | null,
  custom: TileDef[] = [],
): TileDef | null {
  if (!id) return null
  const tile = TILE_BY_ID[id] ?? custom.find((t) => t.id === id) ?? null
  return tile ? withLivePreview(tile) : null
}

export function isTerrainTool(toolId: string, custom: TileDef[] = []): boolean {
  return Boolean(TILE_BY_ID[toolId] || custom.some((t) => t.id === toolId))
}

export function terrainBlocksMove(id: string, custom: TileDef[] = []): boolean {
  return Boolean(getTile(id, custom).blocksMove)
}

/** N=1 E=2 S=4 W=8 — sąsiedzi o tym samym id. */
export function joinMaskFor(
  id: TerrainId,
  neighbors: {
    n?: TerrainId | null
    e?: TerrainId | null
    s?: TerrainId | null
    w?: TerrainId | null
  },
): number {
  let m = 0
  if (neighbors.n === id) m |= 1
  if (neighbors.e === id) m |= 2
  if (neighbors.s === id) m |= 4
  if (neighbors.w === id) m |= 8
  return m
}

/** Deterministyczna wariacja wg pozycji — żeby bruk/ziemia nie były „kratą”. */
export function cellVariation(
  x: number,
  y: number,
  mode: 'flip' | 'rot' = 'flip',
): { flipX?: boolean; flipY?: boolean; rot?: 0 | 90 | 180 | 270 } {
  const h = (x * 73856093) ^ (y * 19349663) ^ ((x + 3) * (y + 7) * 83492791)
  if (mode === 'flip') {
    return {
      flipX: Boolean(h & 1),
      flipY: Boolean(h & 2),
    }
  }
  const rots = [0, 90, 180, 270] as const
  return {
    flipX: Boolean(h & 1),
    rot: rots[(h >> 2) & 3],
  }
}

export function tileFaceStyle(
  terrain: TerrainValue,
  joinMask = 0,
  custom: TileDef[] = [],
  joinEnabled = true,
): {
  backgroundImage: string
  backgroundColor: string
  backgroundRepeat: string
  backgroundSize: string
  backgroundPosition: string
  transform?: string
} {
  const id = terrainIdOf(terrain)
  const tile = getTile(id, custom)
  const flipX = typeof terrain === 'object' && Boolean(terrain.flipX)
  const flipY = typeof terrain === 'object' && Boolean(terrain.flipY)
  const rot = typeof terrain === 'object' && terrain.rot ? terrain.rot : 0

  /* Join tylko dla tile z joins — inaczej ziemia wygląda jak zoom na szum. */
  const doJoin = joinEnabled && Boolean(tile.joins)
  const crop = doJoin ? 12.5 : 0
  const ct = joinMask & 1 ? crop : 0
  const cr = joinMask & 2 ? crop : 0
  const cb = joinMask & 4 ? crop : 0
  const cl = joinMask & 8 ? crop : 0
  const vw = Math.max(1, 100 - cl - cr)
  const vh = Math.max(1, 100 - ct - cb)
  const bx = cl + cr === 0 ? 50 : (cl / (cl + cr)) * 100
  const by = ct + cb === 0 ? 50 : (ct / (ct + cb)) * 100

  const transforms: string[] = []
  if (flipX) transforms.push('scaleX(-1)')
  if (flipY) transforms.push('scaleY(-1)')
  if (rot) transforms.push(`rotate(${rot}deg)`)

  return {
    backgroundImage: `url(${tile.src})`,
    backgroundColor: tile.color,
    backgroundRepeat: 'no-repeat',
    backgroundSize: doJoin
      ? `${(100 / vw) * 100}% ${(100 / vh) * 100}%`
      : '100% 100%',
    backgroundPosition: doJoin ? `${bx}% ${by}%` : 'center',
    ...(transforms.length ? { transform: transforms.join(' ') } : {}),
  }
}

/** @deprecated użyj tileFaceStyle — zostawione dla prostych podglądów. */
export function tileStyle(
  id: string,
  custom: TileDef[] = [],
): {
  backgroundImage: string
  backgroundColor: string
} {
  const t = getTile(id, custom)
  return {
    backgroundImage: `url(${t.src})`,
    backgroundColor: t.color,
  }
}

/** Skaluje wgrany PNG do 16×16 (pixelated) i liczy kolor średni. */
export async function rasterizeTileUpload(
  file: File,
): Promise<{ src: string; color: string }> {
  const bmp = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = 16
  canvas.height = 16
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Brak canvas')
  ctx.imageSmoothingEnabled = false
  ctx.clearRect(0, 0, 16, 16)
  ctx.drawImage(bmp, 0, 0, 16, 16)
  bmp.close()
  const data = ctx.getImageData(0, 0, 16, 16).data
  let r = 0
  let g = 0
  let b = 0
  let n = 0
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 128) continue
    r += data[i]!
    g += data[i + 1]!
    b += data[i + 2]!
    n++
  }
  const hex = (v: number) =>
    Math.round(v).toString(16).padStart(2, '0')
  const color = n
    ? `#${hex(r / n)}${hex(g / n)}${hex(b / n)}`
    : '#3f4a3c'
  return { src: canvas.toDataURL('image/png'), color }
}
