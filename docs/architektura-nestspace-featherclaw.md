# Architektura Nestspace + Featherclaw (stan na żywo)

Stan sprawdzony 2026-12-01: domena `https://piotrtumilowicz.pl`, LAN `http://192.168.100.166:3000`, Pi `devops@192.168.100.166`, kontener `deploy-featherclaw-1` na `:3000`.

**Nestspace** = strona (blog + portfolio).  
**Featherclaw** = gra Avalon-like pod `/play`.  
Jeden proces Node serwuje SPA, REST i WebSocket.

> Uwaga o gicie: `main` ma jeszcze prosty Etap C. To, co stoi na Pi (Nestspace, auth, posty, Docker), żyje w branchach/PR #14–#17 i w katalogu `~/featherclaw` na Pi — deploy przez selektywny rsync + `docker compose`, nie przez merge do `main`.

---

## 1. Diagram komponentów

```mermaid
flowchart LR
  Browser["Przeglądarka<br/>Nestspace /play /edit"]
  CF["Cloudflare<br/>DNS + HTTPS"]
  Tunnel["cloudflared<br/>kontener na Pi<br/>network=host"]
  App["Kontener featherclaw<br/>Node :3000<br/>HTTP + WS + SPA"]
  Vol[("Volume featherclaw-data<br/>/app/data")]

  Browser -->|HTTPS / WSS| CF
  CF --> Tunnel
  Tunnel -->|http://127.0.0.1:3000| App
  App --> Vol
```

ASCII (to samo):

```
[Przeglądarka]
      |  https://piotrtumilowicz.pl  (też wss://… dla gry)
      v
[Cloudflare edge]
      |
      v
[Pi 192.168.100.166]
  cloudflared (Docker, host network)  →  127.0.0.1:3000
  docker compose deploy/              →  featherclaw :3000
       │
       ├─ SPA  web/dist  (Vite/React)
       ├─ API  /api/*    (auth, posts, health)
       ├─ WS   pokoje gry w RAM
       └─ data volume: featherclaw.db + posts.json
```

Na LAN omijasz Tunnel: bezpośrednio `http://192.168.100.166:3000`.

---

## 2. Przepływ requestu

1. DNS `piotrtumilowicz.pl` → Cloudflare.
2. Cloudflare Terminal / Tunnel → proces `cloudflared` na Pi (obraz `cloudflare/cloudflared`, `network=host`, token poza gitem).
3. Ingress Tunnel → lokalne `http://127.0.0.1:3000`.
4. Kontener `featherclaw` (`deploy/docker-compose.yml`, port `3000:3000`):
   - ścieżki SPA (`/`, `/play`, `/edit`, …) → `web/dist` (+ fallback `index.html`);
   - `/api/*` → JSON (auth, posty, health);
   - upgrade WebSocket na tym samym porcie → pokoje gry.

Smoke (zweryfikowane): `/`, `/play`, `/edit` → 200; `/api/health` → `{"ok":true,"db":"/app/data/featherclaw.db"}`; nieautoryzowany `POST /api/change-password` → 401.

---

## 3. Warstwy w repo

| Warstwa | Gdzie | Rola |
|--------|--------|------|
| Gra (czysta logika) | `src/game/*` | Avalon 1:1: role, propose, głosy, misje, assassin — bez I/O |
| Serwer | `src/server.ts` | HTTP + `ws`, pokoje w `Map` w RAM, serwuje `web/dist` |
| Auth / DB | `src/auth.ts`, `src/db.ts` | SQLite (`node:sqlite`), sesje Bearer, scrypt |
| Posty | `src/postsStore.ts` | Runtime JSON `data/posts.json` |
| UI Nestspace | `web/src/site/*` | `HomePage`, `EditPage`, brand, seed fallback |
| UI gry | `web/src/App.tsx` (+ CSS/assets) | Lobby + stół nest / Tablelink na `/play` |
| Routing SPA | `web/src/main.tsx` | `/` → Home, `/play` → gra, `/edit` → edytor |
| Deploy | `deploy/Dockerfile`, `deploy/docker-compose.yml` | Multi-stage: Vite build + `tsc` → `node dist/server.js` |

