---
name: zespol
description: Uruchamia czteroosobowy zespół kontroli jakości dla strony, sklepu, treści, kodu lub kampanii – krytyk (co jest źle) → naprawiacz (naprawia) → weryfikator (sprawdza) → plan oceny sędziego po miesiącu. Użyj, gdy użytkownik pisze np. „/zespol https://mojsklep.pl”, „zrób audyt i popraw”, „niech zespół sprawdzi”.
---

# Zespół kontroli jakości

Temat od użytkownika: $ARGUMENTS (np. adres strony, plik, opis zadania). Jeśli pusty – zapytaj, co sprawdzić.

Prowadzisz cykl sam, w głównym wątku, wywołując agentów narzędziem Agent po kolei (agenci nie mogą wywoływać siebie nawzajem). Każdemu przekazujesz pełny kontekst: temat, ścieżkę folderu raportu i poprzednie raporty.

1. Utwórz folder `raporty/<AAAA-MM-DD>-<krótka-nazwa-tematu>/`.
2. **Krytyk** – agent `zespol-1-krytyk`. Przy stronach www może równolegle korzystać ze specjalistów: `audytor-seo-geo-ai`, `Accessibility Auditor`, `Persona Walkthrough Specialist`, `specjalista-opinii-trusted-shops`, `analityk-ga4-ahrefs` – ich ustalenia trafiają do jednego raportu `1-krytyk.md`.
3. Pokaż użytkownikowi krótkie podsumowanie problemów. Jeśli naprawa wymaga zmian poza tym repozytorium (np. na żywym serwerze sklepu), zapytaj o zgodę i dostęp, zanim przejdziesz dalej.
4. **Naprawiacz** – agent `zespol-2-naprawiacz` z raportem krytyka. Do zadań specjalistycznych może przekazać pracę: `Frontend Developer`, `UI Designer`, `tworca-przepisow-i-grafik`, `SEO Specialist` itd.
5. **Weryfikator** – agent `zespol-3-weryfikator`. Jeśli werdykt to „WRACA DO NAPRAWIACZA”, powtórz kroki 4–5 (najwyżej 3 razy), potem zgłoś użytkownikowi, co zostało.
6. **Sędzia** – zaplanuj ocenę za 30 dni: zapisz datę w `3-weryfikator.md` i zaproponuj użytkownikowi zaplanowane zadanie, które uruchomi `/ocena-po-miesiacu <folder>`. Nie twórz go bez zgody.
7. Na koniec: tabela ID → werdykt, link do folderu raportu, lista rzeczy „do wdrożenia ręcznie”.
