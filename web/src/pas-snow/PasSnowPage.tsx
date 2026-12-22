import { createPortal } from 'react-dom'
/**
 * Pas Snów — lean port zachowania z makieta.html do React/TS.
 * Dlaczego jeden plik: prototyp lokalny bez warstw; multiplayer/DB/motywy = później.
 * Insight: editingScene ≠ liveScene — wybór w edytorze nie publikuje mapy
 * graczom, dopóki GM nie kliknie „Pokaż graczom”.
 * Docelowo ta apka wisi pod /pas-snow na domenie (osobne repo, nie Featherclaw).
 */
import {
  useLayoutEffect,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
  type TouchEvent as ReactTouchEvent,
} from 'react'
import { AccountMenu, type ViewMode } from './AccountMenu'
import { SiteChrome } from '../site/SiteChrome'
import { CharacterPanel } from './CharacterPanel'
import { DicePanel } from './DicePanel'
import {
  createDevNote,
  fetchDevNotes,
  NOTE_KIND_LABELS,
  NOTE_KINDS,
  updateDevNote,
  type DevNote,
  type NoteKind,
} from './devNotes'
import { FloatingPanel } from './FloatingPanel'
import { PartyNotesPanel } from './PartyNotesPanel'
import {
  GM_TABLE_DECK_PAGES,
  MobileDeck,
  MobileDeckTabs,
  PLAYER_DECK_PAGES,
  useMobileDeck,
} from './MobileDeck'
import {
  loadCrtOn,
  loadDockOrder,
  loadDockRearrange,
  loadPanelsLocked,
  resetLayoutPrefs,
  saveCrtOn,
  saveDockOrder,
  saveDockRearrange,
  savePanelsLocked,
} from './layoutPrefs'
import {
  DEFAULT_PANEL_LAYOUT,
  loadMapScale,
  loadPanelLayout,
  resetPanelLayoutStorage,
  saveMapScale,
  savePanelLayout,
  type PanelRect,
  type TablePanelId,
} from './panelLayout'
import {
  applyPasSnowPrefsLocally,
  fetchUserUiPrefs,
  normalizePanelLayout,
  pushUserUiPrefs,
  type UserUiPrefs,
} from './uiPrefsApi'
import {
  fetchMe,
  persistPasSnowTableId,
  readPasSnowTableId,
  type AuthUser,
} from '../site/authSession'
import {
  assignTableGm,
  createPasSnowTable,
  fetchPasSnowTables,
  fetchTableAccounts,
  saveTablePlayers,
  type PasSnowTable,
} from './tablesApi'
import {
  loadAvatars,
  resolveAvatarSrc,
  resizeImageToAvatar,
  saveAvatars,
  type AvatarMap,
} from './avatar'
import {
  GM_DOCK,
  GM_WORKSPACE_TITLES,
  GmWorkspace,
  isPrepPanel,
  type GmPanelId,
} from './GmDrawer'
import {
  SKILL_LABELS,
  computeStats,
  heroForAccount,
  loadCharactersState,
  saveCharactersState,
  type Hero,
} from './characters'
import {
  CHARACTERS_UPDATED_EVENT,
  charactersFingerprint,
  pullCharactersFromServer,
  pushCharactersToServer,
} from './charactersApi'
import {
  defaultRecipe,
  parseStoredRecipe,
  recipeFromLegacyDice,
  recipeLabel,
  type DiceRecipe,
} from './diceRecipe'
import { loadPalette, PALETTE_STORAGE_KEY, type PaletteId } from './palettes'
import { STORAGE_KEY, loadRawSession, saveRawSession } from './storage'
import {
  fetchSessionJson,
  pushPlayerMove,
  pushPlayerRoll,
  pushSessionJson,
} from './sessionApi'
import {
  TokenContextMenu,
  type TokenMenuState,
} from './TokenContextMenu'
import { BoardViewport } from './BoardViewport'
import { MapAtmosphere, MapBoard } from './MapBoard'
import type { MapDrawCell } from './mockArt'
import {
  TILE_CATEGORIES,
  MAP_MOODS,
  DEFAULT_MAP_MOOD,
  isTerrainTool,
  terrainBlocksMove,
  terrainIdOf,
  makeTerrain,
  parseTerrain,
  joinMaskFor,
  tileFaceStyle,
  cellVariation,
  getTile,
  findTile,
  type TerrainId,
  type TerrainValue,
  type TileDef,
  type MapMood,
} from './mapTiles'
import { tileLayerOf } from './mapTiles'
import { SCENE_TEMPLATES } from './sceneTemplates'
import { useMapMotion } from './useMapMotion'
import {
  resolveHeroPortraitSrc,
  resolveHeroTokenSrc,
} from './AvatarPicker'
import {
  customTileSrc,
  deleteMapTile,
  fetchMapLibrary,
  hideMapTile,
  restoreMapTiles,
  uploadMapTile,
  type MapLibraryState,
} from './mapAssetsApi'
import { checkTile } from './validateTile'
import './avatars.css'
import './pasSnow.css'

type Terrain = TerrainValue
type TokenKind = 'player' | 'npc' | 'monster' | 'object'
/** Warstwy edytora mapy: 1 teren, 2 pionki, 3 mgła. */
type MapLayer = 'terrain' | 'tokens' | 'fog'

function layerForTool(toolId: string, custom: TileDef[] = []): MapLayer {
  if (toolId === 'fog-reveal' || toolId === 'fog-hide') return 'fog'
  if (isTerrainTool(toolId, custom)) return 'terrain'
  return 'tokens'
}

const GLOW_OBJECTS = new Set(['ps-129', 'crystal', 'ps-146', 'torch'])

const FONT_SCALE_KEY = 'pas-snow-font-scale'
const FONT_SCALES = [0.9, 1, 1.1, 1.25, 1.4] as const
type FontScale = (typeof FONT_SCALES)[number]

function loadFontScale(): FontScale {
  try {
    const n = Number(localStorage.getItem(FONT_SCALE_KEY))
    if (FONT_SCALES.includes(n as FontScale)) return n as FontScale
  } catch {
    /* ignore */
  }
  return 1
}

type SceneInfo = {
  town: string
  sceneTitle: string
  description: string
  rollTitle: string
}

/**
 * Trzy poziomy mapy (logicznie):
 * 1) terrain — podłoże, 2) positions — pionki/przedmioty,
 * 3) fogRevealed — fog of war (puste = wszystko ukryte dla gracza).
 * Domyślnie startujemy z pełnym odsłonięciem — inaczej gracz widzi czarny stół.
 */
type Scene = {
  info: SceneInfo
  positions: Record<string, string>
  terrain: Map<string, Terrain>
  river: boolean
  revealed: boolean
  /** Odsłonięte pola „x,y”. Puste = pełna mgła dla gracza. */
  fogRevealed: Set<string>
  /** Pionki ukryte przed graczami (MG nadal widzi). */
  hiddenTokens: Set<string>
  /** Klucze pionków przypisane do tej sceny (gracze + NPC/potwory). */
  cast: string[]
  /** Klimat kolorów planszy (filtr), domyślnie zima. */
  mapMood?: MapMood
  /** Warstwa obiektów v4: pole → ID kafelka. Brak w starych sesjach = pusto. */
  objects?: Record<string, string>
}

const BOARD_W = 12
const BOARD_H = 8

/** Stare testowe ptaki → Gustaw / Imogen. */
const LEGACY_TOKEN_REMAP: Record<string, string> = { S: 'G', K: 'I' }
const DROP_TOKEN_KEYS = new Set(['W'])
const DROP_TOKEN_NAMES = new Set(['sowa', 'kawka', 'zwiadowca'])

function allCellKeys(): string[] {
  const keys: string[] = []
  for (let y = 0; y < BOARD_H; y++) {
    for (let x = 0; x < BOARD_W; x++) keys.push(`${x},${y}`)
  }
  return keys
}

function fullFogRevealed(): Set<string> {
  return new Set(allCellKeys())
}

/** Puste linie → osobne paragrafy; pojedyncze \n zostają w akapicie. */
function splitSceneParagraphs(text: string): string[] {
  return text
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n\s*\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
}

