# Wiki BezaSpace, Featherclaw i Pas Snów

Stan na **2026-12-22** (Europe/Warsaw). Żywa strona stoi na gałęzi `cursor/pas-snow-v16-d5e3`, z układem stołu Pas Snów v16 i edytorem mapy v15. To jest jedno miejsce dla admina i dla agenta: gdzie co jest, jak wejść, jak sprawdzić i jak zaktualizować.

Nie ma tu haseł, tokenów ani kluczy. Token tunelu Cloudflare żyje tylko w kontenerze na Raspberry Pi i nie należy go wypisywać.

Strona wiki dla admina: `/wiki`. Treść idzie z tego pliku i jest dostępna dopiero po zalogowaniu kontem admin.

Instrukcja stołu Pas Snów dla gracza i mistrza gry: [`pas-snow-instrukcja.md`](pas-snow-instrukcja.md). Admin otwiera ją też pod `/wiki?doc=pas-snow`.

Przekazanie dla następnego agenta: [`przekazanie-dla-agenta.md`](przekazanie-dla-agenta.md). Admin otwiera je też pod `/wiki?doc=handoff`.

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
| `https://piotrtumilowicz.pl/` | BezaSpace: blog, banery gier i wpisy |
| `https://piotrtumilowicz.pl/play` | Featherclaw, gra przy stole |
| `https://piotrtumilowicz.pl/pas-snow` | Pas Snów, stół RPG |
| `https://piotrtumilowicz.pl/tap-tap` | Zapowiedź Tap Tap, bez gry |
| `https://piotrtumilowicz.pl/edit` | Edycja wpisów, tylko admin |
| `https://piotrtumilowicz.pl/wiki` | Ta wiki, tylko admin |
| `https://piotrtumilowicz.pl/konto` | Logowanie i konto |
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
| Baza | `src/db.ts`, plik SQLite | konta, logowania, gry; nie ma osobnego serwera bazy |
| Wpisy | `src/postsStore.ts` | `posts.json` |
| Routing | `web/src/main.tsx` | `/`, `/play`, `/pas-snow`, `/tap-tap`, `/edit`, `/wiki`, `/konto` |
| Obraz Dockera | `deploy/Dockerfile`, `deploy/docker-compose.yml` | Build i port 3000 |

Marka strony: **BezaSpace**. Dawna nazwa: Nestspace.

Na gałęzi `cursor/gm-mobile-scroll-d5e3` wspólny nagłówek ma kota Bezę 24×24, nazwę BezaSpace i jedno Menu. Menu ma grupy Nawigacja, Konto, Wyświetlanie oraz Administracja dla admina. Strona główna stawia panoramę obok wstępu, trzy kadry gier i wpisy otwierane pod tytułem. Tap Tap pod `/tap-tap` jest zapowiedzią i nie otwiera gry. Konto jest pod `/konto` i używa tego samego logowania. Edytor ma listę wpisów obok formularza i podgląd. Wiki admina ma spis i wyszukiwanie. CRT, siła efektu i zatrzymanie ruchu są w Menu. Domyślna intensywność CRT to 38, dopóki w przeglądarce nie ma zapisanego `fc-crt-power`. CRT zapisuje się pod kluczem `fc-crt`, pauza pod `beza-motion`. Przy włączonym CRT widać maskę RGB i winietę, bez poziomych pasów przez litery. Suwak intensywności pojawia się tylko przy włączonym CRT. Pas Snów czyta ten sam przełącznik `fc-crt`. Lobby Featherclaw ma kolumnę tworzenia pokoju i listę otwartych pokoi; skład i głosy biorą się ze stanu gry. Edytor mapy Pas Snów ma na desktopie planszę po lewej i narzędzia po prawej. Na telefonie plansza, narzędzia i biblioteka są w jednym pionowym układzie, bez wysuwanego okna. Powiększenie jest w Widoku, gestem dwóch palców i w menu kontekstowym Dopasuj widok. Plansza zostaje siatką 12×8. Stół MG zostaje w płaskich, równo ustawionych oknach. Na telefonie MG ma jedną dolną nawigację: Mapa, Sceny, Kości, Więcej. Gracze i przełącznik widoku MG/Gracz są w Menu. Ostatni rzut rozwija się z paska nad mapą. Pokój Featherclaw pokazuje pixelartową tawernę, drewniany stół i miejsca wokół niego; wolne miejsca widać, dopóki gra nie wystartuje. Na telefonie rysunek tawerny wypełnia scenę, a ptaki siedzą bliżej stołu. Deszcz nie jest podłączony, bo zapisane sceny nie mają klimatu deszczu.

