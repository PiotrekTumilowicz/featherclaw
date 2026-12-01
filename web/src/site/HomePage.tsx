import { useEffect, useState, type MouseEvent } from 'react'
import { SITE_DOMAIN, SITE_NAME, SITE_TAGLINE } from './brand'
import { SEED_POSTS, type SitePost } from './posts'
import './home.css'

const BUILD_HINT = 'nestspace-index'

type Props = {
  onOpenPlay?: () => void
  onOpenEdit?: () => void
}

export function HomePage({ onOpenPlay, onOpenEdit }: Props) {
  const [posts, setPosts] = useState<SitePost[]>(SEED_POSTS)
  const [loadState, setLoadState] = useState<'loading' | 'live' | 'seed'>(
    'loading',
  )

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
            <span className="site-brand-mark" aria-hidden>
              ~
            </span>
            {SITE_NAME}
          </p>
          <nav className="site-nav" aria-label="Nawigacja">
            <a href="#index">Index</a>
            <a href="/play" onClick={goPlay}>
              Featherclaw
            </a>
            <a href="/edit" onClick={goEdit}>
              Edit
            </a>
          </nav>
        </header>

        <section className="site-hero" aria-labelledby="site-hero-title">
          <p className="site-hero-kicker">{SITE_TAGLINE}</p>
          <h1 id="site-hero-title" className="site-hero-title">
            <span className="site-brand-mark" aria-hidden>
              ~
            </span>
            {SITE_NAME}
          </h1>
          <p className="site-hero-lead">
            Mały indeks gier przy stole. Mono, cream na czerni, bez
            algorytmu. Featherclaw jest pierwszym wpisem — kolejne mogą
            dołączyć tutaj.
          </p>
          <div className="site-hero-actions">
            <a className="site-btn filled" href="/play" onClick={goPlay}>
              Otwórz Featherclaw
            </a>
            <a className="site-btn outline" href="#index">
              Zobacz indeks
            </a>
          </div>
        </section>

        <section className="site-feed" id="index" aria-labelledby="index-title">
          <div className="site-feed-head">
            <h2 id="index-title">Index</h2>
            <p className="site-feed-meta">
              {posts.length} posts
              {loadState === 'seed' ? ' · offline seed' : null}
            </p>
          </div>
          {posts.length === 0 ? (
            <p className="site-empty">Brak opublikowanych wpisów.</p>
          ) : (
            posts.map((post) => {
              const href = post.href || '#'
              const isPlay = href === '/play' || href.startsWith('/play/')
              const clickable = Boolean(post.href)
              const inner = (
                <>
                  <p className="site-post-meta">
                    <span>@{post.slug}</span>
                    <span>{post.date}</span>
                    {post.words ? <span>{post.words} words</span> : null}
                  </p>
                  <h3>{post.title}</h3>
                  {post.excerpt ? <p>{post.excerpt}</p> : null}
                  {post.body ? <p>{post.body}</p> : null}
                  {clickable ? (
                    <p className="site-post-cta">Otwórz →</p>
                  ) : null}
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
                  onClick={isPlay ? goPlay : undefined}
                >
                  {inner}
                </a>
              )
            })
          )}
        </section>

        <footer className="site-foot">
          <span>{BUILD_HINT}</span>
          <span>{SITE_DOMAIN}</span>
        </footer>
      </div>
    </div>
  )
}
