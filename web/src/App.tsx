import { useCallback, useEffect, useRef, useState } from 'react'
import './App.css'
import {
  framesFor,
  seatCharFor,
  type SeatPose,
} from './seatPortraits'
import {
  V2_PLACEHOLDER_ROLES,
  type ArtVariantId,
  type NestStyleId,
  SCENE,
  migrateNestStyleId,
  nestAspectParts,
  nestRimForArt,
  publicAvatarForArt,
  roleCardArt,
  sceneBackgroundForArt,
} from './sceneAssets'

/**
 * Szary mono PNG → wash z --v2-tint-color.
 * Public seats lock to roost cream via .seat-avatar-tint (palette chrome only).
 */
function V2TintedAsset({
  src,
  className,
  imgClassName,
  width,
  height,
}: {
  src: string
  className?: string
  imgClassName?: string
  width?: number
  height?: number
}) {
  return (
    <span
      className={['v2-tinted', className].filter(Boolean).join(' ')}
      style={{ ['--v2-tint-mask' as string]: `url("${src}")` }}
    >
      <img
        className={imgClassName}
        src={src}
        width={width}
        height={height}
        alt=""
        draggable={false}
        aria-hidden
      />
      <span className="v2-tinted-wash" aria-hidden />
    </span>
  )
}
import './councilScene.css'
import './lobbyTavern.css'
import { SceneCanvas } from './site/SceneCanvas'
import { SiteChrome } from './site/SiteChrome'
import { CouncilBird, EmptySeatMark, TavernRoom, TavernTable } from './site/TavernArt'
import { AssassinFinale, type AssassinFinalePhase } from './AssassinFinale'
import {
  assassinStorageKey,
  endedViaAssassinPath,
  parseAssassinLogTarget,
  type AssassinFinaleStored,
} from './assassinFinaleLogic'

type WsStatus = 'connecting' | 'connected' | 'closed' | 'error'
type Player = { id: string; name: string }
type VisionRow = { id?: string; name: string; appearsAs: string }

/**
 * Etykiety wizji prywatnej — NIE konkretna rola.
 * evil = tylko strona; merlin_or_morgana = para bez rozróżnienia.
 */
const VISION_HINT: Record<string, string> = {
  evil: 'ciemna strona',
  merlin_or_morgana: 'Puchacz lub Sroka (nie wiesz, kto jest kim)',
}

/** Ptasi skin Avalon — nazwa w grze + kim jest w zasadach. */
const ROLE_META: Record<
  string,
  { bird: string; avalon: string; team: 'good' | 'evil'; blurb: string }
> = {
  merlin: {
    bird: 'Puchacz',
    avalon: 'Merlin',
    team: 'good',
    blurb: 'Widzi cienie (evil), oprócz Kani (Mordred).',
  },
  percival: {
    bird: 'Sokół',
    avalon: 'Percival',
    team: 'good',
    blurb: 'Widzi Puchacza i Srokę — nie wie, kto jest kim.',
  },
  servant: {
    bird: 'Wróbel',
    avalon: 'Sługa',
    team: 'good',
    blurb: 'Brak wizji — ufaj stadu.',
  },
  dove: {
    bird: 'Gołąb',
    avalon: 'Sługa',
    team: 'good',
    blurb: 'Brak wizji — ufaj stadu (jak Wróbel).',
  },
  tit: {
    bird: 'Sikorka',
    avalon: 'Sługa',
    team: 'good',
    blurb: 'Brak wizji — ufaj stadu (jak Wróbel).',
  },
  swallow: {
    bird: 'Jaskółka',
    avalon: 'Sługa',
    team: 'good',
    blurb: 'Brak wizji — ufaj stadu (jak Wróbel).',
  },
  assassin: {
    bird: 'Kruk',
    avalon: 'Assassin',
    team: 'evil',
    blurb: 'Widzi złą zgraję (bez Dudka). Na końcu strzela do Puchacza.',
  },
  morgana: {
    bird: 'Sroka',
    avalon: 'Morgana',
    team: 'evil',
    blurb: 'Dla Sokoła wygląda jak Puchacz. Widzi złą zgraję (bez Dudka).',
  },
  mordred: {
    bird: 'Kania',
    avalon: 'Mordred',
    team: 'evil',
    blurb: 'Niewidoczna dla Puchacza. Widzi złą zgraję (bez Dudka).',
  },
  oberon: {
    bird: 'Dudek',
    avalon: 'Oberon',
    team: 'evil',
    blurb: 'Samotnik — nie widzi nikogo i zgraja go nie widzi.',
  },
  minion: {
    bird: 'Kawka',
    avalon: 'Sługus',
    team: 'evil',
    blurb: 'Widzi złą zgraję (bez Dudka).',
  },
}

const ROLE_LABEL: Record<string, string> = Object.fromEntries(
  Object.entries(ROLE_META).map(([id, m]) => [id, m.bird]),
)

const ROLE_VISION_BLURB: Record<string, string> = Object.fromEntries(
  Object.entries(ROLE_META).map(([id, m]) => [id, m.blurb]),
)

const GOOD_ROLES = [
  'merlin',
  'percival',
  'servant',
  'dove',
  'tit',
  'swallow',
] as const
const EVIL_ROLES = [
  'assassin',
  'morgana',
  'mordred',
  'oberon',
  'minion',
] as const

function roleLabel(role: string): string {
  const m = ROLE_META[role]
  return m ? m.bird : (ROLE_LABEL[role] ?? role)
}

function roleAvalon(role: string): string {
  return ROLE_META[role]?.avalon ?? role
}

function visionHint(appearsAs: string): string {
  return VISION_HINT[appearsAs] ?? appearsAs
}

function teamSideLabel(team?: string): string {
  return team === 'evil' ? 'CIEMNA STRONA' : 'JASNA STRONA'
}

/** Krótki opis wiedzy z roli + vision z serwera (tylko prywatne dane). */
function roleKnowledgeLine(you: {
  role?: string
  team?: string
  vision?: VisionRow[]
}): string {
  if (!you.role) return 'rola jeszcze nieznana'
  const vision = you.vision ?? []
  const names = vision.map((v) => v.name)
  switch (you.role) {
    case 'merlin':
      return names.length
        ? `widzisz jako ciemną stronę: ${names.join(', ')} (Kania jest ukryta)`
        : 'nie widzisz nikogo z ciemnej strony przy stole'
    case 'percival':
      return names.length
        ? `widzisz ${names.join(' i ')} — to Puchacz lub Sroka, bez rozróżnienia`
        : 'nie widzisz Puchacza ani Sroki przy stole'
    case 'assassin':
    case 'morgana':
    case 'mordred':
    case 'minion':
      return names.length
        ? `widzisz sojuszników ciemnej strony: ${names.join(', ')} (bez Dudka)`
        : 'nie widzisz innych z ciemnej strony (lub jest tylko Dudek)'
    case 'oberon':
      return 'nie znasz tożsamości pozostałych; zgraja też ciebie nie widzi'
    case 'servant':
    case 'dove':
    case 'tit':
    case 'swallow':
    default:
      return 'nie znasz tożsamości pozostałych graczy'
  }
}

function phaseInstruction(opts: {
  gameStarted: boolean
  phase?: string
  need: number
  amLeader: boolean
  leaderName?: string
  showPropose: boolean
  inTeamVote: boolean
  inMission: boolean
  inAssassin: boolean
}): string {
  if (!opts.gameStarted) return 'Czekaj na start stołu'
  if (opts.showPropose) {
    return opts.amLeader
      ? `Wybierz ${opts.need} ${opts.need === 1 ? 'ptaka' : 'ptaki'}`
      : `Lider wybiera ${opts.need} ${opts.need === 1 ? 'ptaka' : 'ptaki'}`
  }
  if (opts.inTeamVote) return 'Głosuj: puszczać wylot?'
  if (opts.inMission) return 'Wylot w toku — misja'
  if (opts.inAssassin) return 'Kruk szuka Puchacza'
  if (opts.phase === 'ended') return 'Koniec rady'
  if (opts.phase === 'team_propose' && opts.leaderName) {
    return `${opts.leaderName} układa skład`
  }
  return 'Obserwuj stół'
}


/**
 * Notice pod paskiem momentu — JRPG typewriter (litera po literze).
 * prefers-reduced-motion → pełny tekst od razu; nowy tekst resetuje animację.
 */
function TypewriterNotice({
  text,
  onDismiss,
}: {
  text: string
  onDismiss: () => void
}) {
  const [shown, setShown] = useState('')
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    if (reduceMotion) {
      setShown(text)
      return
    }
    setShown('')
    let i = 0
    const id = window.setInterval(() => {
      i += 1
      setShown(text.slice(0, i))
      if (i >= text.length) window.clearInterval(id)
    }, 26)
    return () => window.clearInterval(id)
  }, [text, reduceMotion])

  const typing = shown.length < text.length

  return (
    <div className="moment-notice" role="status" aria-live="polite">
      <p className="moment-notice-text">
        <span>{shown}</span>
        {typing ? (
          <span className="moment-notice-caret" aria-hidden>
            ▌
          </span>
        ) : null}
      </p>
      <button
        type="button"
        className="moment-notice-dismiss"
        onClick={onDismiss}
        aria-label="Zamknij"
      >
        ×
      </button>
    </div>
  )
}

/** Pixel-ptak roli (setup / panel roli) — good=jasny, evil=czerwony. */
function BirdPixel({
  role,
  size = 16,
}: {
  role: string
  size?: number
}) {
  const team = ROLE_META[role]?.team ?? 'good'
  const paths: Record<string, string> = {
    merlin:
      'M2,12h3v1H2zm3-1h2v1H5zm2-1h4v1H7zm4,0h1v3h-1zm-7,3h7v1H6zm1,1h5v1H7z M7,3h1v1H7zm1,1h3v3H8zm3-1h1v1h-1z M9,5h1v1H9z',
    percival:
      'M3,11h8v2H3zm1-2h6v2H4zm2-3h3v3H6zm-1,1h1v1H5zm5,0h1v1h-1z M8,2h3v2H8zm2,2h1v1h-1z',
    servant:
      'M4,12h7v1H4zm1-2h5v2H5zm1-1h3v1H6zm1,4h2v1H7z M7,5h2v3H7zm0-1h2v1H7z',
    dove: 'M3,12h8v1H3zm1-2h6v2H4zm1-1h4v1H5zm2-2h2v2H7z M6,4h3v2H6z',
    tit: 'M4,12h7v1H4zm1-2h5v2H5zm1-2h3v2H6zm0,5h1v1H6zm4,0h1v1h-1z M8,3h3v2H8z',
    swallow:
      'M2,12h9v1H2zm2-2h6v2H4zm7-3h2v4h-2z M6,4h4v2H6zm1-2h2v2H7z',
    assassin:
      'M2,11h9v2H2zm1-2h7v2H3zm8-2h2v5h-2z M8,2h4v3H8zm3-1h1v1h-1z M10,4h1v1h-1z',
    morgana:
      'M3,11h8v2H3zm1-2h6v2H4zm1-2h4v2H5zm4-2h3v3h-3z M7,3h1v1H7zm5,0h1v1h-1z',
    mordred:
      'M3,12h8v1H3zm1-2h6v2H4zm0-2h6v2H4z M5,3h3v3H5zm4,0h3v2H9z',
    oberon:
      'M4,12h7v1H4zm1-2h5v2H5zm1-1h3v1H6zm3-3h3v4H10z M7,4h2v2H7z',
    minion:
      'M4,12h7v1H4zm1-2h5v2H5zm1-1h4v1H6z M7,4h2v3H7zm2,1h1v1H9z',
  }
  const d = paths[role] ?? paths.servant!
  return (
    <svg
      className={`bird-pixel ${team}`}
      viewBox="0 0 16 16"
      width={size}
      height={size}
      aria-hidden
    >
      <rect width="16" height="16" className="bird-pixel-bg" />
      <path d={d} className="bird-pixel-fg" />
    </svg>
  )
}

