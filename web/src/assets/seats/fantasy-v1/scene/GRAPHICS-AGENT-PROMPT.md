# Prompt dla agenta grafik — publiczne awatary przy stole Featherclaw

## Kontekst
Featherclaw: społeczna gra dedukcyjna z ptakami fantasy (skin Avalonu). Widok POV przy stole rady. Publiczne awatary **nie mogą** zdradzać roli ani strony. Prywatne karty roli są osobne.

## Problem teraz
Mamy pack `fantasy-v1/*/hidden.png`, ale są niespójne: jedne to kaptury, inne sylwetki z tyłu, inne prawie portrety. Na stole wyglądają jak różne gatunki / „kruki”, co psuje neutralność. Sheet `scene/ui/seat-frame.png` jest generyczny (kilka elementów na jednym PNG) — już pocięliśmy `seat-ring.png`, ale przyda się czysta produkcja.

## Zadanie — dostarcz

### A. Publiczne siedzenia (priorytet)
Zestaw **12 wariantów kosmetycznych** tego samego motywu: **zakapturzony ptak od frontu / 3/4**, siedzący za stołem.

Wymagania:
- Pełna anonimowość twarzy (cień w kapturze).
- Różnice tylko kosmetyczne: odcień piór, broszka, kształt kaptura — **bez** symboli dobra/zła, bez kolorów teamów.
- Format: PNG RGBA, przezroczyste tło, postać wycentrowana w kwadracie ~384×384 lub 512×512.
- Każdy wariant: `idle-01..04` (subtelny oddech) + opcjonalnie `selected.png` (lekki Amber glint, bez zmiany sylwetki).
- Nie generuj osobnych „ról” — to nie są karty postaci.

Nazewnictwo folderów: `public-hood-01` … `public-hood-12`.

### B. Ramka awatara (już częściowo mamy)
Czysty okrągły medalion jak pocięty `seat-ring.png`:
- kremowa obwódka, teal pierścień, 4 bursztynowe klejnoty na N/E/S/W,
- przezroczyste wnętrze (dziura na awatar), nie wypełniony charcoal dysk,
- osobno wariant `seat-ring-leader.png` (klejnoty bursztynowe / cieplejsza obwódka).

### C. UI bars (opcjonalnie)
Z `status-badge` / `panel-frame`:
- `nameplate-9slice.png` (lewy kap ze star, tile środka, prawy kap) pod nicki,
- `phase-chip.png` poziomy pasek pod tekst fazy na stole (bez skrzydeł / dłoni).

## Styl
Pixel-art fantasy, ciemne kontury, paleta: orzech, krem `#e8e2d6`, teal `#3d6b6e`, amber `#d4a04a`, tło czarne. Bez fotorealizmu, bez 3D, bez UI Avalonu.

## Czego NIE robić
- Nie rób assetów ról (Puchacz/Kruk…) do publicznych miejsc.
- Nie dokładaj skrzydeł / dłoni na pierwszym planie.
- Nie pakuj wielu elementów na jeden sheet bez siatki cięcia.

## Acceptance
1. 12 kapturów wygląda jak „te same zasady, inny skin”.
2. W okrągłej ramce postać czytelna na mobile (~64–96 CSS px).
3. Leader ring odróżnialny bez sugerowania drużyny.
