/**
 * Pas Snów v1: localStorage (prototyp lokalny, ten sam klucz co makieta).
 * Później: osobna DB na grę (rozszerzenie istniejącego SQLite/auth BezaSpace) —
 * nie multi-DB w tym PR.
 *
 * Insight: JSON nie trzyma Map; terrain zapisujemy jako tablicę par.
 */
export const STORAGE_KEY = 'pas-snow-makieta-v1'

export function loadRawSession(): unknown | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as unknown
  } catch {
    return null
  }
}

export function saveRawSession(data: unknown): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Prototyp: brak storage nie blokuje sesji w pamięci.
  }
}
