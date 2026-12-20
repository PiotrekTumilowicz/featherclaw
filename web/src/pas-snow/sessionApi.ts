/**
 * Sync sesji Pas Snów (sceny / pionki) z serwerem SQLite.
 */
import { authHeaders } from '../site/authSession'

export async function fetchSessionJson(): Promise<string | null> {
  const res = await fetch('/api/pas-snow/session', { headers: authHeaders() })
  if (res.status === 401) throw new Error('nie zalogowany — zaloguj się ponownie')
  if (!res.ok) {
    const raw = await res.text()
    let msg = `HTTP ${res.status}`
    try {
      msg = (JSON.parse(raw) as { error?: string }).error || msg
    } catch {
      /* ignore */
    }
    throw new Error(msg)
  }
  const data = (await res.json()) as { sessionJson?: string | null }
  return data.sessionJson ?? null
}

export async function pushSessionJson(session: unknown): Promise<string> {
  const res = await fetch('/api/pas-snow/session', {
    method: 'PUT',
    headers: authHeaders(),
    body: JSON.stringify({ sessionJson: JSON.stringify(session) }),
  })
  const raw = await res.text()
  let data: { error?: string; updatedAt?: string; ok?: boolean } = {}
  try {
    data = raw ? (JSON.parse(raw) as typeof data) : {}
  } catch {
    throw new Error(
      res.ok ? 'serwer zwrócił nie-JSON' : `błąd serwera (HTTP ${res.status})`,
    )
  }
  if (!res.ok) {
    throw new Error(data.error || `nie udało się zapisać sesji (${res.status})`)
  }
  return data.updatedAt || new Date().toISOString()
}

/** Gracz: zapis własnego ruchu na scenie live (bez uprawnień MG). */
export async function pushPlayerMove(cellKey: string): Promise<string> {
  const res = await fetch('/api/pas-snow/session/player-move', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ cellKey }),
  })
  const raw = await res.text()
  let data: {
    error?: string
    updatedAt?: string
    sessionJson?: string
  } = {}
  try {
    data = raw ? (JSON.parse(raw) as typeof data) : {}
  } catch {
    throw new Error(
      res.ok ? 'serwer zwrócił nie-JSON' : `błąd serwera (HTTP ${res.status})`,
    )
  }
  if (!res.ok) {
    throw new Error(data.error || `nie udało się zapisać ruchu (${res.status})`)
  }
  return data.updatedAt || new Date().toISOString()
}

/** Gracz: wykonaj zlecony rzut i zapisz wynik na serwerze. */
export async function pushPlayerRoll(): Promise<string> {
  const res = await fetch('/api/pas-snow/session/player-roll', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({}),
  })
  const raw = await res.text()
  let data: {
    error?: string
    updatedAt?: string
    sessionJson?: string
  } = {}
  try {
    data = raw ? (JSON.parse(raw) as typeof data) : {}
  } catch {
    throw new Error(
      res.ok ? 'serwer zwrócił nie-JSON' : `błąd serwera (HTTP ${res.status})`,
    )
  }
  if (!res.ok) {
    throw new Error(data.error || `nie udało się zapisać rzutu (${res.status})`)
  }
  if (!data.sessionJson) {
    throw new Error('serwer nie zwrócił sesji po rzucie')
  }
  return data.sessionJson
}
