/** Pozycje paneli stołu (Photoshop-like) — localStorage. */

export type PanelRect = {
  x: number
  y: number
  w: number
  h: number
}

export type TablePanelId =
  | 'map'
  | 'tokens'
  | 'card'
  | 'roll'
  | 'tools'
  | 'notes'

export const PANEL_LAYOUT_KEY = 'pas-snow-panel-layout-v1'
export const MAP_SCALE_KEY = 'pas-snow-map-scale-v1'

export const DEFAULT_PANEL_LAYOUT: Record<TablePanelId, PanelRect> = {
  map: { x: 8, y: 8, w: 62, h: 78 },
  tools: { x: 8, y: 88, w: 62, h: 10 },
  tokens: { x: 72, y: 8, w: 26, h: 18 },
  notes: { x: 72, y: 28, w: 26, h: 34 },
  card: { x: 72, y: 28, w: 26, h: 34 },
  roll: { x: 72, y: 64, w: 26, h: 34 },
}

export function loadPanelLayout(): Record<TablePanelId, PanelRect> {
  try {
    const raw = localStorage.getItem(PANEL_LAYOUT_KEY)
    if (!raw) return structuredClone(DEFAULT_PANEL_LAYOUT)
    const parsed = JSON.parse(raw) as Partial<Record<TablePanelId, PanelRect>>
    const next = structuredClone(DEFAULT_PANEL_LAYOUT)
    for (const id of Object.keys(DEFAULT_PANEL_LAYOUT) as TablePanelId[]) {
      const r = parsed[id]
      if (!r) continue
      next[id] = {
        x: clamp(Number(r.x) || next[id].x, 0, 92),
        y: clamp(Number(r.y) || next[id].y, 0, 92),
        w: clamp(Number(r.w) || next[id].w, 14, 96),
        h: clamp(Number(r.h) || next[id].h, 12, 96),
      }
    }
    return next
  } catch {
    return structuredClone(DEFAULT_PANEL_LAYOUT)
  }
}

export function savePanelLayout(layout: Record<TablePanelId, PanelRect>) {
  try {
    localStorage.setItem(PANEL_LAYOUT_KEY, JSON.stringify(layout))
  } catch {
    /* ignore */
  }
}

export function loadMapScale(): number {
  try {
    const n = Number(localStorage.getItem(MAP_SCALE_KEY))
    // Stare 170%+ ucinało mapę (transform+overflow) — wróć do dopasowania.
    if (Number.isFinite(n) && n >= 0.75 && n <= 2) {
      if (n > 1.05) return 1
      return Math.round(n * 20) / 20
    }
  } catch {
    /* ignore */
  }
  return 1
}

export function saveMapScale(scale: number) {
  try {
    localStorage.setItem(MAP_SCALE_KEY, String(scale))
  } catch {
    /* ignore */
  }
}

export function resetPanelLayoutStorage() {
  try {
    localStorage.removeItem(PANEL_LAYOUT_KEY)
    localStorage.removeItem(MAP_SCALE_KEY)
  } catch {
    /* ignore */
  }
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}
