# Przekazanie projektu następnemu agentowi

Stan na **2026-12-22** (Europe/Warsaw).

Ten tekst jest dla agenta, który przejmuje Featherclaw, BezaSpace i Pas Snów. Cel właściciela: można poprawiać wygląd i wygodę, ale nie wolno zepsuć tego, co już działa. Zmiany mają być raczej estetyczne niż mechaniczne.

Najpierw przeczytaj:

1. [`wiki.md`](wiki.md) — host, domena, baza, deploy, konsola.
2. [`pas-snow-instrukcja.md`](pas-snow-instrukcja.md) — kontrakt stołu Pas Snów, tabela w §3.

Hasła, tokenów i kluczy tu nie ma i nie dopisuj ich.

---

## 1. Co jest źródłem prawdy

| Rzecz | Gdzie |
|---|---|
| Kod, z którego stoi żywa strona | gałąź `cursor/pas-snow-v16-d5e3`, nie `main` |
| Żywa strona | `https://piotrtumilowicz.pl` |
| Pas Snów | `/pas-snow` |
| Featherclaw | `/play` |
| Wiki admina | `/wiki`, tylko konto admin |
| Baza live | SQLite `/app/data/featherclaw.db` w kontenerze `deploy-featherclaw-1` |
| Instrukcja gry | `docs/pas-snow-instrukcja.md` |

`main` na GitHubie jest starszy niż gra na żywo. Katalog `~/featherclaw` na Raspberry Pi nie ma commitów i nie jest źródłem kodu.

Starsze nazwy gałęzi w notatkach, między innymi `cursor/site-wiki-d5e3` i `cursor/beza-ui-v10-d5e3`, opisują wcześniejsze wydania. Przed pracą sprawdź bieżącą gałąź, commit i bundle na żywej stronie. Na 2026-12-22 żywa strona stoi na `cursor/pas-snow-v16-d5e3`. Frontend wydano z commita `7824ead`, z układem stołu v16 i edytorem mapy v15. Bundle: `index-NKyCjDTd.js` i `index-C4EOCnhp.css`. Kopia sprzed wydania: `~/featherclaw-backups/20261222-v16/`. Dokumentacja wydania jest w późniejszym commicie tej samej gałęzi.

Warstwa wyglądu strony jest w `web/src/site/`. Układ wąskiego ekranu zostaje w `web/src/responsive.css`. Edytor mapy Pas Snów ma układ w `web/src/site/workshop.css`. To warstwa wyglądu. Nie przenoś tam zasad gry. Nie publikuj makiety HTML ani jej danych demonstracyjnych.

Zacznij od sprawdzenia gałęzi i od przeczytania obu dokumentów. Nie zaczynaj od przebudowy.

---

## 2. Czego nie wolno ruszać bez wyraźnej prośby

- Nie resetuj bazy, sesji Pas Snów, kont ani wpisów.
- Nie kopiuj lokalnej `data/featherclaw.db` z Maca na żywy serwer.
- Nie rób `docker compose down -v` i nie kasuj wolumenu `deploy_featherclaw-data`.
- Nie przywracaj bazy z kopii przy zwykłej poprawce wyglądu. Kopia bazy nadpisuje nowszą grę.
- Nie dawaj graczowi `PUT /api/pas-snow/session`. Gracz zapisuje ruch przez `POST /api/pas-snow/player-move` i rzut przez `POST /api/pas-snow/player-roll`.
- Nie zmieniaj zasad z tabeli w §3 instrukcji Pas Snów: scena live, obsada, mgła, ruch, rzut serwerowy, kto zapisuje karty.
- Nie zmieniaj rozmiaru planszy 12×8, dopóki właściciel o to nie poprosi.
- Nie zastępuj aplikacji plikiem HTML z makiety. Makieta jest wzorem wyglądu, nie produktem.
- Nie importuj fikcyjnych danych, lokalnego storage makiety ani udawanych rzutów.
- Nie wystawiaj wiki, SSH ani ścieżek hosta na publicznej stronie bez logowania admina.
- Nie wklejaj tokenu tunelu Cloudflare, haseł ani zawartości bazy do czatu, gita ani dokumentów.
- Nie przebudowuj produkcji z katalogu na Pi.
- Nie commituj `generated_images/`, przypadkowych PNG ani lokalnego `web/dist`, jeśli nie są częścią zadania.

Restart kontenera kończy trwającą partię Featherclaw, bo pokoje są w pamięci. Pas Snów ma zostać w SQLite. Przed restartem sprawdź, czy ktoś nie gra w Featherclaw, jeśli możesz to ustalić.

---

## 3. Co wolno poprawiać

Domyślny zakres to wygląd i czytelność, bez zmiany reguł:

