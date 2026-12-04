/** Finał Kruka — mapowanie assetów i detekcja ścieżki bez zgadywania ról. */

import { SCENE } from './sceneAssets'

export type HitArtKey = 'puchacz' | 'sokol' | 'wrobel' | 'neutral'

/** Role z dedykowaną reakcją trafienia (klucze serwera Avalon). */
const HIT_BY_ROLE: Record<string, HitArtKey> = {
  merlin: 'puchacz',
  percival: 'sokol',
  servant: 'wrobel',
  dove: 'wrobel',
  tit: 'wrobel',
  swallow: 'wrobel',
}

export function hitArtForRole(role: string | null | undefined): HitArtKey {
  if (!role) return 'neutral'
  return HIT_BY_ROLE[role] ?? 'neutral'
}

export function hitArtSrc(key: HitArtKey): string | null {
  switch (key) {
    case 'puchacz':
      return SCENE.hitPuchacz
    case 'sokol':
      return SCENE.hitSokol
    case 'wrobel':
      return SCENE.hitWrobel
    default:
      return null
  }
}

/** 3 sukcesy misji → ścieżka Assassina (Avalon). Inne ended (3 fail / 5 reject) — bez sekwencji. */
export function endedViaAssassinPath(game: {
  missionResults?: Array<'success' | 'fail' | null> | null
  log?: Array<{ text: string }> | null
} | null): boolean {
  if (!game) return false
  const successes = (game.missionResults ?? []).filter((r) => r === 'success')
    .length
  if (successes >= 3) return true
  const log = game.log ?? []
  return log.some((e) => /Assassin\s*\(/i.test(e.text))
}

/**
 * Publiczny stan nie ujawnia roli celu.
 * Trafienie (evil) po ścieżce assassina = Merlin/Puchacz (wynik serwera: winner).
 * Pudło / nieznana rola = neutral (NIE puchacz).
 */
export function hitArtFromPublicOutcome(opts: {
  winner: string | null | undefined
  /** Opcjonalnie — tylko jeśli serwer kiedyś ujawni rolę (dziś zwykle brak). */
  revealedRole?: string | null
}): HitArtKey {
  if (opts.revealedRole) return hitArtForRole(opts.revealedRole)
  if (opts.winner === 'evil') return 'puchacz'
  return 'neutral'
}

export function parseAssassinLogTarget(log: Array<{ text: string }> | null | undefined): {
  hit: boolean
  targetName: string | null
} | null {
  if (!log?.length) return null
  for (let i = log.length - 1; i >= 0; i--) {
    const t = log[i]?.text ?? ''
    const hit = t.match(/Assassin\s*\([^)]+\)\s*trafia Merlina\s*\(([^)]+)\)/i)
    if (hit) return { hit: true, targetName: hit[1] ?? null }
    const miss = t.match(/Assassin\s*\([^)]+\)\s*pudłuje\s*\(([^)]+)\)/i)
    if (miss) return { hit: false, targetName: miss[1] ?? null }
  }
  return null
}

export const ASSASSIN_STORAGE_PREFIX = 'fc-assassin-finale:'

export function assassinStorageKey(roomId: string): string {
  return `${ASSASSIN_STORAGE_PREFIX}${roomId}`
}

export type AssassinFinaleStored = {
  /** Wynik już pokazany — nie odtwarzaj ataku po odświeżeniu. */
  resultSeen?: boolean
  pendingTargetId?: string | null
}
