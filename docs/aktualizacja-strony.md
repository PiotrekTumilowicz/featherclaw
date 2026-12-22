# Aktualizacja strony od A do Z

Aktualizacja idzie z Maca do działającego kontenera na Pi. Baza zostaje na miejscu.

Źródło kodu żywej strony sprawdzaj przed buildem: gałąź, commit i bundle. Na 2026-12-22 żywa strona stoi na `cursor/pas-snow-v16-d5e3`. Frontend wydano z commita `7824ead`. Bundle: `index-NKyCjDTd.js` i `index-C4EOCnhp.css`. Starsze dokumenty wskazują wcześniejsze gałęzie.

## 1. Stan przed zmianą

Na Macu, w `~/featherclaw`:

```bash
git status -sb
git log -3 --oneline
curl -s https://piotrtumilowicz.pl/api/health
curl -s https://piotrtumilowicz.pl/pas-snow | grep -o 'assets/index-[^"]*'
```

Zdrowie ma zwrócić `{"ok":true,"db":"/app/data/featherclaw.db"}`. Zapisz nazwy bundla `index-….js` i `index-….css`.

## 2. Kopia

```bash
ssh devops@192.168.100.166
```

Na Pi:

```bash
mkdir -p ~/featherclaw-backups/NAZWA
docker cp deploy-featherclaw-1:/app/data/featherclaw.db ~/featherclaw-backups/NAZWA/featherclaw.db
docker cp deploy-featherclaw-1:/app/data/posts.json ~/featherclaw-backups/NAZWA/posts.json
docker cp deploy-featherclaw-1:/app/web/dist ~/featherclaw-backups/NAZWA/web-dist
docker cp deploy-featherclaw-1:/app/dist ~/featherclaw-backups/NAZWA/dist
docker exec -i deploy-featherclaw-1 node --input-type=module <<'EOF'
import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync("/app/data/featherclaw.db", { readOnly: true });
console.log(db.prepare("select key, length(value) as n from game_kv where game_id = ?").all("pas-snow"));
EOF
```

Kopia bazy musi się otworzyć, zanim cokolwiek podmienisz. Zapisz długości `session-v1` i `characters-v1`.

## 3. Build na Macu

```bash
cd ~/featherclaw
cd web && npm run build && cd ..
npx tsc
```

Frontend ląduje w `web/dist`. Serwer ląduje w `dist`. `npx tsc` jest potrzebny, gdy zmienia się kod serwera.

## 4. Wysłanie

Z Maca:

```bash
rsync -az web/dist/ devops@192.168.100.166:/tmp/featherclaw-web-dist/
rsync -az dist/ devops@192.168.100.166:/tmp/featherclaw-dist/
```

Na Pi:

```bash
docker cp /tmp/featherclaw-web-dist/. deploy-featherclaw-1:/app/web/dist/
```

Gdy zmienia się tylko wygląd strony, na tym koniec. Serwer czyta `web/dist` przy każdym żądaniu, więc restart nie jest potrzebny.

Gdy zmienia się serwer, skopiuj też `dist` i zrestartuj kontener:

```bash
docker cp /tmp/featherclaw-dist/. deploy-featherclaw-1:/app/dist/
docker restart deploy-featherclaw-1
```

Restart kończy pokoje Featherclaw, które były tylko w pamięci. Bazy nie rusza.

## 5. Sprawdzenie po wydaniu

```bash
curl -s https://piotrtumilowicz.pl/api/health
curl -s https://piotrtumilowicz.pl/pas-snow | grep -o 'assets/index-[^"]*'
```

Bundle ma mieć nowe nazwy. Na Pi ponownie odczytaj długości `session-v1` i `characters-v1`. Mają być takie same jak przed kopiowaniem, chyba że w trakcie ktoś grał.

## 6. Cofnięcie

Przywróć pliki aplikacji z kopii. Bazy nie cofaj, jeśli po wydaniu ktoś grał.

```bash
docker cp ~/featherclaw-backups/NAZWA/web-dist/. deploy-featherclaw-1:/app/web/dist/
docker cp ~/featherclaw-backups/NAZWA/dist/. deploy-featherclaw-1:/app/dist/
docker restart deploy-featherclaw-1
```

Nie używaj `docker compose down -v` i nie buduj produkcji z katalogu na Pi. `down -v` kasuje wolumen z bazą.
