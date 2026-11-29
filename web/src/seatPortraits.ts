/**
 * Kosmetyczne awatary stołu (fantasy-v1) — NIE ujawniają roli.
 * Każda postać: idle-01..04, fly-01..04, hidden.png
 */

export type SeatPose = 'idle' | 'fly' | 'hidden'

type SeatChar = {
  id: string
  idle: string[]
  fly: string[]
  hidden: string
}

const idleMods = import.meta.glob(
  './assets/seats/fantasy-v1/*/idle-*.png',
  { eager: true, import: 'default' },
) as Record<string, string>

const flyMods = import.meta.glob(
  './assets/seats/fantasy-v1/*/fly-*.png',
  { eager: true, import: 'default' },
) as Record<string, string>

const hiddenMods = import.meta.glob(
  './assets/seats/fantasy-v1/*/hidden.png',
  { eager: true, import: 'default' },
) as Record<string, string>

function charIdFromPath(path: string): string {
  const m = path.match(/fantasy-v1\/([^/]+)\//)
  return m?.[1] ?? path
}

function sortedUrls(mods: Record<string, string>, id: string): string[] {
  return Object.keys(mods)
    .filter((k) => k.includes(`/fantasy-v1/${id}/`))
    .sort()
    .map((k) => mods[k]!)
}

const ids = [
  ...new Set([
    ...Object.keys(idleMods).map(charIdFromPath),
    ...Object.keys(flyMods).map(charIdFromPath),
  ]),
].sort()

export const SEAT_CHARS: SeatChar[] = ids.map((id) => {
  const hiddenKey = Object.keys(hiddenMods).find((k) =>
    k.includes(`/fantasy-v1/${id}/`),
  )
  const idle = sortedUrls(idleMods, id)
  const fly = sortedUrls(flyMods, id)
  return {
    id,
    idle,
    fly: fly.length ? fly : idle,
    hidden: hiddenKey ? hiddenMods[hiddenKey]! : idle[0]!,
  }
})

/** @deprecated alias — liczba kosmetycznych skinów */
export const SEAT_PORTRAITS = SEAT_CHARS.map(
  (c) => c.idle[0] ?? c.hidden,
)

export function seatPortraitIndex(seed: string): number {
  let h = 0
  for (let i = 0; i < seed.length; i++) {
    h = (h + seed.charCodeAt(i) * (i + 3)) % 997
  }
  return h % Math.max(SEAT_CHARS.length, 1)
}

export function seatCharFor(seed: string): SeatChar {
  return SEAT_CHARS[seatPortraitIndex(seed)] ?? SEAT_CHARS[0]!
}

export function framesFor(char: SeatChar, pose: SeatPose): string[] {
  if (pose === 'hidden') return [char.hidden]
  if (pose === 'fly') return char.fly
  return char.idle
}
