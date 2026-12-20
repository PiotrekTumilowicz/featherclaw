# Wiki BezaSpace, Featherclaw i Pas Snów

Stan na **2026-12-20** (Europe/Warsaw). To jest jedno miejsce dla admina i dla agenta: gdzie co jest, jak wejść, jak sprawdzić i jak zaktualizować.

Nie ma tu haseł, tokenów ani kluczy. Token tunelu Cloudflare żyje tylko w kontenerze na Raspberry Pi i nie należy go wypisywać.

Strona wiki dla admina: `/wiki`. Treść idzie z tego pliku i jest dostępna dopiero po zalogowaniu kontem admin.

Instrukcja stołu Pas Snów dla gracza i mistrza gry: [`pas-snow-instrukcja.md`](pas-snow-instrukcja.md). Admin otwiera ją też pod `/wiki?doc=pas-snow`.

---

## 1. Która konsola

| Gdzie | Jak wejść | Do czego |
|---|---|---|
| Przeglądarka | `https://piotrtumilowicz.pl` | Strona, gry, `/edit`, `/wiki` |
| Terminal Maca | zwykły Terminal, katalog `~/featherclaw` | Build, git, wysyłka na Pi |
| SSH na Pi | z Maca: `ssh devops@192.168.100.166` | Docker, backup, logi |
| Wnętrze kontenera aplikacji | z SSH: `docker exec -it deploy-featherclaw-1 sh` | Pliki `/app`, baza `/app/data` |
| Konsola Node w kontenerze | z SSH, `docker exec -i deploy-featherclaw-1 node ...` | Odczyt SQLite, gdy nie ma `sqlite3` |

Komendy poniżej mają etykietę konsoli. Nie wklejaj komendy z Maca do SSH i odwrotnie.

---

## 2. Adresy

| Adres | Co to jest |
|---|---|
| `https://piotrtumilowicz.pl/` | BezaSpace: blog i portfolio |
| `https://piotrtumilowicz.pl/play` | Featherclaw, gra przy stole |
| `https://piotrtumilowicz.pl/pas-snow` | Pas Snów, stół RPG |
| `https://piotrtumilowicz.pl/edit` | Edycja wpisów, tylko admin |
| `https://piotrtumilowicz.pl/wiki` | Ta wiki, tylko admin |
| `http://192.168.100.166:3000` | Ta sama aplikacja w sieci domowej, bez tunelu |
| `http://127.0.0.1:3000` | Lokalny serwer na Macu albo wewnątrz Pi |

Domena idzie przez Cloudflare. Cloudflare Tunnel na Pi przekazuje ruch na `http://127.0.0.1:3000`.

---

## 3. Architektura

```mermaid
flowchart LR
  Browser["Przeglądarka"]
  CF["Cloudflare HTTPS"]
  Tunnel["cloudflared na Pi"]
  App["deploy-featherclaw-1 Node :3000"]
  Vol[("wolumen deploy_featherclaw-data")]

  Browser --> CF --> Tunnel --> App --> Vol
```

Jeden proces Node serwuje stronę, API i WebSocket na porcie **3000**.

| Warstwa | Gdzie w repo | Rola |
|---|---|---|
| Strona | `web/src/site/` | BezaSpace, logowanie, `/edit` |
| Featherclaw | `web/src/App.tsx`, `src/game/`, `src/server.ts` | Lobby i partia przez WebSocket |
| Pas Snów | `web/src/pas-snow/`, `src/pasSnow*.ts` | Stół RPG, sesja na serwerze |
| Konta | `src/auth.ts`, `src/db.ts` | SQLite, token sesji |
| Wpisy | `src/postsStore.ts` | `posts.json` |
| Routing | `web/src/main.tsx` | `/`, `/play`, `/pas-snow`, `/edit`, `/wiki` |
| Obraz Dockera | `deploy/Dockerfile`, `deploy/docker-compose.yml` | Build i port 3000 |

Marka strony: **BezaSpace**. Dawna nazwa: Nestspace.

---

## 4. Host

