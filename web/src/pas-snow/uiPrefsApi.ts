/**
 * Ustawienia UI per konto — GET/PUT /api/me/ui-prefs.
 * Lokalnie też localStorage; serwer wygrywa po zalogowaniu.
 */
import { authHeaders } from '../site/authSession'
import type { PanelRect, TablePanelId } from './panelLayout'
import {
  DEFAULT_PANEL_LAYOUT,
  saveMapScale,
  savePanelLayout,
} from './panelLayout'
import {
  saveCrtOn,
  saveDockOrder,
  savePanelsLocked,
} from './layoutPrefs'

export type PasSnowUiPrefs = {
  panelLayout?: Partial<Record<TablePanelId, PanelRect>>
  mapScale?: number
  dockOrder?: string[]
  panelsLocked?: boolean
  crtOn?: boolean
}

export type UserUiPrefs = {
  pasSnow?: PasSnowUiPrefs
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

export function normalizePanelLayout(
  partial?: Partial<Record<TablePanelId, PanelRect>> | null,
): Record<TablePanelId, PanelRect> {
  const next = structuredClone(DEFAULT_PANEL_LAYOUT)
  if (!partial) return next
  for (const id of Object.keys(DEFAULT_PANEL_LAYOUT) as TablePanelId[]) {
    const r = partial[id]
    if (!r) continue
    next[id] = {
      x: clamp(Number(r.x) || next[id].x, 0, 92),
      y: clamp(Number(r.y) || next[id].y, 0, 92),
      w: clamp(Number(r.w) || next[id].w, 14, 96),
      h: clamp(Number(r.h) || next[id].h, 12, 96),
    }
  }
  return next
}

export async function fetchUserUiPrefs(): Promise<UserUiPrefs | null> {
  try {
    const res = await fetch('/api/me/ui-prefs', { headers: authHeaders() })
    if (!res.ok) return null
    const data = (await res.json()) as { prefs?: UserUiPrefs | null }
    return data.prefs && typeof data.prefs === 'object' ? data.prefs : null
  } catch {
    return null
  }
}

export async function pushUserUiPrefs(
  prefs: UserUiPrefs,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/me/ui-prefs', {
      method: 'PUT',
      headers: authHeaders(),
      body: JSON.stringify({ prefs }),
    })
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      return {
        ok: false,
        error: data.error || `HTTP ${res.status}`,
      }
    }
    return { ok: true }
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'błąd sieci',
    }
  }
}

/** Zastosuj prefs Pas Snów do localStorage (źródło dla następnego mountu). */
export function applyPasSnowPrefsLocally(ps: PasSnowUiPrefs) {
  if (ps.panelLayout) {
    savePanelLayout(normalizePanelLayout(ps.panelLayout))
  }
  if (typeof ps.mapScale === 'number') saveMapScale(ps.mapScale)
  if (Array.isArray(ps.dockOrder)) {
    saveDockOrder(ps.dockOrder.filter((id) => id !== 'map'))
  }
  if (typeof ps.panelsLocked === 'boolean') savePanelsLocked(ps.panelsLocked)
  if (typeof ps.crtOn === 'boolean') saveCrtOn(ps.crtOn)
}
