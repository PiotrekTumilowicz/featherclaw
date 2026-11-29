/** Warstwy sceny fantasy-v1 — stół / karty / UI (pocięte). */

import tableImg from './assets/seats/fantasy-v1/scene/table.png'
import councilNestImg from './assets/seats/fantasy-v1/scene/tables/gniazdo-rady.png'
import councilNestRimImg from './assets/seats/fantasy-v1/scene/tables/obrecz.png'
import councilNestFloorImg from './assets/seats/fantasy-v1/scene/tables/dno.png'
import handsImg from './assets/seats/fantasy-v1/scene/player-hands.png'
import wingOneImg from './assets/seats/fantasy-v1/scene/wing-one.png'
import seatFrameImg from './assets/seats/fantasy-v1/scene/ui/seat-frame.png'
import panelFrameImg from './assets/seats/fantasy-v1/scene/ui/panel-frame.png'
import cornerFrameImg from './assets/seats/fantasy-v1/scene/ui/corner-frame.png'
import buttonPrimaryImg from './assets/seats/fantasy-v1/scene/ui/button-primary.png'
import buttonDangerImg from './assets/seats/fantasy-v1/scene/ui/button-danger.png'
import buttonNeutralImg from './assets/seats/fantasy-v1/scene/ui/button-neutral.png'
import buttonDisabledImg from './assets/seats/fantasy-v1/scene/ui/button-disabled.png'
import statusBadgeImg from './assets/seats/fantasy-v1/scene/ui/status-badge.png'
import seatRingImg from './assets/seats/fantasy-v1/scene/ui/sliced/seat-ring.png'
/** Wspólny ukryty ptak — neutralny, bez wycieku roli/strony */
import publicHoodImg from './assets/seats/fantasy-v1/koncepty/ukryty-ptak.png'
import badgeBarImg from './assets/seats/fantasy-v1/scene/ui/sliced/badge-bar.png'
import panelBarImg from './assets/seats/fantasy-v1/scene/ui/sliced/panel-bar.png'
import seatPanelCardImg from './assets/seats/fantasy-v1/scene/ui/sliced/seat-panel-card.png'

import cardPuchacz from './assets/seats/fantasy-v1/scene/role-cards/puchacz.png'
import cardSokol from './assets/seats/fantasy-v1/scene/role-cards/sokol.png'
import cardWrobel from './assets/seats/fantasy-v1/scene/role-cards/wrobel.png'
import cardKruk from './assets/seats/fantasy-v1/scene/role-cards/kruk.png'
import cardSroka from './assets/seats/fantasy-v1/scene/role-cards/sroka.png'
import cardKania from './assets/seats/fantasy-v1/scene/role-cards/kania.png'
import cardDudek from './assets/seats/fantasy-v1/scene/role-cards/dudek.png'
import cardKawka from './assets/seats/fantasy-v1/scene/role-cards/kawka.png'

import assassinDecisionImg from './assets/seats/fantasy-v1/scene/assassin-decision-v1.png'
import hitPuchaczImg from './assets/seats/fantasy-v1/scene/hit-reactions-v1/puchacz.png'
import hitSokolImg from './assets/seats/fantasy-v1/scene/hit-reactions-v1/sokol.png'
import hitWrobelImg from './assets/seats/fantasy-v1/scene/hit-reactions-v1/wrobel.png'

export const SCENE = {
  table: tableImg,
  hands: handsImg,
  /** Jedno wycięte skrzydło — POV przy karcie (nie para) */
  wingOne: wingOneImg,
  /** Finał Kruka — decyzja */
  assassinDecision: assassinDecisionImg,
  hitPuchacz: hitPuchaczImg,
  hitSokol: hitSokolImg,
  hitWrobel: hitWrobelImg,
  seatFrame: seatFrameImg,
  panelFrame: panelFrameImg,
  cornerFrame: cornerFrameImg,
  buttonPrimary: buttonPrimaryImg,
  buttonDanger: buttonDangerImg,
  buttonNeutral: buttonNeutralImg,
  buttonDisabled: buttonDisabledImg,
  statusBadge: statusBadgeImg,
  /** Pocięte: okrągła ramka awatara */
  seatRing: seatRingImg,
  /** Jednolity publiczny kaptur (NIE zależny od roli) */
  publicHood: publicHoodImg,
  badgeBar: badgeBarImg,
  panelBar: panelBarImg,
  seatPanelCard: seatPanelCardImg,
} as const

export type TableVariantId = 'nest'

export function tableForVariant(variant: TableVariantId): string {
  if (variant === 'nest') return councilNestImg
  return tableImg
}

export function nestRimForVariant(variant: TableVariantId): string {
  if (variant === 'nest') return councilNestRimImg
  return councilNestImg
}

export function nestFloorForVariant(variant: TableVariantId): string {
  if (variant === 'nest') return councilNestFloorImg
  return councilNestImg
}

/** Prywatne karty roli — tylko dla właściciela. */
const ROLE_CARD: Record<string, string> = {
  merlin: cardPuchacz,
  percival: cardSokol,
  servant: cardWrobel,
  dove: cardWrobel,
  tit: cardWrobel,
  swallow: cardWrobel,
  assassin: cardKruk,
  morgana: cardSroka,
  mordred: cardKania,
  oberon: cardDudek,
  minion: cardKawka,
}

export function roleCardArt(role: string | undefined | null): string | null {
  if (!role) return null
  return ROLE_CARD[role] ?? cardWrobel
}
