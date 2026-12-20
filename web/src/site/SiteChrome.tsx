import { useState, type MouseEvent, type ReactNode } from 'react'
import { BezaMark } from './SceneCanvas'
import { DisplayToggle } from './DisplayToggle'
import { SITE_NAME } from './brand'

export type ChromePage =
  | 'blog'
  | 'play'
  | 'pas'
  | 'tap'
  | 'edit'
  | 'wiki'
  | 'konto'

type Props = {
  current: ChromePage
  onNavigate?: (path: string) => void
  extra?: ReactNode
}

const LINKS: { page: ChromePage; href: string; label: string }[] = [
  { page: 'blog', href: '/', label: 'Blog' },
  { page: 'play', href: '/play', label: 'Featherclaw' },
  { page: 'pas', href: '/pas-snow', label: 'Pas Snów' },
  { page: 'tap', href: '/tap-tap', label: 'Tap Tap' },
  { page: 'edit', href: '/edit', label: 'Edytor' },
  { page: 'wiki', href: '/wiki', label: 'Wiki' },
  { page: 'konto', href: '/konto', label: 'Konto' },
]

export function SiteChrome({ current, onNavigate, extra }: Props) {
  const [open, setOpen] = useState(false)

  function go(e: MouseEvent<HTMLAnchorElement>, href: string) {
    if (!onNavigate) return
    e.preventDefault()
    setOpen(false)
    onNavigate(href)
  }

  return (
    <header className="beza-chrome">
      <a
        className="beza-chrome-brand"
        href="/"
        aria-label={SITE_NAME}
        onClick={(e) => go(e, '/')}
      >
        <BezaMark />
        <span>{SITE_NAME}</span>
      </a>
      <nav
        id="beza-chrome-links"
        className={'beza-chrome-links' + (open ? ' is-open' : '')}
        aria-label="Nawigacja"
      >
        {LINKS.map((link) => (
          <a
            key={link.page}
            className={
              'beza-chrome-link' + (current === link.page ? ' is-active' : '')
            }
            href={link.href}
            aria-current={current === link.page ? 'page' : undefined}
            onClick={(e) => go(e, link.href)}
          >
            {link.label}
          </a>
        ))}
      </nav>
      <button
        type="button"
        className="beza-chrome-menu"
        aria-expanded={open}
        aria-controls="beza-chrome-menu"
        onClick={() => setOpen((v) => !v)}
      >
        Menu
      </button>
      <div
        id="beza-chrome-menu"
        className={'beza-chrome-panel' + (open ? ' is-open' : '')}
      >
        {extra}
        <DisplayToggle />
      </div>
    </header>
  )
}
