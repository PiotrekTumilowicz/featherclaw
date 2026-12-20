import { DisplayToggle } from './DisplayToggle'
import { BezaMark, SceneCanvas } from './SceneCanvas'
import { useEffect, useState, type MouseEvent } from 'react'
import { SITE_BLURB, SITE_DOMAIN, SITE_NAME, SITE_TAGLINE } from './brand'
import { PALETTE } from './pixel/scenes'
import { SEED_POSTS, type SitePost } from './posts'
import { SiteAccountChrome } from './SiteAccountChrome'
import './home.css'

type Props = {
  onOpenPlay?: () => void
  onOpenPasSnow?: () => void
  onOpenEdit?: () => void
}

function polishWords(count: number) {
  const mod10 = count % 10
  const mod100 = count % 100
  if (count === 1) return '1 słowo'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} słowa`
  return `${count} słów`
}

export function HomePage({ onOpenPlay, onOpenPasSnow, onOpenEdit }: Props) {
  const [posts, setPosts] = useState<SitePost[]>(SEED_POSTS)
  const [loadState, setLoadState] = useState<'loading' | 'live' | 'seed'>('loading')

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await fetch('/api/posts')
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data = (await res.json()) as { posts?: SitePost[] }
        if (cancelled) return
        const list = Array.isArray(data.posts) ? data.posts : []
        setPosts(list.filter((p) => p.published !== false))
        setLoadState('live')
      } catch {
        if (cancelled) return
        setPosts(SEED_POSTS)
        setLoadState('seed')
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  function goPlay(e: MouseEvent) {
    if (!onOpenPlay) return
    e.preventDefault()
    onOpenPlay()
  }

  function goPasSnow(e: MouseEvent) {
    if (!onOpenPasSnow) return
    e.preventDefault()
    onOpenPasSnow()
  }

  function goEdit(e: MouseEvent) {
    if (!onOpenEdit) return
    e.preventDefault()
    onOpenEdit()
  }

  return (
    <div className="site-root">
      <div className="site-shell">
        <header className="site-top">
          <p className="site-brand" aria-label={SITE_NAME}>
            <BezaMark />
            {SITE_NAME}
          </p>
          <nav className="site-nav" aria-label="Nawigacja">
            <a className="site-nav-link" href="#wpisy">
              Blog
            </a>
            <a className="site-nav-link" href="/play" onClick={goPlay}>
              Featherclaw
            </a>
            <a className="site-nav-link" href="/pas-snow" onClick={goPasSnow}>
              Pas Snów
            </a>
            <a className="site-nav-link" href="/edit" onClick={goEdit}>
              Edit
            </a>
            <SiteAccountChrome onOpenEdit={onOpenEdit} />
            <DisplayToggle />
          </nav>
        </header>

        <section className="site-welcome" aria-labelledby="site-hero-title">
          <p className="site-hero-kicker">{SITE_TAGLINE}</p>
          <h1 id="site-hero-title" className="site-hero-title">
            {SITE_NAME}
          </h1>
          <p className="site-hero-lead">{SITE_BLURB}</p>
        </section>

        <SceneCanvas kind="pano" label="Nocna panorama BezaSpace" className="site-pano" />

        <section className="bs-games" aria-labelledby="games-title">
          <h2 id="games-title" className="site-cap">
            Gry
          </h2>
          <a className="bs-cover" href="/play" onClick={goPlay}>
            <SceneCanvas kind={1} label="Featherclaw, zachód słońca" className="bs-banner" />
            <strong>Featherclaw</strong>
            <small>Dedukcja społeczna</small>
          </a>
          <a className="bs-cover" href="/pas-snow" onClick={goPasSnow}>
            <SceneCanvas kind={2} label="Pas Snów, drużyna w kamiennej sali" className="bs-banner" />
            <strong>Pas Snów</strong>
            <small>Sesje RPG</small>
          </a>
          <div className="bs-cover is-soon">
            <SceneCanvas kind={3} label="Tap Tap, niebieski ptak" className="bs-banner" />
            <strong>Tap Tap</strong>
            <small>PICO-8 · wkrótce</small>
          </div>
        </section>

        <section className="site-feed" id="wpisy" aria-labelledby="feed-title">
          <div className="site-feed-head">
            <h2 id="feed-title" className="site-cap">
              Wpisy
            </h2>
            <p className="site-feed-meta">
              {posts.length} {posts.length === 1 ? 'wpis' : 'wpisy'}
              {loadState === 'seed' ? ' · kopia lokalna' : null}
            </p>
          </div>
          {posts.length === 0 ? (
            <p className="site-empty">Brak opublikowanych wpisów.</p>
          ) : (
            posts.map((post) => {
              const href = post.href || '#'
              const isPlay = href === '/play' || href.startsWith('/play/')
              const isPasSnow = href === '/pas-snow' || href.startsWith('/pas-snow/')
              const clickable = Boolean(post.href)
              const onNav = isPlay ? goPlay : isPasSnow ? goPasSnow : undefined
              const inner = (
                <>
                  <p className="site-post-meta">
                    <span>{post.date}</span>
                    {post.words ? <span>{polishWords(post.words)}</span> : null}
                  </p>
                  <h3>{post.title}</h3>
                  {post.excerpt ? <p>{post.excerpt}</p> : null}
                  {post.body ? <p>{post.body}</p> : null}
                  {clickable ? <p className="site-post-cta">Otwórz</p> : null}
                </>
              )
              if (!clickable) {
                return (
                  <article key={post.id ?? post.slug} className="site-post">
                    {inner}
                  </article>
                )
              }
              return (
                <a
                  key={post.id ?? post.slug}
                  className="site-post"
                  href={href}
                  onClick={onNav}
                >
                  {inner}
                </a>
              )
            })
          )}
        </section>

        <footer className="site-foot">
          <span>
            {SITE_NAME} · {SITE_DOMAIN}
          </span>
          <span className="site-palette" aria-hidden>
            {PALETTE.map((color) => (
              <i key={color} style={{ background: color }} />
            ))}
          </span>
        </footer>
      </div>
    </div>
  )
}