| Rzecz | Wartość sprawdzona 2026-12-20 |
|---|---|
| Raspberry Pi | hostname `raspberrypi` |
| LAN | `192.168.100.166`, kabel. Wi-Fi jest wyłączone. |
| SSH | `devops@192.168.100.166` albo `devops@raspberrypi.local` |
| Aplikacja | kontener `deploy-featherclaw-1`, obraz `deploy-featherclaw`, port `3000` |
| Tunel | kontener `cloudflared`, sieć hosta, restart `unless-stopped` |
| Dane | wolumen `deploy_featherclaw-data` → `/app/data` |
| Katalog na Pi | `~/featherclaw` — kopia plików, **bez commitów gita** |
| Inne kontenery | `lab-web-1` na porcie 8080, `redis-lab`. To nie jest strona gry. |

`~/featherclaw` na Pi nie jest źródłem prawdy. Źródło kodu to Mac i GitHub. To, co działa na żywo, siedzi w kontenerze.

---

## 5. Szybkie sprawdzenie

**Mac, terminal:**

```bash
curl -s https://piotrtumilowicz.pl/api/health
curl -sI https://piotrtumilowicz.pl/pas-snow | head
curl -s https://piotrtumilowicz.pl/pas-snow | grep -o 'assets/index-[^"]*'
```

Oczekiwane zdrowie: `{"ok":true,"db":"/app/data/featherclaw.db"}`.

**Mac, potem SSH:**

```bash
ssh devops@192.168.100.166
```

**Pi, konsola SSH:**

```bash
docker ps
curl -s http://127.0.0.1:3000/api/health
docker logs --tail 80 deploy-featherclaw-1
docker logs --tail 40 cloudflared
```

Działają: `deploy-featherclaw-1` i `cloudflared`.

---

## 6. Konta i role

Jedno konto BezaSpace działa na stronie, w Featherclaw i w Pas Śnie. Token siedzi w przeglądarce pod kluczem `fc-token`.

| Rola | Jak powstaje | Co może |
|---|---|---|
| Gość | bez logowania | czyta stronę i wpisy |
| Gracz | zwykłe konto | gra, Pas Snów po powiązaniu karty |
| Admin strony | flaga `is_admin` albo nick `admin` | `/edit`, wpisy, `/wiki` |
| MG Pas Snów | członkostwo MG w grze `pas-snow`, admin, albo nick `luko`, `konrad`, `admin` | sesja, karty, mapa, notatki MG |

Hasła nie są w tej wiki. Zmiana hasła: menu konta na `/`, `/play` albo `/edit`.

---

## 7. Gry

### Featherclaw — `/play`

Gra w stylu Avalon. Pokoje żyją w pamięci procesu. Restart kontenera kończy trwające partie. Konta i wpisy zostają na wolumenie.

Klient łączy się WebSocketem z tym samym hostem: lokalnie `ws://`, na domenie `wss://piotrtumilowicz.pl`.

### Pas Snów — `/pas-snow`

Stół RPG 12×8. Sesja, karty, notatki i biblioteka map są na serwerze.

| Klucz w SQLite `game_kv`, gra `pas-snow` | Zawartość |
|---|---|
| `session-v1` | sceny, mapa, mgła, obsada |
| `characters-v1` | karty postaci |
| `map-library-v1` | ukryte i własne kafelki |

Własne PNG map leżą w `/app/data/pas-snow-tiles`.

Zasady stołu są w `docs/pas-snow-instrukcja.md`.

---

## 8. Dane, których nie wolno zgubić

W kontenerze:

| Plik | Co trzyma |
|---|---|
| `/app/data/featherclaw.db` | konta, sesje logowania, Pas Snów |
| `/app/data/posts.json` | wpisy BezaSpace |
| `/app/data/pas-snow-tiles/` | wgrane kafelki |

Na hoście Pi wolumen jest w katalogu Dockera `deploy_featherclaw-data`. Nie kasuj wolumenu i nie rób `docker compose down -v`.

