# Pas Snów — instrukcja i założenia

Wersja: **2026-12-22** (Europe/Warsaw)  
Źródło prawdy: UI i kod w tym repo, strona live `https://piotrtumilowicz.pl/pas-snow`.  
Ten dokument jest żywy. Przy każdej zmianie gry dopisz datę w nagłówku i krótką notatkę w sekcji **Dziennik zmian**.

Starsze notatki projektowe z 2026-12-09 (kontekst makiety, design booki) nie są instrukcją live.

---

## 1. Czym jest Pas Snów

Lekki stół RPG w przeglądarce:

- Mistrz gry (MG) przygotowuje sceny, mapę, obsadę, mgłę i zleca rzuty.
- Gracze widzą **scenę na żywo**, ruszają własnym pionkiem (dopóki MG nie zablokuje), rzucają gdy mają turę, czytają kartę postaci, dziennik i wspólne notatki.
- Plansza to siatka **12×8** (widok z góry). Rysunek terenu, rekwizytów, światła i ruchu pochodzi z makiety v4. Starsze kafelki są 16×16, zestaw v4 i własne PNG mają dokładnie 32×32. Pola na ekranie są kwadratowe.
- Stan sesji i kart postaci jest na serwerze (SQLite), nie w localStorage makiety.

Kod UI: `web/src/pas-snow/`. API: `src/server.ts`, `src/pasSnowSession.ts`.

Host, domena, backup i komendy aktualizacji: [`wiki.md`](wiki.md). Admin otwiera tę samą wiki pod `/wiki`.

---

## 2. Wejście, konta, role

1. Wejdź na `/pas-snow` i zaloguj się kontem BezaSpace.
2. Bez logowania strona nie prowadzi stołu (sync sesji wymaga konta).
3. Rola:
   - **MG**: konto wskazane jako mistrz tej sesji, albo admin.
   - **Gracz**: konto dopisane przez MG do tej sesji.
   - Inne zalogowane konto nie widzi cudzej sesji. Admin może utworzyć nową sesję i wskazać mistrza. MG zapisuje listę graczy przy stole.
4. Menu w nagłówku:
   - Nawigacja, konto, CRT, intensywność CRT i pauza animacji.
   - MG przełącza **Widok** w Menu: Mistrz gry albo Gracz. Tam są też gracze przy stole.
   - W edytorze mapy biblioteka jest na stronie: na desktopie po prawej od planszy, na telefonie pod planszą i narzędziami.
5. Karta postaci gracza wiąże się z kontem polem **Konto (nick)** na karcie bohatera. Domyślnie: Piter → Gustaw (`G`), Asia → Imogen (`I`). Jeśli karta nie jest związana, gracz widzi komunikat, że MG wiąże nick w **Bohaterowie**.

---

## 3. Założenia, które się nie zmieniają bez decyzji

Te punkty to kontrakt gry. Zmiana wymaga aktualizacji tego dokumentu.

| Założenie | Jak działa dziś |
|---|---|
| Edycja ≠ publikacja | MG może malować inną scenę niż ta, którą widzą gracze. Gracze widzą dopiero po **Pokaż graczom**. |
| Stół MG = scena live | Na **Stole** MG ogląda to, co gracze. Edytor scen/mapy pracuje na **scenie do edycji**. |
| Trzy warstwy mapy | Teren → postacie → mgła. Gracz nie widzi zasłoniętych pól ani ukrytych pionków. |
| Obsada sceny | Na mapie są tylko klucze z `cast`. Wyłączenie z obsady zdejmuje pionek ze sceny. |
| Ruch gracza | Domyślnie **odblokowany**. MG blokuje na Stole. Zapis: `POST …/player-move`. |
| Rzut | Tylko pierwszy w kolejce. Wynik liczy serwer. Zapis: `POST …/player-roll`. |
| Sesję zapisuje MG | `PUT /api/pas-snow/session` tylko MG. Gracz nie nadpisuje całej sesji. |
| Karty postaci | Odczyt: zalogowani. Zapis: tylko MG. |
| Notatki stołu | Każdy zalogowany może dodać / edytować / usunąć. |
| Dziennik | Wpisy publiczne widzą wszyscy. Wpisy **Tylko dla prowadzącego** widzi MG. |
| Kości | System wybiera wyłącznie MG. Gracz widzi etykietę i przycisk. |
| Portret | Priorytet: przypisanie MG (`avatarId`) → lokalny portret konta → domyślna grafika G/I → litera. Lokalny portret nadal zostaje w tej przeglądarce i nie jedzie z sesją. |