- kolory, odstępy, typografia, kontrast, układ paneli
- czytelność mapy, pionków, mgły i opisów na telefonie i na desktopie
- etykiety, kolejność przycisków, stany puste i komunikaty
- dopasowanie rysunku planszy do makiety, bez zmiany zapisanego stanu sesji

Jeśli poprawka wyglądu wymaga zmiany zapisu sesji, ruchu, rzutu, uprawnień albo API, zatrzymaj się i zapytaj. To już nie jest sama estetyka.

Stare sesje muszą się dalej czytać. Brak pola `objects` albo `avatarId` nie może wywalić stołu.

---

## 4. Znane miejsca, w których łatwo coś zepsuć

- Gracz nie może zapisywać całej sesji. Lokalna zmiana gracza plus odpytywanie serwera wcześniej cofały ruch i zapętlały rzut.
- Auto-zapis MG może w krótkim oknie nadpisać świeży ruch albo rzut gracza. Nie „naprawiaj” tego przez oddanie graczowi pełnego zapisu sesji.
- Stół MG pokazuje scenę live. Edytor pracuje na scenie do edycji. Nie zlewaj tych dwóch widoków.
- Na mapie są tylko postacie z obsady sceny. Duplikat potwora to osobny pionek, nie drugi wpis tej samej karty w obsadzie bez licznika.
- Opis sceny dzieli się na akapity po pustej linii.
- Ruch gracza jest domyślnie odblokowany.
- Pauza animacji jest lokalna w przeglądarce. Nie zatrzymuje serwera, tur ani kości.
- Portret z galerii MG jest wspólny. Lokalny portret konta zostaje w jednej przeglądarce.
- Własny kafelek mapy musi być PNG dokładnie 32×32. Serwer sprawdza to pełnym dekodowaniem.
- `/wiki` i `/api/wiki` są tylko dla admina. Zwykłe konto ma dostać odmowę.

---

## 5. Jak sprawdzić, że nic nie zepsułeś

Przed uznaniem poprawki za skończoną:

1. Zbuduj front i serwer.
2. Otwórz `/`, `/play`, `/pas-snow`, `/edit` i `/wiki`.
3. Na Pas Śnie sprawdź widok MG i widok gracza, także na wąskim ekranie.
4. Jeśli ruszałeś mapę albo zapis: gracz przesuwa swój pionek i po chwili pionek zostaje na nowym polu. Rzut nie wraca w pętli.
5. MG nadal widzi na stole scenę live, a edycja innej sceny nie publikuje się sama.
6. Po wydaniu porównaj długość `session-v1` i `characters-v1` przed i po. Sam wygląd nie powinien ich zmieniać.
7. `/api/health` na żywo ma zwracać bazę `/app/data/featherclaw.db`.
8. Zwykłe konto nie może odczytać `/api/wiki`.

Jedno zdjęcie ekranu nie wystarcza. Trzeba kliknąć ścieżkę, którą zmiana rusza, i sąsiednie widoki, które czytają ten sam stan.

---

## 6. Jak wydać zmianę

Aktualna droga jest w [`aktualizacja-strony.md`](aktualizacja-strony.md). W skrócie:

1. Kopia bazy, `posts.json`, `web/dist` i `dist` na Pi.
2. Build na Macu.
3. Skopiowanie wyniku do działającego kontenera.
4. Przy zmianie samego wyglądu wystarczy podmienić `web/dist`. Restart kontenera jest potrzebny tylko wtedy, gdy zmienił się serwer. Restart kończy pokoje Featherclaw, które są w pamięci.
5. Sprawdzenie zdrowia, bundla i długości sesji.

Nie wydawaj zmiany, która nie przeszła sprawdzenia z sekcji 5. Jeśli nie masz dostępu do hosta, zostaw sprawdzoną gałąź i napisz, czego brakuje.

Pull request przez aplikację GitHub wcześniej nie powstawał, bo aplikacja nie była zainstalowana na repozytorium. Gałąź i tak wypychaj. Nie obchodź tego innym narzędziem do zakładania PR, jeśli instrukcja każe użyć właściwego narzędzia i ono odmawia.

---

## 7. Co oddać po pracy

- co zmieniłeś i czego celowo nie ruszałeś
- jak to sprawdziłeś, osobno MG i gracz, jeśli zmiana dotyczy stołu
- czy sesja i baza zostały bez zmian
- czy zmiana jest tylko lokalnie, czy już na `https://piotrtumilowicz.pl`
- gałąź i commit
- jeśli wygląd albo zasady się zmieniły: zaktualizowana instrukcja albo wiki, z nową datą

Nie pisz, że coś działa na żywo, jeśli sprawdziłeś tylko lokalny serwer.
