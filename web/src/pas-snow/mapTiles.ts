/**
 * Katalog kafelków mapy Pas Snów — pixel art z arkuszy RPG (16×16).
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
      { id: 'grass', label: 'Trawa', src: '/tiles/grass.png', color: '#3d6b3a' },
      { id: 'dirt', label: 'Glina', src: '/tiles/dirt.png', color: '#6b5340' },
      { id: 'path', label: 'Ścieżka', src: '/tiles/path.png', color: '#8a7a5c' },
      { id: 'sand', label: 'Piasek', src: '/tiles/sand.png', color: '#c2a86a' },
      { id: 'snow', label: 'Śnieg', src: '/tiles/snow.png', color: '#d8e2ea' },
      { id: 'ice', label: 'Lód', src: '/tiles/ice.png', color: '#b8d4e8' },
      { id: 'wood', label: 'Deski', src: '/tiles/wood.png', color: '#7a5a38' },
      { id: 'shipdeck', label: 'Pokład', src: '/tiles/shipdeck.png', color: '#6a4a30' },
      { id: 'stonefloor', label: 'Kamień', src: '/tiles/stonefloor.png', color: '#6a6e72' },
      { id: 'cobble', label: 'Bruk', src: '/tiles/cobble.png', color: '#5a5e62' },
      { id: 'carpet', label: 'Dywan', src: '/tiles/carpet.png', color: '#8a3030' },
      { id: 'farm', label: 'Pole', src: '/tiles/farm.png', color: '#7a6a40' },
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
        src: '/tiles/deepwater.png',
        color: '#1a3050',
        blocksMove: true,
      },
      {
        id: 'swamp',
        label: 'Bagagnisko',
        src: '/tiles/swamp.png',
        color: '#3a4a32',
        blocksMove: true,
      },
      {
        id: 'lava',
        label: 'Lawa',
        src: '/tiles/lava.png',
        color: '#c45a20',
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
        src: '/tiles/rock.png',
        color: '#5a5854',
        blocksMove: true,
      },
      {
        id: 'cliff',
        label: 'Urwisko',
        src: '/tiles/cliff.png',
        color: '#4a4540',
        blocksMove: true,
      },
      {
        id: 'rubble',
        label: 'Gruz',
        src: '/tiles/rubble.png',
        color: '#5c5348',
        blocksMove: true,
      },
      {
        id: 'fence',
        label: 'Płot',
        src: '/tiles/fence.png',
        color: '#5a4030',
        blocksMove: true,
      },
      {
        id: 'crystal',
        label: 'Kryształ',
        src: '/tiles/crystal.png',
        color: '#4a80c0',
        blocksMove: true,
      },
    ],
  },
  {
    id: 'structures',
    label: 'Budowle',
    tiles: [
      { id: 'bridge', label: 'Most', src: '/tiles/bridge.png', color: '#6b5a40' },
      { id: 'door', label: 'Drzwi', src: '/tiles/door.png', color: '#5a4030' },
      { id: 'stairs', label: 'Schody', src: '/tiles/stairs.png', color: '#6a6460' },
      {
        id: 'roof',
        label: 'Dach',
        src: '/tiles/roof.png',
        color: '#6a3030',
        blocksMove: true,
      },
      {
        id: 'house',
        label: 'Dom',
        src: '/tiles/house.png',
        color: '#6a5a40',
        blocksMove: true,
      },
      {
        id: 'castle',
        label: 'Zamek',
        src: '/tiles/castle.png',
        color: '#5a6068',
        blocksMove: true,
      },
      {
        id: 'well',
        label: 'Studnia',
        src: '/tiles/well.png',
        color: '#5a6060',
        blocksMove: true,
      },
      {
        id: 'tent',
        label: 'Namiot',
        src: '/tiles/tent.png',
        color: '#a89060',
        blocksMove: true,
      },
    ],
  },
  {
    id: 'nature',
    label: 'Roślinność',
    tiles: [
      {
        id: 'bush',
        label: 'Krzak',
        src: '/tiles/bush.png',
        color: '#2f5a2a',
        blocksMove: true,
      },
      {
        id: 'tree',
        label: 'Drzewo',
        src: '/tiles/tree.png',
        color: '#2a4a28',
        blocksMove: true,
      },
      { id: 'flower', label: 'Kwiaty', src: '/tiles/flower.png', color: '#4a5a3a' },
    ],
  },
  {
    id: 'props',
    label: 'Sprzęty',
    tiles: [
      {
        id: 'chest',
        label: 'Skrzynia',
        src: '/tiles/chest.png',
        color: '#8a6a30',
        blocksMove: true,
      },
      {
        id: 'barrel',
        label: 'Beczka',
        src: '/tiles/barrel.png',
        color: '#6a5030',
        blocksMove: true,
      },
      {
        id: 'crate',
        label: 'Skrzynka',
        src: '/tiles/crate.png',
        color: '#7a5a38',
        blocksMove: true,
      },
      {
        id: 'bookshelf',
        label: 'Półka',
        src: '/tiles/bookshelf.png',
        color: '#5a4030',
        blocksMove: true,
      },
      { id: 'torch', label: 'Pochodnia', src: '/tiles/torch.png', color: '#c08030' },
      { id: 'sign', label: 'Znak', src: '/tiles/sign.png', color: '#6a5030' },
      {
        id: 'gravestone',
        label: 'Nagrobek',
        src: '/tiles/gravestone.png',
        color: '#606468',
        blocksMove: true,
      },
      {
        id: 'anchor',
        label: 'Kotwica',
        src: '/tiles/anchor.png',
        color: '#505860',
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
