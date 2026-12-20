import { SceneCanvas } from './SceneCanvas'
import { useEffect, useState } from 'react'
import { SITE_BLURB, SITE_DOMAIN, SITE_NAME, SITE_TAGLINE } from './brand'
import { PALETTE } from './pixel/scenes'
import { SEED_POSTS, type SitePost } from './posts'
import { SiteChrome } from './SiteChrome'
import './home.css'

type Props = {
  onNavigate?: (path: string) => void
}

function postTag(post: SitePost) {
  const href = post.href || ''
  if (href === '/play' || href.startsWith('/play/')) return 'Gry'
  if (href === '/pas-snow' || href.startsWith('/pas-snow/')) return 'Gry'
  if (href === '/tap-tap' || href.startsWith('/tap-tap/')) return 'Gry'
  return 'Technologia'
}

export function HomePage({ onNavigate }: Props) {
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

  function go(path: string) {
    if (onNavigate) onNavigate(path)
    else window.location.assign(path)
  }

  return (
    <div className="site-root">
      <div className="site-shell">
        <SiteChrome current="blog" onNavigate={onNavigate} />

        <div className="site-landing">
          <section className="site-welcome" aria-labelledby="site-hero-title">
            <p className="site-hero-kicker">{SITE_TAGLINE}</p>
            <h1 id="site-hero-title" className="site-hero-title">
              {SITE_NAME}
            </h1>
            <p className="site-hero-lead">{SITE_BLURB}</p>
          </section>
          <SceneCanvas
            kind="pano"
            label="Nocna panorama BezaSpace"
            className="site-pano"
          />
        </div>

        <section className="bs-games" aria-labelledby="games-title">
          <h2 id="games-title" className="site-cap">
            Gry
          </h2>
          <a
            className="bs-cover"
            href="/play"
            onClick={(e) => {
              e.preventDefault()
              go('/play')
            }}
          >
            <SceneCanvas kind={1} label="Featherclaw, zachód słońca" className="bs-banner" />
            <strong>Featherclaw ↗</strong>
            <small>Dedukcja społeczna</small>
          </a>
          <a
            className="bs-cover"
            href="/pas-snow"
            onClick={(e) => {
              e.preventDefault()
              go('/pas-snow')
            }}
          >
            <SceneCanvas kind={2} label="Pas Snów, drużyna w kamiennej sali" className="bs-banner" />
            <strong>Pas Snów ↗</strong>
            <small>Sesje RPG</small>
          </a>
          <a
            className="bs-cover"
            href="/tap-tap"
            onClick={(e) => {
              e.preventDefault()
              go('/tap-tap')
            }}
          >
            <SceneCanvas kind={3} label="Tap Tap, niebieski ptak" className="bs-banner" />
            <strong>Tap Tap ↗</strong>
            <small>PICO-8 · wkrótce</small>
          </a>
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
              const href = post.href || ''
              return (
                <details key={post.id ?? post.slug} className="site-post-fold">
                  <summary>
                    <small>{postTag(post)}</small>
                    <strong>{post.title}</strong>
                  </summary>
                  {post.excerpt ? <p>{post.excerpt}</p> : null}
                  {post.body ? <p>{post.body}</p> : null}
                  {href ? (
                    <p>
                      <a
                        className="site-post-cta"
                        href={href}
                        onClick={(e) => {
                          if (!href.startsWith('/')) return
                          e.preventDefault()
                          go(href)
                        }}
                      >
                        Otwórz
                      </a>
                    </p>
                  ) : null}
                </details>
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
