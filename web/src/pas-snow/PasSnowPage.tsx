/**
 * Pas Snów — lean port zachowania z makieta.html do React/TS.
 * Dlaczego jeden plik: pierwsza integracja na /pas-snow bez rozbijania na
 * warstwy; multiplayer/DB/motywy = później.
 * Insight: editingScene ≠ liveScene — wybór w edytorze nie publikuje mapy
 * graczom, dopóki GM nie kliknie „Pokaż graczom”.
 */
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { loadRawSession, saveRawSession } from './storage'
import './pasSnow.css'

type ViewMode = 'gm' | 'player'
type Terrain = 'ground' | 'wall' | 'water' | 'bridge'
type TokenKind = 'player' | 'npc' | 'monster' | 'object'

type SceneInfo = {
  town: string
  sceneTitle: string
  description: string
  rollTitle: string
}

type Scene = {
  info: SceneInfo
  positions: Record<string, string>
  terrain: Map<string, Terrain>
  river: boolean
  revealed: boolean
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
  dice: number[]
  queue: string[]
}

const GM_NAME = 'Prowadzący'
const SIDES = [4, 6, 8, 10, 12, 20, 100]
const SYMBOLS: Record<Terrain, string> = {
  wall: '▪',
  water: '≈',
  bridge: '═',
  ground: '',
}
const clock = new Intl.DateTimeFormat('pl', { timeStyle: 'medium' })

function defaultScenes(): Scene[] {
  return [
    {
      info: {
        town: 'Cichobrzeg',
        sceneTitle: 'Most przy młynie',
        description: 'Z drugiej strony mostu dochodzi szczęk metalu.',
        rollTitle: 'Spostrzegawczość',
      },
      positions: { S: '4,4', K: '3,5', W: '9,3' },
      terrain: new Map(),
      river: true,
      revealed: false,
    },
    {
      info: {
        town: 'Cichobrzeg',
        sceneTitle: 'Opuszczony młyn',
        description:
          'Kamienne żarna stoją nieruchomo. Z poddasza dobiega szelest.',
        rollTitle: 'Nasłuchiwanie',
      },
      positions: { S: '2,5', K: '3,5' },
      terrain: new Map([
        ['4,2', 'wall'],
        ['5,2', 'wall'],
        ['6,2', 'wall'],
      ]),
      river: false,
      revealed: false,
    },
  ]
}

function coordinate(key: string): string {
  return (
    '(' +
    key
      .split(',')
      .map((value) => Number(value) + 1)
      .join(', ') +
    ')'
  )
}

function cellTerrain(scene: Scene, x: number, y: number): Terrain {
  const key = `${x},${y}`
  const river = scene.river && (x === 6 || x === 7)
  const wall =
    scene.river && ((y === 1 && x >= 1 && x <= 4) || (x === 1 && y === 2))
  return (
    scene.terrain.get(key) ??
    (river ? (y === 4 ? 'bridge' : 'water') : wall ? 'wall' : 'ground')
  )
}

type Props = {
  onOpenHome?: () => void
}

