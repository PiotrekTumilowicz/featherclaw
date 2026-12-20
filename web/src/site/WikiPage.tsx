import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { authHeaders, persistToken, readToken } from './authSession'
import { renderWikiMarkdown, wikiHeadings } from './wikiMarkdown'
import { SiteChrome } from './SiteChrome'
import './home.css'

type Props = {
  onOpenHome?: () => void
  onNavigate?: (path: string) => void
}

export function WikiPage({ onOpenHome, onNavigate }: Props) {
  const [nick, setNick] = useState('')
  const [password, setPassword] = useState('')
  const [account, setAccount] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [markdown, setMarkdown] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)

  const goHome = () => {
    if (onNavigate) onNavigate('/')
    else if (onOpenHome) onOpenHome()
    else window.location.assign('/')
  }

  const refresh = useCallback(async () => {
    const token = readToken()
    if (!token) {
      setAccount(null)
      setIsAdmin(false)
      setMarkdown(null)
      return
    }
    try {
      const me = await fetch('/api/me', { headers: authHeaders() })
      if (!me.ok) {
        persistToken(null)
        setAccount(null)
        setIsAdmin(false)
        setMarkdown(null)
        return
      }
      const data = (await me.json()) as {
        user?: { name?: string; isAdmin?: boolean }
      }
      const admin = Boolean(data.user?.isAdmin)
      setAccount(data.user?.name ?? null)
      setIsAdmin(admin)
      if (!admin) {
        setMarkdown(null)
        setError('Wiki jest tylko dla admina.')
        return
      }
      const doc = new URLSearchParams(window.location.search).get('doc')
      const wikiUrl = doc ? `/api/wiki?doc=${encodeURIComponent(doc)}` : '/api/wiki'
      const wiki = await fetch(wikiUrl, { headers: authHeaders() })
      const body = (await wiki.json()) as { markdown?: string; error?: string }
      if (!wiki.ok || !body.markdown) {
        setMarkdown(null)
        setError(body.error ?? 'nie udało się wczytać wiki')
        return
      }
      setError(null)
      setMarkdown(body.markdown)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'błąd sieci')
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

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
      setPassword('')
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'błąd sieci')
    } finally {
      setBusy(false)
    }
  }

  const headings = useMemo(
    () => (markdown ? wikiHeadings(markdown).filter((h) => h.level <= 2) : []),
    [markdown],
  )
  const visible = headings.filter((h) =>
    h.text.toLowerCase().includes(query.trim().toLowerCase()),
  )

  return (
    <div className="site-root">
      <div className="site-shell site-wiki">
        <SiteChrome current="wiki" onNavigate={onNavigate} />

        {!account ? (
          <form className="site-edit-form beza-sheet" onSubmit={login}>
            <h1>Wiki admina</h1>
            <p>Strona, gry, host i aktualizacje. Zaloguj się kontem admin.</p>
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
            {error ? <p className="site-error">{error}</p> : null}
            <button className="site-btn filled" type="submit" disabled={busy}>
              {busy ? 'Logowanie…' : 'Zaloguj'}
            </button>
          </form>
        ) : !isAdmin ? (
          <section className="site-about">
            <h2>Tylko admin</h2>
            <p>
              Konto {account} nie ma uprawnień admina. Wiki zostaje zamknięta.
            </p>
            {error ? <p className="site-error">{error}</p> : null}
            <button type="button" className="site-btn outline" onClick={goHome}>
              Wstecz
            </button>
          </section>
        ) : markdown ? (
          <div className="beza-split">
            <aside>
              <p className="site-hero-kicker">Wiki</p>
              <label className="site-edit-form">
                Szukaj w spisie
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <div className="beza-list">
                {visible.map((heading) => (
                  <button
                    key={heading.id}
                    type="button"
                    className={activeId === heading.id ? 'is-on' : ''}
                    onClick={() => {
                      setActiveId(heading.id)
                      document.getElementById(heading.id)?.scrollIntoView({
                        block: 'start',
                      })
                    }}
                  >
                    {heading.text}
                  </button>
                ))}
              </div>
            </aside>
            <article className="site-wiki-body">{renderWikiMarkdown(markdown)}</article>
          </div>
        ) : (
          <p>{error ?? 'Wczytywanie wiki…'}</p>
        )}
      </div>
    </div>
  )
}
