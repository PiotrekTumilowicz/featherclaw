import { useEffect, useRef, useState } from 'react'
import './App.css'

type WsStatus = 'connecting' | 'connected' | 'closed' | 'error'
type Player = { id: string; name: string }
type VisionRow = { name: string; appearsAs: string }
type You = {
  id: string
  name: string
  role?: string
  team?: string
  vision?: VisionRow[]
  missionVote?: 'success' | 'fail'
}
type Game = {
  phase?: string
  players?: Player[]
  leaderIndex?: number
  missionIndex?: number
  missionNeed?: number
  proposedTeam?: string[]
  teamVotes?: Record<string, 'approve' | 'reject'>
  winner?: string | null
} | null

const PALETTES = [
  { id: 'gameboy', label: 'Game Boy' },
  { id: 'starboard', label: 'Starboard' },
  { id: 'goop', label: 'Goop' },
  { id: 'urine', label: 'Urine' },
  { id: 'gris', label: 'Gris' },
  { id: 'grape', label: 'Grape' },
  { id: 'coffee', label: 'Coffee' },
  { id: 'chewed', label: 'Chewed Gum' },
  { id: 'tamagato', label: 'Tamagato' },
] as const

type PaletteId = (typeof PALETTES)[number]['id']

function App() {
  const [status, setStatus] = useState<WsStatus>('connecting')
  const [name, setName] = useState('Ala')
  const [roomId, setRoomId] = useState('')
  const [players, setPlayers] = useState<Player[]>([])
  const [phase, setPhase] = useState('—')
  const [canStart, setCanStart] = useState(false)
  const [you, setYou] = useState<You | null>(null)
  const [game, setGame] = useState<Game>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [palette, setPalette] = useState<PaletteId>(() => {
    const saved = localStorage.getItem('fc-palette') as PaletteId | null
    return saved && PALETTES.some((p) => p.id === saved) ? saved : 'gameboy'
  })
  const wsRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    document.documentElement.dataset.palette = palette
    localStorage.setItem('fc-palette', palette)
  }, [palette])

  useEffect(() => {
    const ws = new WebSocket('ws://localhost:3000')
    wsRef.current = ws

    ws.onopen = () => setStatus('connected')
    ws.onclose = () => {
      // Strict Mode: stary socket nie może wyzerować nowego refa
      if (wsRef.current !== ws) return
      setStatus('closed')
      wsRef.current = null
    }
    ws.onerror = () => setStatus('error')

    ws.onmessage = (e) => {
      const msg = JSON.parse(e.data as string) as {
        type: string
        roomId?: string
        players?: Player[]
        game?: Game
        you?: You
        message?: string
      }

      if (msg.type === 'joined' && msg.roomId) {
        setRoomId(msg.roomId)
        setCanStart(true)
      }

      if (msg.type === 'state' || msg.type === 'joined') {
        const g = msg.game ?? null
        setGame(g)
        if (msg.you) setYou(msg.you)

        const list = msg.players ?? g?.players ?? []
        setPlayers(list)
        setPhase(g?.phase ? `faza: ${g.phase}` : 'lobby (czekamy na start)')
        if (msg.type === 'state') setCanStart(true)

        if (g?.phase !== 'team_propose') setPicked([])
      }

      if (msg.type === 'error') {
        console.warn('server error', msg.message ?? msg)
      }
    }

    return () => {
      if (wsRef.current === ws) wsRef.current = null
      ws.close()
    }
  }, [])

  function send(obj: object) {
    const ws = wsRef.current
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    ws.send(JSON.stringify(obj))
  }

  function togglePick(id: string) {
    setPicked((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    )
  }

  const wsLabel =
    status === 'connecting'
      ? 'łączenie…'
      : status === 'connected'
        ? 'połączono'
        : status === 'error'
          ? 'błąd WS'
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

  return (
    <div className="tablelink">
      <header className="topbar">
        <h1>featherclaw // tablelink</h1>
        <div className="meta">
          <span className="ws">WS: {wsLabel}</span>
          <label>
            Paleta{' '}
            <select
              value={palette}
              onChange={(e) => setPalette(e.target.value as PaletteId)}
            >
              {PALETTES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <div className="lobby">
        <label>
          Nick{' '}
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <br />
        <button
          type="button"
          onClick={() => send({ type: 'create', name: name || 'Gracz' })}
        >
          Stwórz pokój
        </button>
        <br />
        <label>
          Kod pokoju{' '}
          <input
            value={roomId}
            placeholder="abc123"
            onChange={(e) => setRoomId(e.target.value)}
          />
        </label>
        <button
          type="button"
          onClick={() =>
            send({
              type: 'join',
              roomId: roomId.trim(),
              name: name || 'Gracz',
            })
          }
        >
          Dołącz
        </button>
        <button
          type="button"
          disabled={!canStart}
          onClick={() => send({ type: 'start' })}
        >
          Start gry
        </button>
      </div>

      <div className="ring">
        {players.map((p) => (
          <div
            key={p.id}
            className={[
              'seat',
              p.id === leaderId ? 'leader' : '',
              proposed.has(p.id) ? 'on-team' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {p.name}
          </div>
        ))}
      </div>

      <div className="stage">
        {you?.role && (
          <section>
            <h2>Twoja rola</h2>
            <p>
              {you.role} ({you.team})
            </p>
            <h3>Vision</h3>
            <ul>
              {(you.vision ?? []).length > 0 ? (
                you.vision!.map((v) => (
                  <li key={v.name}>
                    {v.name}: {v.appearsAs}
                  </li>
                ))
              ) : (
                <li>(pusto — np. servant)</li>
              )}
            </ul>
          </section>
        )}

        {showPropose && (
          <section>
            <h2>Propozycja drużyny</h2>
            <p>
              Lider — wybierz dokładnie {need} osób (misja{' '}
              {(game?.missionIndex ?? 0) + 1})
            </p>
            {(game?.players ?? []).map((p) => (
              <label key={p.id} style={{ display: 'block' }}>
                <input
                  type="checkbox"
                  checked={picked.includes(p.id)}
                  onChange={() => togglePick(p.id)}
                />{' '}
                {p.name}
              </label>
            ))}
            <button
              type="button"
              onClick={() => {
                if (picked.length !== need) {
                  console.warn(
                    `Wybierz dokładnie ${need} (masz ${picked.length})`,
                  )
                  return
                }
                send({ type: 'propose', team: picked })
              }}
            >
              Zaproponuj
            </button>
          </section>
        )}

        {game?.phase === 'team_propose' && !amLeader && (
          <p>Czekasz — lider wybiera drużynę…</p>
        )}

        {inTeamVote && (
          <section>
            <h2>Głos na drużynę</h2>
            <p>
              Propozycja: {proposedNames.join(', ') || '?'}
              {alreadyVoted ? ` — Twój głos: ${myTeamVote}` : ''}
            </p>
            <button
              type="button"
              disabled={alreadyVoted}
              onClick={() => send({ type: 'team_vote', vote: 'approve' })}
            >
              Approve
            </button>
            <button
              type="button"
              disabled={alreadyVoted}
              onClick={() => send({ type: 'team_vote', vote: 'reject' })}
            >
              Reject
            </button>
          </section>
        )}

        {inMission && (
          <section>
            <h2>Misja</h2>
            {!onMission ? (
              <p>{missionRoster} — czekasz (głosują tylko oni)</p>
            ) : (
              <>
                <p>
                  {missionVoted
                    ? `${missionRoster} — Twój głos: ${you!.missionVote}`
                    : `${missionRoster} — Success lub Fail (good nie może Fail)`}
                </p>
                <button
                  type="button"
                  disabled={missionVoted}
                  onClick={() =>
                    send({ type: 'mission_vote', vote: 'success' })
                  }
                >
                  Success
                </button>
                <button
                  type="button"
                  disabled={missionVoted || you?.team === 'good'}
                  onClick={() => send({ type: 'mission_vote', vote: 'fail' })}
                >
                  Fail
                </button>
              </>
            )}
          </section>
        )}

        {inAssassin && (
          <section>
            <h2>Assassin</h2>
            <p>
              {amAssassin
                ? 'Wskaż Merlina (pudło = good wygrywa)'
                : 'Assassin wybiera cel — czekamy…'}
            </p>
            {amAssassin &&
              (game?.players ?? [])
                .filter((p) => p.id !== you?.id)
                .map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() =>
                      send({ type: 'assassin_guess', targetId: p.id })
                    }
                  >
                    {p.name}
                  </button>
                ))}
          </section>
        )}

        {inEnded && (
          <section>
            <h2>Koniec</h2>
            <p>Wygrywa: {game?.winner}</p>
          </section>
        )}
      </div>

      <div className="mission-log">
        <div className="label">MISSION LOG</div>
        <div className="body">{phase}</div>
      </div>
    </div>
  )
}

export default App
