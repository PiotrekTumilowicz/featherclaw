import { useEffect, useState } from 'react'
import './App.css'

type WsStatus = 'connecting' | 'connected' | 'closed' | 'error'

function App() {
  const [status, setStatus] = useState<WsStatus>('connecting')

  useEffect(() => {
    // React (:5173) → serwer gry (:3000). HTML używa location.host; tu port inny.
    const ws = new WebSocket('ws://localhost:3000')

    ws.onopen = () => setStatus('connected')
    ws.onclose = () => setStatus('closed')
    ws.onerror = () => setStatus('error')

    return () => {
      ws.close()
    }
  }, [])

  const label =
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
      <p>WS: {label}</p>
    </main>
  )
}

export default App