---

## 4. Host

| Rzecz | Wartość sprawdzona 2026-12-20 |
|---|---|
| Raspberry Pi | hostname `raspberrypi` |
| LAN | `192.168.100.166`, kabel. Wi-Fi jest wyłączone. |
| SSH | `devops@192.168.100.166` albo `devops@raspberrypi.local` |
| Aplikacja | kontener `deploy-featherclaw-1`, obraz `deploy-featherclaw`, port `3000` |
| Tunel | kontener `cloudflared`, sieć hosta, restart `unless-stopped` |
| Baza | SQLite w procesie Node, plik `/app/data/featherclaw.db`. Osobnego serwera bazy nie ma. |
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

## 6. Baza danych

Baza strony i gier to **SQLite**. Nie ma Postgresa, MySQL ani osobnego procesu bazy. Plik otwiera ten sam proces Node, który serwuje stronę na porcie 3000. Baza nie ma własnego portu i nie wychodzi na sieć.

`redis-lab` na Pi to osobny kontener laboratoryjny. Featherclaw i Pas Snów go nie używają.

### Gdzie leży plik

| Gdzie | Ścieżka |
|---|---|
| Live, w kontenerze | `/app/data/featherclaw.db` |
| Live, wolumen | `deploy_featherclaw-data` → `/app/data` |
| Live, katalog Dockera na Pi | `/var/lib/docker/volumes/deploy_featherclaw-data/_data` — konto `devops` nie czyta tego katalogu bez uprawnień Dockera. Do pliku wchodzisz przez `docker cp` albo `docker exec`. |
| Mac, lokalnie | `data/featherclaw.db` w repo. To inna baza niż live. |

Stan sprawdzony 2026-12-20: plik live ma 147456 bajtów, tryb dziennika `delete`, strona 4096 bajtów. Obok pliku nie było `-wal` ani `-shm`. Na `/app/data` były tylko `featherclaw.db` i `posts.json`. Katalog `pas-snow-tiles` pojawia się dopiero po wgraniu własnego kafelka.

`GET /api/health` zwraca ścieżkę bazy, którą widzi proces. Na live ma być `/app/data/featherclaw.db`.

### Co jest w SQLite

| Tabela | Co trzyma |
|---|---|
| `users` | konta, skrót hasła, statystyki, flaga admin |
| `sessions` | tokeny logowania |
| `games` | `pas-snow` i `featherclaw` |
| `game_members` | kto jest graczem albo MG w danej grze |
| `game_kv` | zapis gier; dla Pas Snów m.in. `session-v1` i `characters-v1` |
| `game_user_prefs` | ustawienia konta w grze |
| `pas_snow_party_notes` | wspólne notatki stołu |
| `pas_snow_dev_notes` | notatki MG |
| `pas_snow_kv` | stary zapis Pas Snów; przy starcie kopiowany do `game_kv` |
| `user_ui_prefs` | stare ustawienia UI; przy starcie kopiowane do preferencji Pas Snów |

Nie ma w tej bazie:

- wpisów strony — te są w `/app/data/posts.json`
- trwającej partii Featherclaw — pokoje żyją w pamięci procesu i znikają przy restarcie
- wgranych kafelków PNG — te są plikami w `/app/data/pas-snow-tiles/`

