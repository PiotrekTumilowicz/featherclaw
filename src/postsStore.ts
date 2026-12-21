/**
 * Runtime posty strony głównej (BezaSpace).
 * JSON w data/ — przeżywa restarty / volume Dockera; nie wymaga rebuildu UI.
 */
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "../data");
const postsPath = path.join(dataDir, "posts.json");

export type StoredPost = {
  id: string;
  slug: string;
  title: string;
  date: string;
  excerpt: string;
  /** Ścieżka gry (np. /play) albo pełny URL — opcjonalnie. */
  href?: string;
  body?: string;
  words?: number;
  published: boolean;
};

const SEED: StoredPost[] = [
  {
    id: "seed-featherclaw",
    slug: "featherclaw",
    title: "Featherclaw",
    date: "2026-03-01",
    excerpt:
      "Ptasia rada przy jednym stole — social deduction w mono, na LAN i w sieci.",
    href: "/play",
    body: "Wejdź do lobby, zbierz stado i zagraj partię. Gra żyje pod /play; BezaSpace zostaje cichym indeksem.",
    words: 48,
    published: true,
  },
  {
    id: "seed-pas-snow",
    slug: "pas-snow",
    title: "Pas Snów",
    date: "2026-12-21",
    excerpt:
      "Stół RPG na siatce 12×8. MG układa scenę, gracze ruszają pionkiem i rzucają, gdy przyjdzie ich kolej.",
    href: "/pas-snow",
    body: "Zaloguj się i wejdź na stół. Gracz widzi scenę na żywo, własną kartę i okno rzutu. MG przygotowuje mapę, mgłę i obsadę, a gracze dostają scenę dopiero wtedy, gdy ją pokaże.",
    words: 31,
    published: true,
  },
  {
    id: "seed-pas-snow-mgla",
    slug: "pas-snow-mgla",
    title: "Mgła i ruch w Pas Śnie",
    date: "2026-12-20",
    excerpt:
      "Pola w mgle są czarne. Gracz rusza własnym pionkiem i nie maluje mapy.",
    href: "/pas-snow",
    body: "Na planszy widać scenę na żywo. Pole w mgle zostaje czarne, a ukryty pionek znika z widoku. Ruch to klik we własny pionek, potem w wolne pole. MG może ten ruch zablokować.",
    words: 32,
    published: true,
  },
  {
    id: "seed-featherclaw-stol",
    slug: "featherclaw-przy-stole",
    title: "Featherclaw przy stole",
    date: "2026-12-19",
    excerpt:
      "Partia zaczyna się w lobby. Stado siada razem, a karta roli zostaje przy graczu.",
    href: "/play",
    body: "Stwórz pokój albo dołącz kodem. Partia rusza od pięciu graczy. Każdy otwiera własną kartę roli. Cudze karty zostają zakryte, dopóki partia trwa.",
    words: 22,
    published: true,
  },
  {
    id: "seed-featherclaw-role",
    slug: "featherclaw-role",
    title: "Co widzi rola w Featherclaw",
    date: "2026-12-18",
    excerpt:
      "Sługa widzi tylko własną kartę. Część ról dostaje wskazówki o stole.",
    href: "/play",
    body: "Merlin widzi zło poza Mordredem. Percival widzi Merlina i Morganę, ale nie wie, kto jest kim. Zło widzi się nawzajem, poza Oberonem. Sługa i Oberon nie dostają tej listy.",
    words: 29,
    published: true,
  },
  {
    id: "seed-tap-tap",
    slug: "tap-tap",
    title: "Tap Tap",
    date: "2026-12-17",
    excerpt:
      "Zapowiedź gry na konsolę fantasy PICO-8. Ta strona jeszcze nie otwiera rozgrywki.",
    href: "/tap-tap",
    body: "Tap Tap powstanie na konsolę fantasy PICO-8. Ta strona jest zapowiedzią i nie otwiera gry. Pierwsza grywalna wersja pojawi się tutaj.",
    words: 21,
    published: true,
  },
];

function ensureStore(): StoredPost[] {
  fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(postsPath)) {
    writeAll(SEED);
    return structuredClone(SEED);
  }
  try {
    const raw = fs.readFileSync(postsPath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) throw new Error("posts.json nie jest tablicą");
    return parsed as StoredPost[];
  } catch {
    writeAll(SEED);
    return structuredClone(SEED);
  }
}

