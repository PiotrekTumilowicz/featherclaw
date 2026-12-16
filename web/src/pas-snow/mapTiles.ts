/**
 * Katalog kafelków mapy Pas Snów — kategorie jak w edytorach RPG Maker.
 */
export type TerrainId = string

export type TileDef = {
  id: TerrainId
  label: string
  /** Ścieżka publiczna /tiles/... */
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

export const TILE_CATEGORIES: TileCategory[] = [
  {
    id: 'ground',
    label: 'Podłoże',
    tiles: [
      { id: 'ground', label: 'Ziemia', src: '/tiles/ground.png', color: '#4a5540' },
      { id: 'grass', label: 'Trawa', src: '/tiles/grass.svg', color: '#3d6b3a' },
      { id: 'dirt', label: 'Glina', src: '/tiles/dirt.svg', color: '#6b5340' },
      { id: 'path', label: 'Ścieżka', src: '/tiles/path.svg', color: '#8a7a5c' },
      { id: 'sand', label: 'Piasek', src: '/tiles/sand.svg', color: '#c2a86a' },
      { id: 'snow', label: 'Śnieg', src: '/tiles/snow.svg', color: '#d8e2ea' },
      { id: 'wood', label: 'Deski', src: '/tiles/wood.svg', color: '#7a5a38' },
      { id: 'stonefloor', label: 'Kamień', src: '/tiles/stonefloor.svg', color: '#6a6e72' },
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
        color: '#2a4a6a',
        blocksMove: true,
      },
      {
        id: 'deepwater',
        label: 'Głębia',
        src: '/tiles/deepwater.svg',
        color: '#1a3050',
        blocksMove: true,
      },
      {
        id: 'swamp',
        label: 'Bagagnisko',
        src: '/tiles/swamp.svg',
        color: '#3a4a32',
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
        color: '#3a3a3a',
        blocksMove: true,
      },
      {
        id: 'rock',
        label: 'Skała',
        src: '/tiles/rock.svg',
        color: '#5a5854',
        blocksMove: true,
      },
      {
        id: 'cliff',
        label: 'Urwisko',
        src: '/tiles/cliff.svg',
        color: '#4a4540',
        blocksMove: true,
      },
      {
        id: 'rubble',
        label: 'Gruz',
        src: '/tiles/rubble.svg',
        color: '#5c5348',
        blocksMove: true,
      },
    ],
  },
  {
    id: 'structures',
    label: 'Budowle',
    tiles: [
      { id: 'bridge', label: 'Most', src: '/tiles/bridge.png', color: '#6b5a40' },
      { id: 'door', label: 'Drzwi', src: '/tiles/door.svg', color: '#5a4030' },
      { id: 'stairs', label: 'Schody', src: '/tiles/stairs.svg', color: '#6a6460' },
      { id: 'roof', label: 'Dach', src: '/tiles/roof.svg', color: '#6a3030', blocksMove: true },
    ],
  },
  {
    id: 'nature',
    label: 'Roślinność',
    tiles: [
      {
        id: 'bush',
        label: 'Krzak',
        src: '/tiles/bush.svg',
        color: '#2f5a2a',
        blocksMove: true,
      },
      {
        id: 'tree',
        label: 'Drzewo',
        src: '/tiles/tree.svg',
        color: '#2a4a28',
        blocksMove: true,
      },
      { id: 'flower', label: 'Kwiaty', src: '/tiles/flower.svg', color: '#4a5a3a' },
    ],
  },
]

const TILE_BY_ID: Record<string, TileDef> = {}
for (const cat of TILE_CATEGORIES) {
  for (const t of cat.tiles) TILE_BY_ID[t.id] = t
}

export const ALL_TERRAIN_IDS = Object.keys(TILE_BY_ID)

export function getTile(id: string | undefined | null): TileDef {
  return TILE_BY_ID[id || ''] ?? TILE_BY_ID.ground
}

export function isTerrainTool(toolId: string): boolean {
  return Boolean(TILE_BY_ID[toolId])
}

export function terrainBlocksMove(id: string): boolean {
  return Boolean(getTile(id).blocksMove)
}

export function tileStyle(id: string): {
  backgroundImage: string
  backgroundColor: string
} {
  const t = getTile(id)
  return {
    backgroundImage: `url(${t.src})`,
    backgroundColor: t.color,
  }
}