Hasła są zapisane jako skrót i sól. Nie wypisuj `password_hash`, `password_salt` ani tokenów z `sessions`.

### Jak zajrzeć do bazy

Na Pi i w kontenerze nie ma programu `sqlite3`. Odczyt idzie przez Node, który jest w kontenerze. Poniższa komenda tylko czyta.

**Pi, konsola SSH:**

```bash
docker exec -i deploy-featherclaw-1 node --input-type=module <<'EOF'
import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync("/app/data/featherclaw.db", { readOnly: true });
console.log(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all());
console.log(db.prepare("SELECT key, length(value) AS n, updated_at FROM game_kv WHERE game_id = ?").all("pas-snow"));
console.log(db.prepare("SELECT name, is_admin FROM users ORDER BY name").all());
EOF
```

Kopia pliku, **Pi, SSH**:

```bash
docker cp deploy-featherclaw-1:/app/data/featherclaw.db ~/featherclaw-backups/NAZWA/featherclaw.db
```

Przy działającym procesie bezpieczniej kopiować plik przez `docker cp` niż ruszać katalog Dockera. Po skopiowaniu sprawdź, czy kopia się otwiera tym samym odczytem, z podmienioną ścieżką.

Nie podmieniaj live `featherclaw.db` plikiem z Maca. Lokalna baza ma inne konta i inną sesję.

---

## 7. Konta i role

Jedno konto BezaSpace działa na stronie, w Featherclaw i w Pas Śnie. Token siedzi w przeglądarce pod kluczem `fc-token`.

| Rola | Jak powstaje | Co może |
|---|---|---|
| Gość | bez logowania | czyta stronę i wpisy |
| Gracz | zwykłe konto | gra, Pas Snów po powiązaniu karty |
| Admin strony | flaga `is_admin` albo nick `admin` | `/edit`, wpisy, `/wiki` |
| MG Pas Snów | mistrz przypisany do konkretnej sesji, albo admin | sesja, karty, mapa, notatki MG i lista graczy tego stołu |
| Gracz sesji | konto dopisane przez MG tej sesji | widzi tylko swój stół |

Hasła nie są w tej wiki. Zmiana hasła: menu konta na `/`, `/play` albo `/edit`.

---

## 8. Gry

### Featherclaw — `/play`

Gra w stylu Avalon. Pokoje żyją w pamięci procesu. Restart kontenera kończy trwające partie. Konta i wpisy zostają na wolumenie.

Klient łączy się WebSocketem z tym samym hostem: lokalnie `ws://`, na domenie `wss://piotrtumilowicz.pl`.

### Pas Snów — `/pas-snow`

Stół RPG 12×8. Każda sesja należy do jednego mistrza gry. MG wybiera graczy. Admin widzi wszystkie sesje i może utworzyć nową oraz wskazać mistrza. Konto spoza listy nie dostaje sesji.

Obecny stół powstał z dotychczasowej sesji. Na produkcji mistrzem jest konto `LuKo`, a gracze wynikają z kart: `Piter` i `asia`.

| Gdzie w SQLite | Zawartość |
|---|---|
| `pas_snow_tables` | sesja, karty i mistrz każdego stołu |
| `pas_snow_table_players` | gracze dopisani przez MG |
| `game_kv` `session-v1` | kopia pierwszej sesji, bez kasowania starego klucza |
| `game_kv` `characters-v1` | kopia kart pierwszej sesji |
| `game_kv` `map-library-v1` | ukryte i własne kafelki, wspólne dla stołów |

Własne PNG map leżą w `/app/data/pas-snow-tiles`.

Zasady stołu są w `docs/pas-snow-instrukcja.md`.

---

## 9. Dane, których nie wolno zgubić

W kontenerze:

