/**
 * Panele MG — design book §3–4 (v1.2).
 *
 * Reguła:
 *  · ☰ (AccountMenu) = wąskie menu chromu: login, palety, widok.
 *  · Dock = tryby pracy na CAŁYM stage (nie drawer 1:3).
 *  · Drawer z prawej zostawiamy tylko gdy kiedyś wróci coś
 *    „przy stole, na chwilę” — dziś dock go nie używa.
 */
import { useEffect, type ReactNode } from 'react'

export type GmPanelId =
  | 'table'
  | 'scenes'
  | 'map'
  | 'rolls'
  | 'heroes'
  | 'edit'
  | 'marker'
  | 'journal'
  | 'feedback'

/**
 * Stół = prowadzenie (HUD). Reszta = prep (pełny workspace).
 * `table` nie otwiera workspace — wraca do stołu.
 */
/**
 * Mapa nie ma osobnego przycisku w docku — wchodzi się ze Sceny → „Edytuj mapę”.
 * `map` zostaje jako GmPanelId (workspace edytora).
 */
export const GM_DOCK: { id: GmPanelId; label: string }[] = [
  { id: 'table', label: 'Stół' },
  { id: 'scenes', label: 'Sceny' },
  { id: 'rolls', label: 'Rzuty' },
  { id: 'heroes', label: 'Bohaterowie' },
  { id: 'edit', label: 'Edycja' },
  { id: 'marker', label: 'Pionek' },
  { id: 'journal', label: 'Dziennik' },
  { id: 'feedback', label: 'Zeszyt' },
]

export const GM_PREP_PANELS: GmPanelId[] = [
  'scenes',
  'map',
  'rolls',
  'heroes',
  'edit',
  'marker',
  'journal',
  'feedback',
]

export function isPrepPanel(
  id: GmPanelId | null,
): id is Exclude<GmPanelId, 'table'> {
  return id !== null && id !== 'table'
}

export const GM_WORKSPACE_TITLES: Record<
  Exclude<GmPanelId, 'table'>,
  string
> = {
  scenes: 'Sceny sesji',
  map: 'Edytor mapy',
  rolls: 'Rzuty',
  heroes: 'Bohaterowie',
  edit: 'Edycja sceny i postaci',
  marker: 'Nowy pionek',
  journal: 'Dziennik sesji',
  feedback: 'Zeszyt MG — lore, bestiariusz, notatki, feedback',
}

type WorkspaceProps = {
  title: string
  onClose: () => void
  children: ReactNode
  /** map = własny layout assety|mapa; default = pełna szerokość. */
  variant?: 'default' | 'map'
}

/** Pełny obszar stage pod dockiem — nie wąski drawer. */
export function GmWorkspace({
  title,
  onClose,
  children,
  variant = 'default',
}: WorkspaceProps) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className={
        'ps-workspace' + (variant === 'map' ? ' ps-workspace-map' : '')
      }
      role="region"
      aria-label={title}
    >
      {variant === 'map' ? (
        children
      ) : (
        <>
          <header className="ps-workspace-head">
            <h2>{title}</h2>
            <button
              type="button"
              className="ps-workspace-close"
              aria-label="Zamknij"
              onClick={onClose}
            >
              ✕
            </button>
          </header>
          <div className="ps-workspace-body">{children}</div>
        </>
      )}
    </div>
  )
}

/** @deprecated Dock nie używa drawera — zostawione gdyby wrócił overlay „przy stole”. */
export function GmDrawer({
  title,
  open,
  onClose,
  children,
  blocking = true,
}: {
  title: string
  open: boolean
  onClose: () => void
  children: ReactNode
  blocking?: boolean
}) {
  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className={
        'ps-drawer-root' + (blocking ? '' : ' is-nonblocking')
      }
    >
      {blocking ? (
        <button
          type="button"
          className="ps-drawer-backdrop"
          aria-label="Zamknij panel"
          onClick={onClose}
        />
      ) : null}
      <aside
        className="ps-drawer"
        role="dialog"
        aria-modal={blocking}
        aria-label={title}
      >
        <header className="ps-drawer-head">
          <h2>{title}</h2>
          <button
            type="button"
            className="ps-drawer-close"
            aria-label="Zamknij"
            onClick={onClose}
          >
            ✕
          </button>
        </header>
        <div className="ps-drawer-body">{children}</div>
      </aside>
    </div>
  )
}
