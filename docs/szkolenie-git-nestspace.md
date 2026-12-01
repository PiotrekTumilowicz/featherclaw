# Szkolenie Git — Nestspace / Featherclaw

Playground: repo [featherclaw](https://github.com/PiotrekTumilowicz/featherclaw) → strona **Nestspace** (`piotrtumilowicz.pl`), gra Featherclaw na `/play`, edytor postów na `/edit`.

Cel: przećwiczyć clone → branch → commit → push → PR na prawdziwym kodzie, bez ryzyka dla auth/bazy na Pi.

---

## 0. Co już masz

- Konto GitHub i istniejące PR-y w tym repo (wzoruj się na nich).
- Lokalnie: Node.js + npm; opcjonalnie SSH do Pi (`devops@192.168.100.166`).

---

## 1. Szybki start (raz)

```bash
git clone https://github.com/PiotrekTumilowicz/featherclaw.git
cd featherclaw
git checkout main
git pull origin main
```

Frontend (Vite):

```bash
cd web
npm ci
npm run dev
# → http://localhost:5173
```

Backend (API + WS, serwuje też `web/dist` po buildzie) — osobno, gdy potrzebujesz `/api/posts` na żywo:

```bash
# z katalogu głównego repo
cd web && npm run build && cd ..
npx tsc && node dist/server.js
# → http://localhost:3000
```

Na szkoleniu wystarczy zwykle sam `npm run dev` w `web/` do podglądu UI.

---

## 2. Bezpieczne ścieżki edycji

| Cel | Gdzie | Uwagi |
|-----|--------|--------|
| Tagline / blurb / nazwa marki | `web/src/site/brand.ts` | `SITE_TAGLINE`, `SITE_BLURB`, `SITE_NAME` |
| Layout homepage | `web/src/site/HomePage.tsx`, `home.css` | Hero, nawigacja, „O stronie” |
| Seed postów (offline) | `web/src/site/posts.ts` | Fallback gdy brak API |
| Posty na żywo | UI `/edit` (admin) | Zapis do `data/posts.json` na serwerze — **bez** rebuildu frontu |
| Lobby gry / link „Wstecz” | `web/src/App.tsx`, CSS lobby | Gra na `/play` |

**Unikaj na start:** `src/auth.ts`, `src/db.ts`, pełnego `rsync --delete` na Pi (może wymazać auth/SQLite poza gitem).

---

## 3. Pętla Git (każde ćwiczenie)

```bash
git checkout main && git pull
git checkout -b cwiczenie/tagline-piotr   # własna nazwa

# …edycja plików…

git status
git diff
git add web/src/site/brand.ts             # tylko to, co zmieniałeś
git commit -m "Ćwiczenie: zmiana tagline Nestspace"
git push -u origin HEAD
```

Na GitHubie: **Compare & pull request** → krótki opis → Create PR. Review jak w istniejących PR-ach; merge dopiero po akceptacji (na szkoleniu często wystarczy otwarty PR).

Cofnięcie lokalne przed pushem: `git checkout -- plik` lub `git restore plik`. Po pushu — poprawka kolejnym commitem na tej samej gałęzi.

---

## 4. Lokalny podgląd vs deploy na Pi

**Lokalnie (bezpieczne):** `cd web && npm run dev` → odśwież przeglądarkę.

**Na Pi (ostrożnie, po sensownym PR):** selektywny rsync **bez** `--delete`, potem rebuild kontenera.

```bash
# przykład: tylko site (homepage)
rsync -av web/src/site/ devops@192.168.100.166:~/featherclaw/web/src/site/

# albo szerszy front (dalej bez --delete)
rsync -av web/src/ devops@192.168.100.166:~/featherclaw/web/src/

ssh devops@192.168.100.166 'cd ~/featherclaw && docker compose -f deploy/docker-compose.yml up -d --build'
```

- Domenę obsługuje Cloudflare Tunnel → Pi `:3000` — nie wklejaj tokenów/sekretów do git ani do PR.
- Volume Dockera `featherclaw-data` trzyma m.in. posty; nie kasuj volume „na próbę”.
- Smoke: LAN `http://192.168.100.166:3000/` oraz `/play`; domena `https://piotrtumilowicz.pl`.

---

## 5. Trzy ćwiczenia

### A. Tagline homepage → branch → PR

1. Branch: `cwiczenie/tagline-…`
2. W `web/src/site/brand.ts` zmień tylko `SITE_TAGLINE` (np. dopisz „· nauka”).
3. `npm run dev` → sprawdź kicker pod hero.
4. Commit + push + PR z 1–2 zdaniami opisu.

### B. Dodaj post

**Wariant UI (preferowany):** na działającej instancji otwórz `/edit`, zaloguj się jako admin, dodaj tytuł + treść, opublikuj. Zobacz feed na `/`. Szczegóły: `web/src/site/HOW-TO-POST.md`.

**Wariant kod (opcjonalnie):** w `web/src/site/posts.ts` dopisz seed (tylko fallback offline) — osobny branch/PR, jasno napisz w opisie PR, że to seed, nie runtime.

### C. Literówka / tekst linku „Wstecz” w lobby

1. Branch: `cwiczenie/lobby-wstecz-…`
2. W `web/src/App.tsx` znajdź lobby: `← Wstecz` / `← Wstecz · Nestspace` (linki powrotu na `/`).
3. Popraw literówkę albo doprecyzuj etykietę (np. spójność „Wstecz · Nestspace”).
4. Podgląd: `/play` w Vite; commit → PR.

---

## 6. Checklist przed PR

- [ ] Jedna sensowna zmiana na branchu (nie mieszaj homepage z logiką gry bez potrzeby)
- [ ] `git status` czysty poza zamierzonymi plikami
- [ ] Lokalny podgląd OK
- [ ] Opis PR: *co* + *jak sprawdzić* (URL / ścieżka)
- [ ] Żadnych haseł, kluczy SSH, tokenów Cloudflare w diffie

---

## Skrót architektury (do orientacji)

```
/           Nestspace (blog + portfolio) — web/src/site/*
/play       Featherclaw (lobby + gra) — web/src/App.tsx + CSS
/edit       edytor postów (admin) — web/src/site/EditPage.tsx
Pi          docker compose w deploy/ → :3000 → Tunnel → piotrtumilowicz.pl
```