Kopie z 2026-12-20 na Pi: `~/featherclaw-backups/20261220-v4/` i `~/featherclaw-backups/20261220-look/`.

Kopia porządku z Maca: `~/featherclaw-backups/20261220-cleanup/`.

Lokalna baza na Macu, `data/featherclaw.db`, to nie jest baza live.

---

## 9. Git

Repozytorium: `https://github.com/PiotrekTumilowicz/featherclaw`

Po porządku z 2026-12-20 na GitHubie zostały:

| Gałąź | Po co |
|---|---|
| `main` | ostatni merge na GitHubie, **starszy** niż gra na żywo |
| `cursor/pas-snow-v4-look-d5e3` | kod, z którego zbudowano obecną planszę Pas Snów |
| `cursor/architektura-nestspace-191f` | otwarty PR #19 |
| `cursor/training-docs-387f` | otwarty PR #18 |
| `cursor/trim-edit-help-387f` | otwarty PR #21 |

`main` nie jest tym, co stoi na domenie. Gra na żywo jest nowsza niż `main`.

**Mac, terminal, katalog repo:**

```bash
git status -sb
git branch -vv
git log -5 --oneline
```

Pull request przez aplikację GitHub wcześniej nie powstawał, bo aplikacja Cursor nie była zainstalowana na repozytorium. Gałąź i tak da się wypchnąć zwykłym `git push`.

---

## 10. Jak zaktualizować stronę

Obecna, sprawdzona droga: zbuduj na Macu i skopiuj wynik do działającego kontenera. Nie resetuje bazy.

### 10.1 Kopia przed zmianą

**Mac, terminal:**

```bash
ssh devops@192.168.100.166
```

**Pi, konsola SSH:**

```bash
mkdir -p ~/featherclaw-backups/NAZWA
docker cp deploy-featherclaw-1:/app/data/featherclaw.db ~/featherclaw-backups/NAZWA/featherclaw.db
docker cp deploy-featherclaw-1:/app/data/posts.json ~/featherclaw-backups/NAZWA/posts.json
docker cp deploy-featherclaw-1:/app/web/dist ~/featherclaw-backups/NAZWA/web-dist
docker cp deploy-featherclaw-1:/app/dist ~/featherclaw-backups/NAZWA/dist
```

Sprawdź, czy kopia bazy się otwiera, zanim cokolwiek podmienisz.

### 10.2 Build na Macu

**Mac, terminal, katalog `~/featherclaw`:**

```bash
cd web && npm run build && cd ..
npx tsc
```

Frontend ląduje w `web/dist`. Serwer ląduje w `dist`.

### 10.3 Wysłanie do kontenera

**Mac, terminal:**

```bash
rsync -az web/dist/ devops@192.168.100.166:/tmp/featherclaw-web-dist/
rsync -az dist/ devops@192.168.100.166:/tmp/featherclaw-dist/
rsync -az docs/wiki.md docs/pas-snow-instrukcja.md devops@192.168.100.166:/tmp/featherclaw-docs/
ssh devops@192.168.100.166
```

**Pi, konsola SSH:**

```bash
docker cp /tmp/featherclaw-web-dist/. deploy-featherclaw-1:/app/web/dist/
docker cp /tmp/featherclaw-dist/. deploy-featherclaw-1:/app/dist/
docker exec deploy-featherclaw-1 mkdir -p /app/docs
docker cp /tmp/featherclaw-docs/. deploy-featherclaw-1:/app/docs/
docker restart deploy-featherclaw-1
```

Potem z Maca powtórz sprawdzenie z sekcji 5. Porównaj długość `session-v1` i `characters-v1` przed i po. Restart kontenera nie powinien zmieniać bazy.

Odczyt długości, **Pi, SSH**:

```bash
docker exec -i deploy-featherclaw-1 node --input-type=module <<'EOF'
import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync("/app/data/featherclaw.db", { readOnly: true });
console.log(db.prepare("select key, length(value) as n from game_kv where game_id = ?").all("pas-snow"));
EOF
```

### 10.4 Pełny rebuild obrazu

