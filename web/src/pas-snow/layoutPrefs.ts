/** Preferencje układu Pas Snów (localStorage). */

export const CRT_KEY = 'pas-snow-crt'
/** v2: bez przycisku Mapa w docku (edytor tylko ze Sceny). */
export const DOCK_ORDER_KEY = 'pas-snow-dock-order-v2'
export const DOCK_REARRANGE_KEY = 'pas-snow-dock-rearrange'
export const PANELS_LOCKED_KEY = 'pas-snow-panels-locked'

export function loadCrtOn(): boolean {
  try {
    const site = localStorage.getItem('fc-crt')
    if (site === 'on') return true
    if (site === 'off') return false
    const v = localStorage.getItem(CRT_KEY)
    if (v === 'on') return true
    if (v === 'off') return false
  } catch {
    /* ignore */
  }
  // Na Pas Snów domyślnie wyłączone — czytelność menu.
  return false
}

export function saveCrtOn(on: boolean) {
  try {
    localStorage.setItem(CRT_KEY, on ? 'on' : 'off')
  } catch {
    /* ignore */
  }
}

export function loadDockRearrange(): boolean {
  try {
    return localStorage.getItem(DOCK_REARRANGE_KEY) === '1'
  } catch {
    return false
  }
}

export function saveDockRearrange(on: boolean) {
  try {
    localStorage.setItem(DOCK_REARRANGE_KEY, on ? '1' : '0')
  } catch {
    /* ignore */
  }
}

export function loadPanelsLocked(): boolean {
  try {
    return localStorage.getItem(PANELS_LOCKED_KEY) === '1'
  } catch {
    return false
  }
}

export function savePanelsLocked(on: boolean) {
  try {
    localStorage.setItem(PANELS_LOCKED_KEY, on ? '1' : '0')
  } catch {
    /* ignore */
  }
}

export function loadDockOrder(defaultIds: string[]): string[] {
  try {
    const raw = localStorage.getItem(DOCK_ORDER_KEY)
    if (!raw) return defaultIds
    const parsed = JSON.parse(raw) as string[]
    if (!Array.isArray(parsed)) return defaultIds
    const known = new Set(defaultIds)
    const next = parsed.filter((id) => known.has(id))
    for (const id of defaultIds) {
      if (!next.includes(id)) next.push(id)
    }
    return next
  } catch {
    return defaultIds
  }
}

export function saveDockOrder(ids: string[]) {
  try {
    localStorage.setItem(DOCK_ORDER_KEY, JSON.stringify(ids))
  } catch {
    /* ignore */
  }
}

export function resetLayoutPrefs() {
  try {
    localStorage.removeItem(DOCK_ORDER_KEY)
    localStorage.removeItem(DOCK_REARRANGE_KEY)
    localStorage.removeItem(PANELS_LOCKED_KEY)
    localStorage.removeItem('pas-snow-panel-layout-v1')
    localStorage.removeItem('pas-snow-map-scale-v1')
  } catch {
    /* ignore */
  }
}