---

## 4. Widok gracza

Zakładki (telefon: talia; desktop: układ stołu): **Plansza · Postać · Notatki · Logi**.

### Plansza

- Widać scenę na żywo: miejscowość, tytuł, opis (akapity rozdzielone **pustą linią**).
- Pola w mgle są czarne. Ukryty przez MG pionek jest niewidoczny.
- **Ruch:** kliknij swój pionek, potem wolne pole. Woda, ściana, obiekty blokujące i inne przeszkody zatrzymują. Jeśli MG zablokował ruch, pojawia się komunikat.
- Pod mapą: aktualna **Atmosfera**, **Zatrzymaj animacje** / **Wznów animacje**. Pauza jest tylko w tej przeglądarce.
- Nie ruszasz cudzych pionków ani nie malujesz mapy.

### Postać

- Portret: najpierw wygląd przypisany przez MG, potem lokalne wgranie, potem domyślna grafika Gustawa albo Imogen. Przycisk wgraj / zmień zostaje. Imię, HP, rasa, klasy, atrybuty, umiejętności, ekwipunek. Karta gracza jest tylko do odczytu poza lokalnym portretem.
- Ekwipunek i HP edytuje MG. Gracz czyta.
- Gdy nick nie jest związany z kartą, widać listę „Grasz jako” bez pełnej karty.

### Notatki

Wspólne notatki stołu. Najnowsze na górze. Odświeżanie co ok. 8 s.

### Logi

Ostatnie publiczne wpisy dziennika (scena, kości, notatki MG).

### Rzut

Gdy MG zleci rzut, na wierzchu jest okno:

- Twoja tura → **Rzuć kośćmi**.
- Cudza tura → czekasz, przycisk nieaktywny.
- Po rzucie okno znika, wynik idzie do dziennika, tura przechodzi dalej.

---

## 5. Widok MG — dock

Dock (kolejność można przeciągać po włączeniu trybu przestawiania, jeśli jest dostępny w UI):

| Przycisk | Rola |
|---|---|
| **Stół** | Prowadzenie live: mapa sceny na żywo, ruch, mgła, klimat, kości, notatki. |
| **Sceny** | Wybór sceny do edycji, publikacja, opis, obsada, wejście w mapę. |
| **Rzuty** | Pełny panel kości, kolejka, zlecenie. |
| **Bohaterowie** | Karty ras/klas/bohaterów, wiązanie kont. |
| **Edycja** | Scena + nazwa/podpis/rodzaj/ekwipunek wybranej postaci. |
| **Postać** | Nowy NPC / potwór / przedmiot / gracz, potem ustawienie na mapie. |
| **Dziennik** | Filtr, wpis MG, wpisy prywatne. |
| **Zeszyt** | Lore, bestiariusz, feedback do rozwoju gry (tylko MG). |

**Mapa nie ma osobnego przycisku w docku.** Wejście: Sceny → **Edytuj mapę**, podgląd mapy, albo Stół → **Edytuj mapę** (wtedy edytujesz scenę live).

Na telefonie dock chowa się. Zostaje jedna dolna nawigacja: **Mapa**, **Sceny**, **Kości**, **Więcej**. Więcej otwiera Menu, a w nim skróty do dowodzenia, notatek, karty i pozostałych paneli.

---

## 6. Stół MG (prowadzenie)

Na Stole widać scenę live i panele:

**Dowodzenie**

- **Ruch:** przy każdym graczu z obsady live: Zablokuj / Pozwól. Dodatkowo Zablokuj wszystkich / Odblokuj wszystkich.
- **Mgła:** Odsłoń, Zasłoń (klik w pole), Całość on, Całość off.
- **Atmosfera** pod mapą: Poranek, Dzień, Zmierzch, Noc, Jaskinia, Zima. Ta sama zmiana jest w pasku **Klimat**.
- Skróty: Edytuj mapę, Sceny, Rzuty.

**Na planszy** — lista pionków obecnych na mapie; klik zaznacza.

**Karta** — podgląd wybranej postaci.

**Kości** — kolejka checkboxami (kolejność kliknięć), Zleć rzut, Pełne kości…

**Notatki stołu** — te same wspólne notatki co u graczy.

MG widzi całą mapę; nieodsłonięte pola mają półprzezroczysty welon (~70%). Gracz widzi tylko odsłonięte.

