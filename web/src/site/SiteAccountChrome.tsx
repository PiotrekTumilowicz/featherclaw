import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from 'react'
import {
  authHeaders,
  fetchMe,
  persistToken,
  type AuthUser,
} from './authSession'

type Props = {
  onOpenEdit?: () => void
}

/**
 * Logowanie / konto w chrome BezaSpace (`/`), bez wchodzenia w `/play`.
 * Ta sama sesja Bearer `fc-token` co lobby i edytor.
 */
export function SiteAccountChrome({ onOpenEdit }: Props) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [open, setOpen] = useState(false)
  const [nick, setNick] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pwOpen, setPwOpen] = useState(false)
  const [pwCurrent, setPwCurrent] = useState('')
  const [pwNew, setPwNew] = useState('')
  const [pwConfirm, setPwConfirm] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwNotice, setPwNotice] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  const refresh = useCallback(async () => {
    const me = await fetchMe()
    setUser(me)
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (!open) return
    function onDoc(e: Event) {
      const el = rootRef.current
      if (!el || !(e.target instanceof Node)) return
      if (!el.contains(e.target)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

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
      const data = (await res.json()) as {
        token?: string
        user?: { name?: string; isAdmin?: boolean }
        error?: string
      }
      if (!res.ok || !data.token || !data.user?.name) {
        setError(data.error ?? 'logowanie nieudane')
        return
      }
      persistToken(data.token)
      const me = await fetchMe()
      setUser(
        me ?? {
          name: data.user.name,
          isAdmin: Boolean(data.user.isAdmin),
          isGm: Boolean(
            (data.user as { isGm?: boolean }).isGm || data.user.isAdmin,
          ),
          memberships: [],
        },
      )
      setPassword('')
      setError(null)
      setPwOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'błąd sieci')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    setBusy(true)
    setError(null)
    try {
      await fetch('/api/logout', {
        method: 'POST',
        headers: authHeaders(),
      })
    } catch {
      /* sesja lokalna i tak znika */
    } finally {
      persistToken(null)
      setUser(null)
      setPwOpen(false)
      setPwCurrent('')
      setPwNew('')
      setPwConfirm('')
      setPwError(null)
      setPwNotice(null)
      setBusy(false)
      setOpen(false)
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
      const raw = await res.text()
      let data: { error?: string; ok?: boolean } = {}
      try {
        data = raw ? (JSON.parse(raw) as { error?: string; ok?: boolean }) : {}
      } catch {
        setPwError(
          res.ok
            ? 'serwer zwrócił nie-JSON'
            : `błąd serwera (HTTP ${res.status})`,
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

  function goEdit(e: MouseEvent) {
    if (!onOpenEdit) return
    e.preventDefault()
    setOpen(false)
    onOpenEdit()
  }

  const triggerLabel = user ? user.name : 'Zaloguj'

  return (
    <div className="site-account" ref={rootRef}>
      <button
        type="button"
        className="site-nav-link site-account-trigger"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((o) => !o)}
      >
        {triggerLabel}
      </button>
      {open ? (
        <div className="site-account-panel" role="menu">
          {user ? (
            <>
              <p className="site-account-status">
                Zalogowany: {user.name}
                {user.isAdmin ? ' · admin' : null}
              </p>
              {user.isAdmin ? (
                <a
                  className="site-account-link"
                  href="/edit"
                  role="menuitem"
                  onClick={goEdit}
                >
                  Edit
                </a>
              ) : null}
              <button
                type="button"
                role="menuitem"
                className="site-account-action"
                onClick={() => {
                  setPwOpen((o) => !o)
                  setPwError(null)
                  setPwNotice(null)
                }}
              >
                Zmień hasło {pwOpen ? '▲' : '▼'}
              </button>
              {pwOpen ? (
                <form className="site-account-form" onSubmit={changePassword}>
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
                  {pwError ? (
                    <p className="site-edit-error">{pwError}</p>
                  ) : null}
                  {pwNotice ? (
                    <p className="site-edit-notice">{pwNotice}</p>
                  ) : null}
                  <button
                    className="site-btn outline"
                    type="submit"
                    disabled={pwBusy}
                  >
                    Zapisz hasło
                  </button>
                </form>
              ) : null}
              <button
                type="button"
                role="menuitem"
                className="site-account-action"
                disabled={busy}
                onClick={() => void logout()}
              >
                Wyloguj
              </button>
            </>
          ) : (
            <form
              className="site-account-form"
              onSubmit={(e) => {
                e.preventDefault()
                void submitAuth('login')
              }}
            >
              <p className="site-account-status">Gość — wpisy publiczne OK</p>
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
              <div className="site-account-actions">
                <button
                  className="site-btn outline"
                  type="submit"
                  disabled={busy}
                >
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
        </div>
      ) : null}
    </div>
  )
}
