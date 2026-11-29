/** Warstwy sceny fantasy-v1 — stół / skrzydła / karty / UI. */

import tableImg from './assets/seats/fantasy-v1/scene/table.png'
import handsImg from './assets/seats/fantasy-v1/scene/player-hands.png'
import seatFrameImg from './assets/seats/fantasy-v1/scene/ui/seat-frame.png'
import panelFrameImg from './assets/seats/fantasy-v1/scene/ui/panel-frame.png'
import cornerFrameImg from './assets/seats/fantasy-v1/scene/ui/corner-frame.png'
import buttonPrimaryImg from './assets/seats/fantasy-v1/scene/ui/button-primary.png'
import buttonDangerImg from './assets/seats/fantasy-v1/scene/ui/button-danger.png'
import buttonNeutralImg from './assets/seats/fantasy-v1/scene/ui/button-neutral.png'
import buttonDisabledImg from './assets/seats/fantasy-v1/scene/ui/button-disabled.png'
import statusBadgeImg from './assets/seats/fantasy-v1/scene/ui/status-badge.png'

import cardPuchacz from './assets/seats/fantasy-v1/scene/role-cards/puchacz.png'
import cardSokol from './assets/seats/fantasy-v1/scene/role-cards/sokol.png'
import cardWrobel from './assets/seats/fantasy-v1/scene/role-cards/wrobel.png'
import cardKruk from './assets/seats/fantasy-v1/scene/role-cards/kruk.png'
import cardSroka from './assets/seats/fantasy-v1/scene/role-cards/sroka.png'
import cardKania from './assets/seats/fantasy-v1/scene/role-cards/kania.png'
import cardDudek from './assets/seats/fantasy-v1/scene/role-cards/dudek.png'
import cardKawka from './assets/seats/fantasy-v1/scene/role-cards/kawka.png'

export const SCENE = {
  table: tableImg,
  hands: handsImg,
  seatFrame: seatFrameImg,
  panelFrame: panelFrameImg,
  cornerFrame: cornerFrameImg,
  buttonPrimary: buttonPrimaryImg,
  buttonDanger: buttonDangerImg,
  buttonNeutral: buttonNeutralImg,
  buttonDisabled: buttonDisabledImg,
  statusBadge: statusBadgeImg,
} as const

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