Po rzucie pasek nad stołem pokazuje **Ostatni rzut**. Wynik jest zwinięty i rozwija się po kliknięciu.

Zapis sesji MG: automatycznie ok. 1,2 s po zmianie. Gracze dociągają sesję co ok. 4 s.

---

## 7. Sceny

1. **Sceny** → wybierz **Scena do edycji**. Scena live jest oznaczona „(na żywo)”. Sam wybór **nie** zmienia tego, co widzą gracze.
2. **Dodaj scenę** — nowa scena z graczami w obsadzie, mgła na start odsłonięta, pusta mapa (ziemia).
2a. **Szablon v4** dodaje nową scenę (Zimowa osada, Szlak karawany, Rynek, Grota lawy, Leśna polana, Sala tronowa) i nie nadpisuje istniejących map.
3. Uzupełnij miejscowość, nazwę, opis, nazwę testu.
4. **Opis:** pusta linia = nowy akapit. Pojedynczy enter zostaje w tym samym akapicie.
5. **Obsada sceny**
   - Gracze: włącz/wyłącz chip.
   - Pojedynczy NPC/potwór: włącz/wyłącz.
   - Duplikaty tej samej nazwy: **Goblin ×N** — wybierz 0, 1, 2… albo wszystkie, oraz pojedyncze egzemplarze `#1`, `#2`.
   - Włączenie stawia pionek na pierwszym wolnym polu, jeśli jeszcze go nie ma.
   - Wyłączenie zdejmuje pionek z mapy tej sceny.
6. **Zapisz scenę**.
7. **Pokaż graczom** — publikuje edytowaną scenę jako live, czyści aktywne zlecenie rzutu, wpis w dzienniku. Jeśli mgła była pusta, scena zostaje odsłonięta, żeby gracze coś zobaczyli.
8. **Usuń scenę** — niedostępne, gdy została jedna.

Nowa scena nie publikuje się sama.

---

## 8. Tworzenie i edycja mapy

Siatka 12×8. Trzy zakładki warstw: Teren, Postacie i Mgła. Na desktopie plansza jest po lewej, a narzędzia po prawej. Na telefonie plansza, narzędzia i biblioteka idą w jednym pionowym układzie.

### Warstwa Teren

Narzędzia: **Pędzel**, **Gumka**, **Zaznacz**, **Wypełnij**, **Pipeta**.  
Rozmiar pędzla: 1×1, 2×2, 3×3. Pędzel i gumka działają też przeciąganiem.

Kategorie kafelków:

- **Podłoże:** ziemia, trawa, glina, ścieżka, piasek, śnieg, lód, deski, pokład, kamień, bruk, dywan, pole, jaskinia.
- **Woda:** woda, głębia, bagnisko, lawa — blokują ruch.
- **Przeszkody:** ściana, skała, urwisko, gruz, płot, kryształ.
- **Budowle:** most, drzwi, schody, dach, dom, zamek, studnia.
- **Natura:** krzak, drzewo (blokuje), kwiat.
- **Rekwizyty:** skrzynia, beczka, skrzynka, półka, pochodnia, znak, nagrobek, kotwica.
- **Zima, Pustynia, Miasto, Jaskinia, Las, Wnętrza:** zestaw v4. W każdej kategorii pierwsze dwa kafelki to teren, sześć kolejnych to obiekty na warstwie nad terenem. Identyfikatory są stałe (`ps-101` … `ps-148`), nie numery pędzli z makiety.
- **Własne:** MG wgrywa wyłącznie statyczny PNG **dokładnie 32×32**, do 256 KiB. Aplikacja nie skaluje, nie kadruje i nie rozciąga. Warstwa: obiekt albo teren. Plik trafia na serwer pod ID nadanym przez serwer.
- **Usuń z biblioteki:** ukrywa wbudowany kafelek v4 (zostaje na mapach) albo kasuje własny, jeśli nie jest używany w scenach. **Przywróć zestaw** pokazuje ukryte kafelki v4.
- **Cofnij** w edytorze cofa ostatnią zmianę terenu albo obiektów w szkicu. Publikacja nadal idzie przez **Pokaż graczom**.
- Istniejące mapy i stare klucze terenu zostają. Brak pola `objects` w starej sesji oznacza pustą warstwę obiektów.

