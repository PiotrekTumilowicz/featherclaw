/**
 * Opisy wyniku k6-4 — 1:1 z `getDescription` (`docs/zrodla/kod-cd.txt`).
 * Dlaczego osobna funkcja: UI i dziennik pokazują ten sam tekst/klasę CSS.
 * Insight: kolejność if-ów ma znaczenie (najpierw 14, potem powyżej, potem poniżej).
 */
import type { RollDescription } from './types'

export function describeTotal(total: number): RollDescription {
  if (total === 14) {
    return { text: 'Doskonale przeciętny rzut', className: 'average' }
  }
  if (total >= 15 && total <= 16) {
    return { text: 'Górne granice normy', className: 'above' }
  }
  if (total >= 17 && total <= 18) {
    return { text: 'Rzut odrobinę powyżej przeciętnej', className: 'above' }
  }
  if (total >= 19 && total <= 22) {
    return { text: 'Rzut powyżej przeciętnej', className: 'above' }
  }
  if (total >= 23 && total <= 26) {
    return { text: 'Rzut znacznie powyżej przeciętnej', className: 'above' }
  }
  if (total >= 27 && total <= 34) {
    return { text: 'Krytycznie wysoki rzut', className: 'above' }
  }
  if (total >= 35 && total <= 40) {
    return { text: 'Ekstremalnie wysoki rzut', className: 'above' }
  }
  if (total >= 41) {
    const repetitions = 1 + Math.ceil((total - 40) / 5)
    const words = Array(repetitions).fill('ekstremalnie')
    words[0] = 'Ekstremalnie'
    return { text: words.join(' ') + ' wysoki rzut', className: 'above' }
  }
  if (total >= 12 && total <= 13) {
    return { text: 'Dolne granice normy', className: 'below' }
  }
  if (total >= 10 && total <= 11) {
    return { text: 'Rzut odrobinę poniżej przeciętnej', className: 'below' }
  }
  if (total >= 6 && total <= 9) {
    return { text: 'Rzut poniżej przeciętnej', className: 'below' }
  }
  if (total >= 2 && total <= 5) {
    return { text: 'Rzut znacznie poniżej przeciętnej', className: 'below' }
  }
  if (total >= -6 && total <= 1) {
    return { text: 'Krytycznie niski rzut', className: 'below' }
  }
  if (total >= -12 && total <= -7) {
    return { text: 'Ekstremalnie niski rzut', className: 'below' }
  }

  const repetitions = 1 + Math.ceil((-12 - total) / 5)
  const words = Array(repetitions).fill('ekstremalnie')
  words[0] = 'Ekstremalnie'
  return { text: words.join(' ') + ' niski rzut', className: 'below' }
}
