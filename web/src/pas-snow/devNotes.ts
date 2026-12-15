/**
 * Zeszyt MG → autor gry (serwer SQLite na Pi).
 * Rodzaje: feedback / lore / bestiary / notes.
 */
import { authHeaders } from '../site/authSession'

export const NOTE_KINDS = ['feedback', 'lore', 'bestiary', 'notes'] as const
export type NoteKind = (typeof NOTE_KINDS)[number]

export const NOTE_KIND_LABELS: Record<NoteKind, string> = {
  feedback: 'Feedback',
  lore: 'Lore',
  bestiary: 'Bestiariusz',
  notes: 'Notatki',
}

export type DevNote = {
  id: string
  author: string
  title: string
  kind: NoteKind
  body: string
  createdAt: string
  updatedAt: string | null
  done: boolean
  doneAt: string | null
}

function normalizeKind(raw: unknown): NoteKind {
  const k = String(raw ?? 'feedback').toLowerCase()
  return (NOTE_KINDS as readonly string[]).includes(k)
    ? (k as NoteKind)
    : 'feedback'
}

function normalizeNote(raw: Record<string, unknown>): DevNote {
  return {
    id: String(raw.id),
    author: String(raw.author ?? ''),
    title: String(raw.title ?? ''),
    kind: normalizeKind(raw.kind),
    body: String(raw.body ?? ''),
    createdAt: String(raw.createdAt ?? raw.created_at ?? ''),
    updatedAt: raw.updatedAt
      ? String(raw.updatedAt)
      : raw.updated_at
        ? String(raw.updated_at)
        : null,
    done: Boolean(raw.done),
    doneAt: raw.doneAt
      ? String(raw.doneAt)
      : raw.done_at
        ? String(raw.done_at)
        : null,
  }
}

export async function fetchDevNotes(): Promise<DevNote[]> {
  const res = await fetch('/api/pas-snow/dev-notes', { headers: authHeaders() })
  if (!res.ok) throw new Error('nie udało się pobrać zeszytu')
  const data = (await res.json()) as { notes?: Record<string, unknown>[] }
  return Array.isArray(data.notes) ? data.notes.map(normalizeNote) : []
}

export async function createDevNote(input: {
  body: string
  title?: string
  kind?: NoteKind
}): Promise<DevNote> {
  const res = await fetch('/api/pas-snow/dev-notes', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify(input),
  })
  const data = (await res.json()) as {
    note?: Record<string, unknown>
    error?: string
  }
  if (!res.ok || !data.note) {
    throw new Error(data.error || 'nie udało się dodać wpisu')
  }
  return normalizeNote(data.note)
}

export async function updateDevNote(
  id: string,
  patch: {
    body?: string
    title?: string
    kind?: NoteKind
    done?: boolean
  },
): Promise<DevNote> {
  const res = await fetch(`/api/pas-snow/dev-notes/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: authHeaders(),
    body: JSON.stringify(patch),
  })
  const data = (await res.json()) as {
    note?: Record<string, unknown>
    error?: string
  }
  if (!res.ok || !data.note) {
    throw new Error(data.error || 'nie udało się zapisać')
  }
  return normalizeNote(data.note)
}

export async function setDevNoteDone(
  id: string,
  done: boolean,
): Promise<DevNote> {
  return updateDevNote(id, { done })
}
