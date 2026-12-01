/** Lekka lista postów na stronie głównej — Piotr dopisuje kolejne wpisy tutaj. */

export type SitePost = {
  slug: string
  title: string
  date: string
  excerpt: string
  /** Ścieżka w aplikacji (np. /play) albo pełny URL. */
  href: string
  /** Opcjonalny dłuższy lead pod tytułem. */
  body?: string
  words?: number
}

export const SITE_POSTS: SitePost[] = [
  {
    slug: 'featherclaw',
    title: 'Featherclaw',
    date: '2026-03-01',
    excerpt:
      'Ptasia rada przy jednym stole — social deduction w mono, na LAN i w sieci.',
    href: '/play',
    body: 'Wejdź do lobby, zbierz stado i zagraj partię. Gra żyje pod /play; ta strona zostaje cichym indeksem.',
    words: 48,
  },
]
