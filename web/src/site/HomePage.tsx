import { useEffect, useState, type MouseEvent } from 'react'
import {
  SITE_BLURB,
  SITE_DOMAIN,
  SITE_FOOTER,
  SITE_NAME,
  SITE_TAGLINE,
} from './brand'
import { SEED_POSTS, type SitePost } from './posts'
import { SiteAccountChrome } from './SiteAccountChrome'
import './home.css'

const BUILD_HINT = 'v2-bezaspace-pas-snow-gustaw-imogen'

type Props = {
  onOpenPlay?: () => void
  onOpenPasSnow?: () => void
  onOpenEdit?: () => void
}

export function HomePage({ onOpenPlay, onOpenPasSnow, onOpenEdit }: Props) {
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
            <img
              className="site-brand-logo"
              src="/pixel-cat.svg"
              alt=""
              width={18}
              height={18}
              decoding="async"
            />
            {SITE_NAME}
          </p>
          <nav className="site-nav" aria-label="Nawigacja">
            <a className="site-nav-link" href="#wpisy">
              Wpisy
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
          <p className="site-hero-lead">{SITE_BLURB}</p>
          <div className="site-hero-actions">
            <a className="site-btn filled" href="#wpisy">
              Przeglądaj wpisy
            </a>
            <a className="site-btn outline" href="/play" onClick={goPlay}>
              Otwórz Featherclaw
            </a>
            <a
              className="site-btn outline"
              href="/pas-snow"
              onClick={goPasSnow}
            >
              Pas Snów
            </a>
          </div>
        </section>

        <section className="site-about" id="o" aria-labelledby="about-title">
          <h2 id="about-title">O stronie</h2>
          <p>
            BezaSpace to osobisty blog i portfolio — miejsce na eksperymenty,
            małe gry i mieszane notatki. Na razie playground do nauki, który
            może urosnąć. Featherclaw to pierwszy wpis w feedzie, nie cała
            strona.
          </p>
        </section>

        <section className="site-feed" id="wpisy" aria-labelledby="feed-title">
          <div className="site-feed-head">
            <h2 id="feed-title">Wpisy</h2>
            <p className="site-feed-meta">
              {posts.length} w feedzie
              {loadState === 'seed' ? ' · offline seed' : null}
            </p>
          </div>
          {posts.length === 0 ? (
            <p className="site-empty">Brak opublikowanych wpisów.</p>
          ) : (
            posts.map((post) => {
              const href = post.href || '#'
              const isPlay = href === '/play' || href.startsWith('/play/')
              const isPasSnow =
                href === '/pas-snow' || href.startsWith('/pas-snow/')
              const clickable = Boolean(post.href)
              const onNav = isPlay
                ? goPlay
                : isPasSnow
                  ? goPasSnow
                  : undefined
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
            {SITE_NAME} · {SITE_FOOTER}
          </span>
          <span>{SITE_DOMAIN}</span>
          <span>{BUILD_HINT}</span>
        </footer>
      </div>
    </div>
  )
}
