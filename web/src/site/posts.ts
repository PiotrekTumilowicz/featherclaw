/** Typ + seed awaryjny gdy /api/posts niedostępne (dev bez serwera). */

export type SitePost = {
  id?: string
  slug: string
  title: string
  date: string
  excerpt: string
  /** Ścieżka w aplikacji (np. /play) albo pełny URL. */
  href?: string
  body?: string
  words?: number
  published?: boolean
}

export const SEED_POSTS: SitePost[] = [
  {
    id: 'seed-featherclaw',
    slug: 'featherclaw',
    title: 'Featherclaw',
    date: '2026-03-01',
    excerpt:
      'Ptasia rada przy jednym stole — social deduction w mono, na LAN i w sieci.',
    href: '/play',
    body: 'Pierwszy wpis na BezaSpace: wejdź do lobby i zagraj. To jedna z gier — kolejne wpisy i eksperymenty pojawią się w feedzie.',
    words: 48,
    published: true,
  },
]