/** Avatar przy stole — fantasy-v1 (NIE ujawnia roli). */
function SeatAvatar({
  seed,
  artVariant = 'v1',
  tint,
  pose = 'idle',
  size,
  /** Publiczny stół: zawsze ten sam kaptur (spójny, bez wycieku). */
  publicSeat = false,
}: {
  seed: string
  artVariant?: ArtVariantId
  /** evil = czerwony (tylko Twoja wizja); mystery = dashed */
  tint?: 'evil' | 'mystery' | 'you' | null
  /** Jeśli podane — atrybuty width/height; inaczej CSS (np. --seat). */
  pose?: SeatPose
  size?: number
  publicSeat?: boolean
}) {
  const char = seatCharFor(seed)
  const frames = publicSeat
    ? [publicAvatarForArt(artVariant)]
    : framesFor(char, pose)
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    setFrame(0)
    if (frames.length <= 1) return
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce) return
    const ms = pose === 'fly' ? 110 : 240
    const id = window.setInterval(() => {
      setFrame((f) => (f + 1) % frames.length)
    }, ms)
    return () => window.clearInterval(id)
  }, [char.id, pose, frames.length, publicSeat])
  const src = frames[frame % frames.length] ?? frames[0]
  const imgClass = [
    'seat-avatar',
    `pose-${pose}`,
    publicSeat ? 'public-hood' : '',
    tint ? `tint-${tint}` : '',
  ]
    .filter(Boolean)
    .join(' ')
  if (publicSeat && artVariant === 'v2') {
    return <CouncilBird size={size} />
  }
  return (
    <img
      className={imgClass}
      src={src}
      width={size || undefined}
      height={size || undefined}
      alt=""
      draggable={false}
      aria-hidden
    />
  )
}

/**
 * Kolejność przy stole z „TY” jako pierwszym (dół wielokąta).
 * Reszta idzie dalej według kolejności serwera — lider/faza nie rotują miejsc.
 */
function orderSeatsAroundSelf<T extends { id: string }>(
  players: T[],
  selfId: string | undefined | null,
): T[] {
  if (players.length <= 1 || !selfId) return players
  const i = players.findIndex((p) => p.id === selfId)
  if (i <= 0) return players
  return [...players.slice(i), ...players.slice(0, i)]
}

/**
 * Pozycja miejsca względem kontenera gniazda (%).
 * Wierzchołki foremnego wielokąta / elipsy; index 0 = dół (aktualny gracz).
 * 1 gracz = ten sam punkt dolny (nie środek).
 */
function getNestSeatPosition(
  index: number,
  count: number,
  layout: 'circle' | 'oval' = 'circle',
  /** Szersze gniazdo (bez PNG / CSS): ciaśniejszy ry, szerszy rx — ptaki czytelne. */
  wide = false,
  tight = false,
): { x: number; y: number } {
  if (count <= 0) return { x: 50, y: 78 }

  /* Promień zostawia miejsce na podpis pod dolnym ptakiem w obrębie sceny. */
  const dense = count >= 9
  const mid = count >= 6
  const rx =
    tight
      ? dense
        ? 30
        : mid
          ? 32
          : 34
      : wide
      ? dense
        ? 46
        : mid
          ? 45
          : 44
      : layout === 'oval'
        ? dense
          ? 38
          : mid
            ? 36
            : 34
        : dense
          ? 36
          : mid
            ? 34
            : 32
  const ry =
    tight
      ? dense
        ? 28
        : mid
          ? 30
          : 32
      : wide
      ? dense
        ? 38
        : mid
          ? 36
          : 34
      : layout === 'oval'
        ? dense
          ? 34
          : mid
            ? 32
            : 30
        : dense
          ? 32
          : mid
            ? 30
            : 28
  const cx = 50
  const cy = 48

  /* kąt 0 = dół; rosnąco przeciwnie do wskazówek (kolejność przy stole). */
  const angle = count === 1 ? 0 : (2 * Math.PI * index) / count
  return {
    x: cx + rx * Math.sin(angle),
    y: cy + ry * Math.cos(angle),
  }
}

function RoleSetupRow({
  role,
  count,
  onMinus,
  onPlus,
  minusDisabled,
  plusDisabled,
}: {
  role: string
  count: number
  onMinus: () => void
  onPlus: () => void
  minusDisabled?: boolean
  plusDisabled?: boolean
}) {
  const meta = ROLE_META[role]
  return (
    <li className={`role-setup-row team-${meta?.team ?? 'good'}`}>
      <span className="role-setup-id">
        <BirdPixel role={role} />
        <span className="role-setup-text">
          <strong>{roleLabel(role)}</strong>
          <small>{roleAvalon(role)}</small>
        </span>
      </span>
      <div className="role-setup-controls">
        <button type="button" onClick={onMinus} disabled={minusDisabled}>
          −
        </button>
        <strong>{count}</strong>
        <button type="button" onClick={onPlus} disabled={plusDisabled}>
          +
        </button>
      </div>
    </li>
  )
}

type RoleId =
  | 'merlin'
  | 'percival'
  | 'servant'
  | 'dove'
  | 'tit'
  | 'swallow'
  | 'assassin'
  | 'morgana'
  | 'mordred'
  | 'oberon'
  | 'minion'

function RoleSetupGrouped({
  counts,
  onMinus,
  onPlus,
  canMinus,
  canPlus,
}: {
  counts: Record<string, number>
  onMinus: (role: RoleId) => void
  onPlus: (role: RoleId) => void
  canMinus: (role: RoleId) => boolean
  canPlus: (role: RoleId) => boolean
}) {
  return (
    <div className="role-setup-groups">
      <div className="role-team good">
        <h4>Stado (good)</h4>
        <ul className="role-setup">
          {GOOD_ROLES.map((r) => (
            <RoleSetupRow
              key={r}
              role={r}
              count={counts[r] || 0}
              onMinus={() => onMinus(r)}
              onPlus={() => onPlus(r)}
              minusDisabled={!canMinus(r)}
              plusDisabled={!canPlus(r)}
            />
          ))}
        </ul>
      </div>
      <div className="role-team evil">
        <h4>Cienie (evil)</h4>
        <ul className="role-setup">
          {EVIL_ROLES.map((r) => (
            <RoleSetupRow
              key={r}
              role={r}
              count={counts[r] || 0}
              onMinus={() => onMinus(r)}
              onPlus={() => onPlus(r)}
              minusDisabled={!canMinus(r)}
              plusDisabled={!canPlus(r)}
            />
          ))}
        </ul>
      </div>
    </div>
  )
}

type You = {
  id: string
  name: string
  role?: string
  team?: string
  vision?: VisionRow[]
  missionVote?: 'success' | 'fail'
  isHost?: boolean
}
type GameLogEntry = { t: number; text: string }
type Game = {
  phase?: string
  players?: Player[]
  leaderIndex?: number
  missionIndex?: number
  missionNeed?: number
  proposedTeam?: string[]
  teamVotes?: Record<string, 'approve' | 'reject'>
  missionResults?: Array<'success' | 'fail' | null>
  rejectStreak?: number
  winner?: string | null
  log?: GameLogEntry[]
} | null

const PHASE_LABEL: Record<string, string> = {
  team_propose: 'Skład wylotu',
  team_vote: 'Puszczać?',
  mission: 'Wylot w toku',
  assassin: 'Assassin',
  ended: 'Koniec',
}

const PALETTES = [
  { id: 'roost', label: 'Roost' },
  { id: 'gris', label: 'Gris' },
  { id: 'gameboy', label: 'Game Boy' },
  { id: 'c64', label: 'C64' },
  { id: 'pwc-light', label: 'PWC Light' },
  { id: 'pwc-dark', label: 'PWC Dark' },
  { id: 'starboard', label: 'Starboard' },
  { id: 'goop', label: 'Goop' },
  { id: 'urine', label: 'Urine' },
  { id: 'grape', label: 'Grape' },
  { id: 'coffee', label: 'Coffee' },
  { id: 'chewed', label: 'Chewed Gum' },
  { id: 'tamagato', label: 'Tamagato' },
] as const

type PaletteId = (typeof PALETTES)[number]['id']
/** Produkt: tylko Mono V2. Classic (v1) usunięty z opcji. */
type ArtVariant = ArtVariantId
const ART_VARIANT: ArtVariant = 'v2'
/** Produkt: tylko bez gniazda — tło PNG usunięte z pickera. */
type NestStyle = NestStyleId
const NEST_STYLE: NestStyle = 'none'
const TABLE_VARIANTS = [
  {
    id: 'nest',
    label: 'Gniazdo',
    stage: {
      /* Tło gniazda (PNG) lub CSS-only — awatary nad warstwą */
      tableTop: '40%',
      tableHeight: 'min(78cqh, 82%)',
      tableObjectPos: 'center 50%',
      seatsTop: '14%',
      selfBottom: '10%',
      selfTf: 'translate(-50%, -92%) scale(1.01)',
      coreTop: '44%',
      mobileTableTop: '38%',
      mobileTableHeight: 'min(72cqh, 78%)',
      mobileTableObjectPos: 'center 48%',
      mobileSeatsTop: '14%',
      mobileSelfBottom: '10%',
      mobileSelfTf: 'translate(-50%, -96%) scale(1.03)',
      mobileCoreTop: '42%',
    },
  },
] as const
type TableVariant = (typeof TABLE_VARIANTS)[number]['id']
type LobbyRoom = {
  id: string
  players: number
  maxPlayers?: number
  hostName: string
  open: boolean
  seatNames?: string[]
  roles?: RoleId[]
}

const ALL_ROLE_IDS: RoleId[] = [
  'merlin',
  'percival',
  'servant',
  'dove',
  'tit',
  'swallow',
  'assassin',
  'morgana',
  'mordred',
  'oberon',
  'minion',
]

/** Zgodne z serwerem (`FC_MIN_PLAYERS` domyślnie 5) — poniżej 5 UI i tak pada na walidacji talii. */
const MIN_PLAYERS = 5
const MAX_PLAYERS = 10

const ROLE_PRESETS: Record<number, RoleId[]> = {
  5: ['merlin', 'percival', 'servant', 'assassin', 'morgana'],
  6: ['merlin', 'percival', 'servant', 'servant', 'assassin', 'morgana'],
  7: [
    'merlin',
    'percival',
    'servant',
    'servant',
    'assassin',
    'morgana',
    'oberon',
  ],
  8: [
    'merlin',
    'percival',
    'servant',
    'servant',
    'servant',
    'assassin',
    'morgana',
    'mordred',
  ],
  9: [
    'merlin',
    'percival',
    'servant',
    'servant',
    'servant',
    'servant',
    'assassin',
    'morgana',
    'mordred',
  ],
  10: [
    'merlin',
    'percival',
    'servant',
    'servant',
    'servant',
    'servant',
    'assassin',
    'morgana',
    'mordred',
    'oberon',
  ],
}

function emptyRoleCounts(): Record<RoleId, number> {
  return Object.fromEntries(ALL_ROLE_IDS.map((r) => [r, 0])) as Record<
    RoleId,
    number
  >
}

function countsFromRoles(roles: RoleId[]): Record<RoleId, number> {
  const c = emptyRoleCounts()
  for (const r of roles) c[r] += 1
  return c
}

function rolesFromCounts(counts: Record<RoleId, number>): RoleId[] {
  const deck: RoleId[] = []
  for (const r of ALL_ROLE_IDS) {
    for (let i = 0; i < (counts[r] || 0); i++) deck.push(r)
  }
  return deck
}

function presetFor(n: number): RoleId[] {
  return [...(ROLE_PRESETS[n] ?? ROLE_PRESETS[5]!)]
}
type LocalStats = {
  roomsCreated: number
  roomsJoined: number
  gamesPlayed: number
  wins: number
}

const EMPTY_STATS: LocalStats = {
  roomsCreated: 0,
  roomsJoined: 0,
  gamesPlayed: 0,
  wins: 0,
}

function loadStats(): LocalStats {
  try {
    const raw = localStorage.getItem('fc-stats')
    if (!raw) return { ...EMPTY_STATS }
    const parsed = JSON.parse(raw) as Partial<LocalStats>
    return {
      roomsCreated: Number(parsed.roomsCreated) || 0,
      roomsJoined: Number(parsed.roomsJoined) || 0,
      gamesPlayed: Number(parsed.gamesPlayed) || 0,
      wins: Number(parsed.wins) || 0,
    }
  } catch {
    return { ...EMPTY_STATS }
  }
}

