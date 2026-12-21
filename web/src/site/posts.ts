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
    id: 'seed-pas-snow',
    slug: 'pas-snow',
    title: 'Pas Snów',
    date: '2026-12-21',
    excerpt:
      'Stół RPG w przeglądarce. Mistrz gry prowadzi scenę na mapie 12×8, a gracze ruszają postaciami i rzucają, gdy przyjdzie ich kolej.',
    href: '/pas-snow',
    body: 'Pas Snów to sesja RPG przy jednym stole. Mistrz gry układa mapę, mgłę i obsadę, a gracze widzą scenę na żywo dopiero wtedy, gdy ją pokaże. Każdy gracz rusza własnym pionkiem, czyta kartę postaci, dziennik i wspólne notatki. Stół należy do mistrza: dopisuje graczy do swojej sesji, a nowa sesja nie nadpisuje poprzedniej rozgrywki.',
    words: 75,
    published: true,
  },
  {
    id: 'seed-pas-snow-mgla',
    slug: 'pas-snow-mgla',
    title: 'Mgła i ruch w Pas Śnie',
    date: '2026-12-20',
    excerpt:
      'Na mapie Pas Snów mgła zasłania pola. Gracz rusza własnym pionkiem i nie maluje sceny.',
    href: '/pas-snow',
    body: 'Gracz widzi scenę, którą pokazał mistrz gry. Pole w mgle zostaje czarne, a ukryty pionek znika z widoku. Ruch to klik we własną postać, potem w wolne pole. Woda, ściana i inne przeszkody zatrzymują. Mistrz może zablokować ruch całego stołu.',
    words: 55,
    published: true,
  },
  {
    id: 'seed-featherclaw-stol',
    slug: 'featherclaw-przy-stole',
    title: 'Featherclaw przy stole',
    date: '2026-12-19',
    excerpt:
      'Dedukcja społeczna dla pięciu do dziesięciu graczy. Partia zaczyna się w lobby, a rola zostaje przy graczu.',
    href: '/play',
    body: 'Featherclaw rozgrywa się przy jednym stole. Dobro chce przeprowadzić misje, zło chce je storpedować i na końcu wskazać Merlina. W lobby tworzysz pokój albo dołączasz kodem. Każdy otwiera własną kartę roli. Cudze karty zostają zakryte, dopóki partia trwa.',
    words: 55,
    published: true,
  },
  {
    id: 'seed-featherclaw-role',
    slug: 'featherclaw-role',
    title: 'Co widzi rola w Featherclaw',
    date: '2026-12-18',
    excerpt:
      'Sługa widzi tylko własną kartę. Część ról dostaje wskazówki o stole, reszta składa obraz z głosów i misji.',
    href: '/play',
    body: 'Merlin widzi zło poza Mordredem. Percival widzi Merlina i Morganę, ale nie wie, kto jest kim. Zło widzi się nawzajem, poza Oberonem. Sługa i Oberon nie dostają tej listy. Z tych strzępów informacji stół składa, komu ufać przy kolejnej misji.',
    words: 58,
    published: true,
  },
  {
    id: 'seed-tap-tap',
    slug: 'tap-tap',
    title: 'Tap Tap',
    date: '2026-12-17',
    excerpt:
      'Gra PICO-8 o niebieskim ptaku, który chodzi, macha skrzydłami i szybuje po pokojach. Ta strona jeszcze nie otwiera rozgrywki.',
    href: '/tap-tap',
    body: 'Tap Tap jest w trakcie tworzenia. Ptak chodzi po siatce pokoi. W powietrzu liczą się machnięcia, ściany i wiatr. Po ziemi patroluje kot, a schwytanie wraca ptaka do punktu w tym samym pokoju. Ta strona jest zapowiedzią i nie uruchamia gry.',
    words: 60,
    published: true,
  },
  {
    id: 'seed-featherclaw',
    slug: 'featherclaw',
    title: 'Featherclaw',
    date: '2026-03-01',
    excerpt:
      'Ptasia rada przy jednym stole. Gra dedukcji, w której role zostają tajemnicą do końca partii.',
    href: '/play',
    body: 'Featherclaw to gra dla stada przy jednym stole. Gracze składają drużyny na kolejne misje i głosują, komu ufają. Każdy zna własną rolę, a część ról widzi więcej niż reszta. Wejdź do lobby i zagraj.',
    words: 49,
    published: true,
  },
]
