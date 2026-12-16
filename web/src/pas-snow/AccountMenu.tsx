/**
 * Menu burger: widok MG/gracz (tylko dla MG) + konto BezaSpace + palety.
 * Konrad = MG po zalogowaniu nickiem Konrad (flaga isGm z /api/me).
 */
import { useEffect, useRef, useState } from 'react'
import {
  authHeaders,
  fetchMe,
  persistToken,
  type AuthUser,
} from '../site/authSession'
import { nickIsGm } from './roles'
import { PALETTES, type PaletteId } from './palettes'

export type ViewMode = 'gm' | 'player'

type Props = {
  palette: PaletteId
  onPalette: (id: PaletteId) => void
  view: ViewMode
  onView: (view: ViewMode) => void
  viewDisabled?: boolean
  /** Sesja + rola — rodzic steruje widokiem MG. */
  account: AuthUser | null
  onAccount: (user: AuthUser | null) => void
  canUseGm: boolean
  crtOn: boolean
  onCrt: (on: boolean) => void
  panelsLocked: boolean
  onPanelsLocked: (on: boolean) => void
  onResetLayout: () => void
  fontScale: number
  onFontScale: (scale: number) => void
}

export function AccountMenu({
  palette,
  onPalette,
  view,
  onView,
  viewDisabled = false,
  account,
  onAccount,
  canUseGm,
  crtOn,
  onCrt,
  panelsLocked,
  onPanelsLocked,
  onResetLayout,
  fontScale,
  onFontScale,
}: Props) {
  const [open, setOpen] = useState(false)
  const [authName, setAuthName] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [authBusy, setAuthBusy] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  const [pwCurrent, setPwCurrent] = useState('')
  const [pwNew, setPwNew] = useState('')
  const [pwConfirm, setPwConfirm] = useState('')
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwNotice, setPwNotice] = useState<string | null>(null)
  const [pwBusy, setPwBusy] = useState(false)
  const menuRef = useRef<HTMLDivElement | null>(null)

  const paletteLabel =
    PALETTES.find((p) => p.id === palette)?.label ?? palette

  useEffect(() => {
    if (!open) return
    function onDoc(e: MouseEvent) {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false)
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

  function shiftPalette(delta: number) {
    const i = PALETTES.findIndex((p) => p.id === palette)
    const next = PALETTES[(i + delta + PALETTES.length) % PALETTES.length]
    onPalette(next.id)
  }

  async function submitAuth(mode: 'login' | 'register') {
    setAuthBusy(true)
    setAuthError(null)
    try {
      const res = await fetch(
        mode === 'login' ? '/api/login' : '/api/register',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: authName, password: authPassword }),
        },
      )
      const data = (await res.json()) as {
        token?: string
        user?: { name?: string; isAdmin?: boolean; isGm?: boolean }
        error?: string
      }
      if (!res.ok || !data.token || !data.user?.name) {
        setAuthError(data.error || 'logowanie nieudane')
        return
      }
      persistToken(data.token)
      const me = (await fetchMe()) ?? {
        name: data.user.name,
        isAdmin: Boolean(data.user.isAdmin),
        isGm:
          Boolean(data.user.isGm) ||
          Boolean(data.user.isAdmin) ||
          nickIsGm(data.user.name),
        memberships: [],
      }
      onAccount(me)
      setAuthPassword('')
      setAuthError(null)
      if (me.isGm || nickIsGm(me.name)) onView('gm')
      else onView('player')
    } finally {
      setAuthBusy(false)
    }
  }

  async function doLogout() {
    try {
      await fetch('/api/logout', {
        method: 'POST',
        headers: authHeaders(),
      })
    } catch {
      /* ignore */
    }
    persistToken(null)
    onAccount(null)
    onView('player')
    setOpen(false)
  }

  async function changePassword() {
    setPwBusy(true)
    setPwError(null)
    setPwNotice(null)
    if (!pwCurrent.trim() || !pwNew.trim()) {
      setPwError('podaj obecne i nowe hasło')
      setPwBusy(false)
      return
    }
    if (!pwConfirm.trim()) {
      setPwError('potwierdź nowe hasło')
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
        setPwError(data.error || `nie udało się zmienić hasła (${res.status})`)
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
    <div className="ps-account-menu" ref={menuRef}>
      <button
        type="button"
        className="ps-account-burger"
        aria-label="Menu"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="ps-burger-lines" aria-hidden>
          <span />
          <span />
          <span />
        </span>
      </button>

      {open ? (
        <div className="ps-account-panel" role="menu">
          {canUseGm ? (
            <div className="ps-account-row" role="group" aria-label="Widok">
              <span className="ps-account-row-label">
                Widok · {view === 'gm' ? 'Mistrz gry' : 'Gracz'}
              </span>
              <label className="ps-view-select">
                <select
                  value={view}
                  disabled={viewDisabled}
                  onChange={(e) => onView(e.target.value as ViewMode)}
                >
                  <option value="gm">Mistrz gry</option>
                  <option value="player">Gracz</option>
                </select>
              </label>
            </div>
          ) : null}

          {account ? (
            <p className="ps-account-status">
              {`Zalogowany: ${account.name}${
                canUseGm ? ' · MG' : ''
              }${account.isAdmin ? ' · admin' : ''}`}
            </p>
          ) : null}

          {account ? (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setPwOpen((o) => !o)
                  setPwError(null)
                  setPwNotice(null)
                }}
              >
                Zmień hasło {pwOpen ? '▲' : '▼'}
              </button>
              {pwOpen ? (
                <div className="ps-auth-form">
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
                    Potwierdź
                    <input
                      type="password"
                      value={pwConfirm}
                      autoComplete="new-password"
                      onChange={(e) => setPwConfirm(e.target.value)}
                    />
                  </label>
                  {pwError ? <p className="ps-auth-error">{pwError}</p> : null}
                  {pwNotice ? <p className="ps-feedback-msg">{pwNotice}</p> : null}
                  <button
                    type="button"
                    disabled={pwBusy}
                    onClick={() => void changePassword()}
                  >
                    Zapisz hasło
                  </button>
                </div>
              ) : null}
              <button type="button" role="menuitem" onClick={() => void doLogout()}>
                Wyloguj
              </button>
            </>
          ) : (
            <div className="ps-auth-form">
              <label>
                Nick
                <input
                  value={authName}
                  autoComplete="username"
                  onChange={(e) => setAuthName(e.target.value)}
                />
              </label>
              <label>
                Hasło
                <input
                  type="password"
                  value={authPassword}
                  autoComplete="current-password"
                  onChange={(e) => setAuthPassword(e.target.value)}
                />
              </label>
              {authError ? (
                <p className="ps-auth-error">{authError}</p>
              ) : null}
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void submitAuth('login')}
              >
                Zaloguj
              </button>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void submitAuth('register')}
              >
                Załóż konto
              </button>
            </div>
          )}

          <div className="ps-account-row" role="group" aria-label="Opcje układu">
            <span className="ps-account-row-label">Opcje</span>
            <label className="ps-option-check">
              <input
                type="checkbox"
                checked={crtOn}
                onChange={(e) => onCrt(e.target.checked)}
              />{' '}
              CRT (scanline)
            </label>
            {canUseGm ? (
              <label className="ps-option-check">
                <input
                  type="checkbox"
                  checked={panelsLocked}
                  onChange={(e) => onPanelsLocked(e.target.checked)}
                />{' '}
                Zablokuj panele
              </label>
            ) : null}
            <label className="ps-font-scale">
              <span>Rozmiar tekstu</span>
              <select
                value={String(fontScale)}
                onChange={(e) => onFontScale(Number(e.target.value))}
                aria-label="Rozmiar tekstu"
              >
                <option value="0.9">Mały</option>
                <option value="1">Normalny</option>
                <option value="1.1">Duży</option>
                <option value="1.25">Większy</option>
                <option value="1.4">Największy</option>
              </select>
            </label>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onResetLayout()
                setOpen(false)
              }}
            >
              Reset układu
            </button>
          </div>

          <div className="ps-account-row" role="group" aria-label="Paleta">
            <span className="ps-account-row-label">Kolor · {paletteLabel}</span>
            <div className="ps-palette-picker">
              <button
                type="button"
                onClick={() => shiftPalette(-1)}
                aria-label="Poprzednia paleta"
              >
                ◀
              </button>
              <span className="ps-palette-name">{paletteLabel}</span>
              <button
                type="button"
                onClick={() => shiftPalette(1)}
                aria-label="Następna paleta"
              >
                ▶
              </button>
            </div>
            <div
              className="ps-palette-swatches"
              role="listbox"
              aria-label="Wybór palety"
            >
              {PALETTES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="option"
                  aria-selected={palette === p.id}
                  data-ps-swatch={p.id}
                  className={
                    'ps-menu-swatch' + (palette === p.id ? ' is-active' : '')
                  }
                  title={p.label}
                  onClick={() => onPalette(p.id)}
                >
                  {p.label.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
