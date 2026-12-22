import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { BezaMark } from './SceneCanvas'
import { DisplayToggle } from './DisplayToggle'
import { SITE_NAME } from './brand'
import {
  authHeaders,
  fetchMe,
  persistToken,
  type AuthUser,
} from './authSession'

export type ChromePage =
  | 'blog'
  | 'play'
  | 'pas'
  | 'tap'
  | 'edit'
  | 'wiki'
  | 'konto'

type Props = {
  current: ChromePage
  onNavigate?: (path: string) => void
  crt?: { on: boolean; set: (value: boolean) => void }
  extra?: ReactNode
}

const LINKS: { page: ChromePage; href: string; label: string }[] = [
  { page: 'blog', href: '/', label: 'Blog' },
  { page: 'play', href: '/play', label: 'Featherclaw' },
  { page: 'pas', href: '/pas-snow', label: 'Pas Snów' },
  { page: 'tap', href: '/tap-tap', label: 'Tap Tap' },
]

export function SiteChrome({ current, onNavigate, extra, crt }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const menuRef = useRef<HTMLButtonElement>(null)
  const [user, setUser] = useState<AuthUser | null>(null)
  const [nick, setNick] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void fetchMe().then(setUser)
  }, [])

  function openMenu() {
    dialogRef.current?.showModal()
  }

  function closeMenu() {
    dialogRef.current?.close()
    menuRef.current?.focus()
  }

  function go(e: MouseEvent<HTMLAnchorElement>, href: string) {
    closeMenu()
    if (!onNavigate) return
    e.preventDefault()
    onNavigate(href)
  }

  async function login() {
    setBusy(true)
    setAuthError(null)
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: nick, password }),
      })
      const data = (await res.json()) as { token?: string; error?: string }
      if (!res.ok || !data.token) {
        setAuthError(data.error ?? 'Nie udało się zalogować.')
        return
      }
      persistToken(data.token)
      window.location.reload()
    } catch {
      setAuthError('Brak połączenia.')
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
    window.location.reload()
  }

  return (
    <header className="beza-chrome">
      <a
        className="beza-chrome-brand"
        href="/"
        aria-label={SITE_NAME}
        onClick={(e) => go(e, '/')}
      >
        <BezaMark />
        <span>{SITE_NAME}</span>
      </a>
      <button
        ref={menuRef}
        type="button"
        className="beza-chrome-menu"
        aria-haspopup="dialog"
        aria-controls="beza-chrome-menu"
        onClick={openMenu}
      >
        Menu
      </button>
      <dialog
        ref={dialogRef}
        id="beza-chrome-menu"
        className="beza-menu"
        aria-labelledby="beza-menu-title"
        onClose={() => menuRef.current?.focus()}
      >
        <div className="beza-menu-head">
          <h2 id="beza-menu-title">Menu</h2>
          <button type="button" onClick={closeMenu}>
            Zamknij
          </button>
        </div>
        <div className="beza-menu-body">
          <div id="ps-session-slot" style={{display: 'contents'}} />
          <section>
            <h3>Nawigacja</h3>
            <nav className="beza-menu-links" aria-label="Nawigacja">
              {LINKS.map((link) => (
                <a
                  key={link.page}
                  className={
                    'beza-chrome-link' + (current === link.page ? ' is-active' : '')
                  }
                  href={link.href}
                  aria-current={current === link.page ? 'page' : undefined}
                  onClick={(e) => go(e, link.href)}
                >
                  {link.label}
                </a>
              ))}
            </nav>
          </section>
          <section>
            <h3>Konto</h3>
            {user ? (
              <div className="beza-menu-stack">
                <p className="beza-menu-user">
                  {user.name}
                  {user.isAdmin ? ' · admin' : user.isGm ? ' · MG' : ''}
                </p>
                <a href="/konto" onClick={(e) => go(e, '/konto')}>
                  Profil i zmiana hasła
                </a>
                <button type="button" disabled={busy} onClick={() => void logout()}>
                  Wyloguj
                </button>
              </div>
            ) : (
              <div className="beza-account-actions">
                <details className="beza-signin">
                  <summary>Zaloguj</summary>
                  <form
                    className="beza-menu-stack"
                    onSubmit={(e) => {
                      e.preventDefault()
                      void login()
                    }}
                  >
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
                    {authError ? <p className="beza-menu-error">{authError}</p> : null}
                    <button type="submit" disabled={busy}>
                      Zaloguj się
                    </button>
                  </form>
                </details>
                <a href="/konto" onClick={(e) => go(e, '/konto')}>
                  Załóż konto
                </a>
              </div>
            )}
          </section>
          <section>
            <h3>Wyświetlanie</h3>
            {extra}
            <DisplayToggle crt={crt} />
          </section>
          {user?.isAdmin ? (
            <section>
              <h3>Administracja</h3>
              <nav className="beza-menu-links" aria-label="Administracja">
                <a
                  className={
                    'beza-chrome-link' + (current === 'edit' ? ' is-active' : '')
                  }
                  href="/edit"
                  onClick={(e) => go(e, '/edit')}
                >
                  Edytor
                </a>
                <a
                  className={
                    'beza-chrome-link' + (current === 'wiki' ? ' is-active' : '')
                  }
                  href="/wiki"
                  onClick={(e) => go(e, '/wiki')}
                >
                  Wiki
                </a>
              </nav>
            </section>
          ) : null}
        </div>
      </dialog>
    </header>
  )
}
