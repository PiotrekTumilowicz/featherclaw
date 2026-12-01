import type { MouseEvent } from 'react'
import { SITE_POSTS } from './posts'
import './home.css'

const SITE_NAME = 'Piotr Tumilowicz'
const BUILD_HINT = 'site-index'

type Props = {
  onOpenPlay?: () => void
}

export function HomePage({ onOpenPlay }: Props) {
  function goPlay(e: MouseEvent) {
    if (!onOpenPlay) return
    e.preventDefault()
    onOpenPlay()
  }

  return (
    <div className="site-root">
      <div className="site-shell">
        <header className="site-top">
          <p className="site-brand">{SITE_NAME}</p>
          <nav className="site-nav" aria-label="Nawigacja">
            <a href="#about">About</a>
            <a href="#index">Index</a>
            <a href="/play" onClick={goPlay}>
              Featherclaw
            </a>
          </nav>
        </header>

        <section className="site-hero" aria-labelledby="site-hero-title">
          <p className="site-hero-kicker">Quiet index · no feed algorithm</p>
          <h2 id="site-hero-title">{SITE_NAME}</h2>
          <p className="site-hero-lead">
            Mała strona o grach przy stole. Mono, cream na czerni, bez
            szumu. Featherclaw jest pierwszym wpisem — kolejne gry mogą
            dołączyć do indeksu.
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

        <section className="site-about" id="about" aria-labelledby="about-title">
          <h3 id="about-title">About</h3>
          <p>
            Indeks trzyma się języka Featherclaw: cienkie ramki, monospace,
            ciemne tło. Bez kart-dashboardów i bez fioletowego gradientu.
            Posty to zwykła lista w kodzie — dopisz kolejny wpis, gdy będzie
            gotowa następna gra.
          </p>
        </section>

        <section className="site-feed" id="index" aria-labelledby="index-title">
          <div className="site-feed-head">
            <h3 id="index-title">Index</h3>
            <p className="site-feed-meta">{SITE_POSTS.length} posts</p>
          </div>
          {SITE_POSTS.map((post) => (
            <a
              key={post.slug}
              className="site-post"
              href={post.href}
              onClick={post.href === '/play' ? goPlay : undefined}
            >
              <p className="site-post-meta">
                <span>@{post.slug}</span>
                <span>{post.date}</span>
                {post.words ? <span>{post.words} words</span> : null}
              </p>
              <h4>{post.title}</h4>
              <p>{post.excerpt}</p>
              {post.body ? <p>{post.body}</p> : null}
              <p className="site-post-cta">Otwórz →</p>
            </a>
          ))}
        </section>

        <footer className="site-foot">
          <span>{BUILD_HINT}</span>
          <span>piotrtumilowicz.pl</span>
        </footer>
      </div>
    </div>
  )
}