function writeAll(posts: StoredPost[]) {
  fs.mkdirSync(dataDir, { recursive: true });
  const tmp = `${postsPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(posts, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, postsPath);
}

function slugify(title: string): string {
  return title
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || `post-${Date.now().toString(36)}`;
}

function uniqueSlug(desired: string, exceptId?: string): string {
  const posts = ensureStore();
  let base = desired || `post-${Date.now().toString(36)}`;
  let candidate = base;
  let n = 2;
  while (
    posts.some(
      (p) => p.slug === candidate && (!exceptId || p.id !== exceptId),
    )
  ) {
    candidate = `${base}-${n}`;
    n += 1;
  }
  return candidate;
}

export function listPublishedPosts(): StoredPost[] {
  return ensureStore()
    .filter((p) => p.published !== false)
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function listAllPosts(): StoredPost[] {
  return ensureStore()
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

export function getPost(id: string): StoredPost | null {
  return ensureStore().find((p) => p.id === id) ?? null;
}

export type PostInput = {
  title: string;
  excerpt?: string;
  body?: string;
  href?: string;
  date?: string;
  slug?: string;
  words?: number;
  published?: boolean;
};

export function createPost(
  input: PostInput,
): { ok: true; post: StoredPost } | { ok: false; error: string } {
  const title = String(input.title ?? "").trim();
  if (title.length < 1) return { ok: false, error: "tytuł wymagany" };
  if (title.length > 120) return { ok: false, error: "tytuł max. 120 znaków" };

  const posts = ensureStore();
  const slug = uniqueSlug(
    String(input.slug ?? "").trim() || slugify(title),
  );
  const href = String(input.href ?? "").trim();
  const body = String(input.body ?? "").trim();
  const post: StoredPost = {
    id: randomBytes(6).toString("hex"),
    slug,
    title,
    date: String(input.date ?? "").trim() || new Date().toISOString().slice(0, 10),
    excerpt: String(input.excerpt ?? "").trim(),
    published: input.published !== false,
  };
  if (href) post.href = href;
  if (body) post.body = body;
  if (typeof input.words === "number" && Number.isFinite(input.words)) {
    post.words = Math.max(0, Math.floor(input.words));
  }
  posts.unshift(post);
  writeAll(posts);
  return { ok: true, post };
}

export function updatePost(
  id: string,
  input: Partial<PostInput>,
): { ok: true; post: StoredPost } | { ok: false; error: string } {
  const posts = ensureStore();
  const idx = posts.findIndex((p) => p.id === id);
  if (idx < 0) return { ok: false, error: "brak wpisu" };

  const title =
    input.title !== undefined
      ? String(input.title).trim()
      : posts[idx]!.title;
  if (title.length < 1) return { ok: false, error: "tytuł wymagany" };
  if (title.length > 120) return { ok: false, error: "tytuł max. 120 znaków" };

  const nextSlug = uniqueSlug(
    (input.slug !== undefined
      ? String(input.slug).trim()
      : posts[idx]!.slug) || slugify(title),
    id,
  );

  const updated: StoredPost = {
    ...posts[idx]!,
    title,
    slug: nextSlug,
    date:
      input.date !== undefined
        ? String(input.date).trim() || posts[idx]!.date
        : posts[idx]!.date,
    excerpt:
      input.excerpt !== undefined
        ? String(input.excerpt).trim()
        : posts[idx]!.excerpt,
    published:
      input.published !== undefined
        ? input.published !== false
        : posts[idx]!.published,
  };

  if (input.href !== undefined) {
    const href = String(input.href).trim();
    if (href) updated.href = href;
    else delete updated.href;
  }
  if (input.body !== undefined) {
    const body = String(input.body).trim();
    if (body) updated.body = body;
    else delete updated.body;
  }
  if (input.words !== undefined) {
    if (typeof input.words === "number" && Number.isFinite(input.words)) {
      updated.words = Math.max(0, Math.floor(input.words));
    } else {
      delete updated.words;
    }
  }

  posts[idx] = updated;
  writeAll(posts);
  return { ok: true, post: updated };
}

export function deletePost(
  id: string,
): { ok: true } | { ok: false; error: string } {
  const posts = ensureStore();
  const next = posts.filter((p) => p.id !== id);
  if (next.length === posts.length) return { ok: false, error: "brak wpisu" };
  writeAll(next);
  return { ok: true };
}

export function postsFilePath(): string {
  return postsPath;
}
