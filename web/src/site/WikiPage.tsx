import { DisplayToggle } from './DisplayToggle'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { authHeaders, persistToken, readToken } from './authSession'
import { SITE_NAME } from './brand'
import { renderWikiMarkdown } from './wikiMarkdown'
import './home.css'

type Props = {
  onOpenHome?: () => void
}

export function WikiPage({ onOpenHome }: Props) {
  const [nick, setNick] = useState('')
  const [password, setPassword] = useState('')
  const [account, setAccount] = useState<string | null>(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [markdown, setMarkdown] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const goHome = () => {
    if (onOpenHome) onOpenHome()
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

  return (
    <div className="site-root">
      <div className="site-shell site-wiki">
        <header className="site-top">
          <p className="site-brand">
            <img
              className="site-brand-logo"
              src="/beza-outline.png"
              alt=""
              width={18}
              height={18}
              decoding="async"
            />
            {SITE_NAME}
            <span className="site-brand-sub"> / wiki</span>
          </p>
          <nav className="site-nav" aria-label="Nawigacja">
            <a
              className="site-nav-link"
              href="/"
              onClick={(e) => {
                e.preventDefault()
                goHome()
              }}
            >
              Wstecz
            </a>
            <DisplayToggle />
          </nav>
        </header>

        {!account ? (
          <form className="site-edit-form" onSubmit={login}>
            <h2>Wiki admina</h2>
            <p>
              Strona, gry, host i aktualizacje. Zaloguj się kontem admin.
            </p>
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
            <button type="submit" disabled={busy}>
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
          </section>
        ) : markdown ? (
          <article className="site-wiki-body">{renderWikiMarkdown(markdown)}</article>
        ) : (
          <p>{error ?? 'Wczytywanie wiki…'}</p>
        )}
      </div>
    </div>
  )
}