| Plik | Co trzyma |
|---|---|
| `/app/data/featherclaw.db` | baza SQLite: konta, logowania, Pas Snów. Szczegóły w sekcji 6. |
| `/app/data/posts.json` | wpisy BezaSpace |
| `/app/data/pas-snow-tiles/` | wgrane kafelki |

Na hoście Pi wolumen jest w katalogu Dockera `deploy_featherclaw-data`. Nie kasuj wolumenu i nie rób `docker compose down -v`.

Kopie z 2026-12-20 na Pi: `~/featherclaw-backups/20261220-v4/`, `~/featherclaw-backups/20261220-look/` i `~/featherclaw-backups/20261220-wiki/`.

Kopia przed wydaniem v16: `~/featherclaw-backups/20261222-v16/`.

Kopia porządku z Maca: `~/featherclaw-backups/20261220-cleanup/`.

Lokalna baza na Macu, `data/featherclaw.db`, to nie jest baza live.

---

## 10. Git

Repozytorium: `https://github.com/PiotrekTumilowicz/featherclaw`

Po porządku z 2026-12-20 na GitHubie zostały:

| Gałąź | Po co |
|---|---|
| `main` | ostatni merge na GitHubie, **starszy** niż gra na żywo |
| `cursor/pas-snow-v4-look-d5e3` | plansza Pas Snów przed wiki |
| `cursor/site-wiki-d5e3` | wcześniejszy kod strony, wiki i baza w dokumentacji |
| `cursor/beza-ui-v10-d5e3` | wygląd BezaSpace UI v10; wcześniejsze wydanie domeny |
| `cursor/gm-mobile-scroll-d5e3` | wcześniejsze wydanie: edytor mapy v15 i poprawka przewijania MG na telefonie |
| `cursor/pas-snow-v16-d5e3` | kod żywej strony: układ stołu Pas Snów v16 |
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

## 11. Jak zaktualizować stronę

Krótka procedura od A do Z jest w [`aktualizacja-strony.md`](aktualizacja-strony.md). Obecna, sprawdzona droga: zbuduj na Macu i skopiuj wynik do działającego kontenera. Nie resetuje bazy. Przy zmianie samego frontendu restart kontenera nie jest potrzebny.

### 11.1 Kopia przed zmianą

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

### 11.2 Build na Macu

**Mac, terminal, katalog `~/featherclaw`:**

```bash
cd web && npm run build && cd ..
npx tsc
```

Frontend ląduje w `web/dist`. Serwer ląduje w `dist`.

### 11.3 Wysłanie do kontenera

**Mac, terminal:**

```bash
rsync -az web/dist/ devops@192.168.100.166:/tmp/featherclaw-web-dist/
rsync -az dist/ devops@192.168.100.166:/tmp/featherclaw-dist/
rsync -az docs/wiki.md docs/pas-snow-instrukcja.md docs/przekazanie-dla-agenta.md devops@192.168.100.166:/tmp/featherclaw-docs/
ssh devops@192.168.100.166
```

**Pi, konsola SSH:**

```bash
docker cp /tmp/featherclaw-web-dist/. deploy-featherclaw-1:/app/web/dist/
docker exec deploy-featherclaw-1 mkdir -p /app/docs
docker cp /tmp/featherclaw-docs/. deploy-featherclaw-1:/app/docs/
```

Gdy zmienia się tylko wygląd strony albo dokumentacja, na tym koniec. Serwer czyta `web/dist` i `docs` przy żądaniu, więc restart nie jest potrzebny.

Gdy zmienia się serwer, skopiuj też `dist` i zrestartuj kontener:

```bash
docker cp /tmp/featherclaw-dist/. deploy-featherclaw-1:/app/dist/
docker restart deploy-featherclaw-1
```

Potem z Maca powtórz sprawdzenie z sekcji 5. Porównaj długość `session-v1` i `characters-v1` przed i po. Restart kończy pokoje Featherclaw, które były tylko w pamięci. Bazy nie rusza.

Odczyt długości, **Pi, SSH**:

