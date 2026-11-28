import { useEffect, useRef, useState } from 'react'
import './App.css'

type WsStatus = 'connecting' | 'connected' | 'closed' | 'error'

type Player = { id: string; name: string }

function App() {
  const [status, setStatus] = useState<WsStatus>('connecting')
  const [name, setName] = useState('Ala')
  const [roomId, setRoomId] = useState('')
  const [players, setPlayers] = useState<Player[]>([])
  const [phase, setPhase] = useState('—')
  const [canStart, setCanStart] = useState(false)
  const wsRef = useRef<WebSocket | null>(null)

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
        game?: { players?: Player[]; phase?: string } | null
      }

      if (msg.type === 'joined' && msg.roomId) {
        setRoomId(msg.roomId)
        setCanStart(true)
      }

      if (msg.type === 'state' || msg.type === 'joined') {
        const list = msg.players ?? msg.game?.players ?? []
        setPlayers(list)
        setPhase(
          msg.game?.phase
            ? `faza: ${msg.game.phase}`
            : 'lobby (czekamy na start)',
        )
        if (msg.type === 'state') setCanStart(true)
      }

      if (msg.type === 'error') {
        console.warn('server error', msg)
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

  const wsLabel =
    status === 'connecting'
      ? 'łączenie…'
      : status === 'connected'
        ? 'połączono'
        : status === 'error'
          ? 'błąd WS'
          : 'rozłączono'

  return (
    <main>
      <h1>featherclaw</h1>
      <p>WS: {wsLabel}</p>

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

      <h2>Gracze</h2>
      <ul>
        {players.map((p) => (
          <li key={p.id}>{p.name}</li>
        ))}
      </ul>
      <p>{phase}</p>
    </main>
  )
}

export default App