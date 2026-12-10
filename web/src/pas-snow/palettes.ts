/**
 * Palety kolorystyczne — te same id/label co Featherclaw (bez PWC).
 * Dlaczego osobny plik: UI pickera + CSS `[data-ps-palette]` dzielą listę.
 * Insight: wartości hex trzymamy w CSS (jedno źródło wizualne); tu tylko id/label.
 */
export const PALETTES = [
  { id: 'roost', label: 'Roost' },
  { id: 'gris', label: 'Gris' },
  { id: 'gameboy', label: 'Game Boy' },
  { id: 'c64', label: 'C64' },
  { id: 'starboard', label: 'Starboard' },
  { id: 'goop', label: 'Goop' },
  { id: 'urine', label: 'Urine' },
  { id: 'grape', label: 'Grape' },
  { id: 'coffee', label: 'Coffee' },
  { id: 'chewed', label: 'Chewed Gum' },
  { id: 'tamagato', label: 'Tamagato' },
] as const

export type PaletteId = (typeof PALETTES)[number]['id']

/** Osobny klucz — nie nadpisuje `fc-palette` Featherclawa. */
export const PALETTE_STORAGE_KEY = 'pas-snow-palette'

export function loadPalette(): PaletteId {
  try {
    const saved = localStorage.getItem(PALETTE_STORAGE_KEY)
    if (saved && PALETTES.some((p) => p.id === saved)) {
      return saved as PaletteId
    }
    // Stare PWC → Roost
    if (saved === 'pwc-light' || saved === 'pwc-dark') {
      localStorage.setItem(PALETTE_STORAGE_KEY, 'roost')
    }
  } catch {
    /* private mode */
  }
  return 'roost'
}
