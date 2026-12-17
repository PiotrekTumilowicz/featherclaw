/**
 * Wspólne notatki stołu — gracze + MG.
 */
import { authHeaders } from '../site/authSession'

export type PartyNote = {
  id: string
  author: string
  body: string
  createdAt: string
  updatedAt: string | null
}

function normalize(raw: Record<string, unknown>): PartyNote {
  return {
    id: String(raw.id),
    author: String(raw.author ?? ''),
    body: String(raw.body ?? ''),
    createdAt: String(raw.createdAt ?? raw.created_at ?? ''),
    updatedAt: raw.updatedAt
      ? String(raw.updatedAt)
      : raw.updated_at
        ? String(raw.updated_at)
        : null,
  }
}

export async function fetchPartyNotes(): Promise<PartyNote[]> {
  const res = await fetch('/api/pas-snow/party-notes', {
    headers: authHeaders(),
  })
  if (!res.ok) throw new Error('nie udało się pobrać notatek')
  const data = (await res.json()) as { notes?: Record<string, unknown>[] }
  return Array.isArray(data.notes) ? data.notes.map(normalize) : []
}

export async function createPartyNote(body: string): Promise<PartyNote> {
  const res = await fetch('/api/pas-snow/party-notes', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ body }),
  })
  const data = (await res.json()) as {
    note?: Record<string, unknown>
    error?: string
  }
  if (!res.ok || !data.note) {
    throw new Error(data.error || 'nie udało się dodać notatki')
  }
  return normalize(data.note)
}

export async function updatePartyNote(
  id: string,
  body: string,
): Promise<PartyNote> {
  const res = await fetch(
    `/api/pas-snow/party-notes/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: authHeaders(),
      body: JSON.stringify({ body }),
    },
  )
  const data = (await res.json()) as {
    note?: Record<string, unknown>
    error?: string
  }
  if (!res.ok || !data.note) {
    throw new Error(data.error || 'nie udało się zapisać')
  }
  return normalize(data.note)
}

export async function deletePartyNote(id: string): Promise<void> {
  const res = await fetch(
    `/api/pas-snow/party-notes/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      headers: authHeaders(),
    },
  )
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(data.error || 'nie udało się usunąć')
  }
}