Routy użytkownika:

| Ścieżka | Co to jest |
|---------|------------|
| `/` | Nestspace — hero, feed postów, O stronie |
| `/play` | Featherclaw — lobby + gra WS |
| `/edit` | Edytor postów (login admin) + zmiana hasła |
| (menu konta w `/play`) | Zmiana hasła dla zalogowanego |

---

## 4. Dane

**SQLite** — `/app/data/featherclaw.db` (volume `featherclaw-data`):

- `users` — nick, hash+salt (scrypt), flagi/stats, `is_admin`
- `sessions` — token → `user_id`
- API: `/api/register`, `/api/login`, `/api/logout`, `/api/me`, `/api/change-password`, stats bump/reset
- Token w przeglądarce: `localStorage` klucz `fc-token` (wspólny dla lobby i `/edit`)

**Posty** — `/app/data/posts.json` (ten sam volume):

- publiczne `GET /api/posts`
- zapis `POST/PUT/DELETE` tylko admin (Bearer + SQLite)
- seed Featherclaw → `/play` przy pierwszym starcie
- offline fallback w UI: `web/src/site/posts.ts` (gdy brak API)

**Gra** — tylko RAM:

- pokoje `Map` w `server.ts`
- stan publiczny + prywatne `you` (rola, vision, `missionVote`)
- restart kontenera = koniec aktywnych partii (auth/posty zostają na volume)

---

## 5. Realtime (gra)

- Biblioteka `ws` na tym samym HTTP serverze co SPA/API.
- Klient: na localhost → `ws://localhost:3000`; na domenie → `wss://piotrtumilowicz.pl` (z `location`).
- Typowe wiadomości: `create` / `join` / `start` / `propose` / `team_vote` / `mission_vote` / `assassin_guess`; opcjonalnie `auth` z tokenem.
- Serwer pushuje `state` do siedzeń w pokoju; sekrety Avalonu nie lecą w `publicGame`.

---

## 6. Deploy dziś (bez CI)

Na Pi: `~/featherclaw` + `docker compose -f deploy/docker-compose.yml up -d --build`.

Praktyka agentów/mentorów:

- selektywny **rsync bez `--delete`** (pełne lustro kiedyś wymazało Pi-only `auth`/`db`);
- volume `featherclaw-data` trzyma DB i posty — nie kasować „na próbę”;
- Tunnel osobno (kontener `cloudflared`), nie w `deploy/docker-compose.yml` aplikacji.

Lokalnie (dev): `web/` → `npm run dev` (Vite); backend → build `web/dist` + `tsc` + `node dist/server.js` na `:3000`.

---

## 7. Czego jeszcze nie ma

- **Jenkins / CI CD** — tylko plan szkoleniowy (`docs/szkolenie-jenkins-use-case-nestspace.md`); pipeline nie stoi.
- **Merge pełnego Nestspace+auth do `main`** — produkcja = Pi + otwarte PR-y (#15–#17 itd.).
- **Postgres / Redis dla gry** — świadomie nie; SQLite + JSON wystarczają.
- **Czat stołu / bluff UI** — backlog Etapu C.
- **Unit testy core** — nadal brak formalnych.
- **Automatyczny deploy z GitHuba** — ręczny rsync + compose.

---

## 8. Szybka ściąga

```
Domena     piotrtumilowicz.pl  → Cloudflare Tunnel → Pi :3000
LAN        http://192.168.100.166:3000
SSH        devops@192.168.100.166
Compose    ~/featherclaw/deploy/docker-compose.yml
Dane       volume featherclaw-data → featherclaw.db + posts.json
Marka      Nestspace (/) · gra Featherclaw (/play) · edit (/edit)
```

Powiązane w Context: `docs/szkolenie-git-nestspace.md`, `docs/szkolenie-jenkins-use-case-nestspace.md`, `docs/featherclaw-plan.txt`, `docs/raspberry-pi-siec.txt`.
