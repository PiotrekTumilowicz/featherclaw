/**
 * Mobilna talia ekranów: swipe lewo/prawo + zakładki.
 * Na desktopie dzieci mogą iść w zwykły layout (display: contents).
 */
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

export type DeckPage = {
  id: string
  label: string
}

const MOBILE_MQ =
  '(max-width: 780px), (max-height: 500px) and (max-width: 980px)'

export function useIsMobileDeck() {
  const [mobile, setMobile] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia(MOBILE_MQ).matches
      : false,
  )
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MQ)
    const sync = () => setMobile(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  return mobile
}

type TabsProps = {
  pages: DeckPage[]
  active: string
  onSelect: (id: string) => void
  label: string
}

export function MobileDeckTabs({ pages, active, onSelect, label }: TabsProps) {
  return (
    <nav className="ps-mobile-tabs" aria-label={label}>
      {pages.map((page) => (
        <button
          key={page.id}
          type="button"
          className={
            'ps-mobile-tab' + (active === page.id ? ' is-active' : '')
          }
          aria-current={active === page.id ? 'page' : undefined}
          onClick={() => onSelect(page.id)}
        >
          {page.label}
        </button>
      ))}
    </nav>
  )
}

type DeckProps = {
  pages: DeckPage[]
  active: string
  onActive: (id: string) => void
  className?: string
  children: ReactNode
}

export function MobileDeck({
  pages,
  active,
  onActive,
  className = '',
  children,
}: DeckProps) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const skipIo = useRef(false)
  const mobile = useIsMobileDeck()

  useEffect(() => {
    if (!mobile) return
    const root = scrollerRef.current
    if (!root) return
    const nodes = [
      ...root.querySelectorAll<HTMLElement>('[data-deck-page]'),
    ]
    if (!nodes.length) return

    const io = new IntersectionObserver(
      (entries) => {
        if (skipIo.current) return
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        const id = (visible?.target as HTMLElement | undefined)?.dataset
          .deckPage
        if (id) onActive(id)
      },
      { root, threshold: [0.45, 0.6, 0.75] },
    )
    for (const node of nodes) io.observe(node)
    return () => io.disconnect()
  }, [mobile, onActive, pages])

  useEffect(() => {
    if (!mobile) return
    const root = scrollerRef.current
    if (!root) return
    const target = root.querySelector<HTMLElement>(
      `[data-deck-page="${active}"]`,
    )
    if (!target) return
    skipIo.current = true
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    root.scrollTo({
      left: target.offsetLeft,
      behavior: reduce ? 'instant' : 'smooth',
    })
    const t = window.setTimeout(() => {
      skipIo.current = false
    }, 420)
    return () => window.clearTimeout(t)
  }, [active, mobile])

  return (
    <div
      ref={scrollerRef}
      className={
        'ps-mobile-deck' +
        (mobile ? ' is-mobile' : ' is-desktop') +
        (className ? ' ' + className : '')
      }
      data-active-page={active}
    >
      {children}
    </div>
  )
}

export function useMobileDeck(defaultId: string) {
  const [active, setActive] = useState(defaultId)
  return { active, setActive }
}

export const PLAYER_DECK_PAGES: DeckPage[] = [
  { id: 'map', label: 'Mapa' },
  { id: 'hero', label: 'Postać' },
  { id: 'notes', label: 'Notatki' },
  { id: 'log', label: 'Dziennik' },
]

/** Widok stołu — plansza gry, nie edytor mapy (edytor = Sceny → Edytuj mapę). */
export const GM_TABLE_DECK_PAGES: DeckPage[] = [
  { id: 'map', label: 'Plansza' },
  { id: 'tools', label: 'Dowodzenie' },
  { id: 'notes', label: 'Notatki' },
  { id: 'card', label: 'Karta' },
  { id: 'roll', label: 'Kości' },
]