Kafelki z ramką (m.in. deski, pokład, dywan, ściana, jaskinia) łączą krawędzie z sąsiadami. Część podłoży losowo odbija/obraca kafelek, żeby nie było kratki.

**Klimat** ustawia się też w edytorze (osobno od mgły).

W edytorze, poza warstwą Mgła, welon mgły jest schowany, żeby dało się malować.

### Warstwa Postacie

- Lista obsady + NPC/potwory/przedmioty spoza obsady.
- Wybierz postać, kliknij wolne pole (nie woda/ściana/zajęte).
- Postawienie dodaje postać do obsady tej sceny.
- **Duplikuj** (NPC/potwór/przedmiot): kopia z nowym kluczem `…~2`, `…~3`. Graczy się nie duplikuje.

### Warstwa Mgła

Odsłoń / Zasłoń pędzlem, Całość on/off. Pusta `fogRevealed` przy publikacji jest traktowana jako „odsłoń wszystko”.

### Menu pionka (PPM albo długie przytrzymanie)

Tylko MG: **Edytuj**, **Duplikuj** (nie gracze), **Ukryj/Pokaż**, **Zasłoń** (mgła na polu pionka), **Usuń** (zdejmuje z mapy, nie kasuje postaci z rosteru).

---

## 9. Postacie na mapie i karty

### Nowa postać (dock Postać)

Rodzaj: NPC, gracz, potwór, przedmiot. Nazwa + podpis 1–3 znaki. Po dodaniu edytor mapy czeka na klik w wolne pole. Nowa postać trafia do obsady **sceny do edycji**.

### Edycja (dock Edycja)

Wybór sceny i postaci, zmiana nazwy, podpisu, rodzaju, ekwipunku (jeden przedmiot w wierszu). **Usuń postać** kasuje ją z rosteru (minimum jedna musi zostać).

### Bohaterowie

Karty z kompozycją: rasa (szablon) + klasy (modyfikatory) + zawsze wpływ „Nowoprzybyły” w modelu statystyk. Pola: imię, **konto (nick)**, podpis na mapie, rola, rasa, klasy, HP, umiejętności, ekwipunek, **Portret i pionek** (galeria 32 wyglądów). Wybór wyglądu nie zmienia statystyk ani roli. **Przywróć domyślny** cofa przypisanie. **Zapisz na serwer** — gracze zobaczą kartę po odświeżeniu. Nieznane ID wyglądu serwer odrzuca.

Katalog v4 dokłada karty NPC i potworów. Nie stawia ich automatycznie na bieżącej scenie. NPC z kart Bohaterów i markery z docka Postać to dwa źródła obsady. Na mapie liczy się klucz pionka (`G`, `I`, `marker-…`, kopia `X~N`). Pionek bez karty można powiązać przyciskiem **Powiąż kartę NPC**. Kopie `X~N` biorą wygląd karty źródłowej.

Na mapie pionek pokazuje grafikę dopiero po sprawdzeniu obsady, widoczności i mgły. Brak grafiki = litera.

---

## 10. Kości

Tylko MG ustawia system.

**K6-4** (domyślnie 4 kości, UI 1–100):

- 2–5: dodaj oczka.
- Seria 1: każde kolejne 1 pogłębia karę (−5), pierwsza nie-1 kończy serię; 6 na końcu serii 1 **nie** daje bonusu szóstek.
- Seria 6: bonus +5 za kolejne szóstki, kończy pierwsza nie-6.
- Suma dostaje opis (średnio / powyżej / poniżej). Przy 4 kościach średnia ok. 14.

**Klasyczny:** liczniki K2, K4, K6, K8, K10, K12, K20, K100 (do 99). Suma oczek, bez serii 1/6.

**Zleć rzut** wymaga: edytowana scena = live, niepusta kolejka, brak trwającego zlecenia. Klasyczny wymaga choć jednej kości.

**Rzut próbny** w panelu Rzuty zostaje na ekranie MG, bez dziennika.

Gracz nie wybiera systemu. Serwer rzuca, skraca kolejkę, dopisuje dziennik.

---

## 11. Dziennik, notatki, zeszyt

- **Dziennik sesji:** kategorie Scena / Kości / Notatki. MG dodaje wpis, opcjonalnie prywatny. Gracz widzi max 12 ostatnich publicznych w zakładce Logi.
- **Notatki stołu:** wspólny notes graczy i MG, niezależny od dziennika.
- **Zeszyt MG:** lore, bestiariusz, luźne notatki, feedback. Autor oznacza „zrobione”. To materiał do rozwoju gry, nie stan sesji.