function SceneDescription({
  text,
  className,
  empty = 'Brak opisu.',
}: {
  text: string | undefined | null
  className?: string
  empty?: string
}) {
  const paras = text ? splitSceneParagraphs(text) : []
  if (paras.length === 0) {
    return <div className={className || 'ps-scene-desc'}>{empty}</div>
  }
  return (
    <div className={className || 'ps-scene-desc'}>
      {paras.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </div>
  )
}

function heroTokenKey(hero: Hero): string {
  const raw = (hero.tokenKey || hero.name.slice(0, 1) || '?').trim()
  return raw.toUpperCase()
}

function heroKind(hero: Hero): TokenKind {
  if (hero.role === 'monster') return 'monster'
  if (hero.role === 'npc') return 'npc'
  return 'player'
}

function remapTokenKey(key: string): string | null {
  if (DROP_TOKEN_KEYS.has(key)) return null
  return LEGACY_TOKEN_REMAP[key] ?? key
}

function remapPositions(
  positions: Record<string, string>,
): Record<string, string> {
  const next: Record<string, string> = {}
  for (const [key, cell] of Object.entries(positions)) {
    const mapped = remapTokenKey(key)
    if (!mapped) continue
    if (!(mapped in next)) next[mapped] = cell
  }
  return next
}

/**
 * Obsada sceny. Jawne `cast: []` zostaje puste (nie wciągaj graczy z powrotem).
 * Brak pola cast (stare sesje) → pozycje, a jak pusto → gracze.
 */
function normalizeCast(
  cast: string[] | undefined,
  positions: Record<string, string>,
  playerKeys: string[],
): string[] {
  if (Array.isArray(cast)) {
    return [
      ...new Set(
        cast
          .map((k) => remapTokenKey(k))
          .filter((k): k is string => Boolean(k)),
      ),
    ]
  }
  const fromPos = Object.keys(positions)
    .map((k) => remapTokenKey(k))
    .filter((k): k is string => Boolean(k))
  return [...new Set(fromPos.length ? fromPos : playerKeys)]
}

/** Usuń pionki spoza obsady — inaczej gracze zostają na mapie po odznaczeniu. */
function prunePositionsToCast(
  positions: Record<string, string>,
  cast: string[],
): Record<string, string> {
  const allowed = new Set(cast)
  const next: Record<string, string> = {}
  for (const [key, cell] of Object.entries(positions)) {
    const mapped = remapTokenKey(key)
    if (!mapped || !allowed.has(mapped)) continue
    if (!(mapped in next)) next[mapped] = cell
  }
  return next
}

/** Pierwsze wolne, przejezdne pole (środek planszy najpierw). */
function firstFreeCell(
  scene: Scene,
  customTiles: TileDef[] = [],
): string | null {
  const occupied = new Set(Object.values(scene.positions))
  const order = allCellKeys().sort((a, b) => {
    const [ax, ay] = a.split(',').map(Number)
    const [bx, by] = b.split(',').map(Number)
    const da = Math.abs(ax - 5.5) + Math.abs(ay - 3.5)
    const db = Math.abs(bx - 5.5) + Math.abs(by - 3.5)
    return da - db
  })
  for (const key of order) {
    if (occupied.has(key)) continue
    const [x, y] = key.split(',').map(Number)
    if (terrainBlocksMove(terrainIdOf(cellTerrain(scene, x, y)), customTiles)) {
      continue
    }
    const overlay = scene.objects?.[key]
    if (overlay && terrainBlocksMove(overlay, customTiles)) {
      continue
    }
    return key
  }
  return null
}

/** Markery sesji, kopie (G~2) i przedmioty — nie kasuj przy syncu kart. */
function isMapInstanceKey(key: string, kind: TokenKind | undefined): boolean {
  return key.startsWith('marker-') || key.includes('~') || kind === 'object'
}

/** Kolejny wolny klucz kopii: G→G~2, Wyz→Wyz~2. */
function nextInstanceKey(base: string, used: Set<string>): string {
  const root = base.includes('~') ? base.slice(0, base.indexOf('~')) : base
  for (let i = 2; i < 200; i++) {
    const cand = `${root}~${i}`
    if (!used.has(cand)) return cand
  }
  return `${root}~${Date.now()}`
}

/** Roster mapy = karty postaci (+ markery / kopie NPC z sesji). */
function rosterFromHeroes(
  heroes: Hero[],
  prev: {
    names: Record<string, string>
    labels: Record<string, string>
    kinds: Record<string, TokenKind>
    inventories: Record<string, string[]>
  },
) {
  const names: Record<string, string> = {}
  const labels: Record<string, string> = {}
  const kinds: Record<string, TokenKind> = {}
  const inventories: Record<string, string[]> = {}

  for (const hero of heroes) {
    const key = heroTokenKey(hero)
    if (DROP_TOKEN_NAMES.has(hero.name.trim().toLowerCase())) continue
    names[key] = hero.name
    labels[key] = (hero.tokenKey || key).slice(0, 2).toUpperCase()
    kinds[key] = heroKind(hero)
    inventories[key] = hero.inventory ?? prev.inventories[key] ?? []
  }

  for (const [key, name] of Object.entries(prev.names)) {
    if (key in names) continue
    const mapped = remapTokenKey(key)
    if (!mapped || mapped in names) continue
    if (DROP_TOKEN_NAMES.has(name.trim().toLowerCase())) continue
    const kind = prev.kinds[key]
    if (!isMapInstanceKey(key, kind)) continue
    names[mapped] = name
    labels[mapped] = prev.labels[key] ?? mapped.slice(0, 2)
    kinds[mapped] = kind ?? 'npc'
    inventories[mapped] = prev.inventories[key] ?? []
  }

  return { names, labels, kinds, inventories }
}

type JournalEntry = {
  category: string
  message: string
  author: string
  private: boolean
  time: string
}

type RollRequest = {
  title: string
  recipe: DiceRecipe
  queue: string[]
}

const GM_NAME = 'Prowadzący'
/** Auto-logi edycji mapy — nie pokazujemy w dzienniku gry. Ekwipunek TAK (gracze). */
const JOURNAL_HIDE = new Set(['Mapa', 'Postacie'])
const clock = new Intl.DateTimeFormat('pl', { timeStyle: 'medium' })

const MILL_ROWS = [
  '330300113033',
  '300000110003',
  '000000110030',
  '000000110000',
  '444444224444',
  '000000110003',
  '300030110030',
  '333000113333',
]
const MILL_TERRAIN = ['grass', 'water', 'bridge', 'tree', 'path'] as const
const MILL_OBJECTS: Record<number, number> = {
  14: 11,
  25: 7,
  28: 6,
  40: 3,
  53: 0,
  56: 0,
  69: 8,
  74: 9,
  76: 7,
  81: 6,
  21: 10,
}

function millTerrain(): Map<string, Terrain> {
  const terrain = new Map<string, Terrain>()
  MILL_ROWS.forEach((row, y) => {
    ;[...row].forEach((ch, x) => {
      terrain.set(x + ',' + y, MILL_TERRAIN[Number(ch)] ?? 'grass')
    })
  })
  return terrain
}

function millObjects(): Record<string, string> {
  const objects: Record<string, string> = {}
  for (const [index, prop] of Object.entries(MILL_OBJECTS)) {
    const n = Number(index)
    objects[(n % 12) + ',' + Math.floor(n / 12)] = 'mv-' + prop
  }
  return objects
}

function defaultScenes(): Scene[] {
  return [
    {
      info: {
        town: 'Cichobrzeg',
        sceneTitle: 'Most przy młynie',
        description: 'Z drugiej strony mostu dochodzi szczęk metalu.',
        rollTitle: 'Spostrzegawczość',
      },
      positions: { G: '5,3', I: '5,5' },
      terrain: millTerrain(),
      river: false,
      revealed: false,
      fogRevealed: fullFogRevealed(),
      hiddenTokens: new Set(),
      cast: ['G', 'I'],
      objects: millObjects(),
      mapMood: 'dusk',
    },
    {
      info: {
        town: 'Cichobrzeg',
        sceneTitle: 'Opuszczony młyn',
        description:
          'Kamienne żarna stoją nieruchomo. Z poddasza dobiega szelest.',
        rollTitle: 'Nasłuchiwanie',
      },
      positions: { G: '2,5', I: '3,5' },
      terrain: new Map([
        ['4,2', 'wall'],
        ['5,2', 'wall'],
        ['6,2', 'wall'],
      ]),
      river: false,
      revealed: false,
      fogRevealed: fullFogRevealed(),
      hiddenTokens: new Set(),
      cast: ['G', 'I'],
      objects: {},
    },
  ]
}

function cellTerrain(scene: Scene, x: number, y: number): Terrain {
  const key = `${x},${y}`
  const river = scene.river && (x === 6 || x === 7)
  const wall =
    scene.river && ((y === 1 && x >= 1 && x <= 4) || (x === 1 && y === 2))
  return (
    scene.terrain.get(key) ??
    (river ? (y === 4 ? 'bridge' : 'water') : wall ? 'wall' : 'grass')
  )
}

type PasSnowPageProps = {
  onOpenHome?: () => void
  onNavigate?: (path: string) => void
}

export function PasSnowPage({ onOpenHome, onNavigate }: PasSnowPageProps = {}) {
  const [palette, setPalette] = useState<PaletteId>(() => loadPalette())
  const [gmPanel, setGmPanel] = useState<GmPanelId | null>(null)
  const [view, setView] = useState<ViewMode>('player')
  const [account, setAccount] = useState<AuthUser | null>(null)
  const [tables, setTables] = useState<PasSnowTable[]>([])
  const [tableId, setTableId] = useState<string | null>(null)
  const [tableReady, setTableReady] = useState(false)
  const [tableAccounts, setTableAccounts] = useState<string[]>([])
  const [playerDraft, setPlayerDraft] = useState<string[]>([])
  const [newSessionTitle, setNewSessionTitle] = useState('')
  const [newSessionGm, setNewSessionGm] = useState('')
  const [tableMsg, setTableMsg] = useState('')
  const [sessionToolsOpen, setSessionToolsOpen] = useState(false)
  const [devNotes, setDevNotes] = useState<DevNote[]>([])
  const [devNoteDraft, setDevNoteDraft] = useState('')
  const [devNoteTitle, setDevNoteTitle] = useState('')
  const [devNoteKind, setDevNoteKind] = useState<NoteKind>('notes')
  const [devNoteFilter, setDevNoteFilter] = useState<NoteKind | ''>('')
  const [devNoteEditId, setDevNoteEditId] = useState<string | null>(null)
  const [devNoteMsg, setDevNoteMsg] = useState('')
  const [devNotesBusy, setDevNotesBusy] = useState(false)
  const [crtOn, setCrtOn] = useState(() => loadCrtOn())
  const [dockRearrange, setDockRearrange] = useState(() => loadDockRearrange())
  const [panelsLocked, setPanelsLocked] = useState(() => loadPanelsLocked())
  const [dockOrder, setDockOrder] = useState<string[]>(() =>
    loadDockOrder(GM_DOCK.map((d) => d.id)),
  )
  const dockDragId = useRef<string | null>(null)
  const [panelLayout, setPanelLayout] = useState(() => loadPanelLayout())
  const [mapScale, setMapScale] = useState(() => loadMapScale())
  const [fontScale, setFontScale] = useState<FontScale>(() => loadFontScale())
  const [tileCategory, setTileCategory] = useState(
    () => TILE_CATEGORIES[0]?.id ?? 'ground',
  )
  const [panelFocus, setPanelFocus] = useState<TablePanelId>('map')
  const uiPrefsRef = useRef<UserUiPrefs>({})
  const uiPrefsHydrated = useRef(false)
  const uiPrefsTimer = useRef<number | null>(null)
  const playerDeck = useMobileDeck('map')
  const sidePage = playerDeck.active === 'map' ? 'hero' : playerDeck.active
  const gmTableDeck = useMobileDeck('map')
  const [scenes, setScenes] = useState<Scene[]>(() => defaultScenes())
  const [editingScene, setEditingScene] = useState(0)
  const [liveScene, setLiveScene] = useState(0)
  const [names, setNames] = useState<Record<string, string>>({
    G: 'Gustaw',
    I: 'Imogen',
  })
  const [labels, setLabels] = useState<Record<string, string>>({
    G: 'G',
    I: 'I',
  })
  const [kinds, setKinds] = useState<Record<string, TokenKind>>({
    G: 'player',
    I: 'player',
  })
  const [inventories, setInventories] = useState<Record<string, string[]>>({
    G: ['Latarnia × 1', 'Lina × 1'],
    I: ['Notes × 1'],
  })
  const [entries, setEntries] = useState<JournalEntry[]>([])
  const [markerId, setMarkerId] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [order, setOrder] = useState<string[]>([])
  const [request, setRequest] = useState<RollRequest | null>(null)
  const [rolling, setRolling] = useState(false)
  const [recipe, setRecipe] = useState<DiceRecipe>(() => defaultRecipe())
  const [result, setResult] = useState('')
  /** Popup: nowe przedmioty w ekwipunku (jak modal kości). */
  const [invToast, setInvToast] = useState<string[] | null>(null)
  const prevHeroInvRef = useRef<string[] | null>(null)
  const sessionPushTimer = useRef<number | null>(null)
  const lastSessionPushFp = useRef('')
  /** Klucze postaci graczy, którym MG pozwolił ruszyć pionkiem. */
  /** Kto NIE może się ruszać. Puste = wszyscy gracze mogą (domyślnie odblokowane). */
  const [moveBlocked, setMoveBlocked] = useState<string[]>([])
  /** Token wybrany na stole MG (karta po prawej). */
  const [focusToken, setFocusToken] = useState<string | null>(null)
  /** Którą kartę otworzyć w Bohaterowie (z „Edytuj” na stole). */
  const [heroesSelectToken, setHeroesSelectToken] = useState<string | null>(
    null,
  )
  const [tool, setTool] = useState('move')
  const [mapLayer, setMapLayer] = useState<MapLayer>('tokens')
  const [mapHint, setMapHint] = useState('')
  const [customTiles, setCustomTiles] = useState<TileDef[]>([])
  const [mapLibrary, setMapLibrary] = useState<MapLibraryState>({
    hidden: [],
    custom: [],
  })
  const [uploadLayer, setUploadLayer] = useState<'terrain' | 'object'>('object')
  const mapMotion = useMapMotion()
  const [mapGrid, setMapGrid] = useState(true)
  const [mapViewMenu, setMapViewMenu] = useState(false)
  const mapTapRef = useRef<{
    key: string
    x: number
    y: number
    pinched: boolean
  } | null>(null)
  const touchPaintRef = useRef<string | null>(null)
  const mapLibraryRef = useRef(mapLibrary)
  mapLibraryRef.current = mapLibrary
  const [mapUndo, setMapUndo] = useState<
    Array<{ scene: number; terrain: Map<string, Terrain>; objects: Record<string, string> }>
  >([])
  const tileJoin = true
  const [mapEditMode, setMapEditMode] = useState<
    'paint' | 'erase' | 'select' | 'fill' | 'eyedrop'
  >('paint')
  const [brushSize, setBrushSize] = useState<1 | 2 | 3>(1)
  const [cellSelection, setCellSelection] = useState<Set<string>>(
    () => new Set(),
  )
  const paintDragRef = useRef(false)
  const [tokenMenu, setTokenMenu] = useState<TokenMenuState | null>(null)
  const customTileInputRef = useRef<HTMLInputElement | null>(null)
  const longPressRef = useRef<{
    timer: number | null
    cellKey: string | null
    x: number
    y: number
  }>({ timer: null, cellKey: null, x: 0, y: 0 })

  function currentToolLabel() {
    if (tool === 'fog-reveal') return 'Odsłanianie mgły'
    if (tool === 'fog-hide') return 'Zakrywanie mgłą'
    if (mapLayer === 'terrain' || isTerrainTool(tool, customTiles)) {
      if (mapEditMode === 'select') return 'Zaznaczanie pól'
      if (mapEditMode === 'erase') return 'Gumka'
      if (mapEditMode === 'eyedrop') return 'Pobierz z pola'
      const tile = findTile(tool, customTiles)?.label || tool
      return mapEditMode === 'fill' ? 'Wypełnij · ' + tile : tile
    }
    return tool === 'move' ? 'Przesuwanie' : names[tool] || tool
  }

  function pickMapTool(next: string) {
    setTool(next)
    setMapLayer(layerForTool(next, customTiles))
    setSelected(null)
    if (isTerrainTool(next, customTiles)) setMapEditMode('paint')
  }

  function brushTerrain(id: TerrainId, x?: number, y?: number): Terrain {
    const tile = getTile(id, customTiles)
    if (tile.vary && x != null && y != null) {
      return makeTerrain(id, cellVariation(x, y, tile.vary))
    }
    return id
  }

  function parseCellKey(key: string): { x: number; y: number } | null {
    const [xs, ys] = key.split(',')
    const x = Number(xs)
    const y = Number(ys)
    if (!Number.isInteger(x) || !Number.isInteger(y)) return null
    if (x < 0 || x > 11 || y < 0 || y > 7) return null
    return { x, y }
  }

  function cellsInBrush(cx: number, cy: number, size: number): string[] {
    const keys: string[] = []
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        const x = cx + dx
        const y = cy + dy
        if (x >= 0 && x < 12 && y >= 0 && y < 8) keys.push(`${x},${y}`)
      }
    }
    return keys
  }

  function applyTerrainKeys(
    keys: string[],
    writer: (terrainMap: Map<string, Terrain>, key: string) => void,
    alsoClearTokens = false,
  ) {
    updateScene(activeSceneIndex, (s) => {
      const terrainMap = new Map(s.terrain)
      for (const key of keys) writer(terrainMap, key)
      if (!alsoClearTokens) return { ...s, terrain: terrainMap }
      const positions = { ...s.positions }
      for (const [token, cell] of Object.entries(positions)) {
        if (keys.includes(cell)) delete positions[token]
      }
      return { ...s, terrain: terrainMap, positions }
    })
  }

  function floodFillKeys(
    startKey: string,
    matchId: TerrainId,
  ): string[] {
    const start = parseCellKey(startKey)
    if (!start) return []
    const seen = new Set<string>()
    const out: string[] = []
    const q: { x: number; y: number }[] = [start]
    while (q.length) {
      const cur = q.pop()!
      const key = `${cur.x},${cur.y}`
      if (seen.has(key)) continue
      seen.add(key)
      if (terrainIdOf(cellTerrain(scene, cur.x, cur.y)) !== matchId) continue
      out.push(key)
      for (const [dx, dy] of [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ] as const) {
        const nx = cur.x + dx
        const ny = cur.y + dy
        if (nx < 0 || nx > 11 || ny < 0 || ny > 7) continue
        const nk = `${nx},${ny}`
        if (!seen.has(nk)) q.push({ x: nx, y: ny })
      }
    }
    return out
  }

  function eraseSelectedCells() {
    if (!cellSelection.size) return
    rememberMapEdit()
    updateScene(activeSceneIndex, (s) => {
      const objects = { ...(s.objects ?? {}) }
      for (const key of cellSelection) delete objects[key]
      return { ...s, objects }
    })
    applyTerrainKeys([...cellSelection], (map, key) => map.delete(key), true)
    setCellSelection(new Set())
  }

  function libraryCustomTiles(lib: MapLibraryState): TileDef[] {
    return lib.custom.map((asset) => ({
      id: asset.id,
      label: asset.name,
      src: customTileSrc(asset.id),
      color: '#3f4a3c',
    }))
  }

  useEffect(() => {
    if (!account) return
    const pull = () => {
      void fetchMapLibrary()
        .then((lib) => {
          setMapLibrary(lib)
          setCustomTiles((prev) => {
            const libraryIds = new Set(lib.custom.map((c) => c.id))
            const previousLibrary = new Set(
              mapLibraryRef.current.custom.map((c) => c.id),
            )
            const legacy = prev.filter(
              (t) => !libraryIds.has(t.id) && !previousLibrary.has(t.id),
            )
            return [...legacy, ...libraryCustomTiles(lib)]
          })
        })
        .catch(() => {
          /* biblioteka opcjonalna przy starcie */
        })
    }
    pull()
    const id = window.setInterval(pull, 8000)
    return () => window.clearInterval(id)
  }, [account])

  function rememberMapEdit() {
    setMapUndo((prev) => [
      ...prev.slice(-19),
      {
        scene: activeSceneIndex,
        terrain: new Map(scene.terrain),
        objects: { ...(scene.objects ?? {}) },
      },
    ])
  }

  function undoMapEdit() {
    const last = mapUndo[mapUndo.length - 1]
    if (!last) return
    setMapUndo((prev) => prev.slice(0, -1))
    updateScene(last.scene, (s) => ({
      ...s,
      terrain: new Map(last.terrain),
      objects: { ...last.objects },
    }))
  }

  async function onCustomTileFile(file: File | null) {
    if (!file) return
    try {
      const buf = await file.arrayBuffer()
      checkTile(buf)
      const img = await createImageBitmap(file)
      if (img.width !== 32 || img.height !== 32) {
        img.close()
        throw new Error('Wymagane dokładnie 32 × 32 px.')
      }
      img.close()
      const bytes = new Uint8Array(buf)
      let bin = ''
      for (const b of bytes) bin += String.fromCharCode(b)
      const lib = await uploadMapTile({
        name: file.name.replace(/\.[^.]+$/, '').slice(0, 30) || 'Własny',
        layer: uploadLayer,
        pngBase64: btoa(bin),
      })
      setMapLibrary(lib)
      setCustomTiles((prev) => {
        const libraryIds = new Set(lib.custom.map((c) => c.id))
        const legacy = prev.filter((t) => !libraryIds.has(t.id))
        return [...legacy, ...libraryCustomTiles(lib)]
      })
      setTileCategory('custom')
      const last = lib.custom[lib.custom.length - 1]
      if (last) pickMapTool(last.id)
      setMapHint('Dodano PNG 32 × 32.')
    } catch (err) {
      setMapHint(err instanceof Error ? err.message : 'Nie można odczytać PNG.')
    }
  }
  const [characterKey, setCharacterKey] = useState('G')
  const [playerKey, setPlayerKey] = useState('G')
  const [logFilter, setLogFilter] = useState('')
  const [savedMsg, setSavedMsg] = useState('')
  const [editDraft, setEditDraft] = useState({
    town: '',
    sceneTitle: '',
    description: '',
    rollTitle: '',
    characterName: '',
    markerLabel: '',
    inventory: '',
  })
  const [markerDraft, setMarkerDraft] = useState({
    kind: 'npc' as TokenKind,
    name: '',
    label: '',
  })
  const [noteDraft, setNoteDraft] = useState({ message: '', private: false })
  const [avatars, setAvatars] = useState<AvatarMap>(() => loadAvatars())
  const [avatarMsg, setAvatarMsg] = useState('')
  const avatarFileRef = useRef<HTMLInputElement>(null)
  const restored = useRef(false)
  const skipPersist = useRef(true)

  useEffect(() => {
    saveAvatars(avatars)
  }, [avatars])

  async function onAvatarFile(file: File | null) {
    if (!file) return
    setAvatarMsg('')
    try {
      const dataUrl = await resizeImageToAvatar(file)
      setAvatars((prev) => ({ ...prev, [playerKey]: dataUrl }))
      setAvatarMsg('Portret zapisany.')
    } catch (err) {
      setAvatarMsg(err instanceof Error ? err.message : 'Błąd portretu.')
    }
  }

  // Paleta + flaga trasy na <html> (BezaSpace: nie psujemy / i /play).
  useEffect(() => {
    const root = document.documentElement
    root.dataset.psRoute = 'pas-snow'
    root.dataset.psPalette = palette
    try {
      localStorage.setItem(PALETTE_STORAGE_KEY, palette)
    } catch {
      /* ignore */
    }
    return () => {
      delete root.dataset.psRoute
      delete root.dataset.psPalette
    }
  }, [palette])

  useEffect(() => {
    const root = document.documentElement
    const prev = root.dataset.crt
    localStorage.setItem('fc-crt', crtOn ? 'on' : 'off')
    root.dataset.crt = crtOn ? 'on' : 'off'
    saveCrtOn(crtOn)
    return () => {
      if (prev === undefined) delete root.dataset.crt
      else root.dataset.crt = prev
    }
  }, [crtOn])

  useEffect(() => {
    saveDockRearrange(dockRearrange)
  }, [dockRearrange])

  useEffect(() => {
    savePanelsLocked(panelsLocked)
  }, [panelsLocked])

  useEffect(() => {
    // Nigdy nie trzymaj „map” w kolejności docka — edytor tylko ze Sceny.
    const cleaned = dockOrder.filter((id) => id !== 'map')
    if (cleaned.length !== dockOrder.length) {
      setDockOrder(cleaned)
      return
    }
    saveDockOrder(cleaned)
  }, [dockOrder])

  useEffect(() => {
    savePanelLayout(panelLayout)
  }, [panelLayout])

  useEffect(() => {
    saveMapScale(mapScale)
  }, [mapScale])

  useEffect(() => {
    try {
      localStorage.setItem(FONT_SCALE_KEY, String(fontScale))
    } catch {
      /* ignore */
    }
    const root = document.documentElement
    root.style.setProperty('--ps-font-scale', String(fontScale))
    // Skala UI: zoom na .pas-snow-page (cały ekran).
    root.dataset.psFont = String(fontScale)
    return () => {
      root.style.removeProperty('--ps-font-scale')
      delete root.dataset.psFont
    }
  }, [fontScale])

  function schedulePushUiPrefs() {
    if (!account || !uiPrefsHydrated.current) return
    if (uiPrefsTimer.current != null) {
      window.clearTimeout(uiPrefsTimer.current)
    }
    uiPrefsTimer.current = window.setTimeout(() => {
      uiPrefsTimer.current = null
      const pasSnow = {
        panelLayout,
        mapScale,
        dockOrder: dockOrder.filter((id) => id !== 'map'),
        panelsLocked,
        crtOn,
      }
      applyPasSnowPrefsLocally(pasSnow)
      const next: UserUiPrefs = { ...uiPrefsRef.current, pasSnow }
      uiPrefsRef.current = next
      void pushUserUiPrefs(next)
    }, 700)
  }

  useEffect(() => {
    schedulePushUiPrefs()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- debounce snapshot
  }, [panelLayout, mapScale, dockOrder, panelsLocked, crtOn, account])

  const openTable = tables.find((table) => table.id === tableId) ?? null
  const canUseGm = Boolean(
    account &&
      openTable &&
      (openTable.role === 'gm' || openTable.role === 'admin'),
  )
  const sessionOpen = Boolean(account && tableReady && tableId)

  function bindHeroForNick(nick: string) {
    const hero = heroForAccount(loadCharactersState(), nick)
    if (hero?.tokenKey) {
      setPlayerKey(hero.tokenKey)
      setCharacterKey(hero.tokenKey)
    }
  }

  useEffect(() => {
    let cancelled = false
    void fetchMe().then(async (me) => {
      if (cancelled) return
      setAccount(me)
      if (!me) setView('player')
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!account) {
      setTables([])
      setTableId(null)
      setTableReady(false)
      persistPasSnowTableId(null)
      return
    }
    let cancelled = false
    setTableReady(false)
    void fetchPasSnowTables()
      .then(async ({ tables: next, accounts }) => {
        if (cancelled) return
        setTables(next)
        const saved = readPasSnowTableId()
        const chosen =
          next.find((table) => table.id === saved) ??
          next.find((table) => table.id === 'legacy-v1') ??
          next[0] ??
          null
        persistPasSnowTableId(chosen?.id ?? null)
        setTableId(chosen?.id ?? null)
        setPlayerDraft(chosen?.players ?? [])
        if (accounts.length) setTableAccounts(accounts)
        else if (chosen && (chosen.role === 'gm' || chosen.role === 'admin')) {
          setTableAccounts(await fetchTableAccounts())
        } else {
          setTableAccounts([])
        }
        if (chosen && (chosen.role === 'gm' || chosen.role === 'admin')) {
          setView('gm')
        } else {
          setView('player')
        }
        setTableReady(true)
      })
      .catch(() => {
        if (cancelled) return
        setTables([])
        setTableId(null)
        persistPasSnowTableId(null)
        setTableReady(true)
      })
    return () => {
      cancelled = true
    }
  }, [account])

  const [charsTick, setCharsTick] = useState(0)
  const charsFpRef = useRef<string>('')

  // Po logowaniu z menu (albo zmianie konta) dociągnij karty i podepnij pionek.
  useEffect(() => {
    if (!account?.name) {
      uiPrefsHydrated.current = false
      return
    }
    if (!tableId) return
    let cancelled = false
    void (async () => {
      const parsed = await pullCharactersFromServer()
      if (cancelled) return
      if (parsed) {
        charsFpRef.current = charactersFingerprint(parsed)
        setCharsTick((n) => n + 1)
      }
      bindHeroForNick(account.name)

      uiPrefsHydrated.current = false
      const prefs = await fetchUserUiPrefs()
      if (cancelled) return
      uiPrefsRef.current = prefs ?? {}
      const ps = prefs?.pasSnow
      if (ps) {
        if (ps.panelLayout) {
          setPanelLayout(normalizePanelLayout(ps.panelLayout))
        }
        if (
          typeof ps.mapScale === 'number' &&
          ps.mapScale >= 0.75 &&
          ps.mapScale <= 2
        ) {
          // >105% z poprzedniego transform-zoom ucinało krawędzie.
          setMapScale(ps.mapScale > 1.05 ? 1 : ps.mapScale)
        }
        if (Array.isArray(ps.dockOrder) && ps.dockOrder.length) {
          const known = new Set<string>(GM_DOCK.map((d) => d.id))
          const next = ps.dockOrder.filter(
            (id) => id !== 'map' && known.has(id),
          )
          for (const id of GM_DOCK.map((d) => d.id)) {
            if (!next.includes(id)) next.push(id)
          }
          setDockOrder(next)
        }
        if (typeof ps.panelsLocked === 'boolean') {
          setPanelsLocked(ps.panelsLocked)
        }
        if (typeof ps.crtOn === 'boolean') setCrtOn(ps.crtOn)
        applyPasSnowPrefsLocally(ps)
      } else {
        // Pierwsze logowanie: wyślij lokalny układ jako startowy.
        const pasSnow = {
          panelLayout: loadPanelLayout(),
          mapScale: loadMapScale(),
          dockOrder: loadDockOrder(GM_DOCK.map((d) => d.id)).filter(
            (id) => id !== 'map',
          ),
          panelsLocked: loadPanelsLocked(),
          crtOn: loadCrtOn(),
        }
        const seed: UserUiPrefs = { pasSnow }
        uiPrefsRef.current = seed
        void pushUserUiPrefs(seed)
      }
      uiPrefsHydrated.current = true
    })()
    return () => {
      cancelled = true
    }
  }, [account?.name, tableId])

  // Karty postaci na żywo (umiejętności MG → gracze bez F5).
  useEffect(() => {
    if (!account || !tableId) return
    function bumpFromEvent() {
      const local = loadCharactersState()
      const fp = charactersFingerprint(local)
      if (fp === charsFpRef.current) return
      charsFpRef.current = fp
      setCharsTick((n) => n + 1)
      if (account?.name) bindHeroForNick(account.name)
    }
    window.addEventListener(CHARACTERS_UPDATED_EVENT, bumpFromEvent)

    const tick = () => {
      void (async () => {
        const parsed = await pullCharactersFromServer({
          quietIfUnchanged: true,
        })
        if (!parsed) return
        const fp = charactersFingerprint(parsed)
        if (fp === charsFpRef.current) return
        charsFpRef.current = fp
        setCharsTick((n) => n + 1)
        if (account.name) bindHeroForNick(account.name)
      })()
    }
    const id = window.setInterval(tick, 4000)
    return () => {
      window.removeEventListener(CHARACTERS_UPDATED_EVENT, bumpFromEvent)
      window.clearInterval(id)
    }
  }, [account, tableId])

  useEffect(() => {
    if (view !== 'gm') setGmPanel(null)
  }, [view])

  useEffect(() => {
    if (!canUseGm && view === 'gm') setView('player')
  }, [canUseGm, view])

  useEffect(() => {
    if (gmPanel !== 'feedback' || !canUseGm) return
    let cancelled = false
    setDevNotesBusy(true)
    setDevNoteMsg('')
    void fetchDevNotes()
      .then((notes) => {
        if (!cancelled) setDevNotes(notes)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setDevNoteMsg(
            err instanceof Error ? err.message : 'Błąd pobierania notatek',
          )
        }
      })
      .finally(() => {
        if (!cancelled) setDevNotesBusy(false)
      })
    return () => {
      cancelled = true
    }
  }, [gmPanel, canUseGm])

  // Esc zamyka workspace docka (GmWorkspace też nasłuchuje — podwójnie OK).

  const isGM = view === 'gm' && canUseGm

  async function submitDevNote(e: FormEvent) {
    e.preventDefault()
    const body = devNoteDraft.trim()
    if (!body) return
    setDevNotesBusy(true)
    setDevNoteMsg('')
    try {
      if (devNoteEditId) {
        const note = await updateDevNote(devNoteEditId, {
          body,
          title: devNoteTitle,
          kind: devNoteKind,
        })
        setDevNotes((prev) =>
          prev.map((n) => (n.id === note.id ? note : n)),
        )
        setDevNoteMsg('Zapisano zmiany w zeszycie.')
      } else {
        const note = await createDevNote({
          body,
          title: devNoteTitle,
          kind: devNoteKind,
        })
        setDevNotes((prev) => [note, ...prev])
        setDevNoteMsg('Dodano do zeszytu — feedback dla aktualizacji gry.')
      }
      setDevNoteDraft('')
      setDevNoteTitle('')
      setDevNoteEditId(null)
      setDevNoteKind('notes')
    } catch (err) {
      setDevNoteMsg(err instanceof Error ? err.message : 'Błąd zapisu')
    } finally {
      setDevNotesBusy(false)
    }
  }

  function startEditDevNote(note: DevNote) {
    setDevNoteEditId(note.id)
    setDevNoteTitle(note.title)
    setDevNoteKind(note.kind)
    setDevNoteDraft(note.body)
    setDevNoteMsg('')
  }

  function clearDevNoteEditor() {
    setDevNoteEditId(null)
    setDevNoteTitle('')
    setDevNoteDraft('')
    setDevNoteKind('notes')
    setDevNoteMsg('')
  }

  async function toggleDevNoteDone(note: DevNote) {
    setDevNotesBusy(true)
    try {
      const updated = await updateDevNote(note.id, { done: !note.done })
      setDevNotes((prev) =>
        prev.map((n) => (n.id === updated.id ? updated : n)),
      )
    } catch (err) {
      setDevNoteMsg(err instanceof Error ? err.message : 'Błąd aktualizacji')
    } finally {
      setDevNotesBusy(false)
    }
  }

  function onDockDragStart(id: string) {
    if (!dockRearrange) return
    dockDragId.current = id
  }

  function onDockDrop(targetId: string) {
    const from = dockDragId.current
    dockDragId.current = null
    if (!from || from === targetId) return
    setDockOrder((prev) => {
      const next = [...prev]
      const fromIdx = next.indexOf(from)
      const toIdx = next.indexOf(targetId)
      if (fromIdx < 0 || toIdx < 0) return prev
      next.splice(fromIdx, 1)
      next.splice(toIdx, 0, from)
      return next
    })
  }

  function resetUiLayout() {
    resetLayoutPrefs()
    resetPanelLayoutStorage()
    setDockOrder(GM_DOCK.map((d) => d.id))
    setDockRearrange(false)
    setPanelsLocked(false)
    setCrtOn(false)
    setPanelLayout(structuredClone(DEFAULT_PANEL_LAYOUT))
    setMapScale(1)
    if (account) {
      const pasSnow = {
        panelLayout: structuredClone(DEFAULT_PANEL_LAYOUT),
        mapScale: 1,
        dockOrder: GM_DOCK.map((d) => d.id),
        panelsLocked: false,
        crtOn: false,
      }
      applyPasSnowPrefsLocally(pasSnow)
      const next: UserUiPrefs = { ...uiPrefsRef.current, pasSnow }
      uiPrefsRef.current = next
      void pushUserUiPrefs(next)
    }
  }

  function setPanelRect(id: TablePanelId, rect: PanelRect) {
    setPanelLayout((prev) => ({ ...prev, [id]: rect }))
  }

  function panelZ(id: TablePanelId) {
    return id === panelFocus ? 40 : 20
  }

  const orderedDock = dockOrder
    .filter((id) => id !== 'map')
    .map((id) => GM_DOCK.find((d) => d.id === id))
    .filter((d): d is (typeof GM_DOCK)[number] => Boolean(d))

  const filteredDevNotes = devNoteFilter
    ? devNotes.filter((n) => n.kind === devNoteFilter)
    : devNotes
  function toggleGmPanel(id: GmPanelId) {
    if (id === 'table') {
      setGmPanel(null)
      return
    }
    setGmPanel((prev) => {
      const next = prev === id ? null : id
      if (next === 'map') setMapLayer(layerForTool(tool, customTiles))
      return next
    })
  }
  // Stół MG = scena live (to co widzą gracze). Edytor scen/mapy = editingScene.
  const activeSceneIndex = !isGM
    ? liveScene
    : gmPanel === 'map' ||
        gmPanel === 'scenes' ||
        gmPanel === 'edit' ||
        gmPanel === 'marker'
      ? editingScene
      : liveScene
  const scene = scenes[activeSceneIndex] ?? scenes[0]

  const players = useMemo(
    () => Object.keys(names).filter((key) => kinds[key] === 'player'),
    [names, kinds],
  )
  /** Legacy allow-list view — UI „Ruch” / canPlayerMove. */
  const movePermit = players.filter((k) => !moveBlocked.includes(k))

  const sheetHeroes = useMemo(() => {
    void charsTick
    return loadCharactersState().heroes
  }, [charsTick])

  /** Chip obsady: karty + markery/kopie z rosteru mapy (nie tylko Bohaterowie). */
  type CastChip = { id: string; key: string; name: string; tag: string }

  const castPlayerChips = useMemo(() => {
    const chips: CastChip[] = []
    const seen = new Set<string>()
    for (const hero of sheetHeroes) {
      if ((hero.role ?? 'player') !== 'player') continue
      const key = heroTokenKey(hero)
      if (!key || seen.has(key)) continue
      seen.add(key)
      chips.push({ id: hero.id, key, name: hero.name, tag: '' })
    }
    for (const key of Object.keys(names)) {
      if (kinds[key] !== 'player' || seen.has(key)) continue
      seen.add(key)
      chips.push({ id: key, key, name: names[key], tag: '' })
    }
    return chips
  }, [sheetHeroes, names, kinds])

  const castNpcChips = useMemo(() => {
    const chips: CastChip[] = []
    const seen = new Set<string>()
    for (const hero of sheetHeroes) {
      if (hero.role !== 'npc' && hero.role !== 'monster') continue
      const key = heroTokenKey(hero)
      if (!key || seen.has(key)) continue
      seen.add(key)
      chips.push({
        id: hero.id,
        key,
        name: hero.name,
        tag: hero.role === 'monster' ? ' · P' : ' · N',
      })
    }
    for (const key of Object.keys(names)) {
      const kind = kinds[key]
      if (kind !== 'npc' && kind !== 'monster' && kind !== 'object') continue
      if (seen.has(key)) continue
      seen.add(key)
      chips.push({
        id: key,
        key,
        name: names[key],
        tag:
          kind === 'monster' ? ' · P' : kind === 'object' ? ' · Pr' : ' · N',
      })
    }
    return chips
  }, [sheetHeroes, names, kinds])

  /** Duplikaty po nazwie: Goblin → [G, G~2, G~3] do sterowania ×N. */
  const castNpcGroups = useMemo(() => {
    const groups = new Map<
      string,
      { name: string; tag: string; keys: string[] }
    >()
    for (const chip of castNpcChips) {
      const g = groups.get(chip.name) ?? {
        name: chip.name,
        tag: chip.tag,
        keys: [] as string[],
      }
      g.keys.push(chip.key)
      groups.set(chip.name, g)
    }
    return [...groups.values()]
  }, [castNpcChips])

  function setCastCountForKeys(keys: string[], count: number) {
    const n = Math.max(0, Math.min(count, keys.length))
    const keep = new Set(keys.slice(0, n))
    updateScene(editingScene, (s) => {
      const cast = new Set(s.cast ?? [])
      const positions = { ...s.positions }
      const hiddenTokens = new Set(s.hiddenTokens ?? [])
      for (const key of keys) {
        if (keep.has(key)) {
          cast.add(key)
          if (!(key in positions)) {
            const free = firstFreeCell(
              { ...s, positions, cast: [...cast] },
              customTiles,
            )
            if (free) positions[key] = free
          }
        } else {
          cast.delete(key)
          delete positions[key]
          hiddenTokens.delete(key)
        }
      }
      return { ...s, cast: [...cast], positions, hiddenTokens }
    })
    setSavedMsg(
      n === 0
        ? `Usunięto z obsady.`
        : n === keys.length
          ? `Na scenie: wszystkie (${n}).`
          : `Na scenie: ${n} z ${keys.length}.`,
    )
  }

  // Roster pionków = karty z Bohaterowie (Gustaw/Imogen + NPC MG).
  useEffect(() => {
    if (!sheetHeroes.length) return
    const next = rosterFromHeroes(sheetHeroes, {
      names,
      labels,
      kinds,
      inventories,
    })
    const same =
      JSON.stringify(next.names) === JSON.stringify(names) &&
      JSON.stringify(next.labels) === JSON.stringify(labels) &&
      JSON.stringify(next.kinds) === JSON.stringify(kinds)
    if (same) return
    setNames(next.names)
    setLabels(next.labels)
    setKinds(next.kinds)
    setInventories((prev) => {
      const merged = { ...next.inventories }
      for (const [k, v] of Object.entries(prev)) {
        if (k in merged && (!merged[k] || merged[k].length === 0) && v.length) {
          merged[k] = v
        }
      }
      return merged
    })
    // Nowe klucze NPC/potworów (nie było ich w rosterze) → obsada edytowanej sceny.
    const freshNpcKeys = Object.keys(next.names).filter(
      (k) =>
        (next.kinds[k] === 'npc' || next.kinds[k] === 'monster') &&
        !(k in names) &&
        !sheetHeroes.some(
          (h) => h.id.startsWith('hero-v4-') && heroTokenKey(h) === k,
        ),
    )
    setScenes((prev) =>
      prev.map((s, i) => {
        const positions = remapPositions(s.positions)
        let cast = normalizeCast(
          s.cast,
          positions,
          Object.keys(next.names).filter((k) => next.kinds[k] === 'player'),
        )
        let nextPositions = prunePositionsToCast(positions, cast)
        if (i === editingScene && freshNpcKeys.length) {
          cast = [...new Set([...cast, ...freshNpcKeys])]
          // Nowe NPC z kart → od razu na wolne pola tej sceny.
          const draft: Scene = { ...s, positions: nextPositions, cast }
          for (const key of freshNpcKeys) {
            if (key in nextPositions) continue
            const free = firstFreeCell(draft, customTiles)
            if (!free) break
            nextPositions = { ...nextPositions, [key]: free }
            draft.positions = nextPositions
          }
        }
        return {
          ...s,
          cast,
          positions: prunePositionsToCast(nextPositions, cast),
        }
      }),
    )
    setMoveBlocked((prev) => {
      const mapped = prev
        .map((k) => remapTokenKey(k))
        .filter((k): k is string => k != null)
      return [...new Set(mapped.filter((k) => k in next.names))]
    })
    // names/labels w deps celowo pominięte — sync z kart, nie pętla
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetHeroes])

  // Przywróć zapis makiety / poprzedniej sesji raz po mount.
  useEffect(() => {
    if (restored.current) return
    restored.current = true
    applySessionRaw(loadRawSession(), { seedJournalIfEmpty: true })
    skipPersist.current = false
  }, [])

  // Druga karta / okno gracza — dograj liveScene po „Pokaż graczom” z karty MG.
  useEffect(() => {
    function onStorage(e: StorageEvent) {
      if (e.key !== STORAGE_KEY || e.newValue == null) return
      try {
        const raw = JSON.parse(e.newValue) as unknown
        skipPersist.current = true
        applySessionRaw(raw, { seedJournalIfEmpty: false })
        queueMicrotask(() => {
          skipPersist.current = false
        })
      } catch {
        /* zły JSON — ignoruj */
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  function applySessionRaw(
    raw: unknown,
    opts: { seedJournalIfEmpty: boolean },
  ) {
    const data = raw as {
      scenes?: Array<{
        info: SceneInfo
        positions: Record<string, string>
        terrain: [string, Terrain][]
        river: boolean
        revealed: boolean
        fogRevealed?: string[]
        hiddenTokens?: string[]
      }>
      editingScene?: number
      liveScene?: number
      names?: Record<string, string>
      labels?: Record<string, string>
      kinds?: Record<string, TokenKind>
      inventories?: Record<string, string[]>
      entries?: JournalEntry[]
      markerId?: number
      movePermit?: string[]
      moveBlocked?: string[]
      roll?: {
        order?: string[]
        request?: (RollRequest & { dice?: number[] }) | null
        recipe?: DiceRecipe
        dice?: number[]
        result?: string
      }
      customTiles?: TileDef[]
    } | null

    if (Array.isArray(data?.customTiles)) {
      const sessionTiles = data.customTiles.filter(
        (t): t is TileDef =>
          Boolean(t && typeof t.id === 'string' && typeof t.src === 'string'),
      )
      const libraryTiles = libraryCustomTiles(mapLibraryRef.current)
      const libraryIds = new Set(libraryTiles.map((t) => t.id))
      setCustomTiles([
        ...sessionTiles.filter((t) => !libraryIds.has(t.id)),
        ...libraryTiles,
      ])
    }

    if (!data?.scenes?.length) {
      if (opts.seedJournalIfEmpty) {
        setEntries([
          {
            category: 'Scena',
            message: 'Otwarto scenę „Most przy młynie”.',
            author: GM_NAME,
            private: false,
            time: clock.format(new Date()),
          },
        ])
      }
      return
    }

    const liveIdx = data.liveScene ?? 0
    const rawNames = data.names ?? {}
    const rawLabels = data.labels ?? {}
    const rawKinds = data.kinds ?? {}
    const rawInv = data.inventories ?? {}

    // Sowa/Kawka/Zwiadowca → Gustaw/Imogen; wyrzuć stare testowe klucze.
    const cleanNames: Record<string, string> = {}
    const cleanLabels: Record<string, string> = {}
    const cleanKinds: Record<string, TokenKind> = {}
    const cleanInv: Record<string, string[]> = {}
    for (const [key, name] of Object.entries(rawNames)) {
      if (DROP_TOKEN_NAMES.has(String(name).trim().toLowerCase())) {
        const mapped = remapTokenKey(key)
        if (!mapped) continue
        // Zostaw mapowanie pozycji; nazwę nadpiszą karty postaci.
        continue
      }
      const mapped = remapTokenKey(key)
      if (!mapped) continue
      if (!(mapped in cleanNames)) {
        cleanNames[mapped] =
          mapped === 'G'
            ? 'Gustaw'
            : mapped === 'I'
              ? 'Imogen'
              : String(name)
        cleanLabels[mapped] = rawLabels[key] ?? mapped
        cleanKinds[mapped] = rawKinds[key] ?? 'npc'
        cleanInv[mapped] = rawInv[key] ?? []
      }
    }
    if (!cleanNames.G) {
      cleanNames.G = 'Gustaw'
      cleanLabels.G = 'G'
      cleanKinds.G = 'player'
      cleanInv.G = rawInv.G ?? rawInv.S ?? []
    }
    if (!cleanNames.I) {
      cleanNames.I = 'Imogen'
      cleanLabels.I = 'I'
      cleanKinds.I = 'player'
      cleanInv.I = rawInv.I ?? rawInv.K ?? []
    }
    cleanKinds.G = 'player'
    cleanKinds.I = 'player'

    const playerKeys = Object.keys(cleanNames).filter(
      (k) => cleanKinds[k] === 'player',
    )

    const loaded = data.scenes.map((item, index) => {
      const fogList = (item as { fogRevealed?: string[] }).fogRevealed
      // Brak pola (stary zapis) → pełne odsłonięcie. Jawne [] = pełna mgła.
      let fog =
        fogList === undefined ? fullFogRevealed() : new Set(fogList)
      // Scena na żywo bez żadnego odsłonięcia = gracz widzi czarny stół.
      // Jednorazowa naprawa przy wczytaniu / syncu z drugiej karty.
      if (index === liveIdx && fog.size === 0) fog = fullFogRevealed()
      const hiddenList = (item as { hiddenTokens?: string[] }).hiddenTokens
      const positions = remapPositions(item.positions ?? {})
      const castRaw = (item as { cast?: string[] }).cast
      const hiddenTokens = new Set(
        [...(hiddenList ?? [])]
          .map((k) => remapTokenKey(k))
          .filter((k): k is string => Boolean(k)),
      )
      const moodRaw = (item as { mapMood?: string }).mapMood
      const legacy: Record<string, MapMood> = {
        forest: 'day',
        ember: 'dusk',
        slate: 'cave',
      }
      const mapped = legacy[moodRaw || ''] ?? moodRaw
      const mapMood = MAP_MOODS.some((m) => m.id === mapped)
        ? (mapped as MapMood)
        : DEFAULT_MAP_MOOD
      const objectsRaw = (item as { objects?: Record<string, string> }).objects
      const objects: Record<string, string> = {}
      if (objectsRaw && typeof objectsRaw === 'object') {
        for (const [cell, id] of Object.entries(objectsRaw)) {
          if (typeof id === 'string' && id) objects[cell] = id
        }
      }
      const cast = normalizeCast(castRaw, positions, playerKeys)
      // Obsada bez pozycji (stary bug: chip ON, brak pionka) → dobierz wolne pole.
      let nextPositions = prunePositionsToCast(positions, cast)
      const draft: Scene = {
        ...item,
        positions: nextPositions,
        terrain: new Map(
          (item.terrain ?? []).map(([k, v]) => [k, parseTerrain(v)]),
        ),
        fogRevealed: fog,
        hiddenTokens,
        cast,
        mapMood,
        objects,
      }
      for (const key of cast) {
        if (key in nextPositions) continue
        const free = firstFreeCell(draft, [])
        if (!free) break
        nextPositions = { ...nextPositions, [key]: free }
        draft.positions = nextPositions
      }
      return { ...draft, positions: nextPositions }
    })
    setScenes(loaded)
    setEditingScene(data.editingScene ?? 0)
    setLiveScene(liveIdx)
    setNames(cleanNames)
    setLabels(cleanLabels)
    setKinds(cleanKinds)
    setInventories(cleanInv)
    if (data.entries) {
      const oldGm = 'Kon' + 'rad'
      setEntries(
        data.entries.map((entry) => ({
          ...entry,
          author: entry.author === oldGm ? GM_NAME : entry.author,
          message:
            entry.category === 'Notatki'
              ? entry.message
              : entry.message.replace(
                  new RegExp('^' + oldGm + ' '),
                  GM_NAME + ' ',
                ),
        })),
      )
    }
    if (typeof data.markerId === 'number') setMarkerId(data.markerId)
    {
      const playerKeys = Object.keys(cleanNames).filter(
        (k) => cleanKinds[k] === 'player',
      )
      if (Array.isArray(data.moveBlocked)) {
        setMoveBlocked(
          [
            ...new Set(
              data.moveBlocked
                .map((k) => remapTokenKey(k))
                .filter((k): k is string => Boolean(k)),
            ),
          ].filter((k) => playerKeys.includes(k)),
        )
      } else if (Array.isArray(data.movePermit)) {
        // Legacy allow-list. Puste [] w starych sesjach → odblokuj (nowe default).
        if (data.movePermit.length === 0) {
          setMoveBlocked([])
        } else {
          const permit = new Set(
            data.movePermit
              .map((k) => remapTokenKey(k))
              .filter((k): k is string => Boolean(k)),
          )
          setMoveBlocked(playerKeys.filter((k) => !permit.has(k)))
        }
      } else {
        // Brak pola = domyślnie ruch odblokowany.
        setMoveBlocked([])
      }
    }
    if (data.roll) {
      const storedRecipe =
        parseStoredRecipe(data.roll.recipe) ??
        parseStoredRecipe(data.roll.request) ??
        (data.roll.dice ? recipeFromLegacyDice(data.roll.dice) : null) ??
        defaultRecipe()
      setRecipe(storedRecipe)
      setResult(data.roll.result ?? '')
      const remapQueue = (keys: string[]) =>
        [...new Set(
          keys
            .map((k) => remapTokenKey(k))
            .filter((k): k is string => Boolean(k)),
        )]
      setOrder(remapQueue(data.roll.order ?? []))
      const req = data.roll.request
      if (req) {
        const reqRecipe =
          parseStoredRecipe(req.recipe) ??
          (req.dice ? recipeFromLegacyDice(req.dice) : null) ??
          storedRecipe
        setRequest({
          title: req.title,
          recipe: reqRecipe,
          queue: remapQueue(req.queue ?? []),
        })
      } else {
        setRequest(null)
      }
    }
  }

  // Sync draft edytora przy zmianie sceny / postaci (jak fillEditor w makiecie).
  useEffect(() => {
    if (!scene) return
    setEditDraft({
      town: scene.info.town,
      sceneTitle: scene.info.sceneTitle,
      description: scene.info.description,
      rollTitle: scene.info.rollTitle,
      characterName: names[characterKey] ?? '',
      markerLabel: labels[characterKey] ?? '',
      inventory: (inventories[characterKey] ?? []).join('\n'),
    })
    setSavedMsg('')
    setSelected(null)
  }, [activeSceneIndex, characterKey, scene, names, labels, inventories])

  useEffect(() => {
    if (players.length && !players.includes(playerKey)) {
      setPlayerKey(players[0])
    }
  }, [players, playerKey])

  function buildSessionPayload() {
    return {
      scenes: scenes.map((item) => ({
        ...item,
        terrain: [...item.terrain],
        fogRevealed: [...item.fogRevealed],
        hiddenTokens: [...(item.hiddenTokens ?? [])],
        mapMood: item.mapMood ?? DEFAULT_MAP_MOOD,
        objects: item.objects ?? {},
      })),
      editingScene,
      liveScene,
      names,
      labels,
      kinds,
      inventories,
      entries,
      markerId,
      moveBlocked,
      movePermit,
      customTiles: customTiles.filter(
        (t) => !mapLibrary.custom.some((c) => c.id === t.id),
      ),
      roll: { order, request, recipe, result },
    }
  }

  useEffect(() => {
    if (skipPersist.current) return
    saveRawSession(buildSessionPayload())
  }, [
    scenes,
    editingScene,
    liveScene,
    names,
    labels,
    kinds,
    inventories,
    entries,
    markerId,
    moveBlocked,
    customTiles,
    order,
    request,
    recipe,
    result,
  ])

  // MG: auto-push sesji (~1.2s debounce), żeby gracze widzieli scenę/pionki na żywo.
  useEffect(() => {
    if (!account || !tableId || !canUseGm || skipPersist.current) return
    const payload = buildSessionPayload()
    let fp = ''
    try {
      fp = JSON.stringify(payload)
    } catch {
      return
    }
    if (fp === lastSessionPushFp.current) return
    if (sessionPushTimer.current) window.clearTimeout(sessionPushTimer.current)
    sessionPushTimer.current = window.setTimeout(() => {
      lastSessionPushFp.current = fp
      void pushSessionJson(payload).catch(() => {
        /* cichy retry przy następnym ticku */
        lastSessionPushFp.current = ''
      })
    }, 1200)
    return () => {
      if (sessionPushTimer.current) window.clearTimeout(sessionPushTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mirror local persist deps
  }, [
    account,
    tableId,
    canUseGm,
    scenes,
    editingScene,
    liveScene,
    names,
    labels,
    kinds,
    inventories,
    entries,
    markerId,
    moveBlocked,
    customTiles,
    order,
    request,
    recipe,
    result,
  ])

  async function pushSessionToServer(
    okMsg = 'Zapisano sesję na serwerze.',
    payload?: unknown,
  ) {
    try {
      const body = payload ?? buildSessionPayload()
      await pushSessionJson(body)
      try {
        lastSessionPushFp.current = JSON.stringify(body)
      } catch {
        /* ignore */
      }
      setSavedMsg(okMsg)
      return true
    } catch (err) {
      setSavedMsg(
        err instanceof Error ? err.message : 'błąd zapisu sesji na serwer',
      )
      return false
    }
  }

  function syncHeroInventoryFromToken(
    tokenKey: string,
    nextInv: string[],
    heroName: string,
  ) {
    const chars = loadCharactersState()
    const hero =
      chars.heroes.find(
        (h) => (h.tokenKey || '').toUpperCase() === tokenKey.toUpperCase(),
      ) ?? chars.heroes.find((h) => h.name === heroName)
    if (!hero) return
    const previous = hero.inventory ?? []
    const same =
      previous.length === nextInv.length &&
      previous.every((item, i) => item === nextInv[i])
    if (same) return
    const added = nextInv.filter((item) => !previous.includes(item))
    const nextState = {
      ...chars,
      heroes: chars.heroes.map((h) =>
        h.id === hero.id ? { ...h, inventory: nextInv } : h,
      ),
    }
    saveCharactersState(nextState)
    void pushCharactersToServer(nextState)
    if (added.length) {
      addLog(
        'Ekwipunek',
        hero.name + ' otrzymuje: ' + added.join(', '),
        GM_NAME,
        false,
      )
    }
  }

  function onHeroInventoryChange(info: {
    hero: { name: string; tokenKey?: string; inventory?: string[] }
    previous: string[]
    next: string[]
    added: string[]
  }) {
    const token = info.hero.tokenKey
    if (token) {
      setInventories((inv) => ({ ...inv, [token]: info.next }))
    }
    if (info.added.length) {
      addLog(
        'Ekwipunek',
        info.hero.name + ' otrzymuje: ' + info.added.join(', '),
        GM_NAME,
        false,
      )
    }
  }

  function sessionWithSceneInfo(index: number, info: SceneInfo) {
    const base = buildSessionPayload()
    return {
      ...base,
      scenes: base.scenes.map((s, i) => (i === index ? { ...s, info } : s)),
      editingScene: index,
    }
  }

  // Po zalogowaniu: wczytaj sesję z serwera (nadpisuje lokalną, jeśli jest).
  useEffect(() => {
    if (!account || !tableId) return
    let cancelled = false
    void (async () => {
      try {
        const remote = await fetchSessionJson()
        if (cancelled || !remote) return
        const parsed = JSON.parse(remote) as unknown
        skipPersist.current = true
        applySessionRaw(parsed, { seedJournalIfEmpty: false })
        queueMicrotask(() => {
          skipPersist.current = false
        })
        setSavedMsg('Wczytano sesję z serwera.')
      } catch {
        /* brak sesji / offline — zostaw lokalną */
      }
    })()
    return () => {
      cancelled = true
    }
  }, [account, tableId])

  // Gracz: odświeżaj sesję z serwera, żeby widzieć scenę MG.
  useEffect(() => {
    if (!account || !tableId || canUseGm) return
    const tick = () => {
      void (async () => {
        try {
          const remote = await fetchSessionJson()
          if (!remote) return
          const parsed = JSON.parse(remote) as unknown
          skipPersist.current = true
          applySessionRaw(parsed, { seedJournalIfEmpty: false })
          queueMicrotask(() => {
            skipPersist.current = false
          })
        } catch {
          /* ignore poll errors */
        }
      })()
    }
    const id = window.setInterval(tick, 4000)
    return () => window.clearInterval(id)
  }, [account, canUseGm, tableId])

  // MG: dociągaj wynik rzutu / ruch graczy z serwera, bez nadpisywania edycji mapy.
  useEffect(() => {
    if (!account || !tableId || !canUseGm) return
    const tick = () => {
      void (async () => {
        try {
          const remote = await fetchSessionJson()
          if (!remote) return
          const data = JSON.parse(remote) as {
            roll?: {
              order?: string[]
              request?: (RollRequest & { dice?: number[] }) | null
              recipe?: unknown
              dice?: number[]
              result?: string
            }
            entries?: JournalEntry[]
            scenes?: Array<{ positions?: Record<string, string> }>
            kinds?: Record<string, TokenKind>
          }
          const remoteReq = data.roll?.request ?? null
          const remoteQueue = remoteReq?.queue ?? []
          const localQueue = request?.queue ?? []
          const remoteResult = data.roll?.result ?? ''
          let pushedHadRequest = false
          try {
            const pushed = JSON.parse(lastSessionPushFp.current || '{}') as {
              roll?: { request?: unknown }
            }
            pushedHadRequest = Boolean(pushed.roll?.request)
          } catch {
            /* ignore */
          }
          const remoteCaughtUp =
            (!remoteReq && Boolean(request) && pushedHadRequest) ||
            (remoteReq &&
              request &&
              remoteQueue.length < localQueue.length) ||
            (Boolean(remoteReq) && !request) ||
            (remoteResult && remoteResult !== result)

          if (remoteCaughtUp && data.roll) {
            skipPersist.current = true
            const storedRecipe =
              parseStoredRecipe(data.roll.recipe) ??
              parseStoredRecipe(data.roll.request) ??
              (data.roll.dice ? recipeFromLegacyDice(data.roll.dice) : null) ??
              defaultRecipe()
            setRecipe(storedRecipe)
            setResult(remoteResult)
            if (remoteReq) {
              const reqRecipe =
                parseStoredRecipe(remoteReq.recipe) ??
                (remoteReq.dice
                  ? recipeFromLegacyDice(remoteReq.dice)
                  : null) ??
                storedRecipe
              setRequest({
                title: remoteReq.title,
                recipe: reqRecipe,
                queue: remoteQueue,
              })
            } else {
              setRequest(null)
            }
            if (Array.isArray(data.entries)) {
              setEntries((prev) => {
                const keyOf = (e: JournalEntry) =>
                  `${e.time}|${e.author}|${e.message}`
                const seen = new Set(prev.map(keyOf))
                const extra = data.entries!.filter((e) => !seen.has(keyOf(e)))
                return extra.length ? [...extra, ...prev] : prev
              })
            }
            queueMicrotask(() => {
              skipPersist.current = false
            })
          }

          if (Array.isArray(data.scenes)) {
            setScenes((prev) =>
              prev.map((s, i) => {
                const remotePos = data.scenes?.[i]?.positions
                if (!remotePos) return s
                const positions = { ...s.positions }
                let changed = false
                for (const [k, cell] of Object.entries(remotePos)) {
                  const kind = data.kinds?.[k] ?? kinds[k]
                  if (kind === 'player' && positions[k] !== cell) {
                    positions[k] = cell
                    changed = true
                  }
                }
                return changed ? { ...s, positions } : s
              }),
            )
          }
        } catch {
          /* ignore poll errors */
        }
      })()
    }
    const id = window.setInterval(tick, 2500)
    return () => window.clearInterval(id)
  }, [account, canUseGm, request, result, kinds, tableId])

  function toggleMovePermit(key: string) {
    // Przycisk: gdy może iść → zablokuj; gdy zablokowany → odblokuj.
    setMoveBlocked((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    )
  }

  function addLog(
    category: string,
    message: string,
    author = GM_NAME,
    privateEntry?: boolean,
  ) {
    // Jak makieta: edycja nieopublikowanej sceny → wpisy prywatne; jawny false = publiczne (np. po „Pokaż graczom”).
    const privateFlag =
      privateEntry !== undefined
        ? privateEntry
        : isGM && editingScene !== liveScene
    setEntries((prev) => [
      {
        category,
        message,
        author,
        private: privateFlag,
        time: clock.format(new Date()),
      },
      ...prev,
    ])
  }

  function updateScene(index: number, patch: (s: Scene) => Scene) {
    setScenes((prev) => prev.map((s, i) => (i === index ? patch(s) : s)))
  }

  function fogSetAll(revealed: boolean) {
    updateScene(activeSceneIndex, (s) => ({
      ...s,
      fogRevealed: revealed ? fullFogRevealed() : new Set(),
    }))
    setMapHint(
      revealed
        ? 'Cała mapa odsłonięta graczom.'
        : 'Cała mapa zasłonięta mgłą.',
    )
  }

  function publishScene() {
    // Najpierw „na żywo”, potem publiczny wpis — w React setState jest async,
    // więc nie polegamy tu na editingScene === liveScene w addLog.
    const title = scene.info.sceneTitle
    const town = scene.info.town
    const idx = editingScene
    // Jeśli mgła nigdy nie była ustawiona — odsłoń wszystko, żeby gracz
    // zobaczył scenę (MG i tak może potem zasłonić warstwą 3).
    setScenes((prev) =>
      prev.map((s, i) =>
        i === idx && s.fogRevealed.size === 0
          ? { ...s, fogRevealed: fullFogRevealed() }
          : s,
      ),
    )
    setLiveScene(idx)
    setRequest(null)
    setResult('')
    addLog(
      'Scena',
      'Pokazano scenę „' + title + '” w miejscowości „' + town + '”.',
      GM_NAME,
      false,
    )
    const payload = {
      ...buildSessionPayload(),
      liveScene: idx,
      editingScene: idx,
    }
    void pushSessionToServer(
      'Opublikowano scenę i zapisano na serwerze.',
      payload,
    )
  }

  function addScene() {
    const next: Scene = {
      info: {
        town: scene.info.town,
        sceneTitle: 'Nowa scena ' + (scenes.length + 1),
        description: '',
        rollTitle: 'Test',
      },
      positions: {},
      terrain: new Map(),
      river: false,
      revealed: false,
        fogRevealed: fullFogRevealed(),
      hiddenTokens: new Set(),
      cast: [...players],
      objects: {},
    }
    setScenes((prev) => [...prev, next])
    setEditingScene(scenes.length)
  }

  function addSceneFromTemplate(templateId: string) {
    const tpl = SCENE_TEMPLATES.find((item) => item.id === templateId)
    if (!tpl) return
    const next: Scene = {
      info: {
        town: scene.info.town,
        sceneTitle: tpl.title,
        description: tpl.description,
        rollTitle: 'Test',
      },
      positions: {},
      terrain: new Map(Object.entries(tpl.terrain)),
      river: false,
      revealed: false,
      fogRevealed: fullFogRevealed(),
      hiddenTokens: new Set(),
      cast: [...players],
      mapMood: tpl.mapMood,
      objects: { ...tpl.objects },
    }
    setScenes((prev) => [...prev, next])
    setEditingScene(scenes.length)
    setMapHint('Dodano szablon „' + tpl.title + '”. Istniejące mapy zostały.')
  }

  function toggleSceneCast(tokenKey: string) {
    const wasOn = (scenes[editingScene]?.cast ?? []).includes(tokenKey)
    updateScene(editingScene, (s) => {
      const cast = new Set(s.cast ?? [])
      if (cast.has(tokenKey)) {
        cast.delete(tokenKey)
        const positions = { ...s.positions }
        delete positions[tokenKey]
        const hiddenTokens = new Set(s.hiddenTokens ?? [])
        hiddenTokens.delete(tokenKey)
        return {
          ...s,
          cast: [...cast],
          positions,
          hiddenTokens,
        }
      }
      cast.add(tokenKey)
      const positions = { ...s.positions }
      // Dodanie do obsady = od razu na mapie (jak gracze ze startowymi pozycjami).
      if (!(tokenKey in positions)) {
        const free = firstFreeCell(s, customTiles)
        if (free) positions[tokenKey] = free
      }
      return { ...s, cast: [...cast], positions }
    })
    const label = names[tokenKey] || tokenKey
    setSavedMsg(
      wasOn
        ? `„${label}” poza obsadą — zdjęty z mapy.`
        : `„${label}” w obsadzie — na mapie sceny.`,
    )
  }

  function removeScene(index: number) {
    if (scenes.length <= 1) {
      setSavedMsg('Zostaw przynajmniej jedną scenę.')
      return
    }
    setScenes((prev) => prev.filter((_, i) => i !== index))
    setEditingScene((prev) => {
      if (prev === index) return Math.max(0, index - 1)
      if (prev > index) return prev - 1
      return prev
    })
    setLiveScene((prev) => {
      if (prev === index) return Math.max(0, index - 1)
      if (prev > index) return prev - 1
      return prev
    })
    setSavedMsg('Usunięto scenę.')
  }

  function clearLongPress() {
    if (longPressRef.current.timer != null) {
      window.clearTimeout(longPressRef.current.timer)
      longPressRef.current.timer = null
    }
    longPressRef.current.cellKey = null
  }

  function openTokenMenu(
    tokenKey: string,
    cellKey: string,
    clientX: number,
    clientY: number,
  ) {
    setTokenMenu({ tokenKey, cellKey, x: clientX, y: clientY })
  }

  function removeTokenFromBoard(tokenKey: string) {
    updateScene(activeSceneIndex, (s) => {
      if (!(tokenKey in s.positions)) return s
      const positions = { ...s.positions }
      delete positions[tokenKey]
      const hiddenTokens = new Set(s.hiddenTokens ?? [])
      hiddenTokens.delete(tokenKey)
      return { ...s, positions, hiddenTokens }
    })
    setTokenMenu(null)
    setMapHint('Usunięto „' + (names[tokenKey] || tokenKey) + '” z mapy.')
    void pushSessionToServer()
  }

  function toggleTokenHidden(tokenKey: string) {
    const wasHidden = scene.hiddenTokens?.has(tokenKey) ?? false
    updateScene(activeSceneIndex, (s) => {
      const hiddenTokens = new Set(s.hiddenTokens ?? [])
      if (wasHidden) hiddenTokens.delete(tokenKey)
      else hiddenTokens.add(tokenKey)
      return { ...s, hiddenTokens }
    })
    setTokenMenu(null)
    setMapHint(
      (wasHidden ? 'Pokazano ' : 'Ukryto ') +
        '„' +
        (names[tokenKey] || tokenKey) +
        '” graczom.',
    )
    void pushSessionToServer()
  }

  function fogCoverTokenCell(cellKey: string) {
    updateScene(activeSceneIndex, (s) => {
      const fog = new Set(s.fogRevealed)
      fog.delete(cellKey)
      return { ...s, fogRevealed: fog }
    })
    setTokenMenu(null)
    setMapHint('Zasłonięto pole mgłą.')
    void pushSessionToServer()
  }

  function openHeroEditor(tokenKey: string) {
    setCharacterKey(tokenKey)
    setFocusToken(tokenKey)
    setSelected(tokenKey)
    setHeroesSelectToken(tokenKey)
    setTokenMenu(null)
    setGmPanel('heroes')
  }

  function editTokenFromBoard(tokenKey: string) {
    const chars = loadCharactersState()
    const hero =
      chars.heroes.find(
        (h) => (h.tokenKey || '').toUpperCase() === tokenKey.toUpperCase(),
      ) ??
      chars.heroes.find(
        (h) =>
          h.name.toLowerCase() === (names[tokenKey] || '').toLowerCase(),
      )
    if (hero) {
      openHeroEditor(tokenKey)
      return
    }
    setCharacterKey(tokenKey)
    setFocusToken(tokenKey)
    setSelected(tokenKey)
    setTokenMenu(null)
    setGmPanel('edit')
  }

  function removeCharacter(key: string) {
    if (kinds[key] === 'player') {
      const playerCount = Object.keys(names).filter(
        (k) => kinds[k] === 'player',
      ).length
      if (playerCount <= 1) {
        setSavedMsg('Zostaw przynajmniej jedną postać gracza.')
        return
      }
    }
    setNames((n) => {
      const next = { ...n }
      delete next[key]
      return next
    })
    setLabels((l) => {
      const next = { ...l }
      delete next[key]
      return next
    })
    setKinds((k) => {
      const next = { ...k }
      delete next[key]
      return next
    })
    setInventories((inv) => {
      const next = { ...inv }
      delete next[key]
      return next
    })
    setScenes((prev) =>
      prev.map((s) => {
        if (!(key in s.positions)) return s
        const positions = { ...s.positions }
        delete positions[key]
        return { ...s, positions }
      }),
    )
    setMoveBlocked((prev) => prev.filter((k) => k !== key))
    setOrder((prev) => prev.filter((k) => k !== key))
    const remaining = Object.keys(names).filter((k) => k !== key)
    setCharacterKey((prev) =>
      prev === key ? remaining[0] ?? 'G' : prev,
    )
    setSavedMsg('Usunięto postać „' + (names[key] || key) + '”.')
  }

  function onSaveEdit(e: FormEvent) {
    e.preventDefault()
    const nextInfo: SceneInfo = {
      town: editDraft.town.trim() || scene.info.town,
      sceneTitle: editDraft.sceneTitle.trim() || scene.info.sceneTitle,
      description: editDraft.description.trim(),
      rollTitle: editDraft.rollTitle.trim() || scene.info.rollTitle,
    }
    const nextName = editDraft.characterName.trim() || names[characterKey]
    const nextLabel = editDraft.markerLabel.trim() || labels[characterKey]
    const nextInv = editDraft.inventory
      .split('\n')
      .map((item) => item.trim())
      .filter(Boolean)

    updateScene(editingScene, (s) => ({ ...s, info: nextInfo }))
    setNames((n) => ({ ...n, [characterKey]: nextName }))
    setLabels((l) => ({ ...l, [characterKey]: nextLabel }))
    setInventories((inv) => ({ ...inv, [characterKey]: nextInv }))
    // Ekwipunek na karcie postaci = źródło prawdy dla gracza.
    syncHeroInventoryFromToken(characterKey, nextInv, nextName)
    const payload = {
      ...sessionWithSceneInfo(editingScene, nextInfo),
      names: { ...names, [characterKey]: nextName },
      labels: { ...labels, [characterKey]: nextLabel },
      inventories: { ...inventories, [characterKey]: nextInv },
    }
    void pushSessionToServer(
      'Zapisano na serwerze: scena „' +
        nextInfo.sceneTitle +
        '” + postać „' +
        nextName +
        '”.',
      payload,
    )
  }

  function onSaveSceneOnly(e: FormEvent) {
    e.preventDefault()
    const nextInfo: SceneInfo = {
      town: editDraft.town.trim() || scene.info.town,
      sceneTitle: editDraft.sceneTitle.trim() || scene.info.sceneTitle,
      description: editDraft.description.trim(),
      rollTitle: editDraft.rollTitle.trim() || scene.info.rollTitle,
    }
    updateScene(editingScene, (s) => ({ ...s, info: nextInfo }))
    void pushSessionToServer(
      'Zapisano scenę „' + nextInfo.sceneTitle + '” na serwerze.',
      sessionWithSceneInfo(editingScene, nextInfo),
    )
  }

  function onAddMarker(e: FormEvent) {
    e.preventDefault()
    const name = markerDraft.name.trim()
    const label = markerDraft.label.trim()
    if (!name || !label) return
    const key = 'marker-' + (markerId + 1)
    setMarkerId((id) => id + 1)
    setNames((n) => ({ ...n, [key]: name }))
    setLabels((l) => ({ ...l, [key]: label }))
    setKinds((k) => ({ ...k, [key]: markerDraft.kind }))
    setInventories((inv) => ({ ...inv, [key]: [] }))
    updateScene(editingScene, (s) => ({
      ...s,
      cast: [...new Set([...(s.cast ?? []), key])],
    }))
    setCharacterKey(key)
    pickMapTool(key)
    setGmPanel('map')
    setMarkerDraft({ kind: 'npc', name: '', label: '' })
    setMapHint('Kliknij wolne pole, aby ustawić postać „' + name + '”.')
  }

  function placePiece(piece: string, key: string, terrain: Terrain, marker?: string) {
    if (
      (marker && marker !== piece) ||
      terrainBlocksMove(terrainIdOf(terrain), customTiles) ||
      (scene.objects?.[key] &&
        terrainBlocksMove(scene.objects[key]!, customTiles))
    ) {
      setMapHint('Wybierz wolne pole (nie woda / ściana / przeszkoda).')
      return false
    }
    updateScene(activeSceneIndex, (s) => ({
      ...s,
      positions: { ...s.positions, [piece]: key },
      cast: [...new Set([...(s.cast ?? []), piece])],
    }))
    setSelected(null)
    return true
  }

  /** Kopia pionka (ten sam wygląd/imię, nowy klucz) — można postawić drugi raz. */
  function duplicateToken(sourceKey: string) {
    if (!names[sourceKey]) return
    if (kinds[sourceKey] === 'player') {
      setMapHint('Postaci graczy nie duplikujemy — tylko NPC / potwory / przedmioty.')
      setTokenMenu(null)
      return
    }
    const used = new Set(Object.keys(names))
    const newKey = nextInstanceKey(sourceKey, used)
    const baseLabel = (labels[sourceKey] || sourceKey).slice(0, 2)
    const n = newKey.includes('~') ? newKey.slice(newKey.indexOf('~') + 1) : '2'
    setNames((prev) => ({ ...prev, [newKey]: names[sourceKey] }))
    setLabels((prev) => ({
      ...prev,
      [newKey]: (baseLabel.slice(0, 1) + n).slice(0, 3),
    }))
    setKinds((prev) => ({
      ...prev,
      [newKey]: kinds[sourceKey] ?? 'npc',
    }))
    setInventories((prev) => ({
      ...prev,
      [newKey]: [...(inventories[sourceKey] ?? [])],
    }))
    updateScene(activeSceneIndex, (s) => ({
      ...s,
      cast: [...new Set([...(s.cast ?? []), newKey])],
    }))
    pickMapTool(newKey)
    setMapLayer('tokens')
    setTokenMenu(null)
    setMapHint(
      'Kopia „' +
        names[sourceKey] +
        '” — kliknij wolne pole, żeby postawić drugą.',
    )
  }

  /** Gracz: własny pionek; domyślnie wolny ruch (MG może zablokować). */
  function onPlayerCellClick(
    key: string,
    marker: string | undefined,
    terrain: Terrain,
  ) {
    if (moveBlocked.includes(playerKey)) {
      setMapHint('MG zablokował ruch Twojej postaci.')
      return
    }
    if (activeSceneIndex !== liveScene) return
    if (marker === playerKey) {
      setSelected((prev) => (prev === playerKey ? null : playerKey))
      setMapHint(
        selected === playerKey
          ? 'Anulowano wybór pionka.'
          : 'Wybrano Twoją postać. Wskaż pole docelowe.',
      )
      return
    }
    if (selected !== playerKey) {
      setMapHint('Najpierw kliknij swoją postać.')
      return
    }
    if (placePiece(playerKey, key, terrain, marker)) {
      setMapHint('Przeniesiono postać…')
      void pushPlayerMove(key)
        .then(() => {
          setMapHint('Przeniesiono postać.')
        })
        .catch((err) => {
          setMapHint(
            err instanceof Error ? err.message : 'Nie udało się zapisać ruchu.',
          )
          // Odśwież z serwera — cofnij lokalny optymistyczny ruch.
          void fetchSessionJson().then((remote) => {
            if (!remote) return
            try {
              skipPersist.current = true
              applySessionRaw(JSON.parse(remote) as unknown, {
                seedJournalIfEmpty: false,
              })
              queueMicrotask(() => {
                skipPersist.current = false
              })
            } catch {
              /* ignore */
            }
          })
        })
    }
  }

  function editCell(key: string, marker: string | undefined, terrain: Terrain) {
    const action = tool
    const parsed = parseCellKey(key)
    if (!parsed) return

    // Warstwa 3: fog of war — GM odsłania / zasłania pola.
    if (action === 'fog-reveal' || action === 'fog-hide') {
      const keys =
        brushSize > 1
          ? cellsInBrush(parsed.x, parsed.y, brushSize)
          : [key]
      updateScene(activeSceneIndex, (s) => {
        const fog = new Set(s.fogRevealed)
        for (const k of keys) {
          if (action === 'fog-reveal') fog.add(k)
          else fog.delete(k)
        }
        return { ...s, fogRevealed: fog }
      })
      return
    }

    if (mapLayer === 'terrain' || isTerrainTool(action, customTiles)) {
      if (mapEditMode === 'select') {
        setCellSelection((prev) => {
          const next = new Set(prev)
          if (next.has(key)) next.delete(key)
          else next.add(key)
          return next
        })
        return
      }
      if (mapEditMode === 'eyedrop') {
        pickMapTool(terrainIdOf(terrain))
        setMapEditMode('paint')
        return
      }
      if (mapEditMode === 'erase') {
        const keys = cellsInBrush(parsed.x, parsed.y, brushSize)
        updateScene(activeSceneIndex, (s) => {
          const objects = { ...(s.objects ?? {}) }
          let cleared = false
          for (const k of keys) {
            if (objects[k]) {
              delete objects[k]
              cleared = true
            }
          }
          return cleared ? { ...s, objects } : s
        })
        applyTerrainKeys(keys, (map, k) => map.delete(k), true)
        return
      }
      if (mapEditMode === 'fill') {
        if (!isTerrainTool(action, customTiles)) return
        const customLayer = mapLibrary.custom.find((a) => a.id === action)?.layer
        const fillObject =
          tileLayerOf(action) === 'object' || customLayer === 'object'
        if (fillObject) {
          const match = scene.objects?.[key] ?? ''
          const keys = allCellKeys().filter(
            (k) => (scene.objects?.[k] ?? '') === match,
          )
          updateScene(activeSceneIndex, (s) => {
            const objects = { ...(s.objects ?? {}) }
            for (const k of keys) objects[k] = action
            return { ...s, objects }
          })
          return
        }
        const keys = floodFillKeys(key, terrainIdOf(terrain))
        applyTerrainKeys(keys, (map, k) => {
          const p = parseCellKey(k)
          map.set(k, brushTerrain(action, p?.x, p?.y))
        })
        return
      }
      // paint
      if (!isTerrainTool(action, customTiles)) return
      const customLayer = mapLibrary.custom.find((a) => a.id === action)?.layer
      const paintObject =
        tileLayerOf(action) === 'object' || customLayer === 'object'
      if (paintObject) {
        const keys = cellsInBrush(parsed.x, parsed.y, brushSize)
        updateScene(activeSceneIndex, (s) => {
          const objects = { ...(s.objects ?? {}) }
          for (const k of keys) objects[k] = action
          return { ...s, objects }
        })
        return
      }
      if (marker && terrainBlocksMove(action, customTiles) && brushSize === 1) {
        return
      }
      const keys = cellsInBrush(parsed.x, parsed.y, brushSize)
      applyTerrainKeys(keys, (map, k) => {
        const p = parseCellKey(k)
        map.set(k, brushTerrain(action, p?.x, p?.y))
      })
      return
    }

    if (action === 'move' && marker) {
      setSelected((prev) => (prev === marker ? null : marker))
      setFocusToken(marker)
      return
    }

    const piece = action === 'move' ? selected : action
    if (!piece) return
    placePiece(piece, key, terrain, marker)
  }

  useEffect(() => {
    setMapHint('')
  }, [tool, selected])

  useEffect(() => {
    function endPaintDrag() {
      paintDragRef.current = false
    }
    function onPinch() {
      if (mapTapRef.current) mapTapRef.current.pinched = true
      paintDragRef.current = false
    }
    function finishTap(e: PointerEvent) {
      const tap = mapTapRef.current
      mapTapRef.current = null
      paintDragRef.current = false
      if (!tap || tap.pinched) return
      if (Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 12) return
      touchPaintRef.current = tap.key
      const node = document.querySelector<HTMLElement>(`[data-cell="${tap.key}"]`)
      node?.click()
      touchPaintRef.current = null
    }
    window.addEventListener('pointerup', endPaintDrag)
    window.addEventListener('pointerup', finishTap)
    window.addEventListener('pointercancel', endPaintDrag)
    window.addEventListener('ps-map-pinch', onPinch)
    window.addEventListener('blur', endPaintDrag)
    return () => {
      window.removeEventListener('pointerup', endPaintDrag)
      window.removeEventListener('pointerup', finishTap)
      window.removeEventListener('pointercancel', endPaintDrag)
      window.removeEventListener('ps-map-pinch', onPinch)
      window.removeEventListener('blur', endPaintDrag)
    }
  }, [])

  function onRollClick() {
    if (rolling) return
    if (isGM) {
      if (request || !order.length || editingScene !== liveScene) return
      if (
        recipe.kind === 'classic' &&
        !recipe.specs.some((s) => s.count > 0)
      ) {
        return
      }
      const next: RollRequest = {
        title: scene.info.rollTitle,
        recipe,
        queue: [...order],
      }
      setRequest(next)
      setResult('')
      addLog(
        'Kości',
        'Zlecono: ' +
          next.title +
          ' · ' +
          order.map((key) => names[key]).join(' → ') +
          ' · ' +
          recipeLabel(next.recipe),
        GM_NAME,
        false,
      )
      return
    }

    const activePlayer = request?.queue[0]
    if (!activePlayer || activePlayer !== playerKey || !request) return
    setRolling(true)
    const finish = () => {
      // Rzut musi trafić na serwer — inaczej poll co 4s przywraca request
      // i modal „Rzuć kości” wraca w nieskończoność.
      void pushPlayerRoll()
        .then((sessionJson) => {
          skipPersist.current = true
          applySessionRaw(JSON.parse(sessionJson) as unknown, {
            seedJournalIfEmpty: false,
          })
          queueMicrotask(() => {
            skipPersist.current = false
          })
        })
        .catch((err) => {
          setSavedMsg(
            err instanceof Error ? err.message : 'Nie udało się zapisać rzutu.',
          )
        })
        .finally(() => {
          setRolling(false)
        })
    }
    window.setTimeout(
      finish,
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650,
    )
  }

  function onNote(e: FormEvent) {
    e.preventDefault()
    const message = noteDraft.message.trim()
    if (!message) return
    addLog('Notatki', message, GM_NAME, noteDraft.private)
    setNoteDraft({ message: '', private: false })
  }

  const active = request?.queue[0]
  const activeRecipe = request?.recipe ?? recipe
  const inventoryKey = isGM ? characterKey : playerKey
  const visibleEntries = entries.filter(
    (entry) =>
      !JOURNAL_HIDE.has(entry.category) &&
      (isGM || !entry.private) &&
      (!logFilter || entry.category === logFilter),
  )

  const canPlayerMove = !isGM && !moveBlocked.includes(playerKey)

  // Jawne cast → tylko obsada. Brak pola cast (stare sesje) → wszystkie pozycje.
  const sceneCastSet = Array.isArray(scene.cast) ? new Set(scene.cast) : null
  const tokensByCell: Record<string, string> = {}
  for (const [tokenKey, cell] of Object.entries(scene.positions)) {
    if (sceneCastSet && !sceneCastSet.has(tokenKey)) continue
    tokensByCell[cell] = tokenKey
  }

  const mapCells: MapDrawCell[] = []
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 12; x++) {
      const key = `${x},${y}`
      const fogClear = scene.fogRevealed.has(key)
      const hidden = !isGM && !fogClear
      const terrain = cellTerrain(scene, x, y)
      const tid = terrainIdOf(terrain)
      const tile = hidden ? null : getTile(tid, customTiles)
      const objectId = hidden ? undefined : scene.objects?.[key]
      const objectTile = objectId ? findTile(objectId, customTiles) : null
      mapCells.push({
        x,
        y,
        terrainId: tid,
        terrainSrc: tile?.src,
        flipX: typeof terrain === 'object' ? terrain.flipX : undefined,
        flipY: typeof terrain === 'object' ? terrain.flipY : undefined,
        rot: typeof terrain === 'object' ? terrain.rot : undefined,
        objectId,
        objectSrc: objectTile?.src,
        hidden,
      })
    }
  }

  const boardCells = []
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 12; x++) {
      const key = `${x},${y}`
      const terrain = cellTerrain(scene, x, y)
      const marker = tokensByCell[key]
      const fogClear = scene.fogRevealed.has(key)
      const tokenIsHidden = Boolean(
        marker && (scene.hiddenTokens?.has(marker) ?? false),
      )
      // Gracz: niewidoczne pole (warstwa 3). GM: treść + półprzezroczysta mgła.
      // W edytorze mapy mgłę wizualnie chowamy poza warstwą 3 — inaczej pusta
      // scena wygląda jak czarna dziura i „edytor nie działa”.
      const editingMap = isGM && gmPanel === 'map'
      const showFogOverlay =
        isGM && !fogClear && (!editingMap || mapLayer === 'fog')
      const playerHidden = !isGM && !fogClear
      const showMarker =
        !playerHidden &&
        marker &&
        (isGM || !tokenIsHidden) &&
        (marker !== 'W' || scene.revealed || isGM)
      const fogClass =
        (playerHidden ? ' fog-hidden' : '') +
        (showFogOverlay ? ' fog-gm' : '')
      const tokenRoot = marker?.includes('~')
        ? marker.slice(0, marker.indexOf('~'))
        : marker
      const tokenHero = tokenRoot
        ? sheetHeroes.find((h) => heroTokenKey(h) === tokenRoot)
        : undefined
      const tokenSrc = showMarker
        ? resolveHeroTokenSrc({
            avatarId: tokenHero?.avatarId,
            tokenKey: tokenRoot,
          })
        : undefined
      const inner = showMarker ? (
        <span
          className={
            'token' +
            (kinds[marker!] === 'monster'
              ? ' enemy'
              : kinds[marker!] === 'object'
                ? ' object'
                : '') +
            (tokenIsHidden && isGM ? ' is-gm-hidden' : '') +
            (marker === selected ? ' is-picked' : '')
          }
          title={names[marker!]}
          style={{
            opacity:
              (marker === 'W' && !scene.revealed) || (tokenIsHidden && isGM)
                ? 0.45
                : undefined,
          }}
        >
          {tokenSrc ? (
            <img className="ps-token-art" src={tokenSrc} alt="" />
          ) : (
            labels[marker!]
          )}
        </span>
      ) : (
        // Teren = sprite; bez ASCII na polu (design book player).
        null
      )
      const overlayId = !playerHidden ? scene.objects?.[key] : undefined
      const overlayTile = overlayId ? findTile(overlayId, customTiles) : null
      const overlayFace =
        overlayTile && overlayId ? (
          <span
            className={
              'tile-object' +
              (GLOW_OBJECTS.has(overlayId) ? ' is-glow' : '') +
              (overlayId === 'torch' || overlayId === 'ps-146'
                ? ' is-fire'
                : '')
            }
            data-object={overlayId}
            aria-hidden
            style={{
              backgroundImage: `url(${overlayTile.src})`,
            }}
          />
        ) : null
      const label =
        'Pole ' +
        (x + 1) +
        ', ' +
        (y + 1) +
        (marker ? ' · ' + names[marker] : '') +
        (fogClear ? '' : ' · mgła') +
        (tokenIsHidden ? ' · ukryty' : '')
      const gmTokenHandlers = marker
        ? {
            onContextMenu: (e: ReactMouseEvent<HTMLButtonElement>) => {
              e.preventDefault()
              e.stopPropagation()
              openTokenMenu(marker, key, e.clientX, e.clientY)
            },
            onTouchStart: (e: ReactTouchEvent<HTMLButtonElement>) => {
              const t = e.touches[0]
              if (!t) return
              clearLongPress()
              longPressRef.current.cellKey = key
              longPressRef.current.x = t.clientX
              longPressRef.current.y = t.clientY
              longPressRef.current.timer = window.setTimeout(() => {
                longPressRef.current.timer = null
                openTokenMenu(
                  marker,
                  key,
                  longPressRef.current.x,
                  longPressRef.current.y,
                )
              }, 480)
            },
            onTouchMove: (e: ReactTouchEvent<HTMLButtonElement>) => {
              if (longPressRef.current.cellKey !== key) return
              const t = e.touches[0]
              if (!t) return
              if (
                Math.hypot(
                  t.clientX - longPressRef.current.x,
                  t.clientY - longPressRef.current.y,
                ) > 14
              ) {
                clearLongPress()
              }
            },
            onTouchEnd: () => {
              if (longPressRef.current.cellKey === key) clearLongPress()
            },
            onTouchCancel: () => {
              if (longPressRef.current.cellKey === key) clearLongPress()
            },
          }
        : {}
      const tid = terrainIdOf(terrain)
      const motionClass =
        tid === 'water' || tid === 'deepwater' || tid === 'ps-102'
          ? ' is-water'
          : tid === 'torch'
            ? ' is-fire'
            : ''
      const tileDef = playerHidden ? null : getTile(tid, customTiles)
      let faceTerrain = terrain
      if (
        tileDef &&
        typeof terrain === 'string' &&
        tileDef.vary
      ) {
        faceTerrain = makeTerrain(
          tid,
          cellVariation(x, y, tileDef.vary),
        )
      }
      const joinMask =
        !playerHidden && tileJoin && tileDef?.joins
          ? joinMaskFor(tid, {
              n: y > 0 ? terrainIdOf(cellTerrain(scene, x, y - 1)) : null,
              e: x < 11 ? terrainIdOf(cellTerrain(scene, x + 1, y)) : null,
              s: y < 7 ? terrainIdOf(cellTerrain(scene, x, y + 1)) : null,
              w: x > 0 ? terrainIdOf(cellTerrain(scene, x - 1, y)) : null,
            })
          : 0
      const faceCss = playerHidden
        ? undefined
        : tileFaceStyle(faceTerrain, joinMask, customTiles, tileJoin)
      const joinClass =
        (joinMask & 1 ? ' is-join-n' : '') +
        (joinMask & 2 ? ' is-join-e' : '') +
        (joinMask & 4 ? ' is-join-s' : '') +
        (joinMask & 8 ? ' is-join-w' : '')
      const face = faceCss ? (
        <span className="tile-face" aria-hidden style={faceCss} />
      ) : null
      const fogVeil = showFogOverlay ? (
        <span className="fog-veil" aria-hidden />
      ) : null
      const selectedCell = cellSelection.has(key) ? ' is-cell-selected' : ''
      const onGmPaint = () => editCell(key, marker, terrain)
      boardCells.push(
        isGM ? (
          <button
            key={key}
            type="button"
            className={
              'tile tile-sprite ' +
              tid +
              fogClass +
              joinClass +
              selectedCell +
              motionClass
            }
            data-cell={key}
            data-fog={fogClear ? 'clear' : 'fog'}
            data-action=""
            data-join={joinMask || undefined}
            data-object={overlayId || undefined}
            aria-label={label}
            onClick={(e) => {
              if (
                gmPanel === 'map' &&
                (mapLayer === 'terrain' || mapLayer === 'fog')
              ) {
                if (touchPaintRef.current === key) {
                  touchPaintRef.current = null
                  if (
                    mapLayer === 'terrain' &&
                    (mapEditMode === 'paint' ||
                      mapEditMode === 'erase' ||
                      mapEditMode === 'fill')
                  ) {
                    rememberMapEdit()
                  }
                  onGmPaint()
                  return
                }
                // paint/select obsługuje pointerdown (żeby nie dublować z drag)
                e.preventDefault()
                return
              }
              onGmPaint()
            }}
                  onPointerDown={(e) => {
              if (e.button !== 0) return
              if (gmPanel === 'map') {
                if (mapLayer === 'terrain' || mapLayer === 'fog') {
                  if (e.pointerType === 'touch') {
                    mapTapRef.current = {
                      key,
                      x: e.clientX,
                      y: e.clientY,
                      pinched: false,
                    }
                    return
                  }
                  if (
                    mapLayer === 'terrain' &&
                    (mapEditMode === 'paint' ||
                      mapEditMode === 'erase' ||
                      mapEditMode === 'fill')
                  ) {
                    rememberMapEdit()
                  }
                  if (
                    mapEditMode === 'paint' ||
                    mapEditMode === 'erase' ||
                    mapEditMode === 'select'
                  ) {
                    paintDragRef.current = true
                  }
                  onGmPaint()
                  return
                }
              }
            }}
            onPointerEnter={() => {
              if (!paintDragRef.current) return
              if (gmPanel !== 'map') return
              if (mapLayer !== 'terrain' && mapLayer !== 'fog') return
              onGmPaint()
            }}
            {...gmTokenHandlers}
          >
            {face}
            {overlayFace}
            {fogVeil}
            {inner}
          </button>
        ) : canPlayerMove && !playerHidden ? (
          <button
            key={key}
            type="button"
            className={
              'tile tile-sprite ' +
              tid +
              fogClass +
              joinClass +
              motionClass +
              (marker === playerKey ? ' is-mine' : '') +
              (selected === playerKey && marker === playerKey
                ? ' is-selected'
                : '')
            }
            data-cell={key}
            data-fog={fogClear ? 'clear' : 'fog'}
            data-join={joinMask || undefined}
            data-object={overlayId || undefined}
            aria-label={label}
            onClick={() => onPlayerCellClick(key, marker, terrain)}
          >
            {face}
            {overlayFace}
            {inner}
          </button>
        ) : (
          <div
            key={key}
            className={
              'tile tile-sprite ' +
              (playerHidden ? 'fog-hidden' : tid) +
              fogClass +
              (playerHidden ? '' : joinClass) +
              (playerHidden ? '' : motionClass)
            }
            data-cell={key}
            data-fog={fogClear ? 'clear' : 'fog'}
            data-join={playerHidden ? undefined : joinMask || undefined}
            data-object={playerHidden ? undefined : overlayId || undefined}
          >
            {face}
            {overlayFace}
            {inner}
          </div>
        ),
      )
    }
  }

  const onScene = (key: string) =>
    Boolean(scene.positions[key]) &&
    (!sceneCastSet || sceneCastSet.has(key))

  const legend = Object.keys(names)
    .filter(
      (key) => onScene(key) && (key !== 'W' || isGM || scene.revealed),
    )
    .map((key) => labels[key] + ' · ' + names[key])
    .join(' · ')

  const myTurn = Boolean(active && active === playerKey)

  const tableTokens = Object.keys(names).filter(
    (key) => onScene(key) && (key !== 'W' || scene.revealed || isGM),
  )
  const focus =
    (focusToken && tableTokens.includes(focusToken)
      ? focusToken
      : null) ??
    tableTokens.find((k) => kinds[k] === 'player') ??
    tableTokens[0] ??
    null
  const focusKind = focus ? kinds[focus] : null
  const focusInv = focus ? inventories[focus] ?? [] : []
  const focusHeroStats = (() => {
    void charsTick
    if (!focus) return null
    if (
      focusKind !== 'player' &&
      focusKind !== 'npc' &&
      focusKind !== 'monster'
    ) {
      return null
    }
    const chars = loadCharactersState()
    const hero =
      chars.heroes.find(
        (h) => (h.tokenKey || '').toUpperCase() === focus.toUpperCase(),
      ) ??
      chars.heroes.find(
        (h) => h.name.toLowerCase() === (names[focus] || '').toLowerCase(),
      )
    if (!hero) return null
    return computeStats(hero, chars.templates, chars.classes)
  })()
  const playerHeroStats = (() => {
    void charsTick
    if (isGM) return null
    const chars = loadCharactersState()
    return (
      heroForAccount(chars, account?.name) ??
      chars.heroes.find((h) => h.tokenKey === playerKey) ??
      null
    )
  })()
  const playerCharsBundle = (() => {
    void charsTick
    if (isGM || !playerHeroStats) return null
    const chars = loadCharactersState()
    const computed = computeStats(
      playerHeroStats,
      chars.templates,
      chars.classes,
    )
    const race =
      chars.templates.find((t) => t.id === playerHeroStats.templateId)?.name ??
      '—'
    const classNames = computed.appliedClassIds
      .map((id) => chars.classes.find((c) => c.id === id)?.name)
      .filter(Boolean) as string[]
    return { computed, race, classNames }
  })()
  const playerComputed = playerCharsBundle?.computed ?? null

  // Gracz: ekwipunek z karty MG; fallback = pionek w sesji.
  const heroInvItems = !isGM
    ? playerHeroStats?.inventory ?? []
    : inventories[inventoryKey] ?? []
  const invItems = (
    heroInvItems.length ? heroInvItems : inventories[inventoryKey] ?? []
  ) as string[]
  const hasCustomAvatar = Boolean(avatars[playerKey])

  // Popup gdy MG dorzuci przedmiot na kartę (poll kart ~4s).
  useEffect(() => {
    if (isGM || !playerHeroStats) return
    const next = playerHeroStats.inventory ?? []
    const prev = prevHeroInvRef.current
    prevHeroInvRef.current = next
    if (!prev) return
    const added = next.filter((item) => !prev.includes(item))
    if (added.length) setInvToast(added)
  }, [isGM, playerHeroStats, charsTick])

  const [menuSlot, setMenuSlot] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => { setMenuSlot(document.getElementById('ps-session-slot')) }, [])
  const closeGameMenu = () => menuSlot?.closest('dialog')?.close()
  const sessionControls = <>
          {sessionOpen && tables.length > 1 ? (
            <label className="pas-snow-view-switch">
              Sesja
              <select
                value={tableId ?? ''}
                onChange={(e) => {
                  persistPasSnowTableId(e.target.value)
                  localStorage.removeItem(STORAGE_KEY)
                  localStorage.removeItem('pas-snow-characters-v1')
                  window.location.reload()
                }}
              >
                {tables.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.title} · {table.gmName}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {sessionOpen && canUseGm ? (
            <button
              type="button"
              className="ps-session-open"
              aria-expanded={sessionToolsOpen}
              onClick={() => { closeGameMenu(); setSessionToolsOpen(open => !open) }}
            >
              {sessionToolsOpen ? 'Zamknij sesję' : 'Gracze'}
            </button>
          ) : null}
          {canUseGm ? (
            <label className="pas-snow-view-switch">
              Widok
              <select
                value={view}
                disabled={rolling}
                onChange={(e) => { setView(e.target.value as 'gm' | 'player'); closeGameMenu() }}
              >
                <option value="gm">MG</option>
                <option value="player">Gracz</option>
              </select>
            </label>
          ) : null}
  </>
  function goToTablePage(id: string) {
    closeGameMenu()
    setGmPanel(null)
    gmTableDeck.setActive(id)
  }
  const onPlayTable = isGM && gmPanel === null
  const whereHere = !isGM
    ? 'Stół'
    : gmPanel === null || gmPanel === 'table'
      ? `Stół · ${scenes[liveScene]?.info.sceneTitle ?? 'live'}`
      : GM_WORKSPACE_TITLES[gmPanel]

  return (
    <div
      className={'pas-snow-page' + (isGM && gmPanel === 'map' ? ' is-map-edit' : '')}
      data-ps-palette={palette}
      data-ps-role={isGM ? 'gm' : 'player'}
      data-ps-where={whereHere}
      data-session-menu={menuSlot ? 'ready' : undefined}
      style={{ ['--ps-font-scale' as string]: String(fontScale) }}
    >
      {menuSlot && sessionOpen && (canUseGm || tables.length > 1) && createPortal(
        <section className="ps-session-menu">
          <h3>Pas Snów · {isGM ? 'MG' : 'Gracz'}</h3>
          <div className="beza-menu-stack">{sessionControls}</div>
          {isGM && <div className="beza-menu-links ps-mobile-shortcuts">
            {GM_TABLE_DECK_PAGES.filter(page => !onPlayTable || !['map','roll'].includes(page.id)).map(page =>
              <button type="button" key={page.id} onClick={() => goToTablePage(page.id)}>{page.label}</button>
            )}
            {orderedDock.filter(item => item.id !== 'table' && (!onPlayTable || item.id !== 'scenes')).map(item =>
              <button type="button" key={item.id} onClick={() => {
                closeGameMenu()
                if (gmPanel !== item.id) toggleGmPanel(item.id)
              }}>{item.label}</button>
            )}
          </div>}
        </section>, menuSlot)}
      {tokenMenu && isGM ? (
        <TokenContextMenu
          menu={tokenMenu}
          tokenLabel={
            (names[tokenMenu.tokenKey] || tokenMenu.tokenKey) +
            ' (' +
            (labels[tokenMenu.tokenKey] || '?') +
            ')'
          }
          hidden={scene.hiddenTokens?.has(tokenMenu.tokenKey) ?? false}
          canDuplicate={kinds[tokenMenu.tokenKey] !== 'player'}
          onEdit={() => editTokenFromBoard(tokenMenu.tokenKey)}
          onDuplicate={() => duplicateToken(tokenMenu.tokenKey)}
          onToggleHide={() => toggleTokenHidden(tokenMenu.tokenKey)}
          onFogCover={() => fogCoverTokenCell(tokenMenu.cellKey)}
          onRemove={() => removeTokenFromBoard(tokenMenu.tokenKey)}
          onClose={() => setTokenMenu(null)}
        />
      ) : null}
      <SiteChrome
        current="pas"
        crt={{on: crtOn, set: setCrtOn}}
        onNavigate={
          onNavigate ??
          (onOpenHome
            ? (path) => {
                if (path === '/') onOpenHome()
                else window.location.assign(path)
              }
            : undefined)
        }
      />
      {account && tableReady && !tableId ? (
        <section className="ps-session-gate" aria-live="polite">
          <h1>Brak sesji</h1>
          <p>To konto nie należy do żadnej sesji Pas Snów. Mistrz gry dopisuje graczy do swojego stołu.</p>
          {account.isAdmin ? (
            <form
              className="ps-session-create"
              onSubmit={(e) => {
                e.preventDefault()
                setTableMsg('')
                void createPasSnowTable(newSessionTitle, newSessionGm)
                  .then((table) => {
                    persistPasSnowTableId(table.id)
                    localStorage.removeItem(STORAGE_KEY)
                    localStorage.removeItem('pas-snow-characters-v1')
                    window.location.reload()
                  })
                  .catch((err: unknown) => {
                    setTableMsg(err instanceof Error ? err.message : 'Nie udało się utworzyć sesji')
                  })
              }}
            >
              <label>
                Nazwa sesji
                <input value={newSessionTitle} onChange={(e) => setNewSessionTitle(e.target.value)} />
              </label>
              <label>
                Mistrz gry
                <input value={newSessionGm} onChange={(e) => setNewSessionGm(e.target.value)} placeholder="nick konta" />
              </label>
              <button type="submit">Utwórz sesję</button>
            </form>
          ) : null}
          {tableMsg ? <p role="status">{tableMsg}</p> : null}
        </section>
      ) : null}
      {sessionOpen && canUseGm ? (
        <section
          className={'ps-session-tools' + (sessionToolsOpen ? ' is-open' : '')}
          aria-label="Sesja i gracze"
        >
          <div className="ps-session-tools-bar">
            <p>
              Sesja: <strong>{openTable?.title}</strong> · MG {openTable?.gmName}
              {openTable?.players.length
                ? ' · gracze: ' + openTable.players.join(', ')
                : ' · brak graczy'}
            </p>
            <button
              type="button"
              aria-expanded={sessionToolsOpen}
              onClick={() => setSessionToolsOpen((open) => !open)}
            >
              {sessionToolsOpen
                ? 'Zamknij ustawienia sesji'
                : account?.isAdmin
                  ? 'Sesja i gracze'
                  : 'Gracze przy stole'}
            </button>
          </div>
          {sessionToolsOpen ? (
          <>
          <fieldset>
            <legend>Gracze przy tym stole</legend>
            {tableAccounts
              .filter((name) => name.toLowerCase() !== (openTable?.gmName || '').toLowerCase())
              .map((name) => (
                <label key={name}>
                  <input
                    type="checkbox"
                    checked={playerDraft.some((p) => p.toLowerCase() === name.toLowerCase())}
                    onChange={(e) => {
                      setPlayerDraft((prev) =>
                        e.target.checked
                          ? [...prev, name]
                          : prev.filter((p) => p.toLowerCase() !== name.toLowerCase()),
                      )
                    }}
                  />
                  {name}
                </label>
              ))}
            <button
              type="button"
              onClick={() => {
                setTableMsg('')
                void saveTablePlayers(playerDraft)
                  .then((players) => {
                    setPlayerDraft(players)
                    setTables((prev) =>
                      prev.map((table) =>
                        table.id === tableId ? { ...table, players } : table,
                      ),
                    )
                    setTableMsg('Zapisano graczy.')
                  })
                  .catch((err: unknown) => {
                    setTableMsg(err instanceof Error ? err.message : 'Nie zapisano graczy')
                  })
              }}
            >
              Zapisz graczy
            </button>
          </fieldset>
          {account?.isAdmin ? (
            <form
              className="ps-session-create"
              onSubmit={(e) => {
                e.preventDefault()
                setTableMsg('')
                void createPasSnowTable(newSessionTitle, newSessionGm)
                  .then((table) => {
                    persistPasSnowTableId(table.id)
                    localStorage.removeItem(STORAGE_KEY)
                    localStorage.removeItem('pas-snow-characters-v1')
                    window.location.reload()
                  })
                  .catch((err: unknown) => {
                    setTableMsg(err instanceof Error ? err.message : 'Nie udało się utworzyć sesji')
                  })
              }}
            >
              <label>
                Nowa sesja
                <input value={newSessionTitle} onChange={(e) => setNewSessionTitle(e.target.value)} />
              </label>
              <label>
                Mistrz gry
                <input value={newSessionGm} onChange={(e) => setNewSessionGm(e.target.value)} />
              </label>
              <button type="submit">Utwórz sesję</button>
              <button
                type="button"
                onClick={() => {
                  if (!newSessionGm.trim()) return
                  setTableMsg('')
                  void assignTableGm(newSessionGm)
                    .then((gmName) => {
                      setTableMsg('Mistrzem gry jest ' + gmName + '.')
                      window.location.reload()
                    })
                    .catch((err: unknown) => {
                      setTableMsg(err instanceof Error ? err.message : 'Nie zmieniono mistrza')
                    })
                }}
              >
                Ustaw mistrza tej sesji
              </button>
            </form>
          ) : null}
          </>
          ) : null}
          {tableMsg ? <p role="status">{tableMsg}</p> : null}
        </section>
      ) : null}
      <div
        className="pas-snow-chrome"
        hidden={Boolean(account && (!tableReady || !tableId))}
      >
        <div className="pas-snow-chrome-start">
          <span className="pas-snow-chrome-brand">Pas Snów</span>
          <span className="pas-snow-chrome-context" aria-live="polite">
            <span
              className={
                'pas-snow-chrome-role' + (isGM ? ' is-gm' : ' is-player')
              }
            >
              {isGM ? 'MG' : 'Gracz'}
            </span>
            <span className="pas-snow-chrome-sep" aria-hidden>
              /
            </span>
            <strong className="pas-snow-chrome-where">{whereHere}</strong>
          </span>
          {!menuSlot && sessionControls}
        </div>
        <AccountMenu
          palette={palette}
          onPalette={setPalette}
          view={view}
          onView={setView}
          viewDisabled={rolling}
          account={account}
          onAccount={setAccount}
          canUseGm={canUseGm}
          crtOn={crtOn}
          onCrt={setCrtOn}
          panelsLocked={panelsLocked}
          onPanelsLocked={setPanelsLocked}
          onResetLayout={resetUiLayout}
          fontScale={fontScale}
          onFontScale={(n) =>
            setFontScale(
              ([0.9, 1, 1.1, 1.25, 1.4].includes(n) ? n : 1) as FontScale,
            )
          }
        />
      </div>

      <div className={'pas-snow-root' + (isGM && gmPanel === 'map' ? ' is-map-edit' : '')}>
        <main
          className={isGM ? 'gm-layout' : 'player-layout'}
          hidden={Boolean(account && (!tableReady || !tableId))}
        >
          <div className="ps-status-bar" aria-live="polite">
            {isGM ? (
              <>
                <span className="ps-status-primary">
                  Live:{' '}
                  <strong>
                    {scenes[liveScene]?.info.sceneTitle ?? '—'}
                  </strong>
                </span>
                <span
                  className={
                    'ps-status-turn' + (active || request ? ' is-hot' : '')
                  }
                >
                  {active
                    ? 'Tura: ' + names[active]
                    : request
                      ? 'Rzut w toku'
                      : 'Bez rzutu'}
                </span>
                <span className="ps-status-permit" hidden={!moveBlocked.length}>
                  {moveBlocked.length
                    ? 'Ruch zablokowany: ' +
                      moveBlocked.map((k) => names[k] || k).join(', ')
                    : 'Ruch: odblokowany'}
                </span>
              </>
            ) : (
              <>
                <span className="ps-status-primary">
                  <strong>{scene.info.sceneTitle}</strong>
                </span>
                <span>{scene.info.town}</span>
                <span
                  className={
                    'ps-status-turn' +
                    (myTurn || canPlayerMove ? ' is-hot' : '')
                  }
                >
                  {myTurn
                    ? 'Twoja tura'
                    : active
                      ? 'Tura: ' + names[active]
                      : request
                        ? 'Czekaj na rzut'
                        : canPlayerMove
                          ? 'Możesz ruszyć'
                          : 'Przy stole'}
                </span>
              </>
            )}
            {result ? <details className="ps-roll-summary"><summary>Ostatni rzut</summary><span className="ps-status-result">{result}</span></details> : null}
            {mapHint ? <span className="ps-status-hint">{mapHint}</span> : null}
          </div>

          {!isGM ? (
            <>
              <MobileDeckTabs
                pages={PLAYER_DECK_PAGES}
                active={playerDeck.active}
                onSelect={playerDeck.setActive}
                label="Widok gracza"
              />
              <nav className="ps-side-tabs" aria-label="Panel gracza">
                {PLAYER_DECK_PAGES.slice(1).map(({ id, label }) => (
                  <button key={id} type="button" aria-pressed={sidePage === id}
                    onClick={() => playerDeck.setActive(id)}>
                    {label}
                  </button>
                ))}
              </nav>
            </>
          ) : null}

          {isGM && gmPanel === null ? (
            <nav className="ps-quick" aria-label="Widok stołu">
              <button type="button" aria-pressed={gmTableDeck.active==='map'} onClick={() => goToTablePage('map')}>Mapa</button>
              <button type="button" onClick={() => toggleGmPanel('scenes')}>Sceny</button>
              <button type="button" aria-pressed={gmTableDeck.active==='roll'} onClick={() => goToTablePage('roll')}>Kości</button>
              <button type="button" onClick={() => document.querySelector<HTMLButtonElement>('.beza-chrome-menu')?.click()}>Więcej</button>
            </nav>
          ) : null}

          {isGM ? (
            <nav
              className={
                'ps-gm-dock' + (dockRearrange ? ' is-rearrange' : '')
              }
              aria-label="Narzędzia prowadzącego"
            >
              {orderedDock.map((item) => {
                const pressed =
                  item.id === 'table'
                    ? gmPanel === null
                    : gmPanel === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={'ps-dock-btn' + (pressed ? ' is-active' : '')}
                    aria-pressed={pressed}
                    draggable={dockRearrange}
                    onDragStart={() => onDockDragStart(item.id)}
                    onDragOver={(e) => {
                      if (dockRearrange) e.preventDefault()
                    }}
                    onDrop={() => onDockDrop(item.id)}
                    onClick={() => {
                      if (dockRearrange) return
                      toggleGmPanel(item.id)
                    }}
                    title={
                      dockRearrange
                        ? 'Przeciągnij, żeby zmienić kolejność'
                        : item.label
                    }
                  >
                    {item.label}
                  </button>
                )
              })}
            </nav>
          ) : null}

          {isGM ? (
          <section
            className={
              'ps-stage' +
              (isPrepPanel(gmPanel) ? ' ps-stage-workspace' : '') +
              (gmPanel === 'map' ? ' ps-stage-map-edit' : '') +
              (gmPanel === null ? ' ps-stage-table' : '')
            }
          >
            {gmPanel === 'map' ? (
              <GmWorkspace
                title={GM_WORKSPACE_TITLES.map}
                onClose={() => setGmPanel('scenes')}
                variant="map"
              >
              <div className="ps-map-editor" aria-label="Edytor mapy">
                <aside className="ps-map-assets" aria-label="Narzędzia mapy">
                  <nav className="ps-layer-strip" aria-label="Warstwy">
                    <button
                      type="button"
                      className="ps-map-layer-tab"
                      aria-pressed={mapLayer === 'terrain'}
                      onClick={() => {
                        setMapLayer('terrain')
                        if (layerForTool(tool, customTiles) !== 'terrain') {
                          pickMapTool('ground')
                        }
                      }}
                    >
                      Teren
                    </button>
                    <button
                      type="button"
                      className="ps-map-layer-tab"
                      aria-pressed={mapLayer === 'tokens'}
                      onClick={() => {
                        setMapLayer('tokens')
                        if (layerForTool(tool, customTiles) !== 'tokens') {
                          pickMapTool('move')
                        }
                      }}
                    >
                      Postacie
                    </button>
                    <button
                      type="button"
                      className="ps-map-layer-tab"
                      aria-pressed={mapLayer === 'fog'}
                      onClick={() => {
                        setMapLayer('fog')
                        if (layerForTool(tool, customTiles) !== 'fog') {
                          pickMapTool('fog-reveal')
                        }
                      }}
                    >
                      Mgła
                    </button>
                  </nav>
                  <div
                    className={
                      'ps-map-layer' +
                      (mapLayer === 'terrain' ? ' is-active' : '')
                    }
                  >
                    <div
                      className="ps-map-edit-tools"
                      role="toolbar"
                      aria-label="Narzędzia terenu"
                    >
                      {(
                        [
                          ['paint', 'Pędzel'],
                          ['erase', 'Gumka'],
                          ['select', 'Zaznacz'],
                          ['fill', 'Wypełnij'],
                          ['eyedrop', 'Pipeta'],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          className={
                            'ps-map-aux-btn' +
                            (mapEditMode === id ? ' is-permit-on' : '')
                          }
                          aria-pressed={mapEditMode === id}
                          onClick={() => {
                            setMapEditMode(id)
                            setMapLayer('terrain')
                            if (
                              id === 'paint' ||
                              id === 'fill' ||
                              id === 'eyedrop'
                            ) {
                              if (!isTerrainTool(tool, customTiles)) {
                                pickMapTool('ground')
                              }
                            }
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <div
                      className="ps-map-edit-tools"
                      role="group"
                      aria-label="Rozmiar pędzla"
                    >
                      {([1, 2, 3] as const).map((n) => (
                        <button
                          key={n}
                          type="button"
                          className={
                            'ps-map-aux-btn' +
                            (brushSize === n ? ' is-permit-on' : '')
                          }
                          aria-pressed={brushSize === n}
                          onClick={() => setBrushSize(n)}
                        >
                          {n}×{n}
                        </button>
                      ))}
                      {cellSelection.size > 0 ? (
                        <>
                          <button
                            type="button"
                            className="ps-map-aux-btn"
                            onClick={eraseSelectedCells}
                          >
                            Usuń zaznaczenie
                          </button>
                          <button
                            type="button"
                            className="ps-map-aux-btn"
                            onClick={() => setCellSelection(new Set())}
                          >
                            Odznacz
                          </button>
                        </>
                      ) : null}
                    </div>
                    <label className="ps-map-cat-select">
                      Kategoria
                      <select
                        aria-label="Kategoria"
                        value={tileCategory}
                        onChange={(e) => setTileCategory(e.target.value)}
                      >
                        {TILE_CATEGORIES.map((cat) => {
                          const visible = cat.tiles.filter(
                            (t) => !mapLibrary.hidden.includes(t.id),
                          )
                          if (!visible.length && cat.id.startsWith('v4-')) {
                            return null
                          }
                          return (
                            <option key={cat.id} value={cat.id}>
                              {cat.label}
                            </option>
                          )
                        })}
                        <option value="custom">Własne</option>
                      </select>
                    </label>
                    <div
                      className="ps-tile-cats"
                      role="tablist"
                      aria-label="Kategorie terenu"
                    >
                      {TILE_CATEGORIES.map((cat) => {
                        const visible = cat.tiles.filter(
                          (t) => !mapLibrary.hidden.includes(t.id),
                        )
                        if (!visible.length && cat.id.startsWith('v4-')) {
                          return null
                        }
                        return (
                        <button
                          key={cat.id}
                          type="button"
                          role="tab"
                          aria-selected={tileCategory === cat.id}
                          className={
                            'ps-tile-cat' +
                            (tileCategory === cat.id ? ' is-active' : '')
                          }
                          onClick={() => {
                            setTileCategory(cat.id)
                          }}
                        >
                          {cat.label}
                        </button>
                        )
                      })}
                      <button
                        type="button"
                        role="tab"
                        aria-selected={tileCategory === 'custom'}
                        className={
                          'ps-tile-cat' +
                          (tileCategory === 'custom' ? ' is-active' : '')
                        }
                        onClick={() => setTileCategory('custom')}
                      >
                        Własne
                      </button>
                    </div>
                    <div className="ps-asset-grid" role="listbox" aria-label="Teren">
                      {tileCategory === 'custom' ? (
                        <>
                          {customTiles.map((asset) => (
                            <button
                              key={asset.id}
                              type="button"
                              role="option"
                              aria-selected={tool === asset.id}
                              className={
                                'ps-asset-btn' +
                                (tool === asset.id ? ' is-selected' : '')
                              }
                              onClick={() => pickMapTool(asset.id)}
                              title={asset.label}
                            >
                              <img
                                src={getTile(asset.id, customTiles).src}
                                alt=""
                                width={32}
                                height={32}
                              />
                              <span>{asset.label}</span>
                            </button>
                          ))}
                          <label className="ps-map-field">
                            Warstwa
                            <select
                              value={uploadLayer}
                              onChange={(e) =>
                                setUploadLayer(
                                  e.target.value === 'terrain'
                                    ? 'terrain'
                                    : 'object',
                                )
                              }
                            >
                              <option value="object">Obiekt</option>
                              <option value="terrain">Teren</option>
                            </select>
                          </label>
                          <button
                            type="button"
                            className="ps-asset-btn ps-asset-upload"
                            onClick={() => customTileInputRef.current?.click()}
                          >
                            <span aria-hidden>+</span>
                            <span>Wgraj PNG 32×32</span>
                          </button>
                          <input
                            ref={customTileInputRef}
                            type="file"
                            accept="image/png"
                            hidden
                            onChange={(e) => {
                              const f = e.target.files?.[0] ?? null
                              e.target.value = ''
                              void onCustomTileFile(f)
                            }}
                          />
                        </>
                      ) : (
                        (
                          TILE_CATEGORIES.find((c) => c.id === tileCategory)
                            ?.tiles ??
                          TILE_CATEGORIES[0]?.tiles ??
                          []
                        )
                          .filter((asset) => !mapLibrary.hidden.includes(asset.id))
                          .map((asset) => (
                          <button
                            key={asset.id}
                            type="button"
                            role="option"
                            aria-selected={tool === asset.id}
                            className={
                              'ps-asset-btn' +
                              (tool === asset.id ? ' is-selected' : '')
                            }
                            onClick={() => pickMapTool(asset.id)}
                            title={asset.label}
                          >
                            <img
                              src={getTile(asset.id, customTiles).src}
                              alt=""
                              width={32}
                              height={32}
                            />
                            <span>{asset.label}</span>
                          </button>
                        ))
                      )}
                    </div>
                    {tool.startsWith('ps-') ||
                    mapLibrary.custom.some((a) => a.id === tool) ? (
                      <button
                        type="button"
                        className="ps-map-aux-btn"
                        onClick={() => {
                          const custom = mapLibrary.custom.find(
                            (a) => a.id === tool,
                          )
                          const label = custom
                            ? custom.name
                            : findTile(tool, customTiles)?.label || tool
                          if (
                            !window.confirm(
                              (custom
                                ? 'Usunąć z biblioteki: '
                                : 'Ukryć w bibliotece (zostanie na mapach): ') +
                                label +
                                '?',
                            )
                          ) {
                            return
                          }
                          const run = custom
                            ? deleteMapTile(tool)
                            : hideMapTile(tool)
                          void run
                            .then((lib) => {
                              setMapLibrary(lib)
                              setCustomTiles((prev) => {
                                const libraryIds = new Set(
                                  lib.custom.map((c) => c.id),
                                )
                                const previousLibrary = new Set(
                                  mapLibrary.custom.map((c) => c.id),
                                )
                                const legacy = prev.filter(
                                  (t) =>
                                    !libraryIds.has(t.id) &&
                                    !previousLibrary.has(t.id),
                                )
                                return [...legacy, ...libraryCustomTiles(lib)]
                              })
                              pickMapTool('ground')
                              setMapHint(
                                custom
                                  ? 'Usunięto z biblioteki.'
                                  : 'Ukryto w bibliotece.',
                              )
                            })
                            .catch((err: unknown) => {
                              setMapHint(
                                err instanceof Error
                                  ? err.message
                                  : 'Nie udało się usunąć grafiki.',
                              )
                            })
                        }}
                      >
                        Usuń z biblioteki
                      </button>
                    ) : null}
                    {mapLibrary.hidden.length ? (
                      <button
                        type="button"
                        className="ps-map-aux-btn"
                        onClick={() => {
                          void restoreMapTiles()
                            .then((lib) => {
                              setMapLibrary(lib)
                              setMapHint('Przywrócono zestaw.')
                            })
                            .catch((err: unknown) => {
                              setMapHint(
                                err instanceof Error
                                  ? err.message
                                  : 'Nie przywrócono zestawu.',
                              )
                            })
                        }}
                      >
                        Przywróć zestaw
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="ps-map-aux-btn ps-map-terrain-extra"
                      disabled={!mapUndo.length}
                      onClick={undoMapEdit}
                    >
                      Cofnij
                    </button>
                    <label className="ps-map-field ps-map-terrain-extra">
                      Klimat
                      <select
                        value={scene.mapMood ?? DEFAULT_MAP_MOOD}
                        onChange={(e) =>
                          updateScene(activeSceneIndex, (s) => ({
                            ...s,
                            mapMood: e.target.value as MapMood,
                          }))
                        }
                      >
                        {MAP_MOODS.map((mood) => (
                          <option key={mood.id} value={mood.id}>
                            {mood.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div
                    className={
                      'ps-map-layer' +
                      (mapLayer === 'tokens' ? ' is-active' : '')
                    }
                  >
                    <div
                      className="ps-map-edit-tools"
                      role="group"
                      aria-label="Postacie"
                    >
                      {(() => {
                        const castKeys = scene.cast ?? players
                        const extras = Object.keys(names).filter(
                          (k) =>
                            !castKeys.includes(k) &&
                            (kinds[k] === 'npc' ||
                              kinds[k] === 'monster' ||
                              kinds[k] === 'object'),
                        )
                        const keys = [...castKeys, ...extras]
                        if (keys.length === 0) {
                          return (
                            <p className="ps-map-empty-cast">Brak obsady</p>
                          )
                        }
                        return keys.map((key) =>
                          names[key] ? (
                            <button
                              key={key}
                              type="button"
                              className={
                                'ps-map-aux-btn' +
                                (tool === key ? ' is-permit-on' : '')
                              }
                              aria-pressed={tool === key}
                              onClick={() => {
                                pickMapTool(key)
                                if (!(scene.cast ?? []).includes(key)) {
                                  updateScene(activeSceneIndex, (s) => ({
                                    ...s,
                                    cast: [
                                      ...new Set([...(s.cast ?? []), key]),
                                    ],
                                  }))
                                }
                              }}
                              title={
                                scene.positions[key]
                                  ? `${names[key]} (na mapie — kliknij inne pole, żeby przenieść)`
                                  : `Ustaw ${names[key]} na mapie`
                              }
                            >
                              {labels[key] || '?'} · {names[key]}
                              {scene.positions[key] ? ' ✓' : ''}
                            </button>
                          ) : null,
                        )
                      })()}
                    </div>
                    {tool !== 'move' &&
                    names[tool] &&
                    kinds[tool] &&
                    kinds[tool] !== 'player' ? (
                      <button
                        type="button"
                        className="ps-map-aux-btn"
                        style={{ marginTop: 6 }}
                        onClick={() => duplicateToken(tool)}
                        title="Stwórz kolejną kopię tej postaci na mapę"
                      >
                        Duplikuj „{names[tool]}”
                      </button>
                    ) : null}
                  </div>

                  <div
                    className={
                      'ps-map-layer' + (mapLayer === 'fog' ? ' is-active' : '')
                    }
                  >
                    <div
                      className="ps-map-fog-tools"
                      role="group"
                      aria-label="Mgła"
                    >
                      <button
                        type="button"
                        className={
                          'ps-map-aux-btn' +
                          (tool === 'fog-reveal' ? ' is-permit-on' : '')
                        }
                        aria-pressed={tool === 'fog-reveal'}
                        onClick={() => pickMapTool('fog-reveal')}
                      >
                        Odsłoń
                      </button>
                      <button
                        type="button"
                        className={
                          'ps-map-aux-btn' +
                          (tool === 'fog-hide' ? ' is-permit-on' : '')
                        }
                        aria-pressed={tool === 'fog-hide'}
                        onClick={() => pickMapTool('fog-hide')}
                      >
                        Zasłoń
                      </button>
                      <button
                        type="button"
                        className="ps-map-aux-btn"
                        onClick={() => fogSetAll(true)}
                      >
                        Odsłoń wszystko
                      </button>
                      <button
                        type="button"
                        className="ps-map-aux-btn"
                        onClick={() => fogSetAll(false)}
                      >
                        Zakryj wszystko
                      </button>
                    </div>
                  </div>

                </aside>

                <div className="ps-map-canvas">
                  <div className="ps-map-canvas-meta">
                    <span className="town">{scene.info.town}</span>
                    <strong>{scene.info.sceneTitle}</strong>
                    <small className="ps-edit-state">
                      {activeSceneIndex === liveScene ? 'Scena na żywo' : 'Poza stołem'}
                    </small>
                  </div>
                  <div
                    className="ps-map-canvas-board"
                    onContextMenu={(e) => {
                      e.preventDefault()
                      setMapViewMenu(true)
                    }}
                  >
                  <BoardViewport
                    className="ps-board-host"
                    scale={mapScale}
                    onScale={setMapScale}
                  >
                    <MapBoard
                      cells={mapCells}
                      mood={scene.mapMood ?? DEFAULT_MAP_MOOD}
                      frame={mapMotion.frame}
                      playing={mapMotion.playing}
                      grid={mapGrid}
                    >
                      {boardCells}
                    </MapBoard>
                  </BoardViewport>
                  {mapViewMenu ? (
                    <div className="ps-map-view-menu" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMapScale(1)
                          setMapViewMenu(false)
                        }}
                      >
                        Dopasuj widok
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapViewMenu(false)}
                      >
                        Zamknij
                      </button>
                    </div>
                  ) : null}
                  </div>
                  <div className="ps-map-mobile-tools">
                    <span className="ps-brush-label" aria-live="polite">
                      {currentToolLabel()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setGmPanel('scenes')}
                    >
                      Sceny
                    </button>
                    <button
                      type="button"
                      aria-pressed={mapGrid}
                      onClick={() => setMapGrid((on) => !on)}
                    >
                      Siatka
                    </button>
                    <button
                      type="button"
                      disabled={!mapUndo.length}
                      onClick={undoMapEdit}
                    >
                      Cofnij
                    </button>
                  </div>
                  <details className="ps-map-view">
                    <summary>Widok</summary>
                    <div className="ps-map-view-row">
                      <button
                        type="button"
                        onClick={() => setMapScale((n) => Math.max(0.75, Math.round((n - 0.1) * 20) / 20))}
                      >
                        Pomniejsz
                      </button>
                      <button
                        type="button"
                        onClick={() => setMapScale((n) => Math.min(2, Math.round((n + 0.1) * 20) / 20))}
                      >
                        Powiększ
                      </button>
                      <button type="button" onClick={() => setMapScale(1)}>
                        Dopasuj
                      </button>
                    </div>
                  </details>
                  <details className="ps-map-atmosphere-fold">
                    <summary>Atmosfera i pogoda</summary>
                  <MapAtmosphere
                    mood={scene.mapMood ?? DEFAULT_MAP_MOOD}
                    canEdit
                    onMood={(mapMood) =>
                      updateScene(activeSceneIndex, (s) => ({ ...s, mapMood }))
                    }
                    playing={mapMotion.playing}
                    onToggle={mapMotion.toggle}
                    grid={mapGrid}
                  />
                  </details>
                  <details className="ps-map-desc-fold">
                    <summary>Opis sceny</summary>
                    <p>{scene.info.description || 'Brak opisu.'}</p>
                  </details>
                  {legend ? <div className="legend">{legend}</div> : null}
                </div>
              </div>
              </GmWorkspace>
            ) : isGM && gmPanel === 'scenes' ? (
              <GmWorkspace
                title={GM_WORKSPACE_TITLES.scenes}
                onClose={() => setGmPanel(null)}
              >
                <div className="ps-workspace-grid">
                  <div className="ps-workspace-main">
                    <label>
                      Scena do edycji{' '}
                      <select
                        value={editingScene}
                        onChange={(e) =>
                          setEditingScene(Number(e.target.value))
                        }
                      >
                        {scenes.map((item, index) => (
                          <option key={index} value={index}>
                            {index + 1}. {item.info.sceneTitle}
                            {index === liveScene ? ' (na żywo)' : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div className="scene-actions">
                      <button type="button" onClick={addScene}>
                        Dodaj scenę
                      </button>
                      <label className="ps-map-field">
                        Szablon v4
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            const id = e.target.value
                            e.target.value = ''
                            if (id) addSceneFromTemplate(id)
                          }}
                        >
                          <option value="">Dodaj z szablonu…</option>
                          {SCENE_TEMPLATES.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                              {tpl.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        className="ps-scene-edit-map"
                        onClick={() => {
                          setMapLayer(layerForTool(tool, customTiles))
                          setGmPanel('map')
                        }}
                      >
                        Edytuj mapę
                      </button>
                      <button
                        type="button"
                        className="ps-btn ps-btn-primary"
                        disabled={editingScene === liveScene}
                        onClick={publishScene}
                      >
                        Pokaż graczom
                      </button>
                      <button
                        type="button"
                        className="ps-char-danger"
                        disabled={scenes.length <= 1}
                        onClick={() => removeScene(editingScene)}
                      >
                        Usuń scenę
                      </button>
                    </div>

                    <form
                      className="edit-form ps-form-wide ps-scene-edit-inline"
                      onSubmit={onSaveSceneOnly}
                    >
                      <h3>Scena</h3>
                      <div className="ps-form-cols">
                        <label>
                          Miejscowość
                          <input
                            required
                            maxLength={80}
                            value={editDraft.town}
                            onChange={(e) =>
                              setEditDraft((d) => ({
                                ...d,
                                town: e.target.value,
                              }))
                            }
                          />
                        </label>
                        <label>
                          Nazwa sceny
                          <input
                            required
                            maxLength={80}
                            value={editDraft.sceneTitle}
                            onChange={(e) =>
                              setEditDraft((d) => ({
                                ...d,
                                sceneTitle: e.target.value,
                              }))
                            }
                          />
                        </label>
                        <label className="ps-form-span">
                          Opis sceny
                          <textarea
                            rows={4}
                            value={editDraft.description}
                            onChange={(e) =>
                              setEditDraft((d) => ({
                                ...d,
                                description: e.target.value,
                              }))
                            }
                          />
                        </label>
                        <label>
                          Nazwa testu
                          <input
                            required
                            maxLength={80}
                            value={editDraft.rollTitle}
                            onChange={(e) =>
                              setEditDraft((d) => ({
                                ...d,
                                rollTitle: e.target.value,
                              }))
                            }
                          />
                        </label>
                      </div>
                      <fieldset className="ps-scene-cast">
                        <legend>Obsada sceny</legend>
                        <p className="ps-muted" style={{ margin: '0 0 0.5rem' }}>
                          Włączeni są na mapie; wyłączeni znikają ze sceny.
                        </p>
                        <div className="ps-scene-cast-group">
                          <strong>Gracze</strong>
                          {castPlayerChips.length === 0 ? (
                            <span className="ps-muted">Brak kart graczy</span>
                          ) : (
                            <div className="ps-scene-cast-list">
                              {castPlayerChips.map((chip) => {
                                const on = (scene.cast ?? []).includes(chip.key)
                                return (
                                  <button
                                    key={chip.id}
                                    type="button"
                                    className={
                                      'ps-cast-chip' + (on ? ' is-on' : '')
                                    }
                                    aria-pressed={on}
                                    onClick={() => toggleSceneCast(chip.key)}
                                  >
                                    <span className="ps-cast-key">
                                      {labels[chip.key] || chip.key}
                                    </span>
                                    <span>{chip.name}</span>
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </div>
                        <div className="ps-scene-cast-group">
                          <strong>NPC / potwory</strong>
                          {castNpcGroups.length === 0 ? (
                            <span className="ps-muted">Brak</span>
                          ) : (
                            <div className="ps-scene-cast-list ps-scene-cast-groups">
                              {castNpcGroups.map((group) => {
                                const onCount = group.keys.filter((k) =>
                                  (scene.cast ?? []).includes(k),
                                ).length
                                if (group.keys.length === 1) {
                                  const key = group.keys[0]!
                                  const on = onCount > 0
                                  return (
                                    <button
                                      key={key}
                                      type="button"
                                      className={
                                        'ps-cast-chip' + (on ? ' is-on' : '')
                                      }
                                      aria-pressed={on}
                                      onClick={() => toggleSceneCast(key)}
                                    >
                                      <span className="ps-cast-key">
                                        {labels[key] || key}
                                      </span>
                                      <span>
                                        {group.name}
                                        {group.tag}
                                      </span>
                                    </button>
                                  )
                                }
                                return (
                                  <div
                                    key={group.name}
                                    className="ps-cast-group"
                                  >
                                    <div className="ps-cast-group-head">
                                      <strong>
                                        {group.name}
                                        {group.tag} ×{group.keys.length}
                                      </strong>
                                      <span className="ps-muted">
                                        na scenie {onCount}/{group.keys.length}
                                      </span>
                                    </div>
                                    <div
                                      className="ps-cast-count-row"
                                      role="group"
                                      aria-label={`Ile ${group.name} na scenie`}
                                    >
                                      {Array.from(
                                        { length: group.keys.length + 1 },
                                        (_, n) => (
                                          <button
                                            key={n}
                                            type="button"
                                            className={
                                              'ps-cast-chip' +
                                              (onCount === n ? ' is-on' : '')
                                            }
                                            aria-pressed={onCount === n}
                                            onClick={() =>
                                              setCastCountForKeys(
                                                group.keys,
                                                n,
                                              )
                                            }
                                          >
                                            {n === 0
                                              ? '0'
                                              : n === group.keys.length
                                                ? `wszystkie (${n})`
                                                : String(n)}
                                          </button>
                                        ),
                                      )}
                                    </div>
                                    <div className="ps-cast-group-singles">
                                      {group.keys.map((key, i) => {
                                        const on = (scene.cast ?? []).includes(
                                          key,
                                        )
                                        return (
                                          <button
                                            key={key}
                                            type="button"
                                            className={
                                              'ps-cast-chip ps-cast-chip-sm' +
                                              (on ? ' is-on' : '')
                                            }
                                            aria-pressed={on}
                                            onClick={() =>
                                              toggleSceneCast(key)
                                            }
                                          >
                                            <span className="ps-cast-key">
                                              {labels[key] || key}
                                            </span>
                                            <span>
                                              #{i + 1}
                                            </span>
                                          </button>
                                        )
                                      })}
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      </fieldset>
                      <button type="submit" className="ps-btn ps-btn-primary">
                        Zapisz scenę
                      </button>
                      <small className="saved" role="status">
                        {savedMsg}
                      </small>
                    </form>
                  </div>
                  <div className="ps-workspace-side">
                    <div className="town">{scene.info.town}</div>
                    <h3>{scene.info.sceneTitle}</h3>
                    <SceneDescription text={scene.info.description} />
                    <button
                      type="button"
                      className="ps-scene-map-preview"
                      onClick={() => {
                        setMapLayer(layerForTool(tool, customTiles))
                        setGmPanel('map')
                      }}
                      aria-label="Edytuj mapę tej sceny"
                    >
                      <div className="ps-board-host ps-board-host-preview">
                        <MapBoard
                          cells={mapCells}
                          mood={scene.mapMood ?? DEFAULT_MAP_MOOD}
                          frame={mapMotion.frame}
                          playing={mapMotion.playing}
                          grid={mapGrid}
                        >
                          {boardCells}
                        </MapBoard>
                      </div>
                      <span className="ps-scene-map-preview-label">
                        Kliknij podgląd → edytor mapy
                      </span>
                    </button>
                  </div>
                </div>
              </GmWorkspace>
            ) : isGM && gmPanel === 'rolls' ? (
              <GmWorkspace
                title={GM_WORKSPACE_TITLES.rolls}
                onClose={() => setGmPanel(null)}
              >
                <div className="ps-workspace-grid">
                  <DicePanel
                    recipe={recipe}
                    onChange={setRecipe}
                    disabled={Boolean(request) || rolling}
                  />
                  <div className="panel request">
                    <label>
                      {active
                        ? 'Tura: ' + names[active]
                        : 'Zlecenie rzutu'}
                    </label>
                    <h2>{request?.title ?? scene.info.rollTitle}</h2>
                    <fieldset className="recipients">
                      <legend>Gracze w kolejności kliknięcia</legend>
                      {players.map((key) => {
                        const position = order.indexOf(key)
                        return (
                          <label key={key}>
                            <input
                              type="checkbox"
                              checked={order.includes(key)}
                              disabled={Boolean(request)}
                              onChange={(e) => {
                                setOrder((prev) =>
                                  e.target.checked
                                    ? [...prev, key]
                                    : prev.filter((item) => item !== key),
                                )
                              }}
                            />
                            {(position < 0 ? '' : position + 1 + '. ') +
                              names[key]}
                          </label>
                        )
                      })}
                    </fieldset>
                    <p className="turn-order" aria-live="polite">
                      {(request?.queue ?? order)
                        .map((key) => names[key])
                        .join(' → ')}
                    </p>
                    <div
                      className={'dice' + (rolling ? ' rolling' : '')}
                      aria-label="Kości do rzutu"
                    >
                      <span>{recipeLabel(activeRecipe)}</span>
                    </div>
                    <button
                      type="button"
                      className="ps-btn ps-btn-primary"
                      disabled={
                        rolling ||
                        editingScene !== liveScene ||
                        Boolean(active) ||
                        !order.length ||
                        (recipe.kind === 'classic' &&
                          !recipe.specs.some((s) => s.count > 0))
                      }
                      onClick={onRollClick}
                    >
                      {active ? 'Rzut w toku' : 'Zleć rzut'}
                    </button>
                    {result ? (
                      <p className="result" aria-live="polite">
                        {result}
                      </p>
                    ) : null}
                  </div>
                </div>
              </GmWorkspace>
            ) : isGM && gmPanel === 'heroes' ? (
              <GmWorkspace
                title={GM_WORKSPACE_TITLES.heroes}
                onClose={() => {
                  setGmPanel(null)
                  setHeroesSelectToken(null)
                }}
              >
                <CharacterPanel
                  selectTokenKey={heroesSelectToken}
                  selectTokenName={
                    heroesSelectToken ? names[heroesSelectToken] : null
                  }
                  onInventoryChange={onHeroInventoryChange}
                />
              </GmWorkspace>
            ) : isGM && gmPanel === 'edit' ? (
              <GmWorkspace
                title={GM_WORKSPACE_TITLES.edit}
                onClose={() => setGmPanel(null)}
              >
                <form className="edit-form ps-form-wide" onSubmit={onSaveEdit}>
                  <p className="hint">
                    Wybierz dowolną scenę i dowolną postać z listy — edytujesz
                    właśnie je, potem Zapisz zmiany.
                  </p>
                  <div className="ps-form-cols">
                    <label>
                      Scena
                      <select
                        value={editingScene}
                        onChange={(e) =>
                          setEditingScene(Number(e.target.value))
                        }
                      >
                        {scenes.map((item, index) => (
                          <option key={index} value={index}>
                            {index + 1}. {item.info.sceneTitle}
                            {index === liveScene ? ' (na żywo)' : ''}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Postać
                      <select
                        value={
                          Object.keys(names).includes(characterKey)
                            ? characterKey
                            : (Object.keys(names)[0] ?? '')
                        }
                        onChange={(e) => setCharacterKey(e.target.value)}
                      >
                        {Object.keys(names).map((key) => (
                          <option key={key} value={key}>
                            {(labels[key] || '?') +
                              ' · ' +
                              names[key] +
                              (kinds[key] ? ' · ' + kinds[key] : '')}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Miejscowość
                      <input
                        required
                        maxLength={80}
                        value={editDraft.town}
                        onChange={(e) =>
                          setEditDraft((d) => ({
                            ...d,
                            town: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      Nazwa sceny
                      <input
                        required
                        maxLength={80}
                        value={editDraft.sceneTitle}
                        onChange={(e) =>
                          setEditDraft((d) => ({
                            ...d,
                            sceneTitle: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label className="ps-form-span">
                      Opis sceny
                      <textarea
                        rows={4}
                        value={editDraft.description}
                        onChange={(e) =>
                          setEditDraft((d) => ({
                            ...d,
                            description: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      Nazwa testu
                      <input
                        required
                        maxLength={80}
                        value={editDraft.rollTitle}
                        onChange={(e) =>
                          setEditDraft((d) => ({
                            ...d,
                            rollTitle: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      Nazwa postaci
                      <input
                        required
                        maxLength={50}
                        value={editDraft.characterName}
                        onChange={(e) =>
                          setEditDraft((d) => ({
                            ...d,
                            characterName: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      Podpis na mapie
                      <input
                        required
                        maxLength={3}
                        value={editDraft.markerLabel}
                        onChange={(e) =>
                          setEditDraft((d) => ({
                            ...d,
                            markerLabel: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label>
                      Rodzaj postaci
                      <select
                        value={kinds[characterKey] ?? 'npc'}
                        onChange={(e) =>
                          setKinds((k) => ({
                            ...k,
                            [characterKey]: e.target.value as TokenKind,
                          }))
                        }
                      >
                        <option value="player">Gracz</option>
                        <option value="npc">NPC</option>
                        <option value="monster">Potwór</option>
                        <option value="object">Przedmiot</option>
                      </select>
                    </label>
                    <label className="ps-form-span">
                      Ekwipunek
                      <textarea
                        rows={5}
                        placeholder="Jeden przedmiot w wierszu, np. Lina × 1"
                        value={editDraft.inventory}
                        onChange={(e) =>
                          setEditDraft((d) => ({
                            ...d,
                            inventory: e.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>
                  <div className="ps-form-actions">
                    <button type="submit">Zapisz zmiany</button>
                    <button
                      type="button"
                      className="ps-char-danger"
                      disabled={Object.keys(names).length <= 1}
                      onClick={() => removeCharacter(characterKey)}
                    >
                      Usuń postać
                    </button>
                  </div>
                  <small className="saved" role="status">
                    {savedMsg}
                  </small>
                </form>
              </GmWorkspace>
            ) : isGM && gmPanel === 'marker' ? (
              <GmWorkspace
                title={GM_WORKSPACE_TITLES.marker}
                onClose={() => setGmPanel(null)}
              >
                <form
                  className="marker-form ps-form-wide ps-marker-form"
                  onSubmit={onAddMarker}
                >
                  <p className="ps-form-lead">
                    Dodaj NPC, potwora albo przedmiot do obsady sceny, potem
                    ustaw go na mapie.
                  </p>
                  <div className="ps-form-cols">
                    <label>
                      Rodzaj
                      <select
                        value={markerDraft.kind}
                        onChange={(e) =>
                          setMarkerDraft((d) => ({
                            ...d,
                            kind: e.target.value as TokenKind,
                          }))
                        }
                      >
                        <option value="npc">NPC</option>
                        <option value="player">Gracz</option>
                        <option value="monster">Potwór</option>
                        <option value="object">Przedmiot</option>
                      </select>
                    </label>
                    <label>
                      Nazwa
                      <input
                        required
                        maxLength={50}
                        placeholder="np. Młynarz"
                        value={markerDraft.name}
                        onChange={(e) =>
                          setMarkerDraft((d) => ({
                            ...d,
                            name: e.target.value,
                          }))
                        }
                      />
                    </label>
                    <label className="ps-form-span">
                      Podpis na mapie
                      <input
                        required
                        maxLength={3}
                        placeholder="1–3 znaki, np. M"
                        value={markerDraft.label}
                        onChange={(e) =>
                          setMarkerDraft((d) => ({
                            ...d,
                            label: e.target.value,
                          }))
                        }
                      />
                    </label>
                  </div>
                  <div className="ps-form-actions">
                    <button type="submit" className="ps-btn ps-btn-primary">
                      Dodaj postać
                    </button>
                  </div>
                </form>
              </GmWorkspace>
            ) : isGM && gmPanel === 'journal' ? (
              <GmWorkspace
                title={GM_WORKSPACE_TITLES.journal}
                onClose={() => setGmPanel(null)}
              >
                <div className="ps-workspace-grid">
                  <div className="ps-workspace-main">
                    <label>
                      Filtr{' '}
                      <select
                        value={logFilter}
                        onChange={(e) => setLogFilter(e.target.value)}
                      >
                        <option value="">Wszystko</option>
                        <option>Scena</option>
                        <option>Kości</option>
                        <option>Notatki</option>
                      </select>
                    </label>
                    <form className="note-form" onSubmit={onNote}>
                      <label>
                        Wpis do dziennika
                        <textarea
                          rows={5}
                          required
                          maxLength={2000}
                          value={noteDraft.message}
                          onChange={(e) =>
                            setNoteDraft((d) => ({
                              ...d,
                              message: e.target.value,
                            }))
                          }
                        />
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={noteDraft.private}
                          onChange={(e) =>
                            setNoteDraft((d) => ({
                              ...d,
                              private: e.target.checked,
                            }))
                          }
                        />{' '}
                        Tylko dla prowadzącego
                      </label>
                      <button type="submit">Dodaj wpis</button>
                    </form>
                  </div>
                  <div className="log journal ps-workspace-side" aria-live="polite">
                    {visibleEntries.length ? (
                      visibleEntries.map((entry, index) => (
                        <article key={index}>
                          <small>
                            {[
                              entry.time,
                              entry.category,
                              entry.author,
                              entry.private ? 'prywatny' : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </small>
                          <div>{entry.message}</div>
                        </article>
                      ))
                    ) : (
                      'Brak wpisów w tym widoku.'
                    )}
                  </div>
                </div>
              </GmWorkspace>
            ) : isGM && gmPanel === 'feedback' ? (
              <GmWorkspace
                title={GM_WORKSPACE_TITLES.feedback}
                onClose={() => setGmPanel(null)}
              >
                <div className="ps-notebook">
                  <p className="ps-feedback-lead">
                    Zeszyt mistrza gry: lore, bestiariusz, luźne notatki i
                    feedback do aktualizacji gry. Zapis na serwerze — Piotr
                    czyta to przy rozwoju Pas Snów.
                  </p>
                  <div className="ps-notebook-grid">
                    <div className="ps-notebook-editor">
                      <form
                        className="note-form"
                        onSubmit={(e) => void submitDevNote(e)}
                      >
                        <div className="ps-notebook-meta">
                          <label>
                            Rodzaj
                            <select
                              value={devNoteKind}
                              onChange={(e) =>
                                setDevNoteKind(e.target.value as NoteKind)
                              }
                            >
                              {NOTE_KINDS.map((k) => (
                                <option key={k} value={k}>
                                  {NOTE_KIND_LABELS[k]}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="ps-notebook-title">
                            Tytuł
                            <input
                              value={devNoteTitle}
                              maxLength={120}
                              placeholder="Np. Most przy młynie / Wilk mgły"
                              onChange={(e) => setDevNoteTitle(e.target.value)}
                            />
                          </label>
                        </div>
                        <label>
                          Treść
                          <textarea
                            className="ps-notebook-body"
                            rows={14}
                            required
                            maxLength={20000}
                            value={devNoteDraft}
                            onChange={(e) => setDevNoteDraft(e.target.value)}
                            placeholder="Pisz jak w zeszycie: opis lokacji, bestię, zasadę, albo feedback UI…"
                          />
                        </label>
                        <div className="ps-notebook-actions">
                          <button type="submit" disabled={devNotesBusy}>
                            {devNoteEditId ? 'Zapisz zmiany' : 'Dodaj wpis'}
                          </button>
                          {devNoteEditId ? (
                            <button
                              type="button"
                              disabled={devNotesBusy}
                              onClick={clearDevNoteEditor}
                            >
                              Anuluj edycję
                            </button>
                          ) : null}
                        </div>
                        {devNoteMsg ? (
                          <p className="ps-feedback-msg">{devNoteMsg}</p>
                        ) : null}
                      </form>
                    </div>
                    <aside className="ps-notebook-list" aria-label="Wpisy zeszytu">
                      <label className="ps-notebook-filter">
                        Filtr
                        <select
                          value={devNoteFilter}
                          onChange={(e) =>
                            setDevNoteFilter(
                              (e.target.value || '') as NoteKind | '',
                            )
                          }
                        >
                          <option value="">Wszystko</option>
                          {NOTE_KINDS.map((k) => (
                            <option key={k} value={k}>
                              {NOTE_KIND_LABELS[k]}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="log journal" aria-live="polite">
                        {devNotesBusy && !devNotes.length
                          ? 'Ładowanie…'
                          : null}
                        {filteredDevNotes.length ? (
                          filteredDevNotes.map((note) => (
                            <article
                              key={note.id}
                              className={
                                'ps-dev-note' +
                                (note.done ? ' is-done' : '') +
                                (devNoteEditId === note.id ? ' is-editing' : '')
                              }
                            >
                              <small>
                                {[
                                  NOTE_KIND_LABELS[note.kind],
                                  note.title || 'Bez tytułu',
                                  note.author,
                                  new Date(note.createdAt).toLocaleString(
                                    'pl-PL',
                                  ),
                                  note.done ? 'zrobione' : 'otwarte',
                                ].join(' · ')}
                              </small>
                              <div className="ps-dev-note-preview">
                                {note.body.slice(0, 280)}
                                {note.body.length > 280 ? '…' : ''}
                              </div>
                              <div className="ps-dev-note-actions">
                                <button
                                  type="button"
                                  className="ps-dev-note-toggle"
                                  disabled={devNotesBusy}
                                  onClick={() => startEditDevNote(note)}
                                >
                                  Edytuj
                                </button>
                                <button
                                  type="button"
                                  className="ps-dev-note-toggle"
                                  disabled={devNotesBusy}
                                  onClick={() => void toggleDevNoteDone(note)}
                                >
                                  {note.done
                                    ? 'Otwórz ponownie'
                                    : 'Oznacz jako zrobione'}
                                </button>
                              </div>
                            </article>
                          ))
                        ) : !devNotesBusy ? (
                          'Brak wpisów — napisz pierwszy w edytorze obok.'
                        ) : null}
                      </div>
                    </aside>
                  </div>
                </div>
              </GmWorkspace>
            ) : onPlayTable ? (
              <>
              <details className="ps-command-fold">
              <summary>Szybkie akcje MG</summary>
              <div className="ps-table-cmd" aria-label="Dowodzenie przy stole">
                <div className="ps-table-cmd-group" role="group" aria-label="Ruch graczy">
                  <span className="ps-table-cmd-label">Ruch</span>
                  {players
                    .filter((key) =>
                      (scenes[liveScene]?.cast ?? players).includes(key),
                    )
                    .map((key) => {
                      const on = movePermit.includes(key)
                      return (
                        <button
                          key={key}
                          type="button"
                          className={
                            'ps-table-cmd-btn' + (on ? ' is-on' : '')
                          }
                          aria-pressed={on}
                          onClick={() => toggleMovePermit(key)}
                        >
                          {on ? 'Zablokuj ' : 'Pozwól '}
                          {names[key]}
                        </button>
                      )
                    })}
                  {moveBlocked.length <
                  players.filter((key) =>
                    (scenes[liveScene]?.cast ?? players).includes(key),
                  ).length ? (
                    <button
                      type="button"
                      className="ps-table-cmd-btn"
                      onClick={() =>
                        setMoveBlocked(
                          players.filter((key) =>
                            (scenes[liveScene]?.cast ?? players).includes(key),
                          ),
                        )
                      }
                    >
                      Zablokuj wszystkich
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="ps-table-cmd-btn"
                      onClick={() => setMoveBlocked([])}
                    >
                      Odblokuj wszystkich
                    </button>
                  )}
                </div>
                <div className="ps-table-cmd-group" role="group" aria-label="Mgła">
                  <span className="ps-table-cmd-label">Mgła</span>
                  <button
                    type="button"
                    className={
                      'ps-table-cmd-btn' +
                      (tool === 'fog-reveal' ? ' is-on' : '')
                    }
                    aria-pressed={tool === 'fog-reveal'}
                    onClick={() => pickMapTool('fog-reveal')}
                  >
                    Odsłoń
                  </button>
                  <button
                    type="button"
                    className={
                      'ps-table-cmd-btn' + (tool === 'fog-hide' ? ' is-on' : '')
                    }
                    aria-pressed={tool === 'fog-hide'}
                    onClick={() => pickMapTool('fog-hide')}
                  >
                    Zasłoń
                  </button>
                  <button
                    type="button"
                    className="ps-table-cmd-btn"
                    onClick={() => fogSetAll(true)}
                  >
                    Odsłoń wszystko
                  </button>
                  <button
                    type="button"
                    className="ps-table-cmd-btn"
                    onClick={() => fogSetAll(false)}
                  >
                    Zakryj wszystko
                  </button>
                </div>
                <label className="ps-table-cmd-group ps-table-cmd-mood">
                  <span className="ps-table-cmd-label">Klimat</span>
                  <select
                    value={scene.mapMood ?? DEFAULT_MAP_MOOD}
                    onChange={(e) =>
                      updateScene(liveScene, (s) => ({
                        ...s,
                        mapMood: e.target.value as MapMood,
                      }))
                    }
                  >
                    {MAP_MOODS.map((mood) => (
                      <option key={mood.id} value={mood.id}>
                        {mood.label}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="ps-table-cmd-group" role="group" aria-label="Akcje">
                  <span className="ps-table-cmd-label">Akcje</span>
                  <button
                    type="button"
                    className="ps-table-cmd-btn"
                    onClick={() => {
                      setEditingScene(liveScene)
                      setGmPanel('map')
                      setMapLayer('terrain')
                      pickMapTool('ground')
                    }}
                  >
                    Edytuj mapę
                  </button>
                  <button
                    type="button"
                    className="ps-table-cmd-btn"
                    onClick={() => setGmPanel('scenes')}
                  >
                    Sceny
                  </button>
                  <button
                    type="button"
                    className="ps-table-cmd-btn"
                    onClick={() => setGmPanel('rolls')}
                  >
                    Rzuty
                  </button>
                </div>
              </div>
              </details>
              <MobileDeck
                className="ps-float-stage"
                pages={GM_TABLE_DECK_PAGES}
                active={gmTableDeck.active}
                onActive={gmTableDeck.setActive}
              >
                <div data-deck-page="map" className="ps-deck-page">
                <FloatingPanel
                  id="map"
                  title={`${scene.info.town} · ${scene.info.sceneTitle}`}
                  rect={panelLayout.map}
                  zIndex={panelZ('map')}
                  locked={panelsLocked}
                  onFocus={() => setPanelFocus('map')}
                  onChange={(rect) => setPanelRect('map', rect)}
                >
                  <BoardViewport
                    className="ps-board-host ps-board-host--float"
                    scale={mapScale}
                    onScale={setMapScale}
                  >
                    <MapBoard
                      cells={mapCells}
                      mood={scene.mapMood ?? DEFAULT_MAP_MOOD}
                      frame={mapMotion.frame}
                      playing={mapMotion.playing}
                      grid={mapGrid}
                    >
                      {boardCells}
                    </MapBoard>
                  </BoardViewport>
                  {scene.info.description ? (
                    <SceneDescription
                      text={scene.info.description}
                      className="ps-gm-table-desc"
                      empty=""
                    />
                  ) : null}
                  <MapAtmosphere
                    mood={scene.mapMood ?? DEFAULT_MAP_MOOD}
                    canEdit
                    onMood={(mapMood) =>
                      updateScene(liveScene, (s) => ({ ...s, mapMood }))
                    }
                    playing={mapMotion.playing}
                    onToggle={mapMotion.toggle}
                    grid={mapGrid}
                    onGrid={() => setMapGrid((on) => !on)}
                  />
                  {legend ? <div className="legend">{legend}</div> : null}
                </FloatingPanel>
                </div>

                <div className="ps-table-side">
                <div data-deck-page="tools" className="ps-deck-page ps-deck-stack">
                <FloatingPanel
                  id="tools"
                  title="Dowodzenie"
                  rect={panelLayout.tools}
                  zIndex={panelZ('tools')}
                  locked={panelsLocked}
                  onFocus={() => setPanelFocus('tools')}
                  onChange={(rect) => setPanelRect('tools', rect)}
                >
                  <div className="ps-gm-live-tools" aria-label="Dowodzenie">
                    <div
                      className="ps-live-group"
                      role="group"
                      aria-label="Ruch graczy"
                    >
                      <span className="ps-hero-kicker">Ruch</span>
                      {players
                        .filter((key) =>
                          (scenes[liveScene]?.cast ?? players).includes(key),
                        )
                        .map((key) => {
                          const on = movePermit.includes(key)
                          return (
                            <button
                              key={key}
                              type="button"
                              className={
                                'ps-permit-chip' + (on ? ' is-on' : '')
                              }
                              aria-pressed={on}
                              onClick={() => toggleMovePermit(key)}
                            >
                              {on ? 'Zablokuj ' : 'Pozwól '}
                              {names[key]}
                            </button>
                          )
                        })}
                    </div>
                    <div className="ps-live-group" role="group" aria-label="Mgła">
                      <span className="ps-hero-kicker">Mgła</span>
                      <button
                        type="button"
                        className={
                          'ps-permit-chip' +
                          (tool === 'fog-reveal' ? ' is-on' : '')
                        }
                        aria-pressed={tool === 'fog-reveal'}
                        onClick={() => pickMapTool('fog-reveal')}
                      >
                        Odsłoń
                      </button>
                      <button
                        type="button"
                        className={
                          'ps-permit-chip' +
                          (tool === 'fog-hide' ? ' is-on' : '')
                        }
                        aria-pressed={tool === 'fog-hide'}
                        onClick={() => pickMapTool('fog-hide')}
                      >
                        Zasłoń
                      </button>
                      <button
                        type="button"
                        className="ps-permit-chip"
                        onClick={() => fogSetAll(true)}
                      >
                        Odsłoń wszystko
                      </button>
                      <button
                        type="button"
                        className="ps-permit-chip"
                        onClick={() => fogSetAll(false)}
                      >
                        Zakryj wszystko
                      </button>
                    </div>
                    <div className="ps-live-group" role="group" aria-label="Akcje">
                      <span className="ps-hero-kicker">Akcje</span>
                      <button
                        type="button"
                        className="ps-permit-chip"
                        onClick={() => {
                          setEditingScene(liveScene)
                          setGmPanel('map')
                          setMapLayer('terrain')
                          pickMapTool('ground')
                        }}
                      >
                        Edytuj mapę
                      </button>
                    </div>
                  </div>
                </FloatingPanel>

                <FloatingPanel
                  id="tokens"
                  title="Na planszy"
                  rect={panelLayout.tokens}
                  zIndex={panelZ('tokens')}
                  locked={panelsLocked}
                  onFocus={() => setPanelFocus('tokens')}
                  onChange={(rect) => setPanelRect('tokens', rect)}
                >
                  <div className="ps-table-tokens" role="tablist" aria-label="Na planszy">
                    <div className="ps-table-token-row">
                      {tableTokens.length ? (
                        tableTokens.map((key) => (
                          <button
                            key={key}
                            type="button"
                            role="tab"
                            aria-selected={focus === key}
                            className={
                              'ps-permit-chip' +
                              (focus === key ? ' is-on' : '')
                            }
                            onClick={() => {
                              setFocusToken(key)
                              setSelected(key)
                              pickMapTool('move')
                            }}
                          >
                            {(labels[key] || '?') + ' · ' + names[key]}
                          </button>
                        ))
                      ) : (
                        <span className="ps-muted-note">Brak postaci</span>
                      )}
                    </div>
                  </div>
                </FloatingPanel>
                </div>

                <div data-deck-page="notes" className="ps-deck-page">
                <FloatingPanel
                  id="notes"
                  title="Notatki stołu"
                  rect={panelLayout.notes}
                  zIndex={panelZ('notes')}
                  locked={panelsLocked}
                  onFocus={() => setPanelFocus('notes')}
                  onChange={(rect) => setPanelRect('notes', rect)}
                >
                  <PartyNotesPanel />
                </FloatingPanel>
                </div>

                <div data-deck-page="card" className="ps-deck-page">
                <FloatingPanel
                  id="card"
                  title={
                    focusKind === 'player'
                      ? 'Karta gracza'
                      : focusKind === 'monster'
                        ? 'Karta potwora'
                        : focusKind === 'npc'
                          ? 'NPC'
                          : focusKind === 'object'
                            ? 'Przedmiot'
                            : 'Karta'
                  }
                  rect={panelLayout.card}
                  zIndex={panelZ('card')}
                  locked={panelsLocked}
                  onFocus={() => setPanelFocus('card')}
                  onChange={(rect) => setPanelRect('card', rect)}
                  extraHeader={
                    focus ? (
                      <button
                        type="button"
                        className="ps-float-title-action"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => openHeroEditor(focus)}
                      >
                        Edytuj
                      </button>
                    ) : null
                  }
                >
                  <div className="ps-table-card">
                    {focus ? (
                      <>
                        <header className="ps-table-card-head">
                          <span
                            className="ps-table-card-mark"
                            aria-hidden
                          >
                            {(() => {
                              const root = focus.includes('~')
                                ? focus.slice(0, focus.indexOf('~'))
                                : focus
                              const hero = sheetHeroes.find(
                                (h) => heroTokenKey(h) === root,
                              )
                              const src = resolveHeroPortraitSrc({
                                avatarId: hero?.avatarId,
                                tokenKey: root,
                              })
                              return src ? (
                                <img className="ps-token-art" src={src} alt="" />
                              ) : (
                                labels[focus] || '?'
                              )
                            })()}
                          </span>
                          <div className="ps-table-card-who">
                            <strong className="ps-hero-name">
                              {names[focus]}
                            </strong>
                            <small className="ps-muted-note">
                              {focusKind === 'player'
                                ? 'Gracz'
                                : focusKind === 'monster'
                                  ? 'Potwór'
                                  : focusKind === 'npc'
                                    ? 'NPC'
                                    : focusKind === 'object'
                                      ? 'Przedmiot'
                                      : 'Postać'}
                            </small>
                          </div>
                          <button
                            type="button"
                            className="ps-table-card-edit"
                            onClick={() => openHeroEditor(focus)}
                          >
                            Edytuj kartę
                          </button>
                        </header>

                        {focusHeroStats ? (
                          <>
                            <ul className="ps-table-stats ps-table-stats-grid">
                              <li>
                                <span>Siła</span>
                                <strong>
                                  {focusHeroStats.attributes.sila}
                                </strong>
                              </li>
                              <li>
                                <span>Zręczność</span>
                                <strong>
                                  {focusHeroStats.attributes.zrecznosc}
                                </strong>
                              </li>
                              <li>
                                <span>Inteligencja</span>
                                <strong>
                                  {focusHeroStats.attributes.inteligencja}
                                </strong>
                              </li>
                              <li>
                                <span>Charyzma</span>
                                <strong>
                                  {focusHeroStats.attributes.charyzma}
                                </strong>
                              </li>
                            </ul>
                            <span className="ps-hero-kicker">
                              Umiejętności
                            </span>
                            <ul className="ps-table-inv">
                              {Object.keys(focusHeroStats.skills).length ? (
                                Object.entries(focusHeroStats.skills).map(
                                  ([name, rank]) => (
                                    <li key={name}>
                                      {name}: {SKILL_LABELS[rank]} ({rank})
                                    </li>
                                  ),
                                )
                              ) : (
                                <li className="is-empty">Brak</li>
                              )}
                            </ul>
                          </>
                        ) : focusKind === 'player' ||
                          focusKind === 'npc' ||
                          focusKind === 'monster' ? (
                          <p className="ps-muted-note">
                            Brak pełnej karty — kliknij Edytuj, żeby ją
                            uzupełnić w Bohaterowie.
                          </p>
                        ) : (
                          <p className="ps-muted-note">
                            Podgląd na stole. Edycja w Edycja / Postać.
                          </p>
                        )}

                        <span className="ps-hero-kicker">Ekwipunek</span>
                        <ul className="ps-table-inv">
                          {focusInv.length ? (
                            focusInv.map((item) => (
                              <li key={item}>{item}</li>
                            ))
                          ) : (
                            <li className="is-empty">Pusto</li>
                          )}
                        </ul>
                      </>
                    ) : (
                      <p className="ps-muted-note">
                        Kliknij postać na mapie albo na liście „Na planszy”.
                      </p>
                    )}
                  </div>
                </FloatingPanel>
                </div>

                <div data-deck-page="roll" className="ps-deck-page">
                <FloatingPanel
                  id="roll"
                  title={active ? 'Tura: ' + names[active] : 'Zleć rzut'}
                  rect={panelLayout.roll}
                  zIndex={panelZ('roll')}
                  locked={panelsLocked}
                  onFocus={() => setPanelFocus('roll')}
                  onChange={(rect) => setPanelRect('roll', rect)}
                >
                  <div className="ps-table-roll">
                    <h2>{request?.title ?? scene.info.rollTitle}</h2>
                    <p className="ps-muted-note">{recipeLabel(activeRecipe)}</p>
                    <fieldset className="recipients ps-table-recipients">
                      <legend>Kolejka</legend>
                      {players.map((key) => {
                        const position = order.indexOf(key)
                        return (
                          <label key={key}>
                            <input
                              type="checkbox"
                              checked={order.includes(key)}
                              disabled={Boolean(request)}
                              onChange={(e) => {
                                setOrder((prev) =>
                                  e.target.checked
                                    ? [...prev, key]
                                    : prev.filter((item) => item !== key),
                                )
                              }}
                            />
                            {(position < 0 ? '' : position + 1 + '. ') +
                              names[key]}
                          </label>
                        )
                      })}
                    </fieldset>
                    <button
                      type="button"
                      className="ps-btn ps-btn-primary"
                      disabled={
                        rolling ||
                        editingScene !== liveScene ||
                        Boolean(active) ||
                        !order.length ||
                        (recipe.kind === 'classic' &&
                          !recipe.specs.some((s) => s.count > 0))
                      }
                      onClick={onRollClick}
                    >
                      {active ? 'Rzut w toku' : 'Zleć rzut'}
                    </button>
                    <button
                      type="button"
                      className="ps-table-roll-more"
                      onClick={() => setGmPanel('rolls')}
                    >
                      Pełne kości…
                    </button>
                    {result ? (
                      <p className="result" aria-live="polite">
                        {result}
                      </p>
                    ) : null}
                  </div>
                </FloatingPanel>
                </div>
                </div>
              </MobileDeck>
              </>
            ) : null}
          </section>
          ) : (
            <MobileDeck
              className={'ps-player-deck side-' + sidePage}
              pages={PLAYER_DECK_PAGES}
              active={playerDeck.active}
              onActive={playerDeck.setActive}
            >
              <section
                data-deck-page="map"
                className="ps-stage ps-stage-player ps-deck-page"
                aria-label="Plansza"
              >
                <BoardViewport
                  className="ps-board-host"
                  scale={mapScale}
                  onScale={setMapScale}
                >
                  <MapBoard
                    cells={mapCells}
                    mood={scene.mapMood ?? DEFAULT_MAP_MOOD}
                    frame={mapMotion.frame}
                    playing={mapMotion.playing}
                    grid={mapGrid}
                  >
                    {boardCells}
                  </MapBoard>
                </BoardViewport>
                <details className="ps-map-atmosphere-fold">
                  <summary>Atmosfera i pogoda</summary>
                  <MapAtmosphere
                    mood={scene.mapMood ?? DEFAULT_MAP_MOOD}
                    canEdit={false}
                    playing={mapMotion.playing}
                    onToggle={mapMotion.toggle}
                    grid={mapGrid}
                  />
                </details>
                {scene.info.description ? (
                  <SceneDescription
                    text={scene.info.description}
                    className="ps-scene-flavor"
                    empty=""
                  />
                ) : null}
              </section>
              <aside
                data-deck-page="hero"
                className="ps-player-profile ps-deck-page"
                aria-label="Karta postaci"
              >
                <div className="ps-sheet-head">
                  <div className="ps-avatar-frame ps-avatar-frame-compact">
                    <img
                      className="ps-avatar-img"
                      src={
                        resolveHeroPortraitSrc({
                          avatarId: playerHeroStats?.avatarId,
                          localSrc: avatars[playerKey],
                          tokenKey: playerKey,
                        }) ||
                        resolveAvatarSrc(
                          avatars,
                          playerKey,
                          playerHeroStats?.name ||
                            names[playerKey] ||
                            labels[playerKey] ||
                            'G',
                        )
                      }
                      alt=""
                    />
                    <span className="ps-avatar-mark" aria-hidden>
                      {(playerHeroStats?.tokenKey ||
                        labels[playerKey] ||
                        '?')[0]?.toUpperCase() || '?'}
                    </span>
                  </div>
                  <div className="ps-sheet-head-text">
                    <span className="ps-hero-kicker">Karta postaci</span>
                    {playerHeroStats ? (
                      <strong className="ps-hero-name">
                        {playerHeroStats.name}
                      </strong>
                    ) : (
                      <>
                        <select
                          className="ps-hero-select"
                          value={playerKey}
                          disabled={rolling}
                          aria-label="Grasz jako"
                          onChange={(e) => setPlayerKey(e.target.value)}
                        >
                          {players.map((key) => (
                            <option key={key} value={key}>
                              {names[key]}
                            </option>
                          ))}
                        </select>
                        <strong className="ps-hero-name">
                          {names[playerKey]}
                        </strong>
                      </>
                    )}
                    <button
                      type="button"
                      className="ps-avatar-change"
                      onClick={() => avatarFileRef.current?.click()}
                    >
                      {hasCustomAvatar ? 'Zmień portret' : 'Wgraj portret'}
                    </button>
                    <input
                      ref={avatarFileRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        void onAvatarFile(e.target.files?.[0] ?? null)
                        e.target.value = ''
                      }}
                    />
                    {avatarMsg ? (
                      <small className="ps-avatar-msg">{avatarMsg}</small>
                    ) : null}
                  </div>
                </div>

                <div className="ps-hero-card ps-hero-sheet">
                  {playerHeroStats && playerComputed && playerCharsBundle ? (
                    <>
                      <div className="ps-sheet-meta">
                        <div>
                          <span className="ps-hero-kicker">HP</span>
                          <strong>
                            {playerHeroStats.hp ?? '—'} /{' '}
                            {playerHeroStats.hpMax ?? '—'}
                          </strong>
                        </div>
                        <div>
                          <span className="ps-hero-kicker">Rasa</span>
                          <strong>{playerCharsBundle.race}</strong>
                        </div>
                        <div className="ps-sheet-meta-span">
                          <span className="ps-hero-kicker">Klasy</span>
                          <strong>
                            {playerCharsBundle.classNames.length
                              ? playerCharsBundle.classNames.join(', ')
                              : '—'}
                          </strong>
                        </div>
                      </div>

                      <div className="ps-hero-inv">
                        <span className="ps-hero-kicker">Atrybuty</span>
                        <ul className="ps-sheet-attrs">
                          <li>
                            Siła:{' '}
                            <strong>{playerComputed.attributes.sila}</strong>
                          </li>
                          <li>
                            Zręczność:{' '}
                            <strong>
                              {playerComputed.attributes.zrecznosc}
                            </strong>
                          </li>
                          <li>
                            Inteligencja:{' '}
                            <strong>
                              {playerComputed.attributes.inteligencja}
                            </strong>
                          </li>
                          <li>
                            Charyzma:{' '}
                            <strong>
                              {playerComputed.attributes.charyzma}
                            </strong>
                          </li>
                        </ul>
                      </div>

                      <div className="ps-hero-inv">
                        <span className="ps-hero-kicker">Umiejętności</span>
                        <ul>
                          {Object.keys(playerComputed.skills).length ? (
                            Object.entries(playerComputed.skills).map(
                              ([name, rank]) => (
                                <li key={name}>
                                  {name}: {SKILL_LABELS[rank]} ({rank})
                                </li>
                              ),
                            )
                          ) : (
                            <li className="is-empty">Brak</li>
                          )}
                        </ul>
                      </div>

                      <div className="ps-hero-inv">
                        <span className="ps-hero-kicker">Ekwipunek</span>
                        <ul>
                          {invItems.length ? (
                            invItems.map((item) => <li key={item}>{item}</li>)
                          ) : (
                            <li className="is-empty">Pusto</li>
                          )}
                        </ul>
                      </div>

                    </>
                  ) : (
                    <p className="is-empty">
                      Brak karty postaci przypisanej do konta. MG wiąże nick z
                      bohaterem w Bohaterowie.
                    </p>
                  )}
                </div>
              </aside>

              <aside
                data-deck-page="notes"
                className="ps-player-journal ps-deck-page"
                aria-label="Notatki"
              >
                <PartyNotesPanel compact />
              </aside>

              <aside
                data-deck-page="log"
                className="ps-player-journal ps-deck-page"
                aria-label="Dziennik"
              >
                <span className="ps-hero-kicker">Dziennik</span>
                <div className="log journal" aria-live="polite">
                  {visibleEntries.length ? (
                    visibleEntries.slice(0, 12).map((entry, index) => (
                      <article key={index}>
                        <small>
                          {[entry.time, entry.category, entry.author]
                            .filter(Boolean)
                            .join(' · ')}
                        </small>
                        <div>{entry.message}</div>
                      </article>
                    ))
                  ) : (
                    <p className="is-empty">Brak wpisów</p>
                  )}
                </div>
              </aside>
            </MobileDeck>
          )}

          {!isGM && request ? (
            <div className="ps-roll-modal-root" role="presentation">
              <div className="ps-roll-modal-scrim" aria-hidden />
              <div
                className={
                  'ps-roll-modal' + (myTurn ? ' is-my-turn' : '')
                }
                role="dialog"
                aria-modal="true"
                aria-label={request.title}
              >
                <span className="ps-roll-modal-kicker">
                  {myTurn ? 'Twoja tura' : 'Rzut przy stole'}
                </span>
                <h2>{request.title}</h2>
                <p className="turn-order" aria-live="polite">
                  {request.queue.map((key) => names[key]).join(' → ')}
                </p>
                <div
                  className={'dice' + (rolling ? ' rolling' : '')}
                  aria-label="Kości do rzutu"
                >
                  <span>{recipeLabel(activeRecipe)}</span>
                </div>
                <button
                  type="button"
                  disabled={rolling || !myTurn}
                  onClick={onRollClick}
                >
                  {myTurn ? 'Rzuć kości' : 'Czekaj na swoją kolej'}
                </button>
                {result ? (
                  <p className="result" aria-live="polite">
                    {result}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {!isGM && invToast?.length ? (
            <div className="ps-roll-modal-root" role="presentation">
              <div
                className="ps-roll-modal-scrim"
                aria-hidden
                onClick={() => setInvToast(null)}
              />
              <div
                className="ps-roll-modal is-my-turn"
                role="dialog"
                aria-modal="true"
                aria-label="Nowy ekwipunek"
              >
                <span className="ps-roll-modal-kicker">Ekwipunek</span>
                <h2>Zdobywasz przedmiot</h2>
                <ul className="ps-inv-toast-list">
                  {invToast.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <button type="button" onClick={() => setInvToast(null)}>
                  OK
                </button>
              </div>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  )
}
