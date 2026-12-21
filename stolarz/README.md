# Asystent Stolarski 2.0

Narzędzie robocze do projektów z drewna: wszystko przygotowujesz w garażu (cięcia, skosy, wpusty, czopy, wręby, otwory, etykiety), a na miejscu tylko składasz. Aplikacja działa w przeglądarce, bez serwera i bez instalacji. Projekt zapisuje się lokalnie (localStorage) i do pliku JSON.

## Uruchomienie

```bash
cd stolarz
python3 -m http.server 8765
# otwórz http://localhost:8765/
```

Można też otworzyć wersję w artefakcie Claude: ten sam kod, z eksportem plików przez okno pobierania i opcjonalną analizą AI.

Przykłady są w menu **Przykład**: pusty, regał 1200×400×1800, kurnik z wybiegiem (Karczew), stół warsztatowy, donica, projekt własny (ławka).

## Jak pracować

1. **Projekt** – wpisz opis (najważniejszy). Kategoria jest opcjonalna. Możesz dodać do 10+ zdjęć: miniatury, kolejność, podgląd, usuwanie, oznaczenie wariantu bazowego. Przycisk **Analizuj** daje tabelę propozycji, w której każda wartość ma status: wymaganie / wniosek ze zdjęcia / propozycja / potwierdzone. Dostajesz też konflikty, niewiadome i maksymalnie 3 pytania. **Analizuj z AI** wysyła opis i zdjęcia tylko po Twojej zgodzie.
2. **Parametry** – tabela w mm z grupami, blokadami, źródłem, zakresem i wzorem. Przeliczanie następuje po Enter, po wyjściu z pola lub po chwili przerwy. Pole pokazuje „było X”. Zablokowana wartość nigdy się nie zmienia. Przy konflikcie zostaje ostatni poprawny stan i propozycja odblokowania (np. półka 1180 vs 1164 = 16 mm). Masz cofnij/ponów (Ctrl+Z / Ctrl+Y), porównanie z rewizją i powrót do zatwierdzonej.
3. **Rysunki** – model 3D:
   - obrót, przesuwanie, zoom, widoki, izometria;
   - siatka, wymiary, ukrywanie, izolowanie, przezroczystość, rozstrzelenie;
   - kliknięcie części zaznacza ją wszędzie.

   Do tego rzuty 2D, przekroje i legenda.
4. **Elementy** – BOM ze stałymi ID (P części, M podzespoły, H łączniki, S surowiec, J połączenia). Wycofane ID nie wracają.
5. **Obróbka** – kolejka warsztatowa i karty części:
   - baza = koniec L + krawędź D, współrzędne od bazy;
   - operacje z narzędziem, wskazówką i kontrolą;
   - kąt geometryczny i nastawa piły podane osobno;
   - KONTROLA WARSZTATOWA przy połączeniach.

   Na końcu etykiety.
6. **Montaż** – kroki jak w LEGO: stare części szare, nowe wyróżnione, strzałka, zbliżenie, „sprawdź”. Etapy: garaż → transport → miejsce. Podzespół jest składany w garażu tylko wtedy, gdy przejdzie przez drzwi i zmieści się w aucie (ustawienia w zakładce Projekt). Na końcu lista przed wyjazdem.
7. **Zakupy i koszty** – zakupy (całe deski i arkusze) są osobno od BOM. Plan cięcia ma rzaz, docięcie, naddatek, numerowane sztuki i odpad w %. Koszty mają pozycje AUTO/RĘCZNY i wiersz „+”. Brak ceny ≠ 0 zł. Są kwoty netto/brutto i sumy kategorii.
8. **Kontrola** – status projektu (SZKIC → GEOMETRIA SPRAWDZONA → DO WERYFIKACJI → GOTOWE DO WARSZTATU), 9 bramek jakości, lista problemów (miejsce / problem / skutek / poprawka), zatwierdzenie rewizji Rxx. Zmiana po zatwierdzeniu oznacza stare karty jako nieaktualne.
9. **Eksport** – PDF w czterech wariantach (pełny, warsztat, montaż, zakupy) oraz CSV i JSON.

## PDF

