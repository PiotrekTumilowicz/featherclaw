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
    body: 'Wejdź do lobby, zbierz stado i zagraj partię. Gra żyje pod /play; BezaSpace zostaje cichym indeksem.',
    words: 48,
    published: true,
  },
  {
    id: 'seed-pas-snow',
    slug: 'pas-snow',
    title: 'Pas Snów',
    date: '2026-12-21',
    excerpt:
      'Stół RPG na siatce 12×8. MG układa scenę, gracze ruszają pionkiem i rzucają, gdy przyjdzie ich kolej.',
    href: '/pas-snow',
    body: 'Zaloguj się i wejdź na stół. Gracz widzi scenę na żywo, własną kartę i okno rzutu. MG przygotowuje mapę, mgłę i obsadę, a gracze dostają scenę dopiero wtedy, gdy ją pokaże.',
    words: 31,
    published: true,
  },
  {
    id: 'seed-pas-snow-mgla',
    slug: 'pas-snow-mgla',
    title: 'Mgła i ruch w Pas Śnie',
    date: '2026-12-20',
    excerpt:
      'Pola w mgle są czarne. Gracz rusza własnym pionkiem i nie maluje mapy.',
    href: '/pas-snow',
    body: 'Na planszy widać scenę na żywo. Pole w mgle zostaje czarne, a ukryty pionek znika z widoku. Ruch to klik we własny pionek, potem w wolne pole. MG może ten ruch zablokować.',
    words: 32,
    published: true,
  },
  {
    id: 'seed-featherclaw-stol',
    slug: 'featherclaw-przy-stole',
    title: 'Featherclaw przy stole',
    date: '2026-12-19',
    excerpt:
      'Partia zaczyna się w lobby. Stado siada razem, a karta roli zostaje przy graczu.',
    href: '/play',
    body: 'Stwórz pokój albo dołącz kodem. Partia rusza od pięciu graczy. Każdy otwiera własną kartę roli. Cudze karty zostają zakryte, dopóki partia trwa.',
    words: 22,
    published: true,
  },
  {
    id: 'seed-featherclaw-role',
    slug: 'featherclaw-role',
    title: 'Co widzi rola w Featherclaw',
    date: '2026-12-18',
    excerpt:
      'Sługa widzi tylko własną kartę. Część ról dostaje wskazówki o stole.',
    href: '/play',
    body: 'Merlin widzi zło poza Mordredem. Percival widzi Merlina i Morganę, ale nie wie, kto jest kim. Zło widzi się nawzajem, poza Oberonem. Sługa i Oberon nie dostają tej listy.',
    words: 29,
    published: true,
  },
  {
    id: 'seed-tap-tap',
    slug: 'tap-tap',
    title: 'Tap Tap',
    date: '2026-12-17',
    excerpt:
      'Zapowiedź gry na konsolę fantasy PICO-8. Ta strona jeszcze nie otwiera rozgrywki.',
    href: '/tap-tap',
    body: 'Tap Tap powstanie na konsolę fantasy PICO-8. Ta strona jest zapowiedzią i nie otwiera gry. Pierwsza grywalna wersja pojawi się tutaj.',
    words: 21,
    published: true,
  },
]
