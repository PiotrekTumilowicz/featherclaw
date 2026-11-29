/** Kosmetyczne portrety przy stole — NIE ujawniają roli. */
const modules = import.meta.glob('./assets/seats/portrait-*.png', {
  eager: true,
  import: 'default',
}) as Record<string, string>

export const SEAT_PORTRAITS: string[] = Object.keys(modules)
  .sort()
  .map((k) => modules[k]!)

export const SEAT_PORTRAIT_NAMES = [
  'owl',
  'falcon',
  'sparrow',
  'crest',
  'scarf',
  'sleepy',
  'grumpy',
  'raven',
  'magpie',
  'eagle',
  'hoopoe',
  'jackdaw',
] as const

export function seatPortraitIndex(seed: string): number {
  let h = 0
  for (let i = 0; i < seed.length; i++) {
    h = (h + seed.charCodeAt(i) * (i + 3)) % 997
  }
  return h % Math.max(SEAT_PORTRAITS.length, 1)
}
