---
name: ocena-po-miesiacu
description: Krok 4 zespołu – sędzia ocenia efekty zmian po około miesiącu. Użyj, gdy użytkownik pisze „/ocena-po-miesiacu”, „oceń efekty”, „minął miesiąc, co dało”.
---

# Ocena po miesiącu

Folder cyklu: $ARGUMENTS. Jeśli pusty – znajdź w `raporty/` cykle, które mają `3-weryfikator.md`, a nie mają `4-sedzia.md`, i których data oceny minęła; zapytaj, który ocenić.

1. Poproś użytkownika o dane, jeśli ich nie ma w folderze: eksport GA4 i Search Console (28 dni przed i 28 dni po wdrożeniu), raport Ahrefs (słowa kluczowe, linki), wynik PageSpeed, statystyki opinii. Wskaż dokładnie, skąd je pobrać.
2. Uruchom agenta `zespol-4-sedzia` z folderem cyklu i danymi. Do analizy liczb może użyć `analityk-ga4-ahrefs`.
3. Pokaż werdykt i rekomendacje. Zapytaj, czy rozpocząć kolejny cykl `/zespol` na podstawie rekomendacji.
