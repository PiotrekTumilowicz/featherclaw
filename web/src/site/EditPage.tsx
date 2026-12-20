import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  authHeaders,
  persistToken,
  readToken,
} from './authSession'
import type { SitePost } from './posts'
import { SiteChrome } from './SiteChrome'
import './home.css'

type Props = {
  onOpenHome?: () => void
  onNavigate?: (path: string) => void
}

type Draft = {
  id?: string
  title: string
  excerpt: string
  body: string
  href: string
  date: string
  slug: string
  published: boolean
}

const emptyDraft = (): Draft => ({
  title: '',
  excerpt: '',
  body: '',
  href: '',
  date: new Date().toISOString().slice(0, 10),
  slug: '',
  published: true,
})

export function EditPage({ onNavigate }: Props) {
  const [posts, setPosts] = useState<SitePost[]>([])
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [nick, setNick] = useState('')
  const [password, setPassword] = useState('')
  const [account, setAccount] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [pwCurrent, setPwCurrent] = useState('')
  const [pwNew, setPwNew] = useState('')
  const [pwConfirm, setPwConfirm] = useState('')
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwNotice, setPwNotice] = useState<string | null>(null)
  const [pwBusy, setPwBusy] = useState(false)
  const [preview, setPreview] = useState(false)
  const pickedFirst = useRef(false)

  const refreshMe = useCallback(async () => {
    const t = readToken()
    if (!t) {
      setAccount(null)
      setIsAdmin(false)
      return
    }
    try {
      const res = await fetch('/api/me', { headers: authHeaders() })
      if (!res.ok) {
        persistToken(null)
        setAccount(null)
        setIsAdmin(false)
        return
      }
      const data = (await res.json()) as {
        user?: { name?: string; isAdmin?: boolean }
      }
      setAccount(data.user?.name ?? null)
      setIsAdmin(Boolean(data.user?.isAdmin))
    } catch {
      setAccount(null)
      setIsAdmin(false)
    }
  }, [])

  const refreshPosts = useCallback(async () => {
    try {
      const res = await fetch('/api/posts', { headers: authHeaders() })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = (await res.json()) as { posts?: SitePost[] }
      setPosts(Array.isArray(data.posts) ? data.posts : [])
    } catch (e) {
      setError(e instanceof Error ? e.message : 'błąd ładowania')
    }
  }, [])

  useEffect(() => {
    void refreshMe().then(() => refreshPosts())
  }, [refreshMe, refreshPosts])

  useEffect(() => {
    if (!isAdmin || pickedFirst.current || posts.length === 0) return
    pickedFirst.current = true
    editPost(posts[0])
  }, [isAdmin, posts])

  async function login(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: nick, password }),
      })
      const data = (await res.json()) as {
        token?: string
        user?: { name?: string; isAdmin?: boolean }
        error?: string
      }
      if (!res.ok || !data.token) {
        setError(data.error ?? 'logowanie nieudane')
        return
      }
      persistToken(data.token)
      setAccount(data.user?.name ?? nick)
      setIsAdmin(Boolean(data.user?.isAdmin))
      setPassword('')
      await refreshPosts()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'błąd sieci')
    } finally {
      setBusy(false)
    }
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault()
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
    try {
      const res = await fetch('/api/change-password', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          currentPassword: pwCurrent,
          newPassword: pwNew,
          confirmPassword: pwConfirm,
        }),
      })
      const data = (await res.json()) as { error?: string; ok?: boolean }
      if (!res.ok) {
        setPwError(data.error ?? `HTTP ${res.status}`)
        return
      }
      setPwCurrent('')
      setPwNew('')
      setPwConfirm('')
      setPwNotice('Hasło zmienione.')
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'błąd sieci')
    } finally {
      setPwBusy(false)
    }
  }

  function editPost(p: SitePost) {
    setDraft({
      id: p.id,
      title: p.title,
      excerpt: p.excerpt ?? '',
      body: p.body ?? '',
      href: p.href ?? '',
      date: p.date,
      slug: p.slug,
      published: p.published !== false,
    })
    setNotice(null)
    setError(null)
  }

  async function saveDraft(e: FormEvent) {
    e.preventDefault()
    if (!isAdmin) {
      setError('tylko admin może zapisywać')
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    const payload = {
      title: draft.title,
      excerpt: draft.excerpt,
      body: draft.body,
      href: draft.href,
      date: draft.date,
      slug: draft.slug,
      published: draft.published,
    }
    try {
      const res = await fetch(
        draft.id ? `/api/posts/${encodeURIComponent(draft.id)}` : '/api/posts',
        {
          method: draft.id ? 'PUT' : 'POST',
          headers: authHeaders(),
          body: JSON.stringify(payload),
        },
      )
      const data = (await res.json()) as { error?: string; post?: SitePost }
      if (!res.ok) {
        setError(data.error ?? `HTTP ${res.status}`)
        return
      }
      setNotice(draft.id ? 'Zapisano zmiany.' : 'Dodano wpis.')
      setDraft(emptyDraft())
      await refreshPosts()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'błąd sieci')
    } finally {
      setBusy(false)
    }
  }

  async function removePost(id: string | undefined) {
    if (!id || !isAdmin) return
    if (!window.confirm('Usunąć ten wpis?')) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`/api/posts/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      })
      const data = (await res.json()) as { error?: string }
      if (!res.ok) {
        setError(data.error ?? `HTTP ${res.status}`)
        return
      }
      if (draft.id === id) setDraft(emptyDraft())
      setNotice('Usunięto.')
      await refreshPosts()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'błąd sieci')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="site-root">
      <div className="site-shell site-edit">
        <SiteChrome current="edit" onNavigate={onNavigate} />

        <section className="site-about" aria-labelledby="edit-help">
          <h2 id="edit-help">Jak dodać post</h2>
          <p>
            Zaloguj się kontem <strong>admin</strong>. Wpisz tytuł i treść,
            opcjonalnie link do gry (np. <code>/play</code>). Publikowane wpisy
            lądują na stronie głównej. Hasło zmienisz poniżej albo na{' '}
            <code>/konto</code>.
          </p>
        </section>

        {!account ? (
          <form className="site-edit-form" onSubmit={login}>
            <h3>Logowanie</h3>
            <label>
              Nick
              <input
                value={nick}
                autoComplete="username"
                onChange={(e) => setNick(e.target.value)}
              />
            </label>
            <label>
              Hasło
              <input
                type="password"
                value={password}
                autoComplete="current-password"
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            {error ? <p className="site-edit-error">{error}</p> : null}
            <button className="site-btn filled" type="submit" disabled={busy}>
              Zaloguj
            </button>
          </form>
        ) : (
          <>
            <p className="site-edit-status">
              Zalogowany: {account}
              {isAdmin ? ' · admin' : ' · bez praw edycji'}
            </p>
            <form className="site-edit-form" onSubmit={changePassword}>
              <h3>Zmiana hasła</h3>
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
              {pwError ? <p className="site-edit-error">{pwError}</p> : null}
              {pwNotice ? <p className="site-edit-notice">{pwNotice}</p> : null}
              <button
                className="site-btn filled"
                type="submit"
                disabled={pwBusy}
              >
                Zapisz hasło
              </button>
            </form>
          </>
        )}

        {account && isAdmin ? (
          <div className="beza-split">
            <aside>
              <p className="site-hero-kicker">Redakcja</p>
              <h2 id="edit-list">Wpisy</h2>
              <div className="beza-list">
                {posts.map((p) => (
                  <button
                    key={p.id ?? p.slug}
                    type="button"
                    className={draft.id === p.id ? 'is-on' : ''}
                    onClick={() => {
                      editPost(p)
                      setPreview(false)
                    }}
                  >
                    {p.title}
                    {p.published === false ? ' · szkic' : ''}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setDraft(emptyDraft())
                    setPreview(false)
                  }}
                >
                  + Nowy wpis
                </button>
              </div>
            </aside>
            <section>
              <div className="site-hero-actions">
                <button
                  type="button"
                  className={'site-btn ' + (preview ? 'outline' : 'filled')}
                  onClick={() => setPreview(false)}
                >
                  Edycja
                </button>
                <button
                  type="button"
                  className={'site-btn ' + (preview ? 'filled' : 'outline')}
                  onClick={() => setPreview(true)}
                >
                  Podgląd
                </button>
              </div>
              {preview ? (
                <article className="site-wiki-body">
                  <h1>{draft.title || 'Bez tytułu'}</h1>
                  {draft.excerpt ? <p>{draft.excerpt}</p> : null}
                  {draft.body ? <p>{draft.body}</p> : null}
                </article>
              ) : (
                <form className="site-edit-form" onSubmit={saveDraft}>
                  <h3>{draft.id ? 'Edytuj wpis' : 'Nowy wpis'}</h3>
                  <label>
                    Tytuł
                    <input
                      required
                      value={draft.title}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, title: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Zajawka
                    <textarea
                      rows={2}
                      value={draft.excerpt}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, excerpt: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Treść
                    <textarea
                      rows={7}
                      value={draft.body}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, body: e.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Odnośnik (opcjonalnie, np. /play)
                    <input
                      value={draft.href}
                      placeholder="/play"
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, href: e.target.value }))
                      }
                    />
                  </label>
                  <div className="site-edit-row">
                    <label>
                      Data
                      <input
                        type="date"
                        value={draft.date}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, date: e.target.value }))
                        }
                      />
                    </label>
                    <label>
                      Adres wpisu
                      <input
                        value={draft.slug}
                        placeholder="auto"
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, slug: e.target.value }))
                        }
                      />
                    </label>
                  </div>
                  <label className="site-edit-check">
                    <input
                      type="checkbox"
                      checked={draft.published}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, published: e.target.checked }))
                      }
                    />
                    Opublikowany
                  </label>
                  {error ? <p className="site-edit-error">{error}</p> : null}
                  {notice ? <p className="site-edit-notice">{notice}</p> : null}
                  <div className="site-hero-actions">
                    <button className="site-btn filled" type="submit" disabled={busy}>
                      {draft.id ? 'Zapisz' : 'Dodaj'}
                    </button>
                    {draft.id ? (
                      <>
                        <button
                          className="site-btn outline"
                          type="button"
                          disabled={busy}
                          onClick={() => setDraft(emptyDraft())}
                        >
                          Anuluj
                        </button>
                        <button
                          className="site-btn outline"
                          type="button"
                          disabled={busy}
                          onClick={() => void removePost(draft.id)}
                        >
                          Usuń
                        </button>
                      </>
                    ) : null}
                  </div>
                </form>
              )}
            </section>
          </div>
        ) : (
          <section className="site-feed" aria-labelledby="edit-list">
            <div className="site-feed-head">
              <h2 id="edit-list">Wpisy</h2>
              <p className="site-feed-meta">{posts.length}</p>
            </div>
            {posts.map((p) => (
              <article key={p.id ?? p.slug} className="site-post site-post-static">
                <p className="site-post-meta">
                  <span>@{p.slug}</span>
                  <span>{p.date}</span>
                  <span>{p.published === false ? 'draft' : 'live'}</span>
                </p>
                <h3>{p.title}</h3>
                {p.excerpt ? <p>{p.excerpt}</p> : null}
              </article>
            ))}
          </section>
        )}
      </div>
    </div>
  )
}