- Kolejność: okładka z rysunkiem modelu → spis treści z numerami stron i odnośnikami → założenia i lista braków → rysunki (widoki, wymiary montażowe, przekroje, rozstrzelenie) → BOM z odnośnikami do kart → zakupy i plan cięcia → karty części → obróbka i opis połączeń → montaż → etykiety → kontrola → koszty.
- Każda sekcja zaczyna się od nowej strony. Strony mają nagłówek i stopkę („strona X z N”). Format A4: pionowo, a szerokie strony poziomo. Poza statusem GOTOWE na stronach jest znak „WERSJA ROBOCZA”.
- Rysunki są **wektorowe**, z tych samych brył co model 3D. Nigdy nie ma pustego kadru WebGL: eksport zatrzymuje się, jeśli rysunek okładki byłby pusty.
- Karta części ma jedną stronę. Gdy tabele nie mieszczą się obok czytelnych rysunków, karta ma **stałe dwie strony**: 1 – rysunki z numerami operacji, 2 – tabele z tym samym ID („cd.”). Tabela nigdy nie jest dzielona w połowie.
- Czcionka DejaVu Sans z polskimi znakami. Test sprawdza każdy znak wysłany do PDF z tablicą znaków czcionki.

Przykładowe pliki w `przyklady/` (wygenerowane testem e2e):
- `regal-dokumentacja-pelna.pdf`, `regal.json`
- `kurnik-montaz.pdf`, `kurnik.json`

## Testy

```bash
cd stolarz
node --test tests/unit/*.test.js     # 32 testy: parametry, blokady, rozkrój, koszty, modele, karty, CSV
node --test tests/e2e/app.e2e.js     # 11 testów w Chromium (Playwright) + poppler + fontTools
```

Testy odbiorcze ze specyfikacji (s. 19):

| Test | Wynik |
|---|---|
| Opis + 10 zdjęć bez kategorii | propozycja z tabelą |
| Regał: H → 2000 | półki 1164, światło 477,5 |
| Półka zablokowana 1180 | konflikt 16 mm |
| 2 × 1200 z 3000 | reszta 592 |
| Łata 6600 vs 6000 | błąd i podział po zgodzie |
| Koszty | 307 zł |
| Klik P05 w 3D | zaznaczenie, karta, kroki |
| Eksport | bez pustych obrazów i brakujących znaków |

Drugi projekt kontrolny: kurnik.

Testy e2e wymagają: Playwright z Chromium, `pdfinfo`, `pdftoppm` i `pdftotext` (poppler-utils), `python3` z `fontTools`.

## Budowa

```
index.html            – powłoka, style, kolejność skryptów
js/core/              – util, params (więzy, blokady, wzory), catalog (surowiec, narzędzia, łączniki),
                        model (bryły, operacje, kolizje, spójność), cutting (rozkrój 1D/2D), costs,
                        project (transakcje, undo/redo, rewizje, status, JSON), analyze (opis/zdjęcia)
js/models/            – regal, budynek (kurnik / budynek gospodarczy), stol, donica, wlasny
js/ui/                – app (stan, zakładka Projekt i Parametry), tabs (pozostałe zakładki), draw (rysunki SVG),
                        view3d (three.js), docs (treść kart, etykiet, bramek, CSV), pdf (jsPDF + svg2pdf)
vendor/               – three r128 + OrbitControls, jsPDF 2.5.1, svg2pdf 2.2.4 (lokalnie, bez CDN)
fonts/                – DejaVu Sans (podzbiór z polskimi znakami)
tests/unit, tests/e2e – testy
archiwum/v3.html      – poprzednia wersja (do porównania)
```

Silnik jest deterministyczny: te same parametry dają te same części, ID, plan cięcia i kroki. Moduły core działają też w Node (patrz `tests/unit/docs.test.js`).

## Uczciwe ograniczenia

- **Plan cięcia jest heurystyczny.** Jest dobry i sprawdzony testami, ale nie gwarantuje optimum.
- **Nośność, śnieg, wiatr i grunt** dla konkretnego miejsca (np. Karczew 05-480) są oznaczone **do weryfikacji**. Aplikacja podaje założenia, a nie obliczenia konstrukcyjne z normą. Przy budynkach skonsultuj przekroje z konstruktorem.
- **Zdjęcia bez skali** nie dają wymiarów. Analiza (lokalna i AI) tylko interpretuje, a wymiary zatwierdzasz Ty. Analiza AI działa tylko w artefakcie Claude i tylko po zgodzie.
- **Projekt własny** (lista dowolnych części) ma BOM, rozkrój i karty, ale geometrię złożenia i kroki trzeba potwierdzić ręcznie.
- **Modele parametryczne:** regał, stół, donica, kurnik / budynek gospodarczy. Inne kategorie (altana, schody, płot…) są dziś obsługiwane przez projekt własny. Ich pełne modele parametryczne to dalsza praca.
- Ceny w katalogu są przykładowe. Wpisz swoje albo zostaw pozycję jako „nie wyceniono” (suma będzie oznaczona jako niepełna).
