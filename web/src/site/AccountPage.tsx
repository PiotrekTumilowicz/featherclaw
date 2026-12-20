import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  authHeaders,
  fetchMe,
  persistToken,
  type AuthUser,
} from './authSession'
import { PALETTE } from './pixel/scenes'
import { SiteChrome } from './SiteChrome'
import { SITE_DOMAIN, SITE_NAME } from './brand'
import './home.css'

type Props = {
  onNavigate?: (path: string) => void
}

export function AccountPage({ onNavigate }: Props) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [nick, setNick] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pwCurrent, setPwCurrent] = useState('')
  const [pwNew, setPwNew] = useState('')
  const [pwConfirm, setPwConfirm] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwNotice, setPwNotice] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setUser(await fetchMe())
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function submitAuth(mode: 'login' | 'register') {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(
        mode === 'login' ? '/api/login' : '/api/register',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: nick, password }),
        },
      )
      const raw = await res.text()
      let data: {
        token?: string
        user?: { name?: string }
        error?: string
      } = {}
      try {
        data = raw ? (JSON.parse(raw) as typeof data) : {}
      } catch {
        setError(
          res.ok ? 'serwer zwrócił nie-JSON' : `błąd serwera (HTTP ${res.status})`,
        )
        return
      }
      if (!res.ok || !data.token) {
        setError(data.error ?? `HTTP ${res.status}`)
        return
      }
      persistToken(data.token)
      setPassword('')
      await refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'błąd sieci')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    setBusy(true)
    try {
      await fetch('/api/logout', { method: 'POST', headers: authHeaders() })
    } catch {
      /* sesja lokalna i tak znika */
    }
    persistToken(null)
    setUser(null)
    setBusy(false)
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault()
    setPwBusy(true)
    setPwError(null)
    setPwNotice(null)
    if (pwNew !== pwConfirm) {
      setPwError('Nowe hasła nie są takie same.')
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
      const raw = await res.text()
      let data: { error?: string; ok?: boolean } = {}
      try {
        data = raw ? (JSON.parse(raw) as typeof data) : {}
      } catch {
        setPwError(
          res.ok ? 'serwer zwrócił nie-JSON' : `błąd serwera (HTTP ${res.status})`,
        )
        return
      }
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

  return (
    <div className="site-root">
      <div className="site-shell">
        <SiteChrome current="konto" onNavigate={onNavigate} />
        <article className="beza-sheet">
          <p className="site-hero-kicker">Konto</p>
          <h1 className="site-hero-title">
            {user ? `Witaj, ${user.name}` : 'Wejdź do BezaSpace'}
          </h1>
          {user ? (
            <>
              <p>
                Zalogowane konto {user.name}
                {user.isAdmin ? ' · admin' : ''}.
              </p>
              <div className="site-hero-actions">
                <a
                  className="site-btn filled"
                  href="/play"
                  onClick={(e) => {
                    if (!onNavigate) return
                    e.preventDefault()
                    onNavigate('/play')
                  }}
                >
                  Featherclaw
                </a>
                <a
                  className="site-btn outline"
                  href="/pas-snow"
                  onClick={(e) => {
                    if (!onNavigate) return
                    e.preventDefault()
                    onNavigate('/pas-snow')
                  }}
                >
                  Pas Snów
                </a>
                <button
                  type="button"
                  className="site-btn outline"
                  disabled={busy}
                  onClick={() => void logout()}
                >
                  Wyloguj
                </button>
              </div>
              <form className="site-edit-form" onSubmit={changePassword}>
                <h2>Zmiana hasła</h2>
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
                <button className="site-btn filled" type="submit" disabled={pwBusy}>
                  Zapisz hasło
                </button>
              </form>
            </>
          ) : (
            <form
              className="site-edit-form"
              onSubmit={(e) => {
                e.preventDefault()
                void submitAuth('login')
              }}
            >
              <label>
                Nazwa użytkownika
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
              <div className="site-hero-actions">
                <button className="site-btn filled" type="submit" disabled={busy}>
                  Zaloguj
                </button>
                <button
                  className="site-btn outline"
                  type="button"
                  disabled={busy}
                  onClick={() => void submitAuth('register')}
                >
                  Załóż konto
                </button>
              </div>
            </form>
          )}
        </article>
        <footer className="site-foot">
          <span>
            {SITE_NAME} · {SITE_DOMAIN}
          </span>
          <span className="site-palette" aria-hidden>
            {PALETTE.map((color) => (
              <i key={color} style={{ background: color }} />
            ))}
          </span>
        </footer>
      </div>
    </div>
  )
}