export function PasSnowPage({ onOpenHome }: Props) {
  const [view, setView] = useState<ViewMode>('gm')
  const [scenes, setScenes] = useState<Scene[]>(() => defaultScenes())
  const [editingScene, setEditingScene] = useState(0)
  const [liveScene, setLiveScene] = useState(0)
  const [names, setNames] = useState<Record<string, string>>({
    S: 'Sowa',
    K: 'Kawka',
    W: 'Zwiadowca',
  })
  const [labels, setLabels] = useState<Record<string, string>>({
    S: 'S',
    K: 'K',
    W: 'W',
  })
  const [kinds, setKinds] = useState<Record<string, TokenKind>>({
    S: 'player',
    K: 'player',
    W: 'monster',
  })
  const [inventories, setInventories] = useState<Record<string, string[]>>({
    S: ['Latarnia × 1', 'Lina × 1'],
    K: [],
    W: [],
  })
  const [entries, setEntries] = useState<JournalEntry[]>([])
  const [markerId, setMarkerId] = useState(0)
  const [selected, setSelected] = useState<string | null>(null)
  const [order, setOrder] = useState<string[]>([])
  const [request, setRequest] = useState<RollRequest | null>(null)
  const [rolling, setRolling] = useState(false)
  const [dice, setDice] = useState<number[]>([6, 20])
  const [result, setResult] = useState('')
  const [tool, setTool] = useState('move')
  const [mapHint, setMapHint] = useState('')
  const [characterKey, setCharacterKey] = useState('S')
  const [playerKey, setPlayerKey] = useState('S')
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
  const restored = useRef(false)
  const skipPersist = useRef(true)

  const isGM = view === 'gm'
  const activeSceneIndex = isGM ? editingScene : liveScene
  const scene = scenes[activeSceneIndex] ?? scenes[0]

  const players = useMemo(
    () => Object.keys(names).filter((key) => kinds[key] === 'player'),
    [names, kinds],
  )

  // Przywróć zapis makiety / poprzedniej sesji raz po mount.
  useEffect(() => {
    if (restored.current) return
    restored.current = true
    const raw = loadRawSession() as {
      scenes?: Array<{
        info: SceneInfo
        positions: Record<string, string>
        terrain: [string, Terrain][]
        river: boolean
        revealed: boolean
      }>
      editingScene?: number
      liveScene?: number
      names?: Record<string, string>
      labels?: Record<string, string>
      kinds?: Record<string, TokenKind>
      inventories?: Record<string, string[]>
      entries?: JournalEntry[]
      markerId?: number
      roll?: {
        order?: string[]
        request?: RollRequest | null
        dice?: number[]
        result?: string
      }
    } | null

    if (raw?.scenes?.length) {
      const loaded = raw.scenes.map((item) => ({
        ...item,
        terrain: new Map(item.terrain),
      }))
      setScenes(loaded)
      setEditingScene(raw.editingScene ?? 0)
      setLiveScene(raw.liveScene ?? 0)
      if (raw.names) setNames(raw.names)
      if (raw.labels) setLabels(raw.labels)
      if (raw.kinds) setKinds(raw.kinds)
      if (raw.inventories) setInventories(raw.inventories)
      const oldGm = 'Kon' + 'rad'
      setEntries(
        (raw.entries ?? []).map((entry) => ({
          ...entry,
          author: entry.author === oldGm ? GM_NAME : entry.author,
          message:
            entry.category === 'Notatki'
              ? entry.message
              : entry.message.replace(new RegExp('^' + oldGm + ' '), GM_NAME + ' '),
        })),
      )
      setMarkerId(raw.markerId ?? 0)
      if (raw.roll) {
        setDice(raw.roll.dice ?? [6, 20])
        setResult(raw.roll.result ?? '')
        setOrder(raw.roll.order ?? [])
        setRequest(raw.roll.request ?? null)
      }
    } else {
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
    skipPersist.current = false
  }, [])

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

  useEffect(() => {
    if (skipPersist.current) return
    saveRawSession({
      scenes: scenes.map((item) => ({ ...item, terrain: [...item.terrain] })),
      editingScene,
      liveScene,
      names,
      labels,
      kinds,
      inventories,
      entries,
      markerId,
      roll: { order, request, dice, result },
    })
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
    order,
    request,
    dice,
    result,
  ])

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

  function publishScene() {
    // Najpierw „na żywo”, potem publiczny wpis — w React setState jest async,
    // więc nie polegamy tu na editingScene === liveScene w addLog.
    const title = scene.info.sceneTitle
    const town = scene.info.town
    setLiveScene(editingScene)
    setRequest(null)
    setResult('')
    addLog(
      'Scena',
      'Pokazano scenę „' + title + '” w miejscowości „' + town + '”.',
      GM_NAME,
      false,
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
    }
    setScenes((prev) => [...prev, next])
    setEditingScene(scenes.length)
  }

  function onSaveEdit(e: FormEvent) {
    e.preventDefault()
    const before = { ...scene.info }
    const oldName = names[characterKey]
    const oldLabel = labels[characterKey]
    const oldInventory = (inventories[characterKey] ?? []).join(', ')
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

    updateScene(activeSceneIndex, (s) => ({ ...s, info: nextInfo }))
    setNames((n) => ({ ...n, [characterKey]: nextName }))
    setLabels((l) => ({ ...l, [characterKey]: nextLabel }))
    setInventories((inv) => ({ ...inv, [characterKey]: nextInv }))

    const fieldNames: Record<keyof SceneInfo, string> = {
      town: 'Miejscowość',
      sceneTitle: 'Scena',
      description: 'Opis sceny',
      rollTitle: 'Nazwa testu',
    }
    for (const field of Object.keys(nextInfo) as (keyof SceneInfo)[]) {
      if (before[field] !== nextInfo[field]) {
        addLog(
          'Scena',
          fieldNames[field] +
            ' · ' +
            (before[field] || '—') +
            ' → ' +
            (nextInfo[field] || '—'),
        )
      }
    }
    const hiddenEnemy = characterKey === 'W' && !scene.revealed
    if (oldName !== nextName || oldLabel !== nextLabel) {
      addLog(
        'Postacie',
        oldName +
          ' [' +
          oldLabel +
          '] → ' +
          nextName +
          ' [' +
          nextLabel +
          ']',
        GM_NAME,
        hiddenEnemy,
      )
    }
    const inventory = nextInv.join(', ')
    if (oldInventory !== inventory) {
      addLog(
        'Ekwipunek',
        nextName +
          ' · ' +
          (oldInventory || 'pusty') +
          ' → ' +
          (inventory || 'pusty'),
        GM_NAME,
        characterKey !== 'S',
      )
    }
    setSavedMsg('Zapisano w bieżącej sesji.')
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
    setCharacterKey(key)
    setTool(key)
    setMarkerDraft({ kind: 'npc', name: '', label: '' })
    setMapHint('Kliknij wolne pole, aby ustawić pionek „' + name + '”.')
  }

  function editCell(key: string, marker: string | undefined, terrain: Terrain) {
    const action = tool
    if (action === 'wall' || action === 'water' || action === 'bridge' || action === 'ground') {
      if (marker && (action === 'wall' || action === 'water')) {
        setMapHint('Najpierw przesuń znacznik z tego pola.')
        return
      }
      if (terrain !== action) {
        updateScene(activeSceneIndex, (s) => {
          const terrainMap = new Map(s.terrain)
          terrainMap.set(key, action)
          return { ...s, terrain: terrainMap }
        })
        const terrainNames = {
          ground: 'ziemia',
          wall: 'ściana',
          water: 'woda',
          bridge: 'most',
        }
        addLog(
          'Mapa',
          'Pole ' +
            coordinate(key) +
            ' · ' +
            terrainNames[terrain] +
            ' → ' +
            terrainNames[action],
        )
      }
      return
    }

    if (action === 'move' && marker) {
      setSelected((prev) => (prev === marker ? null : marker))
      return
    }

    const piece = action === 'move' ? selected : action
    if (!piece) return
    if ((marker && marker !== piece) || terrain === 'water' || terrain === 'wall') {
      setMapHint('Wybierz wolne pole na ziemi lub moście.')
      return
    }
    const previous = scene.positions[piece]
    updateScene(activeSceneIndex, (s) => ({
      ...s,
      positions: { ...s.positions, [piece]: key },
    }))
    if (previous !== key) {
      addLog(
        'Mapa',
        names[piece] +
          ' · ' +
          (previous ? coordinate(previous) + ' → ' : 'ustawiono na ') +
          coordinate(key),
        GM_NAME,
        piece === 'W' && !scene.revealed,
      )
    }
    setSelected(null)
  }

  useEffect(() => {
    if (tool === 'move') {
      setMapHint(
        selected
          ? 'Wybrano: ' + names[selected] + '. Wskaż pole docelowe.'
          : 'Kliknij znacznik, a potem pole docelowe.',
      )
    } else if (
      tool === 'wall' ||
      tool === 'water' ||
      tool === 'bridge' ||
      tool === 'ground'
    ) {
      setMapHint('Kliknij pole, aby użyć wybranego narzędzia.')
    }
  }, [tool, selected, names])

  function toggleReveal() {
    const next = !scene.revealed
    updateScene(activeSceneIndex, (s) => ({ ...s, revealed: next }))
    if (next) {
      addLog(
        'Mapa',
        'Odsłonięto postać ' +
          names.W +
          ' na polu ' +
          coordinate(scene.positions.W) +
          '.',
      )
    } else {
      addLog('Mapa', 'Ukryto postać: ' + names.W + '.', GM_NAME, true)
    }
  }

  function onRollClick() {
    if (rolling) return
    if (isGM) {
      if (request || !order.length || editingScene !== liveScene) return
      const next: RollRequest = {
        title: scene.info.rollTitle,
        dice: dice.filter(Boolean),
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
          next.dice.map((size) => 'k' + size).join(' + '),
        GM_NAME,
        false,
      )
      return
    }

    const active = request?.queue[0]
    if (!active || active !== playerKey || !request) return
    const rolls = request.dice.map((size) => ({
      size,
      value: 1 + Math.floor(Math.random() * size),
    }))
    const values = rolls.map(({ size, value }) => 'k' + size + ': ' + value)
    const sum = rolls.reduce((total, die) => total + die.value, 0)
    setRolling(true)
    const finish = () => {
      setResult(
        names[active] +
          ' · ' +
          values.join(' · ') +
          (rolls.length > 1 ? ' · suma: ' + sum : ''),
      )
      const queue = request.queue.slice(1)
      setRequest(queue.length ? { ...request, queue } : null)
      setRolling(false)
      addLog(
        'Kości',
        request.title +
          ' · ' +
          values.join(' · ') +
          (rolls.length > 1 ? ' · suma: ' + sum : ''),
        names[active],
        false,
      )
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
  const displayedDice = request?.dice ?? dice
  const inventoryKey = isGM ? characterKey : playerKey
  const visibleEntries = entries.filter(
    (entry) =>
      (isGM || !entry.private) &&
      (!logFilter || entry.category === logFilter),
  )

  const boardCells = []
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 12; x++) {
      const key = `${x},${y}`
      const terrain = cellTerrain(scene, x, y)
      const tokens = Object.fromEntries(
        Object.entries(scene.positions).map(([name, cell]) => [cell, name]),
      )
      const marker = tokens[key]
      const showMarker =
        marker && (marker !== 'W' || scene.revealed || isGM)
      boardCells.push(
        isGM ? (
          <button
            key={key}
            type="button"
            className={'tile ' + terrain}
            data-cell={key}
            data-action=""
            aria-label={
              'Pole ' +
              (x + 1) +
              ', ' +
              (y + 1) +
              (marker ? ' · ' + names[marker] : '')
            }
            onClick={() => editCell(key, marker, terrain)}
          >
            {showMarker ? (
              <span
                className={
                  'token' +
                  (kinds[marker!] === 'monster'
                    ? ' enemy'
                    : kinds[marker!] === 'object'
                      ? ' object'
                      : '')
                }
                title={names[marker!]}
                style={{
                  opacity:
                    marker === 'W' && !scene.revealed ? 0.45 : undefined,
                  outline: marker === selected ? '2px solid #fff' : undefined,
                }}
              >
                {labels[marker!]}
              </span>
            ) : (
              SYMBOLS[terrain]
            )}
          </button>
        ) : (
          <div key={key} className={'tile ' + terrain} data-cell={key}>
            {showMarker ? (
              <span
                className={
                  'token' +
                  (kinds[marker!] === 'monster'
                    ? ' enemy'
                    : kinds[marker!] === 'object'
                      ? ' object'
                      : '')
                }
                title={names[marker!]}
              >
                {labels[marker!]}
              </span>
            ) : (
              SYMBOLS[terrain]
            )}
          </div>
        ),
      )
    }
  }

  const legend = Object.keys(names)
    .filter(
      (key) =>
        scene.positions[key] &&
        (key !== 'W' || isGM || scene.revealed),
    )
    .map((key) => labels[key] + ' · ' + names[key])
    .concat(['≈ · Woda', '═ · Most'])
    .join(' / ')

  return (
    <div className="pas-snow-page">
      <div className="pas-snow-chrome">
        <a
          href="/"
          onClick={(e) => {
            if (!onOpenHome) return
            e.preventDefault()
            onOpenHome()
          }}
        >
          ← BezaSpace
        </a>
        <span>Prototyp lokalny · localStorage</span>
      </div>

      <div className="pas-snow-root">
        <header>
          <b>PAS SNÓW</b>
          <label>
            Widok{' '}
            <select
              value={view}
              disabled={rolling}
              onChange={(e) => setView(e.target.value as ViewMode)}
            >
              <option value="gm">Prowadzący</option>
              <option value="player">Gracz</option>
            </select>
          </label>
        </header>

        <main>
          <section>
            {isGM ? (
              <div className="panel">
                <h2>Sceny sesji</h2>
                <label>
                  Scena do edycji{' '}
                  <select
                    value={editingScene}
                    onChange={(e) => setEditingScene(Number(e.target.value))}
                  >
                    {scenes.map((item, index) => (
                      <option key={index} value={index}>
                        {item.info.sceneTitle}
                        {index === liveScene ? ' (na żywo)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="scene-actions">
                  <button type="button" onClick={addScene}>
                    Dodaj scenę
                  </button>
                  <button
                    type="button"
                    disabled={editingScene === liveScene}
                    onClick={publishScene}
                  >
                    Pokaż graczom
                  </button>
                </div>
                <small>
                  Gracze widzą: {scenes[liveScene]?.info.sceneTitle}
                </small>
              </div>
            ) : null}

            <div className="town">{scene.info.town}</div>
            <h1>{scene.info.sceneTitle}</h1>
            <p>{scene.info.description}</p>

            {isGM ? (
              <div className="panel gm-tools">
                <h2>Edytor mapy</h2>
                <label>
                  Narzędzie
                  <select
                    className="tool"
                    value={tool}
                    onChange={(e) => {
                      setTool(e.target.value)
                      setSelected(null)
                    }}
                  >
                    <option value="move">Przesuń znacznik</option>
                    {Object.keys(names).map((key) => (
                      <option key={key} value={key}>
                        Ustaw pionek: {names[key]}
                      </option>
                    ))}
                    <option value="wall">Ściana</option>
                    <option value="water">Woda</option>
                    <option value="bridge">Most</option>
                    <option value="ground">Wyczyść teren</option>
                  </select>
                </label>
                {scene.positions.W ? (
                  <button type="button" onClick={toggleReveal}>
                    {(scene.revealed ? 'Ukryj: ' : 'Pokaż: ') + names.W}
                  </button>
                ) : null}
                <p aria-live="polite">{mapHint}</p>
              </div>
            ) : null}

            <div className="board">{boardCells}</div>
            <div className="legend">{legend}</div>
          </section>

          <aside>
            <div className="panel request">
              <label>
                {active
                  ? 'Tura: ' + names[active]
                  : isGM
                    ? 'Zlecenie rzutu'
                    : 'Brak aktywnego rzutu'}
              </label>
              <h2>{request?.title ?? scene.info.rollTitle}</h2>

              {!isGM ? (
                <label>
                  Grasz jako{' '}
                  <select
                    value={playerKey}
                    disabled={rolling}
                    onChange={(e) => setPlayerKey(e.target.value)}
                  >
                    {players.map((key) => (
                      <option key={key} value={key}>
                        {names[key]}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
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
              )}

              <p className="turn-order" aria-live="polite">
                {(request?.queue ?? (isGM ? order : []))
                  .map((key) => names[key])
                  .join(' → ')}
              </p>

              <div className={'dice' + (rolling ? ' rolling' : '')}>
                {displayedDice.map((value, index) => {
                  const editable = isGM && !active
                  if (!editable && !value) return null
                  if (editable) {
                    const options = index === 1 ? [0, ...SIDES] : SIDES
                    return (
                      <select
                        key={index}
                        aria-label={'Kość ' + (index + 1)}
                        value={value}
                        onChange={(e) => {
                          const next = [...dice]
                          next[index] = Number(e.target.value)
                          setDice(next)
                        }}
                      >
                        {options.map((size) => (
                          <option key={size} value={size}>
                            {size ? 'k' + size : 'Bez drugiej kości'}
                          </option>
                        ))}
                      </select>
                    )
                  }
                  return <span key={index}>{'k' + value}</span>
                })}
              </div>

              <button
                type="button"
                disabled={
                  rolling ||
                  (isGM
                    ? editingScene !== liveScene ||
                      Boolean(active) ||
                      !order.length
                    : !active || active !== playerKey)
                }
                onClick={onRollClick}
              >
                {isGM
                  ? active
                    ? 'Rzut w toku'
                    : 'Zleć rzut'
                  : 'Rzuć kośćmi'}
              </button>
              {result ? (
                <p className="result" aria-live="polite">
                  {result}
                </p>
              ) : null}
            </div>

            {isGM ? (
              <form className="panel edit-form" onSubmit={onSaveEdit}>
                <h2>Edycja sceny i postaci</h2>
                <label>
                  Miejscowość
                  <input
                    required
                    maxLength={80}
                    value={editDraft.town}
                    onChange={(e) =>
                      setEditDraft((d) => ({ ...d, town: e.target.value }))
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
                <label>
                  Opis sceny
                  <textarea
                    rows={3}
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
                  Postać
                  <select
                    value={characterKey}
                    onChange={(e) => setCharacterKey(e.target.value)}
                  >
                    {Object.keys(names).map((key) => (
                      <option key={key} value={key}>
                        {names[key]}
                      </option>
                    ))}
                  </select>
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
                  Podpis na pionku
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
                  Ekwipunek
                  <textarea
                    rows={4}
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
                <button type="submit">Zapisz zmiany</button>
                <small className="saved" role="status">
                  {savedMsg}
                </small>
              </form>
            ) : null}

            {isGM ? (
              <form className="panel marker-form" onSubmit={onAddMarker}>
                <h2>Nowy pionek</h2>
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
                    <option value="npc">Postać niezależna</option>
                    <option value="player">Postać gracza</option>
                    <option value="monster">Potwór</option>
                    <option value="object">Przedmiot</option>
                  </select>
                </label>
                <label>
                  Nazwa
                  <input
                    required
                    maxLength={50}
                    value={markerDraft.name}
                    onChange={(e) =>
                      setMarkerDraft((d) => ({ ...d, name: e.target.value }))
                    }
                  />
                </label>
                <label>
                  Podpis na mapie
                  <input
                    required
                    maxLength={3}
                    value={markerDraft.label}
                    onChange={(e) =>
                      setMarkerDraft((d) => ({ ...d, label: e.target.value }))
                    }
                  />
                </label>
                <button type="submit">Dodaj pionek</button>
              </form>
            ) : null}

            <div className="panel">
              <h2>Ekwipunek · {names[inventoryKey]}</h2>
              <div className="log">
                {(inventories[inventoryKey]?.length
                  ? inventories[inventoryKey]
                  : ['Brak przedmiotów']
                ).map((item) => (
                  <div key={item}>{item}</div>
                ))}
              </div>
            </div>

            <div className="panel">
              <h2>Dziennik sesji</h2>
              <label>
                Filtr{' '}
                <select
                  value={logFilter}
                  onChange={(e) => setLogFilter(e.target.value)}
                >
                  <option value="">Wszystko</option>
                  <option>Scena</option>
                  <option>Mapa</option>
                  <option>Postacie</option>
                  <option>Ekwipunek</option>
                  <option>Kości</option>
                  <option>Notatki</option>
                </select>
              </label>
              {isGM ? (
                <form className="note-form" onSubmit={onNote}>
                  <label>
                    Wpis do dziennika
                    <textarea
                      rows={3}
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
              ) : null}
              <div className="log journal" aria-live="polite">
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
          </aside>
        </main>
      </div>
    </div>
  )
}
