/**
 * Notatki MG → autor gry (serwer SQLite na Pi).
 */
import { authHeaders } from '../site/authSession'

export type DevNote = {
  id: string
  author: string
  body: string
  createdAt: string
  done: boolean
  doneAt: string | null
}

export async function fetchDevNotes(): Promise<DevNote[]> {
  const res = await fetch('/api/pas-snow/dev-notes', { headers: authHeaders() })
  if (!res.ok) throw new Error('nie udało się pobrać notatek')
  const data = (await res.json()) as { notes?: DevNote[] }
  return Array.isArray(data.notes) ? data.notes : []
}

export async function createDevNote(body: string): Promise<DevNote> {
  const res = await fetch('/api/pas-snow/dev-notes', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ body }),
  })
  const data = (await res.json()) as { note?: DevNote; error?: string }
  if (!res.ok || !data.note) {
    throw new Error(data.error || 'nie udało się dodać notatki')
  }
  return data.note
}

export async function setDevNoteDone(
  id: string,
  done: boolean,
): Promise<DevNote> {
  const res = await fetch(`/api/pas-snow/dev-notes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify({ done }),
  })
  const data = (await res.json()) as { note?: DevNote; error?: string }
  if (!res.ok || !data.note) {
    throw new Error(data.error || 'nie udało się zaktualizować')
  }
  return data.note
}