```bash
docker exec -i deploy-featherclaw-1 node --input-type=module <<'EOF'
import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync("/app/data/featherclaw.db", { readOnly: true });
console.log(db.prepare("select key, length(value) as n from game_kv where game_id = ?").all("pas-snow"));
EOF
```

### 11.4 Pełny rebuild obrazu

`docker compose -f deploy/docker-compose.yml up -d --build` buduje obraz od zera z katalogu, w którym leży compose. Na Pi ten katalog nie ma historii gita i nie jest równy kodowi z Maca. Tej drogi nie używaj do zwykłej aktualizacji, dopóki kod na Pi nie zostanie świadomie zsynchronizowany.

Wolumen danych przeżywa rebuild. `down -v` go kasuje.

---

## 12. Cofnięcie wydania

Cofasz pliki aplikacji z kopii. Bazy nie cofasz, jeśli po wydaniu ktoś grał: nowsza sesja jest w bieżącej bazie.

**Pi, SSH**, przykład dla kopii `20261220-look`:

```bash
docker cp ~/featherclaw-backups/20261220-look/web-dist/. deploy-featherclaw-1:/app/web/dist/
docker cp ~/featherclaw-backups/20261220-look/dist/. deploy-featherclaw-1:/app/dist/
docker restart deploy-featherclaw-1
```

Przywrócenie `featherclaw.db` z kopii nadpisuje konta i sesję Pas Snów. To osobna decyzja, nie część zwykłego cofnięcia wyglądu.

---

## 13. Praca lokalna na Macu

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

## 14. Wpisy na stronie

1. Wejdź na `/edit`.
2. Zaloguj się kontem admin.
3. Dodaj tytuł i treść. Link gry to na przykład `/play` albo `/pas-snow`.
4. Zapis idzie do `posts.json` na wolumenie. Rebuild nie jest potrzebny.

Krótka ściąga edycji: `web/src/site/HOW-TO-POST.md`.

---

## 15. Czego nie robić

- Nie resetuj bazy i nie usuwaj wolumenu, żeby „wyczyścić grę”.
- Nie wklejaj tokenu tunelu, haseł ani zawartości `authorized_keys` do czatu, wiki ani gita.
- Nie uznawaj `main` ani `~/featherclaw` na Pi za kod, który stoi na domenie, dopóki nie porównasz bundla z sekcji 5.
- Nie buduj produkcji z katalogu Pi, jeśli nie wiesz, jaki kod tam leży.
- Pauza animacji Pas Snów jest lokalna w przeglądarce. Nie zatrzymuje serwera.

---

## 16. Gdy coś nie działa

| Objaw | Gdzie sprawdzić |
|---|---|
| Domena nie otwiera się, a LAN `:3000` działa | `docker logs cloudflared` na Pi |
| Ani domena, ani LAN | `docker ps` i `docker logs deploy-featherclaw-1` |
| `/api/health` nie wraca | kontener aplikacji albo port 3000 |
| `/api/health` pokazuje inną ścieżkę bazy niż `/app/data/featherclaw.db` | proces nie widzi wolumenu; nie graj na takiej kopii |
| Stary wygląd po wydaniu | hash w `index.html`, twarde odświeżenie |
| Gracz Pas Snów nie widzi stołu | logowanie i powiązanie nicku z kartą |
| Po restarcie zniknęła partia Featherclaw | to pamięć procesu; Pas Snów ma zostać w SQLite |

---

## 17. Jak aktualizować tę wiki

1. Popraw `docs/wiki.md`.
2. Zmień datę w nagłówku.
3. Jeśli zmienił się host, baza, deploy albo adres, popraw też sekcje 4, 5, 6 i 11.
4. Wyślij `docs/wiki.md`, `docs/pas-snow-instrukcja.md` i `docs/przekazanie-dla-agenta.md` razem z wydaniem, komendami z sekcji 11.3.
5. Admin czyta ją pod `/wiki`. Agent czyta ten sam plik w repo.
