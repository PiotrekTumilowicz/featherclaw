/**
 * Menu burger jak Featherclaw: widok MG/gracz + konto + palety.
 * Chrome = jedna belka z marką — bez drugiego paska „PAS SNÓW”.
 */
import { useEffect, useRef, useState } from 'react'
import {
  login,
  logout,
  readSession,
  register,
  type AuthUser,
} from './auth'
import { PALETTES, type PaletteId } from './palettes'

export type ViewMode = 'gm' | 'player'

type Props = {
  palette: PaletteId
  onPalette: (id: PaletteId) => void
  view: ViewMode
  onView: (view: ViewMode) => void
  viewDisabled?: boolean
}

export function AccountMenu({
  palette,
  onPalette,
  view,
  onView,
  viewDisabled = false,
}: Props) {
  const [open, setOpen] = useState(false)
  const [account, setAccount] = useState<AuthUser | null>(() => readSession())
  const [authName, setAuthName] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authError, setAuthError] = useState<string | null>(null)
  const [authBusy, setAuthBusy] = useState(false)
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
      const result =
        mode === 'login'
          ? await login(authName, authPassword)
          : await register(authName, authPassword)
      if (!result.ok) {
        setAuthError(result.error)
        return
      }
      setAccount(result.user)
      setAuthPassword('')
      setAuthError(null)
    } finally {
      setAuthBusy(false)
    }
  }

  function doLogout() {
    logout()
    setAccount(null)
    setOpen(false)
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
          <div className="ps-account-row" role="group" aria-label="Widok">
            <span className="ps-account-row-label">
              Widok · {view === 'gm' ? 'Prowadzący' : 'Gracz'}
            </span>
            <label className="ps-view-select">
              <select
                value={view}
                disabled={viewDisabled}
                onChange={(e) => onView(e.target.value as ViewMode)}
              >
                <option value="gm">Prowadzący</option>
                <option value="player">Gracz</option>
              </select>
            </label>
          </div>

          <p className="ps-account-status">
            {account ? `Zalogowany: ${account.name}` : 'Gość'}
          </p>

          {account ? (
            <button type="button" role="menuitem" onClick={doLogout}>
              Wyloguj
            </button>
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
              <small className="ps-account-hint">
                Prototyp lokalny — konta w tej przeglądarce.
              </small>
            </div>
          )}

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
