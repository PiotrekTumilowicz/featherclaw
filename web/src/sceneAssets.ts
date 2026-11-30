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
import sceneBgV2Img from './assets/seats/featherclaw-v2/scene/tlo-lesnej-rady.png'
/** Stary kaptur — zostawiony do porównania / ewentualnego fallbacku */
import publicHoodV2LegacyImg from './assets/seats/featherclaw-v2/scene/ukryty-gracz.png'
/** Awatar bliższy referencji (Codex featherclaw-v2-referencja/awatar.png) */
import publicHoodV2Img from './assets/seats/featherclaw-v2/scene/awatar-referencja.png'
/** Poprzednia rekonstrukcja — zostaje w repo; live bierze gniazdo-tło. */
import nestV2ReferencjaImg from './assets/seats/featherclaw-v2/scene/tables/gniazdo-v2-referencja.png'
/** Nowe gniazdo = tylko tło (pierścień gałęzi), awatary nad nim. */
import nestV2TloImg from './assets/seats/featherclaw-v2/scene/tables/gniazdo-v2-tlo.png'
/** Subtelna obręcz z przezroczystym środkiem — tło pod dużymi awatarami. */
import nestV2SubtelneImg from './assets/seats/featherclaw-v2/scene/tables/gniazdo-subtelne.png'
/** Owalne spokojne — cienka obręcz, pełny środek, ~2:1, łatwiej między status a rolę. */
import nestV2OwalneImg from './assets/seats/featherclaw-v2/scene/tables/gniazdo-owalne-spokojne.png'
import wybranyV2Img from './assets/seats/featherclaw-v2/ui/wybrany-crop.png'
import assassinDecisionV2Img from './assets/seats/featherclaw-v2/scene/kruk-wybor.png'
import hitSlashV2Img from './assets/seats/featherclaw-v2/scene/efekt-ciecia.png'
import v2Puchacz from './assets/seats/featherclaw-v2/role/puchacz.png'
import v2Sokol from './assets/seats/featherclaw-v2/role/sokol.png'
import v2Wrobel from './assets/seats/featherclaw-v2/role/wrobel.png'
import v2Kruk from './assets/seats/featherclaw-v2/role/kruk.png'
import v2Sroka from './assets/seats/featherclaw-v2/role/sroka.png'
import v2Kania from './assets/seats/featherclaw-v2/role/kania.png'
import v2Dudek from './assets/seats/featherclaw-v2/role/dudek.png'
import v2Kawka from './assets/seats/featherclaw-v2/role/kawka.png'
import v2Placeholder from './assets/seats/featherclaw-v2/role/kleryk-placeholder.png'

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
  /** V2: znacznik wybranego ptaka */
  wybranyV2: wybranyV2Img,
  nestV2: nestV2TloImg,
  nestV2Tlo: nestV2TloImg,
  nestV2Legacy: nestV2ReferencjaImg,
  nestV2Subtelne: nestV2SubtelneImg,
  nestV2Owalne: nestV2OwalneImg,
} as const

export type TableVariantId = 'nest'
export type ArtVariantId = 'v1' | 'v2'
/** Live picker: tylko tło (PNG) lub bez gniazda (CSS). Stare id mapowane w UI. */
export type NestStyleId = 'tlo' | 'none'

/** Stare localStorage / URL → aktualny styl. Brak / invalid → none (domyślne). */
export function migrateNestStyleId(raw: string | null | undefined): NestStyleId {
  const id = raw?.toLowerCase()
  if (id === 'none') return 'none'
  if (id === 'tlo') return 'tlo'
  /* Stare id pickera → tło (nie nadpisuj wyboru bitmapy). */
  if (
    id === 'subtelne' ||
    id === 'referencja' ||
    id === 'owal' ||
    id === 'oval' ||
    id === 'spokojne'
  ) {
    return 'tlo'
  }
  /* Brak preferencji lub nieznany id → bez gniazda. */
  return 'none'
}

export function tableForVariant(variant: TableVariantId): string {
  if (variant === 'nest') return councilNestImg
  return tableImg
}

export function nestRimForVariant(variant: TableVariantId): string {
  if (variant === 'nest') return councilNestRimImg
  return councilNestImg
}

/** Gniazdo: V2 tło PNG albo `none` → null (CSS-only). Classic = fantasy obręcz. */
export function nestRimForArt(
  artVariant: ArtVariantId,
  tableVariant: TableVariantId = 'nest',
  nestStyle: NestStyleId = 'none',
): string | null {
  if (artVariant === 'v2') {
    if (nestStyle === 'none') return null
    return nestV2TloImg
  }
  return nestRimForVariant(tableVariant)
}

export function nestAspectParts(nestStyle: NestStyleId): {
  w: number
  h: number
} {
  /* none: spokojny ~4:3 — koło miejsc bez bitmapy, duże awatary na mobile. */
  if (nestStyle === 'none') return { w: 1600, h: 1200 }
  return { w: 1312, h: 1199 }
}

export function nestAspectForStyle(nestStyle: NestStyleId): string {
  const { w, h } = nestAspectParts(nestStyle)
  return `${w} / ${h}`
}

export function nestFloorForVariant(variant: TableVariantId): string {
  if (variant === 'nest') return councilNestFloorImg
  return councilNestImg
}

/**
 * Live Mono V2: bez kolorowego lasu na scenie (psuje mono + czytelność).
 * Plik tlo-lesnej-rady.png zostaje w repo / preview; tu świadomie wyłączony.
 */
export function sceneBackgroundForArt(artVariant: ArtVariantId): string | null {
  void artVariant
  void sceneBgV2Img
  return null
}

export function publicAvatarForArt(artVariant: ArtVariantId): string {
  if (artVariant === 'v2') return publicHoodV2Img
  return publicHoodImg
}

/** Eksport legacy kaptura — toggle / porównanie w przyszłości */
export const PUBLIC_HOOD_V2_LEGACY = publicHoodV2LegacyImg

export function assassinDecisionForArt(artVariant: ArtVariantId): string {
  if (artVariant === 'v2') return assassinDecisionV2Img
  return assassinDecisionImg
}

export function slashEffectForArt(artVariant: ArtVariantId): string | null {
  if (artVariant === 'v2') return hitSlashV2Img
  return null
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

const ROLE_CARD_V2: Record<string, string> = {
  merlin: v2Puchacz,
  percival: v2Sokol,
  servant: v2Wrobel,
  assassin: v2Kruk,
  morgana: v2Sroka,
  mordred: v2Kania,
  oberon: v2Dudek,
  minion: v2Kawka,
  dove: v2Placeholder,
  tit: v2Placeholder,
  swallow: v2Placeholder,
}

export const V2_PLACEHOLDER_ROLES = ['dove', 'tit', 'swallow'] as const

export function roleCardArt(
  role: string | undefined | null,
  artVariant: ArtVariantId = 'v1',
): string | null {
  if (!role) return null
  if (artVariant === 'v2') return ROLE_CARD_V2[role] ?? v2Placeholder
  return ROLE_CARD[role] ?? cardWrobel
}