function App() {
  const [status, setStatus] = useState<WsStatus>('connecting')
  const [name, setName] = useState('Ala')
  const [roomId, setRoomId] = useState('')
  const [players, setPlayers] = useState<Player[]>([])
  const [inRoom, setInRoom] = useState(false)
  const [you, setYou] = useState<You | null>(null)
  const [game, setGame] = useState<Game>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [notice, setNotice] = useState<string | null>(null)
  const [gameLog, setGameLog] = useState<GameLogEntry[]>([])
  const [logOpen, setLogOpen] = useState(false)
  const [lobbyRooms, setLobbyRooms] = useState<LobbyRoom[]>([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem('fc-token'),
  )
  const [account, setAccount] = useState<string | null>(null)
  const [authName, setAuthName] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [authBusy, setAuthBusy] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  const [pwCurrent, setPwCurrent] = useState('')
  const [pwNew, setPwNew] = useState('')
  const [pwConfirm, setPwConfirm] = useState('')
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwNotice, setPwNotice] = useState<string | null>(null)
  const [pwBusy, setPwBusy] = useState(false)
  const [crtOn, setCrtOn] = useState(() => {
    const saved = localStorage.getItem('fc-crt')
    return saved !== 'off'
  })
  const BUILD_STAMP = 'v2-bezaspace-mobile-nav'
  const [palette, setPalette] = useState<PaletteId>(() => {
    const saved = localStorage.getItem('fc-palette') as PaletteId | null
    return saved && PALETTES.some((p) => p.id === saved) ? saved : 'roost'
  })
  /* Lock: Mono V2 only — migrate Classic away from localStorage. */
  const artVariant: ArtVariant = ART_VARIANT
  const nestStyle: NestStyle = NEST_STYLE
  useEffect(() => {
    localStorage.setItem('fc-art-variant', ART_VARIANT)
    localStorage.setItem('fc-art-v2-default', '4')
    const migratedNest = migrateNestStyleId(localStorage.getItem('fc-nest-style'))
    localStorage.setItem('fc-nest-style', migratedNest)
    localStorage.setItem('fc-nest-none-only', '1')
    localStorage.removeItem('fc-asset-tint')
  }, [])
  const [tableVariant, setTableVariant] = useState<TableVariant>(() => {
    const saved = localStorage.getItem('fc-table-variant')?.toLowerCase()
    const migrated = saved === 'nest' ? 'nest' : null
    return migrated && TABLE_VARIANTS.some((t) => t.id === migrated)
      ? (migrated as TableVariant)
      : 'nest'
  })
  const [mobileOval, setMobileOval] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-width: 520px)').matches
      : false,
  )
  const [stats, setStats] = useState<LocalStats>(() => loadStats())
  const [statsOpen, setStatsOpen] = useState(false)
  const [confirmCreate, setConfirmCreate] = useState(false)
  const [createMax, setCreateMax] = useState(5)
  const [createCounts, setCreateCounts] = useState<Record<RoleId, number>>(
    () => countsFromRoles(presetFor(5)),
  )
  const [roomMax, setRoomMax] = useState<number | null>(null)
  const [roomRoles, setRoomRoles] = useState<RoleId[]>([])
  const [deckEditOpen, setDeckEditOpen] = useState(false)
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string
    body: string
    okLabel?: string
    onOk: () => void
  } | null>(null)
  const [manualJoinOpen, setManualJoinOpen] = useState(false)
  const [lastRoomId, setLastRoomId] = useState('')
  const [hostId, setHostId] = useState<string | null>(null)
  const [roleSheetOpen, setRoleSheetOpen] = useState(false)
  const [dealPhase, setDealPhase] = useState<'off' | 'shuffle' | 'reveal'>(
    'off',
  )
  const [isAdmin, setIsAdmin] = useState(false)
  const [seatMenuId, setSeatMenuId] = useState<string | null>(null)
  const [assassinPendingId, setAssassinPendingId] = useState<string | null>(
    null,
  )
  const [assassinFinalePhase, setAssassinFinalePhase] =
    useState<AssassinFinalePhase | null>(null)
  const [assassinConfirmedName, setAssassinConfirmedName] = useState<
    string | null
  >(null)
  const [assassinAwaiting, setAssassinAwaiting] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const joinIntentRef = useRef<'create' | 'join' | null>(null)
  const countedEndRef = useRef<string | null>(null)
  const dealDoneRef = useRef(false)
  const prevPhaseRef = useRef<string | null>(null)
  const prevResultsRef = useRef<Array<'success' | 'fail' | null> | null>(
    null,
  )
  const assassinSentRef = useRef(false)
  const assassinStrikePlayedRef = useRef(false)
  const assassinFinalePhaseRef = useRef<AssassinFinalePhase | null>(null)
  const tokenRef = useRef<string | null>(token)
  tokenRef.current = token

  function persistToken(next: string | null) {
    tokenRef.current = next
    setToken(next)
    if (next) localStorage.setItem('fc-token', next)
    else localStorage.removeItem('fc-token')
  }

  async function api(
    path: string,
    init: RequestInit = {},
  ): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
    const headers = new Headers(init.headers)
    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json')
    }
    const t = tokenRef.current
    if (t) headers.set('Authorization', `Bearer ${t}`)
    const res = await fetch(path, { ...init, headers })
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
    return { ok: res.ok, status: res.status, data }
  }

  function applyUserPayload(user: {
    name: string
    isAdmin?: boolean
    stats?: LocalStats
  }) {
    setAccount(user.name)
    setName(user.name)
    setIsAdmin(!!user.isAdmin || user.name.toLowerCase() === 'admin')
    if (user.stats) {
      setStats(user.stats)
      localStorage.setItem('fc-stats', JSON.stringify(user.stats))
    }
  }

  function bumpStats(patch: Partial<LocalStats>) {
    setStats((prev) => {
      const next = {
        roomsCreated: prev.roomsCreated + (patch.roomsCreated ?? 0),
        roomsJoined: prev.roomsJoined + (patch.roomsJoined ?? 0),
        gamesPlayed: prev.gamesPlayed + (patch.gamesPlayed ?? 0),
        wins: prev.wins + (patch.wins ?? 0),
      }
      localStorage.setItem('fc-stats', JSON.stringify(next))
      return next
    })
    if (tokenRef.current) {
      void api('/api/stats/bump', {
        method: 'POST',
        body: JSON.stringify(patch),
      }).then((res) => {
        const user = res.data.user as
          | { name: string; stats?: LocalStats }
          | undefined
        if (res.ok && user?.stats) {
          setStats(user.stats)
          localStorage.setItem('fc-stats', JSON.stringify(user.stats))
        }
      })
    }
  }

  function resetStats() {
    countedEndRef.current = null
    if (tokenRef.current) {
      void api('/api/stats/reset', { method: 'POST' }).then((res) => {
        const user = res.data.user as
          | { name: string; stats?: LocalStats }
          | undefined
        if (res.ok && user?.stats) {
          setStats(user.stats)
          localStorage.setItem('fc-stats', JSON.stringify(user.stats))
        }
      })
      return
    }
    localStorage.setItem('fc-stats', JSON.stringify(EMPTY_STATS))
    setStats({ ...EMPTY_STATS })
  }

  useEffect(() => {
    if (!token) {
      setAccount(null)
      setIsAdmin(false)
      return
    }
    let cancelled = false
    void api('/api/me').then((res) => {
      if (cancelled) return
      if (!res.ok) {
        persistToken(null)
        setAccount(null)
        setIsAdmin(false)
        return
      }
      const user = res.data.user as
        | { name: string; isAdmin?: boolean; stats?: LocalStats }
        | undefined
      if (user) applyUserPayload(user)
    })
    // podepnij token do już otwartego WS (login po connect)
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'auth', token }))
    }
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- tylko przy starcie / zmianie tokenu
  }, [token])

  useEffect(() => {
    document.documentElement.dataset.palette = palette
    localStorage.setItem('fc-palette', palette)
  }, [palette])

  useEffect(() => {
    document.documentElement.dataset.artVariant = artVariant
  }, [artVariant])

  useEffect(() => {
    document.documentElement.dataset.tableVariant = tableVariant
    localStorage.setItem('fc-table-variant', tableVariant)
  }, [tableVariant])

  useEffect(() => {
    document.documentElement.dataset.nestStyle = nestStyle
  }, [nestStyle])

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 520px)')
    const sync = () => setMobileOval(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.crt = crtOn ? 'on' : 'off'
    localStorage.setItem('fc-crt', crtOn ? 'on' : 'off')
  }, [crtOn])

  useEffect(() => {
    if (!menuOpen) return
    function onDocClick(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [menuOpen])

  /* Talia tylko przed startem — zamykaj sheet przy starcie / Escape */
  useEffect(() => {
    if (game?.phase) setDeckEditOpen(false)
  }, [game?.phase])

  useEffect(() => {
    if (!deckEditOpen && !roleSheetOpen && !seatMenuId) return
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      setDeckEditOpen(false)
      setRoleSheetOpen(false)
      setSeatMenuId(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [deckEditOpen, roleSheetOpen, seatMenuId])

  useEffect(() => {
    if (!seatMenuId) return
    function onDoc(e: MouseEvent) {
      const t = e.target as Element | null
      if (t?.closest?.('.council-seat')) return
      setSeatMenuId(null)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [seatMenuId])

  useEffect(() => {
    let cancelled = false
    let retryTimer: number | undefined
    let startTimer: number | undefined
    let socket: WebSocket | null = null
    let attempt = 0

    function detach(ws: WebSocket | null) {
      if (!ws) return
      if (wsRef.current === ws) wsRef.current = null
      ws.onmessage = null
      ws.onerror = null
      ws.onclose = null
      // close() w stanie CONNECTING = błąd w konsoli (Strict Mode / HMR).
      // Jak jeszcze łączy — zamknij dopiero po open.
      if (ws.readyState === WebSocket.CONNECTING) {
        ws.onopen = () => {
          try {
            ws.close()
          } catch {
            /* ignore */
          }
        }
        return
      }
      ws.onopen = null
      if (ws.readyState === WebSocket.OPEN) {
        try {
          ws.close()
        } catch {
          /* ignore */
        }
      }
    }

    function scheduleReconnect() {
      if (cancelled) return
      attempt += 1
      setStatus('connecting')
      // wolniej gdy serwer leży — mniej spamu w konsoli
      const delay = Math.min(15000, 1000 * 2 ** Math.min(attempt, 4))
      retryTimer = window.setTimeout(connect, delay)
    }

    function connect() {
      if (cancelled) return
      detach(socket)
      socket = null
      setStatus('connecting')

      // Prod (domena / Pi): ten sam host co strona. Dev Vite: API na :3000.
      const wsUrl =
        location.hostname === 'localhost' || location.hostname === '127.0.0.1'
          ? 'ws://localhost:3000'
          : `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}`
      const ws = new WebSocket(wsUrl)
      socket = ws
      wsRef.current = ws

      ws.onopen = () => {
        if (cancelled || wsRef.current !== ws) return
        attempt = 0
        setStatus('connected')
        const t = tokenRef.current
        if (t) {
          ws.send(JSON.stringify({ type: 'auth', token: t }))
        }
      }

      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null
        socket = null
        if (cancelled) {
          setStatus('closed')
          return
        }
        scheduleReconnect()
      }

      ws.onerror = () => {
        // przeglądarka i tak loguje failed WS; nie dokładamy setState
      }

      ws.onmessage = (e) => {
        if (cancelled || wsRef.current !== ws) return
        const msg = JSON.parse(e.data as string) as {
          type: string
          roomId?: string
          hostId?: string
          players?: Player[]
          game?: Game
          you?: You
          log?: GameLogEntry[]
          maxPlayers?: number
          roles?: RoleId[]
          message?: string
          rooms?: LobbyRoom[]
          reason?: string
          ok?: boolean
          isAdmin?: boolean
          name?: string
        }

        if (msg.type === 'auth_ok') {
          if (msg.ok === false) {
            /* token nieważny dla WS — UI konta i tak z /api/me */
          } else if (typeof msg.isAdmin === 'boolean') {
            setIsAdmin(msg.isAdmin)
          }
        }

        if (msg.type === 'rooms' && msg.rooms) {
          setLobbyRooms(msg.rooms)
        }

        if (msg.type === 'left') {
          setInRoom(false)
          setGame(null)
          setYou(null)
          setPlayers([])
          setPicked([])
          setHostId(null)
          setRoleSheetOpen(false)
          setDealPhase('off')
          dealDoneRef.current = false
          if (msg.roomId) {
            setLastRoomId(msg.roomId)
            setRoomId(msg.roomId)
          }
          if (wsRef.current?.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'list_rooms' }))
          }
        }

        if (msg.type === 'joined' && msg.roomId) {
          setRoomId(msg.roomId)
          setLastRoomId(msg.roomId)
          setInRoom(true)
          setConfirmCreate(false)
          if (msg.hostId) setHostId(msg.hostId)
          if (joinIntentRef.current === 'create') bumpStats({ roomsCreated: 1 })
          if (joinIntentRef.current === 'join') bumpStats({ roomsJoined: 1 })
          joinIntentRef.current = null
        }

        if (msg.type === 'state' || msg.type === 'joined') {
          const g = msg.game ?? null
          setGame(g)
          if (msg.you) setYou(msg.you)
          if (msg.hostId) setHostId(msg.hostId)
          const log =
            (msg.log as GameLogEntry[] | undefined) ??
            (g?.log as GameLogEntry[] | undefined) ??
            []
          setGameLog(log)
          if (typeof msg.maxPlayers === 'number') setRoomMax(msg.maxPlayers)
          if (Array.isArray(msg.roles)) setRoomRoles(msg.roles as RoleId[])

          const list =
            (Array.isArray(msg.players) && msg.players.length > 0
              ? msg.players
              : null) ??
            (Array.isArray(g?.players) && g!.players!.length > 0
              ? g!.players!
              : null) ??
            []
          setPlayers(list)
          if (msg.type === 'state') setInRoom(true)

          if (g?.phase !== 'team_propose') setPicked([])

          const results = (g?.missionResults ?? [
            null,
            null,
            null,
            null,
            null,
          ]) as Array<'success' | 'fail' | null>
          const prevResults = prevResultsRef.current
          if (prevResults) {
            for (let i = 0; i < 5; i++) {
              if (!prevResults[i] && results[i]) {
                const n = i + 1
                setNotice(
                  results[i] === 'success'
                    ? `Wylot ${n}: UDANY — ptaki wróciły całe`
                    : `Wylot ${n}: SPALONY — sabotaż w locie`,
                )
              }
            }
          }
          prevResultsRef.current = results

          const prevPhase = prevPhaseRef.current
          const phase = g?.phase ?? null
          if (phase === 'team_vote' && prevPhase !== 'team_vote') {
            setNotice('Wylot zaproponowany — stado: puszczać czy nie?')
          } else if (phase === 'mission' && prevPhase === 'team_vote') {
            setNotice(
              'Stado puściło wylot — lecący oddają karty (sukces / sabotaż)',
            )
          } else if (
            phase === 'team_propose' &&
            prevPhase === 'team_vote'
          ) {
            setNotice('Wylot odrzucony — ktoś inny układa skład')
          } else if (phase === 'assassin' && prevPhase !== 'assassin') {
            setNotice('3 udane wyloty — Kruk szuka Puchacza')
            assassinSentRef.current = false
            assassinStrikePlayedRef.current = false
            setAssassinAwaiting(false)
            setAssassinPendingId(null)
            assassinFinalePhaseRef.current = 'choose'
            setAssassinFinalePhase('choose')
          } else if (phase === 'ended' && prevPhase !== 'ended') {
            setNotice(
              g?.winner === 'good'
                ? 'Koniec: jasna strona wygrywa'
                : 'Koniec: ciemna strona wygrywa',
            )
            if (endedViaAssassinPath(g) || prevPhase === 'assassin') {
              const parsed = parseAssassinLogTarget(
                (g?.log ?? msg.log) as
                  | Array<{ text: string }>
                  | undefined,
              )
              if (parsed?.targetName) {
                setAssassinConfirmedName(parsed.targetName)
              }
              const rid = String(msg.roomId ?? 'local')
              let stored: AssassinFinaleStored = {}
              try {
                stored = JSON.parse(
                  sessionStorage.getItem(assassinStorageKey(rid)) ?? '{}',
                ) as AssassinFinaleStored
              } catch {
                stored = {}
              }
              const nextPhase: AssassinFinalePhase =
                stored.resultSeen || assassinStrikePlayedRef.current
                  ? 'result'
                  : prevPhase === 'assassin' || assassinSentRef.current
                    ? 'strike'
                    : 'result'
              assassinFinalePhaseRef.current = nextPhase
              setAssassinFinalePhase(nextPhase)
              setAssassinAwaiting(false)
            } else {
              assassinFinalePhaseRef.current = null
              setAssassinFinalePhase(null)
            }
          } else if (phase === 'assassin') {
            const cur = assassinFinalePhaseRef.current
            if (!cur || cur === 'result') {
              const next: AssassinFinalePhase = assassinSentRef.current
                ? 'awaiting'
                : 'choose'
              assassinFinalePhaseRef.current = next
              setAssassinFinalePhase(next)
            }
          } else if (phase && phase !== 'assassin' && phase !== 'ended') {
            assassinFinalePhaseRef.current = null
            setAssassinFinalePhase(null)
            setAssassinPendingId(null)
            setAssassinAwaiting(false)
            assassinSentRef.current = false
          }
          prevPhaseRef.current = phase

          if (msg.you?.role && g?.phase && !dealDoneRef.current) {
            const freshDeal =
              g.phase === 'team_propose' &&
              (g.missionIndex ?? 0) === 0 &&
              (g.rejectStreak ?? 0) === 0 &&
              !(g.missionResults ?? []).some(Boolean)
            dealDoneRef.current = true
            if (freshDeal) {
              setDealPhase('shuffle')
              window.setTimeout(() => setDealPhase('reveal'), 1700)
            }
          }

          if (g?.phase === 'ended') {
            const rid = msg.roomId ?? 'local'
            const endKey = `${rid}:${g.winner ?? '?'}`
            if (countedEndRef.current !== endKey) {
              countedEndRef.current = endKey
              const myTeam = msg.you?.team
              const won = !!myTeam && !!g.winner && myTeam === g.winner
              bumpStats({ gamesPlayed: 1, wins: won ? 1 : 0 })
            }
          }
        }

        if (msg.type === 'error') {
          const text = String(msg.message ?? 'błąd serwera')
          console.warn('server error', text)
          setNotice(`Błąd: ${text}`)
          joinIntentRef.current = null
        }
      }
    }

    // Strict Mode: 1. mount → cleanup zanim timer odpali → brak fałszywego WS
    startTimer = window.setTimeout(connect, 80)

    return () => {
      cancelled = true
      if (startTimer !== undefined) window.clearTimeout(startTimer)
      if (retryTimer !== undefined) window.clearTimeout(retryTimer)
      detach(socket)
      socket = null
    }
  }, [])

  function send(obj: object, silent = false): boolean {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      if (!silent) {
        setNotice(
          'Brak połączenia z serwerem (WS). Odśwież stronę (Cmd+Shift+R) i spróbuj ponownie.',
        )
      }
      return false
    }
    ws.send(JSON.stringify(obj))
    return true
  }

  function togglePick(id: string) {
    setPicked((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  function shiftPalette(dir: -1 | 1) {
    const i = PALETTES.findIndex((p) => p.id === palette)
    const next = (i + dir + PALETTES.length) % PALETTES.length
    setPalette(PALETTES[next]!.id)
  }

  const paletteLabel =
    PALETTES.find((p) => p.id === palette)?.label ?? palette
  const tableVariantCfg =
    TABLE_VARIANTS.find((t) => t.id === tableVariant) ?? TABLE_VARIANTS[0]

  const wsLabel =
    status === 'connected'
      ? 'połączono'
      : status === 'connecting'
        ? 'łączenie…'
        : 'rozłączono'

  const amLeader =
    !!game &&
    !!you &&
    game.players?.[game.leaderIndex ?? -1]?.id === you.id

  const showPropose = game?.phase === 'team_propose' && amLeader
  const need = game?.missionNeed ?? 0

  const inTeamVote = game?.phase === 'team_vote'
  const proposedNames = (game?.players ?? [])
    .filter((p) => (game?.proposedTeam ?? []).includes(p.id))
    .map((p) => p.name)
  const myTeamVote =
    you && game?.teamVotes ? game.teamVotes[you.id] : undefined
  const alreadyVoted = !!myTeamVote

  const inMission = game?.phase === 'mission'
  const onMission =
    !!you && (game?.proposedTeam ?? []).includes(you.id)
  const missionNames = (game?.players ?? [])
    .filter((p) => (game?.proposedTeam ?? []).includes(p.id))
    .map((p) => p.name)
  const missionRoster = `Na misji: ${missionNames.join(', ') || '?'}`
  const missionVoted = !!you?.missionVote

  const inAssassin = game?.phase === 'assassin'
  const amAssassin = you?.role === 'assassin'
  const inEnded = game?.phase === 'ended'

  const leaderId = game?.players?.[game.leaderIndex ?? -1]?.id
  const proposed = new Set(game?.proposedTeam ?? [])
  const gameStarted = !!game && game.phase !== undefined
  const isHost = you?.isHost === true || (!!you && !!hostId && you.id === hostId)
  const canStart =
    !gameStarted &&
    isHost &&
    !!roomMax &&
    players.length === roomMax &&
    players.length === roomRoles.length &&
    roomRoles.length > 0

  function doStart() {
    if (!canStart) return
    send({ type: 'start' })
  }

  function resetToLobbyLocal() {
    setInRoom(false)
    setGame(null)
    setYou(null)
    setPlayers([])
    setPicked([])
    setHostId(null)
    setNotice(null)
    setGameLog([])
    setRoomMax(null)
    setRoomRoles([])
    setDeckEditOpen(false)
    setLogOpen(false)
    setRoleSheetOpen(false)
    setDealPhase('off')
    setAssassinPendingId(null)
    setAssassinFinalePhase(null)
    setAssassinConfirmedName(null)
    setAssassinAwaiting(false)
    assassinSentRef.current = false
    assassinStrikePlayedRef.current = false
    dealDoneRef.current = false
    prevPhaseRef.current = null
    prevResultsRef.current = null
  }

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const onAssassinStrikeDone = useCallback(() => {
    assassinStrikePlayedRef.current = true
    assassinFinalePhaseRef.current = 'result'
    setAssassinFinalePhase('result')
  }, [])

  function setAssassinPhase(next: AssassinFinalePhase | null) {
    assassinFinalePhaseRef.current = next
    setAssassinFinalePhase(next)
  }

  function dismissAssassinResult() {
    const rid = roomId || lastRoomId || 'local'
    try {
      const prev = JSON.parse(
        sessionStorage.getItem(assassinStorageKey(rid)) ?? '{}',
      ) as AssassinFinaleStored
      sessionStorage.setItem(
        assassinStorageKey(rid),
        JSON.stringify({ ...prev, resultSeen: true }),
      )
    } catch {
      sessionStorage.setItem(
        assassinStorageKey(rid),
        JSON.stringify({ resultSeen: true }),
      )
    }
    setAssassinPhase(null)
  }

  function confirmAssassinGuess() {
    if (!assassinPendingId || assassinSentRef.current) return
    const name =
      (game?.players ?? players).find((p) => p.id === assassinPendingId)
        ?.name ?? null
    setAssassinConfirmedName(name)
    assassinSentRef.current = true
    setAssassinAwaiting(true)
    setAssassinPhase('awaiting')
    send({ type: 'assassin_guess', targetId: assassinPendingId })
  }

  const createRoleTotal = ALL_ROLE_IDS.reduce(
    (sum, r) => sum + (createCounts[r] || 0),
    0,
  )
  const createSetupOk =
    createRoleTotal === createMax &&
    (createCounts.merlin || 0) >= 1 &&
    (createCounts.assassin || 0) >= 1

  function setCreateMaxAndPreset(n: number) {
    const max = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, n))
    setCreateMax(max)
    setCreateCounts(countsFromRoles(presetFor(max)))
  }

  function bumpCreateRole(role: RoleId, delta: number) {
    setCreateCounts((prev) => {
      const next = { ...prev, [role]: Math.max(0, (prev[role] || 0) + delta) }
      return next
    })
  }

  function leaveRoom() {
    send({ type: 'leave' })
    // optymistycznie wróć do lobby — serwer potwierdzi `left`
    if (roomId) setLastRoomId(roomId)
    resetToLobbyLocal()
  }

  function askConfirm(
    title: string,
    body: string,
    onOk: () => void,
    okLabel = 'OK',
  ) {
    setConfirmDialog({ title, body, okLabel, onOk })
  }

  function deleteRoom() {
    askConfirm('Usunąć pokój?', 'Wszyscy wylecą do lobby.', () => {
      send({ type: 'delete_room' })
      if (roomId) setLastRoomId(roomId)
      resetToLobbyLocal()
    }, 'Usuń')
  }

  function requireAccount(): boolean {
    if (account) return true
    setMenuOpen(true)
    return false
  }

  function requestCreate() {
    if (!requireAccount()) return
    setCreateMaxAndPreset(5)
    setConfirmCreate(true)
  }

  function confirmCreateRoom() {
    if (!requireAccount()) return
    if (!createSetupOk) {
      setNotice(
        `Ustaw talię = ${createMax} (Merlin + Assassin wymagane). Teraz: ${createRoleTotal}`,
      )
      return
    }
    if (status !== 'connected') {
      setNotice(
        'WebSocket jeszcze niepołączony — poczekaj na „połączono” w menu albo odśwież stronę.',
      )
      return
    }
    joinIntentRef.current = 'create'
    const ok = send({
      type: 'create',
      name: account || name || 'Gracz',
      maxPlayers: createMax,
      roles: rolesFromCounts(createCounts),
    })
    if (ok) setConfirmCreate(false)
  }

  function rejoinLast() {
    if (!requireAccount()) return
    const id = (lastRoomId || roomId).trim()
    if (!id) return
    joinIntentRef.current = 'join'
    setRoomId(id)
    send({ type: 'join', roomId: id, name: account || name || 'Gracz' })
  }

  async function submitAuth(mode: 'login' | 'register') {
    setAuthBusy(true)
    setAuthError(null)
    const res = await api(mode === 'login' ? '/api/login' : '/api/register', {
      method: 'POST',
      body: JSON.stringify({
        name: authName || name,
        password: authPassword,
      }),
    })
    setAuthBusy(false)
    if (!res.ok) {
      setAuthError(String(res.data.error ?? 'błąd auth'))
      return
    }
    const nextToken = String(res.data.token ?? '')
    const user = res.data.user as
      | { name: string; stats?: LocalStats }
      | undefined
    if (!nextToken || !user) {
      setAuthError('brak tokenu')
      return
    }
    persistToken(nextToken)
    applyUserPayload(user)
    setAuthPassword('')
    setAuthError(null)
  }

  async function logout() {
    if (inRoom) {
      send({ type: 'leave' })
      resetToLobbyLocal()
    }
    await api('/api/logout', { method: 'POST' })
    persistToken(null)
    setAccount(null)
    setIsAdmin(false)
    setAuthError(null)
    setPwOpen(false)
    setPwCurrent('')
    setPwNew('')
    setPwConfirm('')
    setPwError(null)
    setPwNotice(null)
  }

  async function submitChangePassword() {
    setPwBusy(true)
    setPwError(null)
    setPwNotice(null)
    if (!pwCurrent || !pwNew) {
      setPwError('podaj obecne i nowe hasło')
      setPwBusy(false)
      return
    }
    if (pwNew !== pwConfirm) {
      setPwError('potwierdzenie nie pasuje')
      setPwBusy(false)
      return
    }
    const res = await api('/api/change-password', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword: pwCurrent,
        newPassword: pwNew,
        confirmPassword: pwConfirm,
      }),
    })
    setPwBusy(false)
    if (!res.ok) {
      setPwError(String(res.data.error ?? 'błąd zmiany hasła'))
      return
    }
    setPwCurrent('')
    setPwNew('')
    setPwConfirm('')
    setPwNotice('Hasło zmienione.')
  }

  function adminDeleteRoom(id: string) {
    askConfirm(
      'Usunąć pokój?',
      `Admin kasuje ${id} dla wszystkich.`,
      () => send({ type: 'admin_delete_room', roomId: id }),
      'Usuń',
    )
  }

  function kickPlayer(playerId: string, playerName: string) {
    askConfirm(
      'Wyrzucić?',
      `${playerName} wyleci z gniazda.`,
      () => send({ type: 'kick', playerId }),
      'Wyrzuć',
    )
  }

  const confirmModal = confirmDialog ? (
    <div className="fc-modal-backdrop" role="presentation">
      <div className="fc-modal" role="dialog" aria-modal="true">
        <h3>{confirmDialog.title}</h3>
        <p>{confirmDialog.body}</p>
        <div className="fc-modal-actions">
          <button
            type="button"
            className="primary"
            onClick={() => {
              const fn = confirmDialog.onOk
              setConfirmDialog(null)
              fn()
            }}
          >
            {confirmDialog.okLabel ?? 'OK'}
          </button>
          <button type="button" onClick={() => setConfirmDialog(null)}>
            Anuluj
          </button>
        </div>
      </div>
    </div>
  ) : null

  const accountMenu = (
    <div className="account-menu" ref={menuRef}>
      <button
        type="button"
        className="account-burger"
        aria-label="Menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((o) => !o)}
      >
        <span className="burger-lines" aria-hidden>
          <span />
          <span />
          <span />
        </span>
      </button>
      {menuOpen && (
        <div className="account-panel" role="menu">
          <p className="account-status">
            {account ? `Zalogowany: ${account}` : 'Gość'}
          </p>
          {account ? (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setPwOpen((o) => !o)
                  setPwError(null)
                  setPwNotice(null)
                }}
              >
                Zmień hasło {pwOpen ? '▲' : '▼'}
              </button>
              {pwOpen ? (
                <div className="auth-form pw-form">
                  <label>
                    Obecne hasło
                    <input
                      type="password"
                      value={pwCurrent}
                      autoComplete="current-password"
                      onChange={(e) => setPwCurrent(e.target.value)}
                    />
                  </label>
                  <label>
                    Nowe hasło
                    <input
                      type="password"
                      value={pwNew}
                      autoComplete="new-password"
                      onChange={(e) => setPwNew(e.target.value)}
                    />
                  </label>
                  <label>
                    Potwierdź nowe
                    <input
                      type="password"
                      value={pwConfirm}
                      autoComplete="new-password"
                      onChange={(e) => setPwConfirm(e.target.value)}
                    />
                  </label>
                  {pwError ? <p className="auth-error">{pwError}</p> : null}
                  {pwNotice ? <p className="auth-notice">{pwNotice}</p> : null}
                  <button
                    type="button"
                    disabled={pwBusy}
                    onClick={() => void submitChangePassword()}
                  >
                    Zapisz hasło
                  </button>
                </div>
              ) : null}
              <button type="button" role="menuitem" onClick={() => void logout()}>
                Wyloguj
              </button>
            </>
          ) : (
            <div className="auth-form">
              <label>
                Nick
                <input
                  value={authName}
                  autoComplete="username"
                  onChange={(e) => setAuthName(e.target.value)}
                />
              </label>
              <label>
                Hasło
                <input
                  type="password"
                  value={authPassword}
                  autoComplete="current-password"
                  onChange={(e) => setAuthPassword(e.target.value)}
                />
              </label>
              {authError ? <p className="auth-error">{authError}</p> : null}
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void submitAuth('login')}
              >
                Zaloguj
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void submitAuth('register')}
              >
                Załóż konto
              </button>
            </div>
          )}
          <div className="account-row" role="group" aria-label="Paleta">
            <span className="account-row-label">Kolor · {paletteLabel}</span>
            <div className="palette-picker">
              <button
                type="button"
                onClick={() => shiftPalette(-1)}
                aria-label="Poprzednia paleta"
              >
                ◀
              </button>
              <span className="palette-name">{paletteLabel}</span>
              <button
                type="button"
                onClick={() => shiftPalette(1)}
                aria-label="Nastepna paleta"
              >
                ▶
              </button>
            </div>
            <div className="palette-swatches" role="listbox" aria-label="Wybór palety">
              {PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="option"
                  aria-selected={palette === p.id}
                  className={[
                    'palette-swatch',
                    palette === p.id ? 'is-active' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  data-palette={p.id}
                  title={p.label}
                  onClick={() => setPalette(p.id)}
                >
                  {p.label.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
          <div className="account-row" role="group" aria-label="Grafika">
            <span className="account-row-label">Grafika</span>
            <small className="account-hint">
              Mono V2 · bez gniazda. Paleta barwi chrome UI; kaptury przy
              stole zostają roost mono (tint motywów był zawodny).
            </small>
            <small className="account-hint">
              Placeholder ról:{' '}
              {V2_PLACEHOLDER_ROLES.map((r) => roleLabel(r)).join(', ')}
            </small>
          </div>
          <div className="account-row">
            <a className="account-home-link" href="/" role="menuitem">
              ← Wstecz · BezaSpace
            </a>
          </div>
          {TABLE_VARIANTS.length > 1 && (
            <div className="account-row" role="group" aria-label="Wariant stołu">
              <span className="account-row-label">Stół</span>
              <div className="palette-swatches table-swatches">
                {TABLE_VARIANTS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={[
                      'palette-swatch',
                      'table-swatch',
                      tableVariant === t.id ? 'is-active' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-pressed={tableVariant === t.id}
                    data-table-variant={t.id}
                    onClick={() => setTableVariant(t.id)}
                    title={`Wariant stołu ${t.label}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => setCrtOn((v) => !v)}
          >
            CRT: {crtOn ? 'wł.' : 'wył.'}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => setStatsOpen((o) => !o)}
          >
            Statystyki {statsOpen ? '▲' : '▼'}
          </button>
          {statsOpen && (
            <div className="account-stats">
              <p>
                Stworzone pokoje: <strong>{stats.roomsCreated}</strong>
              </p>
              <p>
                Dołączenia: <strong>{stats.roomsJoined}</strong>
              </p>
              <p>
                Gry dokończone: <strong>{stats.gamesPlayed}</strong>
              </p>
              <p>
                Wygrane: <strong>{stats.wins}</strong>
              </p>
              <button type="button" onClick={resetStats}>
                Reset statystyk
              </button>
            </div>
          )}
          <p className="account-hint">
            WS: {wsLabel} ·{' '}
            {account
              ? isAdmin
                ? 'admin'
                : 'konto SQLite'
              : 'gość lokalnie'}
          </p>
        </div>
      )}
    </div>
  )

  // Hybrid 3: ekran A = lobby fullscreen; po join → Tablelink stół
  if (!inRoom) {
    const lobbySeed = account || name || 'gość'
    return (
      <>
        {accountMenu}
        {confirmModal}
        <div className="lobby-screen tavern v2-lobby">
          <SiteChrome current="play" crt={{on: crtOn, set: setCrtOn}} />
          <div className="beza-cover-row">
            <strong>Featherclaw</strong>
            <SceneCanvas
              kind={1}
              label="Featherclaw, zachód słońca"
              className="lobby-banner"
            />
          </div>
          <header className="lobby-hero">
            <h1>Featherclaw</h1>
            <p className="lobby-tagline">Ptasia rada</p>
            <p className="lobby-build" aria-label="Wersja buildu">
              {BUILD_STAMP}
            </p>
          </header>

          {account ? (
            <div className="lobby-player-chip">
              <SeatAvatar
                seed={lobbySeed}
                artVariant={artVariant}
                pose="idle"
                publicSeat={artVariant === 'v2'}
                size={44}
              />
              <div className="who">
                <span className="who-label">Przy stole</span>
                <span className="who-name">{account}</span>
              </div>
            </div>
          ) : null}

          {status !== 'connected' ? (
            <p className="lobby-ws-banner" role="status">
              Połączenie: {wsLabel}. Bez WS nie utworzysz pokoju — odśwież
              stronę (Cmd+Shift+R).
            </p>
          ) : null}
          {notice ? (
            <div className="game-notice toast lobby-toast" role="status">
              <span>{notice}</span>
              <button
                type="button"
                className="quiet"
                onClick={() => setNotice(null)}
              >
                OK
              </button>
            </div>
          ) : null}

          <div className="beza-split fc-lobby-split">
          <div
            className={[
              'lobby-panel',
              lobbyRooms.length > 0 ? 'has-rooms' : 'no-rooms',
              confirmCreate ? 'confirming-create' : '',
              !account ? 'needs-login' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <p className="site-hero-kicker">Tawerna</p>
            <h1>Przy kominku</h1>
            <p>Wybierz pokój albo zaproś znajomych do własnego stołu.</p>
            <div className="lobby-actions">
              {!confirmCreate ? (
                <>
                  <button
                    type="button"
                    className={[
                      'primary',
                      'create-btn',
                      lobbyRooms.length === 0 ? 'guide-pulse' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => {
                      if (!requireAccount()) return
                      requestCreate()
                    }}
                  >
                    Stwórz pokój
                  </button>
                  <button
                    type="button"
                    className="primary join-btn"
                    onClick={() => {
                      if (!requireAccount()) return
                      setManualJoinOpen(true)
                      window.setTimeout(() => {
                        document
                          .querySelector<HTMLInputElement>(
                            '.lobby-screen.tavern .join-row input',
                          )
                          ?.focus()
                      }, 0)
                    }}
                  >
                    Dołącz do pokoju
                  </button>
                </>
              ) : null}
            </div>

            {account && confirmCreate ? (
              <div className="confirm-box" role="dialog" aria-modal="true">
                <p>Nowy stół — {account}</p>
                <label className="setup-max">
                  Max graczy
                  <select
                    value={createMax}
                    onChange={(e) =>
                      setCreateMaxAndPreset(Number(e.target.value))
                    }
                  >
                    {Array.from(
                      { length: MAX_PLAYERS - MIN_PLAYERS + 1 },
                      (_, i) => i + MIN_PLAYERS,
                    ).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <p
                  className={[
                    'setup-sum',
                    createSetupOk ? 'ready' : 'need',
                  ].join(' ')}
                >
                  Role w talii:{' '}
                  <strong>
                    {createRoleTotal}/{createMax}
                  </strong>
                  {createSetupOk
                    ? ' — gotowe, utwórz stół ↓'
                    : ' — dopasuj sumę (+ Puchacz i Kruk)'}
                </p>
                <RoleSetupGrouped
                  counts={createCounts}
                  onMinus={(r) => bumpCreateRole(r, -1)}
                  onPlus={(r) => bumpCreateRole(r, 1)}
                  canMinus={(r) => (createCounts[r] || 0) > 0}
                  canPlus={() => createRoleTotal < createMax}
                />
                <button
                  type="button"
                  className="quiet"
                  onClick={() => setCreateMaxAndPreset(createMax)}
                >
                  Preset Avalon ({createMax})
                </button>
                <div className="confirm-actions">
                  <button
                    type="button"
                    className={[
                      'primary',
                      'create-submit',
                      createSetupOk ? 'guide-pulse' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    disabled={!createSetupOk}
                    onClick={confirmCreateRoom}
                  >
                    Utwórz stół
                  </button>
                  <button type="button" onClick={() => setConfirmCreate(false)}>
                    Anuluj
                  </button>
                </div>
              </div>
            ) : null}

            {lastRoomId ? (
              <button
                type="button"
                className="rejoin"
                disabled={!account}
                onClick={rejoinLast}
              >
                Dołącz ponownie ({lastRoomId})
              </button>
            ) : null}

            <div className="manual-join">
              <button
                type="button"
                className="quiet manual-toggle"
                aria-expanded={manualJoinOpen}
                onClick={() => setManualJoinOpen((o) => !o)}
              >
                <span aria-hidden>{manualJoinOpen ? '▼' : '▶'}</span>
                Dołącz kodem
              </button>
              {manualJoinOpen && (
                <div className="join-row">
                  <label>
                    Kod pokoju
                    <input
                      value={roomId}
                      placeholder="abc123"
                      onChange={(e) => setRoomId(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="primary"
                    disabled={!account || !roomId.trim()}
                    onClick={() => {
                      if (!requireAccount()) return
                      joinIntentRef.current = 'join'
                      send({
                        type: 'join',
                        roomId: roomId.trim(),
                        name: account || name || 'Gracz',
                      })
                    }}
                  >
                    Dołącz
                  </button>
                </div>
              )}
            </div>
          </div>

            <section className="room-list" aria-label="Aktywne pokoje">
              <div className="room-list-head">
                <span>Aktywne pokoje</span>
                <button
                  type="button"
                  className="quiet room-refresh"
                  onClick={() => send({ type: 'list_rooms' })}
                >
                  Odśwież
                </button>
              </div>
              {lobbyRooms.length === 0 ? (
                <p className="room-empty">
                  Cisza w gnieździe — jeszcze nikt nie zebrał rady.
                  <br />
                  <strong>Stwórz pierwszy pokój i zaproś stado.</strong>
                </p>
              ) : (
                <ul>
                  {lobbyRooms.map((r) => (
                    <li key={r.id} className="room-row">
                      <button
                        type="button"
                        className="room-item"
                        disabled={!r.open || !account}
                        onClick={() => {
                          if (!requireAccount()) return
                          joinIntentRef.current = 'join'
                          send({
                            type: 'join',
                            roomId: r.id,
                            name: account || name || 'Gracz',
                          })
                        }}
                      >
                        <span className="room-id">{r.id}</span>
                        <span>
                          {r.hostName} · {r.players}
                          {r.maxPlayers ? `/${r.maxPlayers}` : ''} gr.
                          {r.open ? '' : ' · GRA'}
                        </span>
                      </button>
                      {isAdmin ? (
                        <button
                          type="button"
                          className="room-admin-del"
                          onClick={() => adminDeleteRoom(r.id)}
                        >
                          Usuń
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </>
    )
  }

  const missionResults = game?.missionResults ?? [null, null, null, null, null]
  const rejectStreak = game?.rejectStreak ?? 0
  const phaseTitle = game?.phase
    ? (PHASE_LABEL[game.phase] ?? game.phase)
    : 'Zbieranie stada'
  const roostPlayers =
    (game?.players && game.players.length > 0 ? game.players : null) ??
    (players.length > 0 ? players : [])

  const visionById = new Map<string, VisionRow>()
  const visionByName = new Map<string, VisionRow>()
  for (const v of you?.vision ?? []) {
    if (v.id) visionById.set(v.id, v)
    visionByName.set(v.name.toLowerCase(), v)
  }
  function seenOf(p: Player): VisionRow | undefined {
    return visionById.get(p.id) ?? visionByName.get(p.name.toLowerCase())
  }

  return (
    <>
      {accountMenu}
      {confirmModal}
      <div className="tablelink table-shell council">
        <SiteChrome current="play" crt={{on: crtOn, set: setCrtOn}} />
        <header className="topbar">
          <div className="topbar-titles">
            <h1>Featherclaw</h1>
            <p className="room-chip">pokój {roomId}</p>
          </div>
          <div className="meta">
            <button type="button" className="quiet" onClick={leaveRoom}>
              ◀
            </button>
            {isHost && (
              <button type="button" className="quiet" onClick={deleteRoom}>
                Usuń
              </button>
            )}
            <button
              type="button"
              className="quiet"
              aria-expanded={logOpen}
              onClick={() => setLogOpen((o) => !o)}
              title="Historia"
            >
              Hist. {gameLog.length}
            </button>
          </div>
        </header>

        <div className="table-chrome">
          <div
            className={['scoreboard', gameStarted ? '' : 'dimmed'].join(' ')}
            aria-label="Trasa wylotów"
          >
            <div className="missions" aria-label="5 wylotów">
              {missionResults.map((r, i) => (
                <div
                  key={i}
                  className={[
                    'mission-pip',
                    r === 'success' ? 'ok' : '',
                    r === 'fail' ? 'fail' : '',
                    gameStarted && i === (game?.missionIndex ?? 0) && !r
                      ? 'current'
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  title={`Wylot ${i + 1}${r ? `: ${r}` : ''}`}
                >
                  {i + 1}
                </div>
              ))}
            </div>
            <div
              className="reject-meter"
              title="Odrzucenia pod rząd (5 = evil)"
            >
              <span>Odrz.</span>
              <strong>
                {rejectStreak}
                <span className="dim">/5</span>
              </strong>
            </div>
          </div>
          <p className="moment-strip flock-strip" role="status">
            {gameStarted ? (
              <>
                {phaseTitle}
                {showPropose && need > 0
                  ? ` · wybierz ${picked.length}/${need}`
                  : need > 0 && proposed.size > 0
                    ? ` · skład ${proposed.size}/${need}`
                    : ''}
                {need ? ` · wylot ${(game?.missionIndex ?? 0) + 1}/5` : ''}
                {` · stado ${roostPlayers.length}${roomMax ? `/${roomMax}` : ''}`}
              </>
            ) : (
              <>
                Zbieranie stada
                {` · ${roostPlayers.length}${roomMax ? `/${roomMax}` : ''} ptaków`}
              </>
            )}
          </p>
          {gameStarted ? (
            <p className="moment-phase-line" role="status">
              {phaseInstruction({
                gameStarted,
                phase: game?.phase,
                need,
                amLeader,
                leaderName: game?.players?.find((x) => x.id === leaderId)?.name,
                showPropose,
                inTeamVote,
                inMission,
                inAssassin,
              })}
            </p>
          ) : null}
          {notice ? (
            <TypewriterNotice
              text={notice}
              onDismiss={() => setNotice(null)}
            />
          ) : null}
        </div>

        <div
          className={[
            'council-scene',
            'roost-stage-slot',
            artVariant === 'v2' ? 'art-v2' : 'art-v1',
            showPropose ? 'mode-pick' : '',
            inTeamVote ? 'mode-vote' : '',
            inMission ? 'mode-mission' : '',
            gameStarted ? 'live' : 'lobby',
            roleSheetOpen ? 'card-open' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={{
            ['--scene-bg' as string]:
              sceneBackgroundForArt(artVariant)
                ? `url("${sceneBackgroundForArt(artVariant)}")`
                : 'none',
          }}
        >
          <TavernRoom />
          <div
            className={[
              'council-stage',
              (!gameStarted && roomMax
                ? Math.max(roostPlayers.length, roomMax)
                : roostPlayers.length) <= 5
                ? 'n-few'
                : (!gameStarted && roomMax
                      ? Math.max(roostPlayers.length, roomMax)
                      : roostPlayers.length) <= 8
                  ? 'n-mid'
                  : 'n-many',
            ].join(' ')}
            style={{
              ['--n' as string]: String(
                Math.max(
                  !gameStarted && roomMax
                    ? Math.max(roostPlayers.length, roomMax)
                    : roostPlayers.length,
                  2,
                ),
              ),
              ['--table-top' as string]: tableVariantCfg.stage.tableTop,
              ['--table-height' as string]: tableVariantCfg.stage.tableHeight,
              ['--table-object-pos' as string]:
                tableVariantCfg.stage.tableObjectPos,
              ['--seats-top' as string]: tableVariantCfg.stage.seatsTop,
              ['--self-bottom' as string]: tableVariantCfg.stage.selfBottom,
              ['--self-tf' as string]: tableVariantCfg.stage.selfTf,
              ['--core-top' as string]: tableVariantCfg.stage.coreTop,
              ['--table-top-mobile' as string]:
                tableVariantCfg.stage.mobileTableTop,
              ['--table-height-mobile' as string]:
                tableVariantCfg.stage.mobileTableHeight,
              ['--table-object-pos-mobile' as string]:
                tableVariantCfg.stage.mobileTableObjectPos,
              ['--seats-top-mobile' as string]:
                tableVariantCfg.stage.mobileSeatsTop,
              ['--self-bottom-mobile' as string]:
                tableVariantCfg.stage.mobileSelfBottom,
              ['--self-tf-mobile' as string]:
                tableVariantCfg.stage.mobileSelfTf,
              ['--core-top-mobile' as string]:
                tableVariantCfg.stage.mobileCoreTop,
            }}
            aria-label="Stół rady"
          >
            <div
              className="nest-stack"
              style={(() => {
                const parts =
                  artVariant === 'v2'
                    ? nestAspectParts(nestStyle)
                    : { w: 1774, h: 887 }
                return {
                  ['--nest-aspect' as string]: `${parts.w} / ${parts.h}`,
                  ['--nest-aw' as string]: String(parts.w),
                  ['--nest-ah' as string]: String(parts.h),
                }
              })()}
            >
              <div className="nest-floor" aria-hidden="true" />
              <TavernTable />
              {(() => {
                const rimSrc = nestRimForArt(artVariant, tableVariant, nestStyle)
                if (!rimSrc) return null
                if (artVariant === 'v2') {
                  return (
                    <V2TintedAsset
                      src={rimSrc}
                      className={`nest-rim-wrap layer-table table-variant-${tableVariant}`}
                      imgClassName="nest-rim"
                    />
                  )
                }
                return (
                  <img
                    className={`layer-table nest-rim table-variant-${tableVariant}`}
                    src={rimSrc}
                    alt=""
                    draggable={false}
                    aria-hidden
                  />
                )
              })()}

              <div className="council-seats">
              {(() => {
                /* Wszyscy na gnieździe (w tym TY na dole). Miejsca = foremny wielokąt. */
                const seated = orderSeatsAroundSelf(roostPlayers, you?.id)
                const seatN =
                  !gameStarted && roomMax
                    ? Math.max(seated.length, roomMax)
                    : seated.length
                const wideNest = nestStyle === 'none'
                const seatLayout =
                  mobileOval || wideNest ? 'oval' : 'circle'
                const emptySeats =
                  seatN > seated.length
                    ? Array.from({ length: seatN - seated.length }, (_, i) => {
                        const oi = seated.length + i
                        const seat = getNestSeatPosition(
                          oi,
                          seatN,
                          seatLayout,
                          wideNest,
                          mobileOval,
                        )
                        return (
                          <div
                            key={`empty-${oi}`}
                            className="council-seat is-empty"
                            style={{
                              ['--seat-x' as string]: `${seat.x}%`,
                              ['--seat-y' as string]: `${seat.y}%`,
                            }}
                            aria-hidden
                          >
                            <EmptySeatMark />
                            <span className="council-seat-name">wolne</span>
                          </div>
                        )
                      })
                    : null
                return [...seated.map((p, oi) => {
                  const seat = getNestSeatPosition(
                    oi,
                    seatN || 1,
                    seatLayout,
                    wideNest,
                    mobileOval,
                  )
                  const isSelf = !!you && p.id === you.id
                  const canKick =
                    (isHost || isAdmin) && !gameStarted && !isSelf
                  const pickedOn = showPropose && picked.includes(p.id)
                  const inSortie = proposed.has(p.id) || pickedOn
                  const arranging =
                    game?.phase === 'team_propose' && p.id === leaderId
                  const seen = seenOf(p)
                  /* Rozmiar awatara = CSS --seat w kontenerze gniazda (nie stałe px). */
                  const canAssassinPick =
                    inAssassin &&
                    amAssassin &&
                    !assassinSentRef.current &&
                    assassinFinalePhase !== 'awaiting' &&
                    assassinFinalePhase !== 'strike' &&
                    assassinFinalePhase !== 'result' &&
                    !isSelf
                  const menuOpen = seatMenuId === p.id
                  const cls = [
                    'council-seat',
                    isSelf ? 'is-self' : '',
                    arranging ? 'arranging' : '',
                    inSortie ? 'on-sortie' : '',
                    pickedOn ? 'picked' : '',
                    showPropose || canAssassinPick || canKick
                      ? 'selectable'
                      : '',
                    canAssassinPick && assassinPendingId === p.id
                      ? 'assassin-pending'
                      : '',
                    menuOpen ? 'menu-open' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')
                  /* Jedna jednostka: awatar + nick (+ tagi/menu). Kick nie jest stałym wierszem. */
                  const body = (
                    <span className="council-seat-unit">
                      <span className="council-seat-frame">
                        <SeatAvatar
                          seed="public-hood"
                          artVariant={artVariant}
                          pose="hidden"
                          publicSeat
                        />
                        {arranging ? (
                          <span
                            className="council-seat-tag lead"
                            aria-label="Lider"
                          >
                            ★ LIDER
                          </span>
                        ) : null}
                        {inSortie ? (
                          <span
                            className="council-seat-tag fly"
                            aria-label="Wybrany do wylotu"
                          >
                            ◆
                          </span>
                        ) : null}
                      </span>
                      <span
                        className={[
                          'council-seat-name',
                          isSelf ? 'is-self-name' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      >
                        {isSelf ? `TY · ${p.name}` : p.name}
                      </span>
                      {canAssassinPick && assassinPendingId === p.id ? (
                        <span className="council-seat-tag fly under">
                          ◎ CEL
                        </span>
                      ) : null}
                      {seen ? (
                        <span
                          className={[
                            'council-seat-tag',
                            'under',
                            'vision',
                            seen.appearsAs === 'evil' ? 'evil' : 'mystery',
                          ].join(' ')}
                          title="Twoja prywatna wiedza"
                        >
                          {seen.appearsAs === 'evil' ? '■' : '◇'}
                        </span>
                      ) : null}
                      {menuOpen && canKick ? (
                        <span className="council-seat-menu" role="menu">
                          <button
                            type="button"
                            role="menuitem"
                            className="council-seat-menu-kick"
                            onClick={(e) => {
                              e.stopPropagation()
                              setSeatMenuId(null)
                              kickPlayer(p.id, p.name)
                            }}
                          >
                            Usuń z pokoju
                          </button>
                        </span>
                      ) : null}
                    </span>
                  )
                  const style = {
                    ['--seat-x' as string]: `${seat.x}%`,
                    ['--seat-y' as string]: `${seat.y}%`,
                    ['--i' as string]: String(oi),
                  }
                  const onSeat = () => {
                    if (showPropose) {
                      setSeatMenuId(null)
                      togglePick(p.id)
                      return
                    }
                    if (canAssassinPick) {
                      setSeatMenuId(null)
                      setAssassinPendingId(p.id)
                      assassinFinalePhaseRef.current = 'choose'
                      setAssassinFinalePhase('choose')
                      return
                    }
                    if (canKick) {
                      setSeatMenuId((cur) => (cur === p.id ? null : p.id))
                    }
                  }
                  const interactive =
                    showPropose || canAssassinPick || canKick
                  if (interactive) {
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={cls}
                        style={style}
                        onClick={onSeat}
                        aria-label={
                          showPropose
                            ? pickedOn
                              ? `${p.name}${isSelf ? ' (TY)' : ''}, wybrany do wylotu. Kliknij, aby odznaczyć`
                              : `Wybierz ${p.name}${isSelf ? ' (TY)' : ''}`
                            : canKick
                              ? `Miejsce ${p.name}. Otwórz menu usuwania`
                              : p.name
                        }
                        aria-pressed={
                          showPropose
                            ? pickedOn
                            : canKick
                              ? menuOpen
                              : undefined
                        }
                        aria-expanded={canKick ? menuOpen : undefined}
                        aria-haspopup={canKick ? 'menu' : undefined}
                      >
                        {body}
                      </button>
                    )
                  }
                  return (
                    <div key={p.id} className={cls} style={style}>
                      {body}
                    </div>
                  )
                }), ...(emptySeats ?? [])]
              })()}
            </div>

            {(() => {
              /* Lista przy 6+ (telefon / niska scena) oraz 9+ zawsze */
              if (roostPlayers.length < 6) return null
              const seated = orderSeatsAroundSelf(roostPlayers, you?.id)
              return (
                <div className="council-seat-rail" role="list">
                  {seated.map((p) => {
                    const isSelf = !!you && p.id === you.id
                    const pickedOn = showPropose && picked.includes(p.id)
                    const canAssassinPick =
                      inAssassin &&
                      amAssassin &&
                      !assassinSentRef.current &&
                      assassinFinalePhase !== 'awaiting' &&
                      assassinFinalePhase !== 'strike' &&
                      assassinFinalePhase !== 'result' &&
                      !isSelf
                    const interactive = showPropose || canAssassinPick
                    return (
                      <button
                        key={`rail-${p.id}`}
                        type="button"
                        role="listitem"
                        className={[
                          'council-seat-rail-item',
                          pickedOn ? 'is-picked' : '',
                          isSelf ? 'is-self' : '',
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        onClick={() => {
                          if (showPropose) togglePick(p.id)
                          if (canAssassinPick) {
                            setAssassinPendingId(p.id)
                            assassinFinalePhaseRef.current = 'choose'
                            setAssassinFinalePhase('choose')
                          }
                        }}
                        disabled={!interactive}
                        aria-label={
                          showPropose
                            ? `Wybierz ${p.name}${isSelf ? ' (TY)' : ''}`
                            : `Miejsce ${p.name}`
                        }
                      >
                        <span className="council-seat-rail-avatar">
                          <SeatAvatar
                            seed="public-hood"
                            artVariant={artVariant}
                            pose="hidden"
                            publicSeat
                            size={72}
                          />
                          <img
                            className="council-seat-ring"
                            src={SCENE.seatRing}
                            alt=""
                            draggable={false}
                            aria-hidden
                          />
                        </span>
                        <span className="council-seat-rail-name">
                          {p.name}
                          {isSelf ? ' · TY' : ''}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )
            })()}

            {/* Środek nestu pusty — instrukcja w moment strip / dock (bez karty v1). */}
            </div>
          </div>
        </div>

        <div className="council-role-rail">
          <p className="role-rail-kicker">Rola prywatna</p>
          <p className="role-rail-nick">
            {you?.name ?? account ?? name ?? 'Gracz'}
            <span className="role-rail-you"> · Ty</span>
          </p>
          {!gameStarted ? (
            <p className="role-rail-wait">
              Zostanie przydzielona po rozpoczęciu gry
            </p>
          ) : you?.role ? (
            <>
              <p className="role-rail-summary">
                <strong>{roleLabel(you.role)}</strong>
                <span
                  className={
                    you.team === 'evil' ? 'side-evil' : 'side-good'
                  }
                >
                  {teamSideLabel(you.team)}
                </span>
                <span className="role-rail-know">
                  {roleKnowledgeLine(you)}
                </span>
              </p>
              {(showPropose && picked.includes(you.id)) ||
              proposed.has(you.id) ? (
                <span className="role-rail-sortie">Jesteś w wylocie</span>
              ) : null}
              <div className="role-rail-actions">
                {!roleSheetOpen ? (
                  <button
                    type="button"
                    className="role-rail-peek"
                    onClick={() => {
                      setRoleSheetOpen(true)
                    }}
                  >
                    Zobacz kartę
                  </button>
                ) : null}
              </div>
            </>
          ) : (
            <p className="role-rail-wait">Losowanie roli…</p>
          )}
        </div>

        {(showPropose || inTeamVote) && roostPlayers.length > 0 ? (
          <div className="fc-seats" aria-label="Skład przy stole">
            {roostPlayers.map((p) => {
              const pickedOn = showPropose && picked.includes(p.id)
              const inSortie = (game?.proposedTeam ?? []).includes(p.id)
              return (
                <button
                  key={p.id}
                  type="button"
                  className={pickedOn || inSortie ? 'is-on' : ''}
                  disabled={!showPropose}
                  onClick={() => {
                    if (showPropose) togglePick(p.id)
                  }}
                >
                  <SeatAvatar
                    seed={p.name}
                    artVariant={artVariant}
                    pose="idle"
                    publicSeat={artVariant === 'v2'}
                    size={48}
                  />
                  {p.name}
                </button>
              )
            })}
          </div>
        ) : null}

        <div className="table-dock">
          {!gameStarted && (
            <div className="dock-row">
              {isHost ? (
                <button
                  type="button"
                  className={[
                    'primary',
                    'start-submit',
                    canStart ? 'guide-pulse' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  disabled={!canStart}
                  onClick={doStart}
                >
                  {canStart
                    ? 'Start'
                    : `Start (${roostPlayers.length}/${roomMax ?? '?'})`}
                </button>
              ) : (
                <p className="dock-hint">Czekaj na hosta</p>
              )}
              {isHost ? (
                <button
                  type="button"
                  className="quiet"
                  onClick={() => setDeckEditOpen(true)}
                  title="Tylko przed startem — po rozpoczęciu talii nie zmienia się"
                >
                  Talia
                </button>
              ) : null}
            </div>
          )}

          {showPropose && (
            <div className="dock-row">
              <button
                type="button"
                className="primary send-sortie"
                disabled={picked.length !== need || need < 1}
                onClick={() => {
                  const names = roostPlayers
                    .filter((p) => picked.includes(p.id))
                    .map((p) => p.name)
                  askConfirm(
                    'Wysłać wylot?',
                    `${names.join(', ')}\n\nStado będzie głosować.`,
                    () => {
                      setNotice('Wysyłam wylot…')
                      send({ type: 'propose', team: picked })
                    },
                    'Lecą',
                  )
                }}
              >
                {picked.length === need && need > 0
                  ? `Wyślij wylot (${need})`
                  : `Wybierz ${Math.max(0, need - picked.length)}`}
              </button>
            </div>
          )}

          {inTeamVote && (
            <div className="dock-col">
              <p className="dock-hint">
                Skład: <strong>{proposedNames.join(', ') || '?'}</strong>
              </p>
              {alreadyVoted ? (
                <p className="voted-note">Twój głos: {myTeamVote}</p>
              ) : (
                <div className="vote-row">
                  <button
                    type="button"
                    className="vote yes"
                    onClick={() =>
                      send({ type: 'team_vote', vote: 'approve' })
                    }
                  >
                    Puszczamy
                  </button>
                  <button
                    type="button"
                    className="vote no"
                    onClick={() =>
                      send({ type: 'team_vote', vote: 'reject' })
                    }
                  >
                    Zostają
                  </button>
                </div>
              )}
            </div>
          )}

          {inMission && (
            <div
              className={[
                'dock-col',
                onMission && !missionVoted ? 'mission-hot' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {onMission && !missionVoted ? (
                <div className="vote-row">
                  <button
                    type="button"
                    className="vote yes"
                    onClick={() =>
                      send({ type: 'mission_vote', vote: 'success' })
                    }
                  >
                    Sukces
                  </button>
                  <button
                    type="button"
                    className="vote no"
                    disabled={you?.team === 'good'}
                    onClick={() =>
                      send({ type: 'mission_vote', vote: 'fail' })
                    }
                  >
                    Sabotaż
                  </button>
                </div>
              ) : (
                <p className="dock-hint">
                  {missionVoted
                    ? 'Karta oddana — czekamy'
                    : missionRoster}
                </p>
              )}
            </div>
          )}

          {inAssassin && amAssassin && assassinFinalePhase === 'choose' && (
            <p className="dock-hint">
              {assassinPendingId
                ? 'Potwierdź cel w panelu Kruka'
                : 'Wybierz cel przy stole lub z listy'}
            </p>
          )}
          {inAssassin && !amAssassin && (
            <p className="dock-hint">Kruk podejmuje decyzję…</p>
          )}
          {inAssassin && amAssassin && assassinFinalePhase === 'awaiting' && (
            <p className="dock-hint">Czekamy na serwer…</p>
          )}

          {inEnded && !assassinFinalePhase && (
            <p className="winner-line">
              Wygrywa:{' '}
              <strong>
                {game?.winner === 'good'
                  ? 'jasna strona'
                  : game?.winner === 'evil'
                    ? 'ciemna strona'
                    : game?.winner}
              </strong>
            </p>
          )}
        </div>

        {logOpen ? (
          <div
            className="sheet-overlay"
            role="dialog"
            aria-label="Historia"
          >
            <button
              type="button"
              className="sheet-backdrop"
              aria-label="Zamknij"
              onClick={() => setLogOpen(false)}
            />
            <div className="sheet-panel">
              <header className="sheet-head">
                <strong>Historia</strong>
                <button
                  type="button"
                  className="quiet"
                  onClick={() => setLogOpen(false)}
                >
                  ×
                </button>
              </header>
              <ol className="log-list">
                {gameLog.length === 0 ? (
                  <li className="dim">Jeszcze pusto.</li>
                ) : (
                  gameLog.map((e, i) => {
                    const time = new Date(e.t).toLocaleTimeString('pl-PL', {
                      timeZone: 'Europe/Warsaw',
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })
                    return (
                      <li key={`${e.t}-${i}`}>
                        <time dateTime={new Date(e.t).toISOString()}>
                          {time}
                        </time>
                        <span>{e.text}</span>
                      </li>
                    )
                  })
                )}
              </ol>
            </div>
          </div>
        ) : null}

        {deckEditOpen && isHost && !gameStarted ? (
          <div className="sheet-overlay" role="dialog" aria-label="Talia">
            <button
              type="button"
              className="sheet-backdrop"
              aria-label="Zamknij"
              onClick={() => setDeckEditOpen(false)}
            />
            <div className="sheet-panel sheet-panel-tall">
              <header className="sheet-head">
                <strong>Talia / max</strong>
                <button
                  type="button"
                  className="quiet"
                  onClick={() => setDeckEditOpen(false)}
                >
                  ×
                </button>
              </header>
              <label className="setup-max">
                Max graczy
                <select
                  value={roomMax ?? 5}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    send({
                      type: 'setup',
                      maxPlayers: n,
                      roles: presetFor(n),
                    })
                  }}
                >
                  {Array.from(
                    { length: MAX_PLAYERS - MIN_PLAYERS + 1 },
                    (_, i) => i + MIN_PLAYERS,
                  ).map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <RoleSetupGrouped
                counts={countsFromRoles(roomRoles)}
                onMinus={(r) => {
                  const counts = countsFromRoles(roomRoles)
                  const max = roomMax ?? roomRoles.length
                  const lockedMin =
                    (r === 'merlin' || r === 'assassin') &&
                    (counts[r] || 0) <= 1
                  if ((counts[r] || 0) <= 0 || lockedMin) return
                  const next = { ...counts }
                  next[r] -= 1
                  const filler =
                    (['servant', 'dove', 'tit', 'swallow'] as RoleId[]).find(
                      (x) => x !== r,
                    ) ?? 'servant'
                  next[filler] = (next[filler] || 0) + 1
                  send({
                    type: 'setup',
                    maxPlayers: max,
                    roles: rolesFromCounts(next),
                  })
                }}
                onPlus={(r) => {
                  const counts = countsFromRoles(roomRoles)
                  const max = roomMax ?? roomRoles.length
                  const next = { ...counts }
                  const donor =
                    ALL_ROLE_IDS.find(
                      (x) =>
                        x !== r &&
                        x !== 'merlin' &&
                        x !== 'assassin' &&
                        (next[x] || 0) > 0,
                    ) ??
                    ALL_ROLE_IDS.find((x) => x !== r && (next[x] || 0) > 0)
                  if (!donor) return
                  next[donor] -= 1
                  next[r] = (next[r] || 0) + 1
                  send({
                    type: 'setup',
                    maxPlayers: max,
                    roles: rolesFromCounts(next),
                  })
                }}
                canMinus={(r) => {
                  const counts = countsFromRoles(roomRoles)
                  if ((counts[r] || 0) <= 0) return false
                  if (
                    (r === 'merlin' || r === 'assassin') &&
                    (counts[r] || 0) <= 1
                  ) {
                    return false
                  }
                  return true
                }}
                canPlus={() => true}
              />
              <button
                type="button"
                className="quiet"
                onClick={() => {
                  const n = roomMax ?? 5
                  send({
                    type: 'setup',
                    maxPlayers: n,
                    roles: presetFor(n),
                  })
                }}
              >
                Preset Avalon
              </button>
            </div>
          </div>
        ) : null}

        {roleSheetOpen && you?.role ? (
          <div
            className="sheet-overlay sheet-overlay-hand"
            role="dialog"
            aria-label="Twoja rola"
          >
            <button
              type="button"
              className="sheet-backdrop"
              aria-label="Zamknij"
              onClick={() => {
                setRoleSheetOpen(false)
              }}
            />
            <div className="sheet-panel role-sheet role-hand-card">
              <header className="sheet-head">
                <strong>Twoja karta</strong>
                <button
                  type="button"
                  className="quiet"
                  onClick={() => {
                    setRoleSheetOpen(false)
                  }}
                >
                  ×
                </button>
              </header>
              {roleCardArt(you.role, artVariant) ? (
                <img
                  className="role-art"
                  src={roleCardArt(you.role, artVariant)!}
                  alt={roleLabel(you.role)}
                />
              ) : null}
              <p className="role-main">
                {roleLabel(you.role)}{' '}
                <span
                  className={
                    you.team === 'evil' ? 'team-evil' : 'team-good'
                  }
                >
                  · {teamSideLabel(you.team)}
                </span>
              </p>
              <p className="role-blurb">{roleKnowledgeLine(you)}</p>
              <h3>Co robi ta postać</h3>
              <p className="role-blurb dim">
                {ROLE_VISION_BLURB[you.role] ?? ''}
              </p>
              <h3>Twoja prywatna wiedza</h3>
              <ul>
                {(you.vision ?? []).length > 0 ? (
                  you.vision!.map((v) => (
                    <li key={v.id ?? v.name}>
                      <strong>{v.name}</strong> — {visionHint(v.appearsAs)}
                    </li>
                  ))
                ) : (
                  <li className="dim">
                    Brak dodatkowych wskazówek o innych graczach.
                  </li>
                )}
              </ul>
              {showPropose ? (
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    togglePick(you.id)
                    setRoleSheetOpen(false)
                  }}
                >
                  {picked.includes(you.id)
                    ? 'Usuń mnie z wylotu'
                    : 'Dodaj mnie do wylotu'}
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {assassinFinalePhase &&
        (inAssassin ||
          (inEnded && endedViaAssassinPath(game))) ? (
          <AssassinFinale
            artVariant={artVariant}
            phase={
              assassinFinalePhase === 'choose' && assassinAwaiting
                ? 'awaiting'
                : assassinFinalePhase
            }
            amAssassin={!!amAssassin}
            pendingTargetId={assassinPendingId}
            pendingTargetName={
              (game?.players ?? players).find(
                (p) => p.id === assassinPendingId,
              )?.name ?? null
            }
            targets={(game?.players ?? players).filter(
              (p) => p.id !== you?.id,
            )}
            winner={game?.winner}
            confirmedTargetName={assassinConfirmedName}
            reducedMotion={reducedMotion}
            onPickTarget={(id: string) => {
              if (assassinSentRef.current) return
              setAssassinPendingId(id)
              assassinFinalePhaseRef.current = 'choose'
              setAssassinFinalePhase('choose')
            }}
            onConfirm={confirmAssassinGuess}
            onClearPick={() => setAssassinPendingId(null)}
            onStrikeDone={onAssassinStrikeDone}
            onDismissResult={dismissAssassinResult}
          />
        ) : null}

        {dealPhase !== 'off' && you?.role ? (
          <div className="deal-ritual" role="dialog" aria-label="Rozdanie ról">
            {dealPhase === 'shuffle' ? (
              <div className="deal-shuffle">
                <div className="deal-stack" aria-hidden>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <span
                      key={i}
                      className="deal-card back"
                      style={{ ['--c' as string]: String(i) }}
                    />
                  ))}
                </div>
                <p className="deal-caption">Tasowanie talii…</p>
              </div>
            ) : (
              <div className="deal-reveal">
                <div
                  className={[
                    'deal-card',
                    'face',
                    you.team === 'evil' ? 'evil' : 'good',
                  ].join(' ')}
                >
                  {roleCardArt(you.role, artVariant) ? (
                    <img
                      className="deal-card-role-art"
                      src={roleCardArt(you.role, artVariant)!}
                      alt={roleLabel(you.role)}
                    />
                  ) : null}
                  <BirdPixel role={you.role} />
                  <strong>{roleLabel(you.role)}</strong>
                  <span>{you.team === 'evil' ? 'CIEŃ' : 'STADO'}</span>
                </div>
                <p className="deal-caption">
                  {ROLE_VISION_BLURB[you.role] ?? 'Twoja tajemnica.'}
                </p>
                <button
                  type="button"
                  className="primary guide-pulse"
                  onClick={() => setDealPhase('off')}
                >
                  Rozumiem — do gniazda
                </button>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </>
  )
}

export default App
