/**
 * Katalog kafelków mapy Pas Snów — pixel art 16×16 + transformacje / łączenie.
 *
 * Insight: pojedyncze sprite'y z ramką (dywan, ściana) „gryą się” obok siebie.
 * Przy sąsiadach o tym samym id przycinamy ~2px wspólnej krawędzi (join),
 * a pędzel może odbić / obrócić kafelek bez osobnych assetów.
 */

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

/** Klimat planszy — wspólny filtr, żeby kolory się nie gryzły. */
export const MAP_MOODS = [
  { id: 'winter', label: 'Zima' },
  { id: 'forest', label: 'Las' },
  { id: 'ember', label: 'Żar' },
  { id: 'slate', label: 'Łupek' },
] as const

export type MapMood = (typeof MAP_MOODS)[number]['id']

/** Spójna paleta Pas Snów: chłodne zielenie, śnieg, przygaszone akcenty. */
export const TILE_CATEGORIES: TileCategory[] = [
  {
    id: 'ground',
    label: 'Podłoże',
    tiles: [
      { id: 'ground', label: 'Ziemia', src: '/tiles/ground.png', color: '#24322a' },
      { id: 'grass', label: 'Trawa', src: '/tiles/grass.png', color: '#364a3a' },
      { id: 'dirt', label: 'Glina', src: '/tiles/dirt.png', color: '#5a4636' },
      { id: 'path', label: 'Ścieżka', src: '/tiles/path.png', color: '#7e7056' },
      { id: 'sand', label: 'Piasek', src: '/tiles/sand.png', color: '#a49470' },
      { id: 'snow', label: 'Śnieg', src: '/tiles/snow.png', color: '#cedae0' },
      { id: 'ice', label: 'Lód', src: '/tiles/ice.png', color: '#9ebaca' },
      { id: 'wood', label: 'Deski', src: '/tiles/wood.png', color: '#62503e' },
      { id: 'shipdeck', label: 'Pokład', src: '/tiles/shipdeck.png', color: '#4a3c2e' },
      { id: 'stonefloor', label: 'Kamień', src: '/tiles/stonefloor.png', color: '#38444e' },
      { id: 'cobble', label: 'Bruk', src: '/tiles/cobble.png', color: '#4a5862' },
      { id: 'carpet', label: 'Dywan', src: '/tiles/carpet.png', color: '#663a42' },
      { id: 'farm', label: 'Pole', src: '/tiles/farm.png', color: '#5a4636' },
    ],
  },
  {
    id: 'water',
    label: 'Woda',
    tiles: [
      {
        id: 'water',
        label: 'Woda',
        src: '/tiles/water.png',
        color: '#2a4458',
        blocksMove: true,
      },
      {
        id: 'deepwater',
        label: 'Głębia',
        src: '/tiles/deepwater.png',
        color: '#1a3044',
        blocksMove: true,
      },
      {
        id: 'swamp',
        label: 'Bagagnisko',
        src: '/tiles/swamp.png',
        color: '#354438',
        blocksMove: true,
      },
      {
        id: 'lava',
        label: 'Lawa',
        src: '/tiles/lava.png',
        color: '#8a4a30',
        blocksMove: true,
      },
    ],
  },
  {
    id: 'obstacles',
    label: 'Przeszkody',
    tiles: [
      {
        id: 'wall',
        label: 'Ściana',
        src: '/tiles/wall.png',
        color: '#3a4048',
        blocksMove: true,
      },
      {
        id: 'rock',
        label: 'Skała',
        src: '/tiles/rock.png',
        color: '#4e4c48',
        blocksMove: true,
      },
      {
        id: 'cliff',
        label: 'Urwisko',
        src: '/tiles/cliff.png',
        color: '#45423e',
        blocksMove: true,
      },
      {
        id: 'rubble',
        label: 'Gruz',
        src: '/tiles/rubble.png',
        color: '#524c44',
        blocksMove: true,
      },
      {
        id: 'fence',
        label: 'Płot',
        src: '/tiles/fence.png',
        color: '#4e4034',
        blocksMove: true,
      },
      {
        id: 'crystal',
        label: 'Kryształ',
        src: '/tiles/crystal.png',
        color: '#4a6e8a',
        blocksMove: true,
      },
    ],
  },
  {
    id: 'structures',
    label: 'Budowle',
    tiles: [
      { id: 'bridge', label: 'Most', src: '/tiles/bridge.png', color: '#5a4a38' },
      { id: 'door', label: 'Drzwi', src: '/tiles/door.png', color: '#5a4030' },
      { id: 'stairs', label: 'Schody', src: '/tiles/stairs.png', color: '#5a5854' },
      {
        id: 'roof',
        label: 'Dach',
        src: '/tiles/roof.png',
        color: '#5a3840',
        blocksMove: true,
      },
      {
        id: 'house',
        label: 'Dom',
        src: '/tiles/house.png',
        color: '#5a5048',
        blocksMove: true,
      },
      {
        id: 'castle',
        label: 'Zamek',
        src: '/tiles/castle.png',
        color: '#4a5058',
        blocksMove: true,
      },
      {
        id: 'well',
        label: 'Studnia',
        src: '/tiles/well.png',
        color: '#4a5050',
        blocksMove: true,
      },
      { id: 'tent', label: 'Namiot', src: '/tiles/tent.png', color: '#5a4a38' },
    ],
  },
  {
    id: 'nature',
    label: 'Natura',
    tiles: [
      { id: 'bush', label: 'Krzak', src: '/tiles/bush.png', color: '#3a5040' },
      {
        id: 'tree',
        label: 'Drzewo',
        src: '/tiles/tree.png',
        color: '#2e4034',
        blocksMove: true,
      },
      { id: 'flower', label: 'Kwiat', src: '/tiles/flower.png', color: '#6a5a48' },
    ],
  },
  {
    id: 'props',
    label: 'Rekwizyty',
    tiles: [
      {
        id: 'chest',
        label: 'Skrzynia',
        src: '/tiles/chest.png',
        color: '#6a5030',
        blocksMove: true,
      },
      {
        id: 'barrel',
        label: 'Beczka',
        src: '/tiles/barrel.png',
        color: '#5a4838',
        blocksMove: true,
      },
      {
        id: 'crate',
        label: 'Skrzynka',
        src: '/tiles/crate.png',
        color: '#6a523c',
        blocksMove: true,
      },
      {
        id: 'bookshelf',
        label: 'Półka',
        src: '/tiles/bookshelf.png',
        color: '#4e4034',
        blocksMove: true,
      },
      { id: 'torch', label: 'Pochodnia', src: '/tiles/torch.png', color: '#8a6030' },
      { id: 'sign', label: 'Znak', src: '/tiles/sign.png', color: '#5a4838' },
      {
        id: 'gravestone',
        label: 'Nagrobek',
        src: '/tiles/gravestone.png',
        color: '#54585c',
        blocksMove: true,
      },
      {
        id: 'anchor',
        label: 'Kotwica',
        src: '/tiles/anchor.png',
        color: '#485058',
        blocksMove: true,
      },
    ],
  },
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

export function getTile(id: string | undefined | null, custom: TileDef[] = []): TileDef {
  return TILE_BY_ID[id || ''] ?? custom.find((t) => t.id === id) ?? TILE_BY_ID.ground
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

  /* ~3px z 16 — mocniej zgrywa wzory z ramką / groutem */
  const crop = joinEnabled ? 18.75 : 0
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
    backgroundSize: `${(100 / vw) * 100}% ${(100 / vh) * 100}%`,
    backgroundPosition: `${bx}% ${by}%`,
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
