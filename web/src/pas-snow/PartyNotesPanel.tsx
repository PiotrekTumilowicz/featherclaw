/**
 * Wspólne notatki stołu — widok + CRUD dla graczy i MG.
 */
import { useEffect, useState, type FormEvent } from 'react'
import {
  createPartyNote,
  deletePartyNote,
  fetchPartyNotes,
  updatePartyNote,
  type PartyNote,
} from './partyNotes'

function formatWhen(iso: string): string {
  try {
    const d = new Date(iso)
    return d.toLocaleString('pl-PL', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

type Props = {
  className?: string
  /** Krótszy nagłówek w ciasnym panelu. */
  compact?: boolean
}

export function PartyNotesPanel({ className = '', compact = false }: Props) {
  const [notes, setNotes] = useState<PartyNote[]>([])
  const [draft, setDraft] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const [reading, setReading] = useState<'loading' | 'ready' | 'error'>('loading')

  async function reload() {
    try {
      const list = await fetchPartyNotes()
      setNotes(list)
      setReading('ready')
    } catch {
      setReading('error')
    }
  }

  useEffect(() => {
    let cancelled = false
    async function refresh() {
      try {
        const list = await fetchPartyNotes()
        if (!cancelled) {
          setNotes(list)
          setReading('ready')
        }
      } catch {
        if (!cancelled) setReading('error')
      }
    }
    void refresh()
    const t = window.setInterval(refresh, 8000)
    return () => {
      cancelled = true
      window.clearInterval(t)
    }
  }, [])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    const body = draft.trim()
    if (!body) return
    setBusy(true)
    setMsg('')
    try {
      if (editId) {
        const note = await updatePartyNote(editId, body)
        setNotes((prev) => {
          const rest = prev.filter((n) => n.id !== note.id)
          return [note, ...rest]
        })
        setMsg('Zapisano')
      } else {
        const note = await createPartyNote(body)
        setNotes((prev) => [note, ...prev])
        setMsg('Dodano')
      }
      setDraft('')
      setEditId(null)
      void reload()
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Błąd zapisu')
    } finally {
      setBusy(false)
    }
  }

  function startEdit(note: PartyNote) {
    setEditId(note.id)
    setDraft(note.body)
    setMsg('')
  }

  function cancelEdit() {
    setEditId(null)
    setDraft('')
    setMsg('')
  }

  async function onDelete(id: string) {
    if (!window.confirm('Usunąć tę notatkę?')) return
    setBusy(true)
    setMsg('')
    try {
      await deletePartyNote(id)
      setNotes((prev) => prev.filter((n) => n.id !== id))
      if (editId === id) cancelEdit()
      setMsg('Usunięto')
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Błąd usuwania')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={'ps-party-notes ' + className}>
      <span className="ps-hero-kicker">Wspólne notatki stołu</span>
      {!compact ? (
        <p className="ps-muted-note">
          Wspólne dla obu graczy i MG — najnowsze na górze.
        </p>
      ) : null}
      {reading === 'loading' && <p role="status">Pobieranie notatek…</p>}
      {reading === 'error' && (
        <div className="ps-read-error">
          <span role="status">{notes.length ? 'Nie udało się odświeżyć notatek.' : 'Nie udało się pobrać notatek.'}</span>
          <button type="button" className="ps-btn" onClick={() => {
            setReading('loading')
            void reload()
          }}>Spróbuj ponownie</button>
        </div>
      )}
      <form className="ps-party-notes-form" onSubmit={onSubmit}>
        <label>
          {editId ? 'Edytuj notatkę' : 'Nowa notatka'}
          <textarea
            rows={compact ? 3 : 4}
            maxLength={8000}
            required
            value={draft}
            disabled={busy}
            placeholder="Wpisz notatkę…"
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <div className="ps-form-actions">
          <button
            type="submit"
            className="ps-btn ps-btn-primary"
            disabled={busy || !draft.trim()}
          >
            {editId ? 'Zapisz' : 'Dodaj'}
          </button>
          {editId ? (
            <button
              type="button"
              className="ps-btn"
              disabled={busy}
              onClick={cancelEdit}
            >
              Anuluj
            </button>
          ) : null}
        </div>
      </form>
      {msg ? (
        <small className="saved" role="status">
          {msg}
        </small>
      ) : null}
      <div className="ps-party-notes-list" aria-live="polite">
        {notes.length ? (
          notes.map((note) => (
            <article key={note.id} className="ps-party-note">
              <header>
                <strong>{note.author}</strong>
                <small>
                  {formatWhen(note.updatedAt || note.createdAt)}
                  {note.updatedAt ? ' · edyt.' : ''}
                </small>
              </header>
              <p>{note.body}</p>
              <div className="ps-party-note-actions">
                <button
                  type="button"
                  className="ps-btn"
                  disabled={busy}
                  onClick={() => startEdit(note)}
                >
                  Edytuj
                </button>
                <button
                  type="button"
                  className="ps-btn ps-char-danger"
                  disabled={busy}
                  onClick={() => void onDelete(note.id)}
                >
                  Usuń
                </button>
              </div>
            </article>
          ))
        ) : reading === 'ready' ? (
          <p className="is-empty">Brak notatek — napisz pierwszą.</p>
        ) : null}
      </div>
    </div>
  )
}