`docker compose -f deploy/docker-compose.yml up -d --build` buduje obraz od zera z katalogu, w którym leży compose. Na Pi ten katalog nie ma historii gita i nie jest równy kodowi z Maca. Tej drogi nie używaj do zwykłej aktualizacji, dopóki kod na Pi nie zostanie świadomie zsynchronizowany.

Wolumen danych przeżywa rebuild. `down -v` go kasuje.

---

## 11. Cofnięcie wydania

Cofasz pliki aplikacji z kopii. Bazy nie cofasz, jeśli po wydaniu ktoś grał: nowsza sesja jest w bieżącej bazie.

**Pi, SSH**, przykład dla kopii `20261220-look`:

```bash
docker cp ~/featherclaw-backups/20261220-look/web-dist/. deploy-featherclaw-1:/app/web/dist/
docker cp ~/featherclaw-backups/20261220-look/dist/. deploy-featherclaw-1:/app/dist/
docker restart deploy-featherclaw-1
```

Przywrócenie `featherclaw.db` z kopii nadpisuje konta i sesję Pas Snów. To osobna decyzja, nie część zwykłego cofnięcia wyglądu.

---

## 12. Praca lokalna na Macu

**Mac, terminal:**

```bash
cd ~/featherclaw/web && npm run build && cd ..
npx tsc
node dist/server.js
```

Albo w drugiej karcie front bez pełnego builda: `cd ~/featherclaw/web && npm run dev`. API wtedy nadal potrzebuje procesu na porcie 3000.

Lokalny adres: `http://127.0.0.1:3000`.

Lokalny serwer czyta `data/featherclaw.db` w repo. To osobna baza. Nie kopiuj jej na Pi w miejsce żywej.

Zależności, gdy ich brakuje:

```bash
npm ci
cd web && npm ci
```

---

## 13. Wpisy na stronie

1. Wejdź na `/edit`.
2. Zaloguj się kontem admin.
3. Dodaj tytuł i treść. Link gry to na przykład `/play` albo `/pas-snow`.
4. Zapis idzie do `posts.json` na wolumenie. Rebuild nie jest potrzebny.

Krótka ściąga edycji: `web/src/site/HOW-TO-POST.md`.

---

## 14. Czego nie robić

- Nie resetuj bazy i nie usuwaj wolumenu, żeby „wyczyścić grę”.
- Nie wklejaj tokenu tunelu, haseł ani zawartości `authorized_keys` do czatu, wiki ani gita.
- Nie uznawaj `main` ani `~/featherclaw` na Pi za kod, który stoi na domenie, dopóki nie porównasz bundla z sekcji 5.
- Nie buduj produkcji z katalogu Pi, jeśli nie wiesz, jaki kod tam leży.
- Pauza animacji Pas Snów jest lokalna w przeglądarce. Nie zatrzymuje serwera.

---

## 15. Gdy coś nie działa

| Objaw | Gdzie sprawdzić |
|---|---|
| Domena nie otwiera się, a LAN `:3000` działa | `docker logs cloudflared` na Pi |
| Ani domena, ani LAN | `docker ps` i `docker logs deploy-featherclaw-1` |
| `/api/health` nie wraca | kontener aplikacji albo port 3000 |
| Stary wygląd po wydaniu | hash w `index.html`, twarde odświeżenie |
| Gracz Pas Snów nie widzi stołu | logowanie i powiązanie nicku z kartą |
| Po restarcie zniknęła partia Featherclaw | to pamięć procesu; Pas Snów ma zostać w SQLite |

---

## 16. Jak aktualizować tę wiki

1. Popraw `docs/wiki.md`.
2. Zmień datę w nagłówku.
3. Jeśli zmienił się host, deploy albo adres, popraw też sekcje 4, 5 i 10.
4. Wyślij oba dokumenty, `docs/wiki.md` i `docs/pas-snow-instrukcja.md`, razem z wydaniem, komendami z sekcji 10.3.
5. Admin czyta ją pod `/wiki`. Agent czyta ten sam plik w repo.