---

## 12. Typowy przebieg sesji

1. MG: Bohaterowie — sprawdź nicki kont i podpisy na mapie, zapisz.
2. MG: Sceny — wybierz lub dodaj scenę, opis, obsada.
3. MG: Edytuj mapę — teren, postacie na polach, mgła, klimat.
4. MG: **Pokaż graczom**.
5. Gracze: ruszają pionki; MG w razie potrzeby blokuje ruch.
6. MG: odsłania kolejne pola, zleca rzut z kolejki.
7. Gracze: rzucają w swojej turze.
8. Wszyscy: notatki stołu. MG: dziennik i ewentualnie zeszyt.

Przygotowanie kolejnej sceny w edytorze nie psuje sceny live, dopóki nie klikniesz **Pokaż graczom**.

---

## 13. Znane ograniczenia (stan na 2026-12-20)

- Auto-zapis MG całej sesji może, w krótkim oknie, nadpisać świeży ruch albo rzut gracza, jeśli MG w tym czasie zmieni sesję, zanim jego poll scali stan z serwera.
- Lokalny portret konta nadal nie jest wspólny między graczami. Przypisanie MG z galerii jest wspólne, bo jedzie z kartą.
- Pauza animacji mapy jest lokalna: nie zatrzymuje odpytywania serwera, tur, zegara ani kości.
- Plansza ma stały rozmiar 12×8.
- Starsze dokumenty z 9 grudnia nie opisują kont, serwera, kafelków, obsady ani notatek stołu.

---

## 14. Jak aktualizować ten dokument

Przy zmianie UI albo zasad:

1. Popraw odpowiednią sekcję (nie zostawiaj starego zachowania obok nowego).
2. Zmień datę w nagłówku.
3. Dopisz wiersz w dzienniku: data, co się zmieniło z punktu widzenia gracza/MG.
4. Jeśli założenie z tabeli w §3 przestaje obowiązywać, popraw tabelę w pierwszej kolejności.

### Dziennik zmian

| Data | Zmiana |
|---|---|
| 2026-12-20 | Pierwsza instrukcja live: konta, stół MG, sceny, edytor mapy z kafelkami, obsada i duplikaty, ruch gracza, rzut serwerowy, notatki, zeszyt. |
| 2026-12-20 | v4: galeria 32 wyglądów, warstwa obiektów, 48 kafelków, szablony scen, biblioteka PNG 32×32, pauza animacji. Stare sesje bez `objects` i karty bez `avatarId` czytają się bez migracji tabel. |
| 2026-12-20 | Plansza rysuje teren, rekwizyty, światło i ruch jak makieta v4. Pod mapą są przyciski atmosfery i siatki. Zapisane mapy zostają; nowa pusta scena „Most przy młynie” dostaje układ z makiety. |
| 2026-12-20 | Host, domena i aktualizacje serwera są w `docs/wiki.md` oraz pod `/wiki` dla admina. Instrukcja stołu zostaje tutaj. |
| 2026-12-20 | Wygląd: na telefonie większe przyciski skali mapy i zakładki. Zasady stołu, ruch, rzut i zapis sesji bez zmian. CRT Pas Snów nadal włącza się w menu konta. |
| 2026-12-20 | Wygląd v10: grafit, ciepła biel i bursztyn na stronie, lobby i stole. Plansza, edytor, ruch, rzut i zapis sesji bez zmian. |
| 2026-12-20 | Stół MG i gracza: płaskie grafitowe okna bez gradientów. Na desktopie mapa jest po lewej, a narzędzia, karta, notatki i rzut stoją w jednej kolumnie po prawej. Na telefonie mapa zostaje pierwsza, a pasek dowodzenia jest w zakładce Dowodzenie. Ruch, rzut, zapis i plansza 12×8 bez zmian. |
| 2026-12-22 | Wygląd edytora mapy v15: na desktopie plansza po lewej i narzędzia po prawej, na telefonie jeden pionowy układ. Ruch, rzut, zapis i plansza 12×8 bez zmian. |
| 2026-12-22 | Układ stołu v16: gracze i przełącznik MG/Gracz są w Menu, telefon MG ma jedną nawigację Mapa / Sceny / Kości / Więcej, ostatni rzut się rozwija. Edytor v15, ruch, rzut, zapis i plansza 12×8 bez zmian. |
