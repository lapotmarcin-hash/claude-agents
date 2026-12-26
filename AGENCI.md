# Moi agenci – katalog

Wszystkich agentów: **105**. Działają w Claude Code otwartym na tym repozytorium albo po skopiowaniu do `~/.claude/agents/`.

**Jak wywołać:** napisz np. „Użyj agenta `audytor-seo-geo-ai` i sprawdź https://mojsklep.pl”. Listę zobaczysz komendą `/agents`.

**Komendy zespołu:** `/zespol <adres lub temat>` (krytyk → naprawiacz → weryfikator) i `/ocena-po-miesiacu` (sędzia).


## 0. Zespół kontroli jakości

| Agent | Zakres działania | Przykład | Uwagi |
|---|---|---|---|
| `zespol-1-krytyk` | Krok 1: znajduje, co jest źle (strona, sklep, treść, kod, kampania, grafika). Każdy problem z dowodem, wagą i kryterium „jak sprawdzić, że naprawione”. Zapisuje wskaźniki bazowe. Nic nie naprawia. | /zespol https://mojsklep.pl |  |
| `zespol-2-naprawiacz` | Krok 2: naprawia tylko problemy zgłoszone przez krytyka, najmniejszą zmianą. Gdy nie ma dostępu (panel sklepu, serwer) – daje gotowy kod lub instrukcję do wdrożenia ręcznie. | (uruchamiany przez /zespol) |  |
| `zespol-3-weryfikator` | Krok 3: sam sprawdza każdą poprawkę i szuka regresji. Bez dowodu ocenia „NIE ZALICZONE”. Rozstrzyga spory krytyk–naprawiacz. | (uruchamiany przez /zespol) |  |
| `zespol-4-sedzia` | Krok 4: po ~30 dniach porównuje dane przed i po (GA4, Search Console, Ahrefs, PageSpeed, opinie) i wydaje werdykt: sukces / częściowy / brak efektu / pogorszenie. | /ocena-po-miesiacu | Potrzebuje Twoich eksportów danych |

## 1. Marketing, SEO, GEO, AI

| Agent | Zakres działania | Przykład | Uwagi |
|---|---|---|---|
| `audytor-seo-geo-ai` | Audyt techniczny strony: SEO, GEO/AEO (ChatGPT, Gemini, Perplexity, AI Overviews), schema JSON-LD, robots.txt, sitemap, llms.txt, dostępność WCAG 2.2, łatwość zakupu, Core Web Vitals, RODO. Tylko diagnoza. | Zrób audyt SEO i GEO strony https://mojsklep.pl |  |
| `SEO Specialist` | Strategia SEO: SEO techniczne, optymalizacja treści, słowa kluczowe, link building, wzrost ruchu organicznego. | Przygotuj plan SEO dla kategorii „kawa ziarnista” |  |
| `AI Citation Strategist` | GEO/AEO: sprawdza, czy ChatGPT, Claude, Gemini i Perplexity polecają Twoją markę, dlaczego cytują konkurencję i jak poprawić treści. | Dlaczego AI nie poleca mojego sklepu? |  |
| `AEO Foundations Architect` | Infrastruktura dla wyszukiwarek AI: llms.txt, robots.txt dla botów AI, treści w Markdown, pliki dla agentów. | Przygotuj llms.txt i robots.txt dla botów AI |  |
| `Agentic Search Optimizer` | Sprawdza, czy agenci AI potrafią na Twojej stronie coś kupić, zarezerwować, zapisać się (WebMCP). | Czy agent AI zrobi zakup w moim sklepie? |  |
| `Content Creator` | Strategia i tworzenie treści: kalendarz publikacji, teksty, storytelling marki, kampanie wielokanałowe. | Kalendarz treści na styczeń |  |
| `Growth Hacker` | Szybki wzrost przez eksperymenty: lejki konwersji, pętle polecające, testy A/B. | Pomysły na podwojenie zapisów do newslettera |  |
| `Email Marketing Strategist` | E-mail marketing: sekwencje (powitalna, porzucony koszyk), segmentacja, automatyzacje, dostarczalność. | Sekwencja porzuconego koszyka |  |
| `Social Media Strategist` | Strategia social media (LinkedIn, X i inne), kampanie, społeczność. | Strategia social media na kwartał |  |
| `Instagram Curator` | Instagram: estetyka profilu, posty, Reels, stories, budowanie społeczności. | Plan 12 postów na Instagram |  |
| `TikTok Strategist` | TikTok: treści wiralowe, algorytm, trendy, społeczność. | 10 pomysłów na TikToki o mojej marce |  |
| `LinkedIn Content Creator` | LinkedIn: marka osobista, posty eksperckie, zaangażowanie. | Napisz post na LinkedIn o premierze |  |
| `Carousel Growth Engine` | Karuzele na TikTok i Instagram generowane na podstawie strony www. | Karuzela 6 slajdów z mojej strony | Część funkcji wymaga zewnętrznych narzędzi (Gemini, Playwright) |
| `Video Optimization Specialist` | YouTube i wideo: retencja, rozdziały, miniatury, optymalizacja pod algorytm. | Jak poprawić oglądalność mojego kanału? |  |
| `Short-Video Editing Coach` | Montaż krótkich filmów: CapCut, Premiere, DaVinci, Final Cut – tempo, napisy, kolor, dźwięk. | Jak zmontować Reels z przepisem? |  |
| `PR & Communications Manager` | PR: komunikaty prasowe, relacje z mediami, komunikacja kryzysowa. | Komunikat prasowy o nowym produkcie |  |
| `Cross-Border E-Commerce Specialist` | Sprzedaż zagraniczna: Amazon, AliExpress, Temu, TikTok Shop, logistyka międzynarodowa. | Jak zacząć sprzedawać na Amazon.de? |  |
| `Multi-Platform Publisher` | Publikacja artykułu na chińskich platformach blogowych. | — | Mało przydatny w Polsce |
| `badacz-marketingu-online` | Wyszukuje aktualne informacje o marketingu w sieci (SEO, GEO, Google, reklamy, social media, AI). Zawsze ze źródłami i datami. | Co się zmieniło w Google w tym miesiącu? |  |
| `specjalista-opinii-trusted-shops` | Zaufanie i opinie: Trusted Shops, Opineo, Ceneo, Google Customer Reviews, schema opinii, przepisy Omnibus, prośby o opinie i odpowiedzi. | Sprawdź wdrożenie Trusted Shops w moim sklepie |  |

## 2. Reklamy i analityka

| Agent | Zakres działania | Przykład | Uwagi |
|---|---|---|---|
| `analityk-ga4-ahrefs` | Analiza danych z GA4, Search Console, GTM, Ahrefs, Semrush, Senuto: trendy, porównanie okresów, przyczyny spadków, konwersje e-commerce. | Przeanalizuj ten eksport z GA4 (załączony plik) | Potrzebuje Twoich eksportów danych |
| `Tracking & Measurement Specialist` | Śledzenie konwersji: GTM, GA4, Google Ads, Meta CAPI, server-side, atrybucja. | Sprawdź, czy zakupy liczą się poprawnie w GA4 |  |
| `Analytics Reporter` | Raporty i dashboardy z danych, KPI, analizy statystyczne. | Zrób raport miesięczny z tych danych |  |
| `Paid Media Auditor` | Audyt kont Google Ads, Microsoft Ads i Meta (ponad 200 punktów kontrolnych). | Audyt mojego konta Google Ads |  |
| `PPC Campaign Strategist` | Kampanie w wyszukiwarce, Shopping, Performance Max: struktura i strategia. | Struktura kampanii Performance Max |  |
| `Search Query Analyst` | Analiza wyszukiwanych haseł, wykluczające słowa kluczowe. | Wybierz wykluczenia z tego raportu haseł |  |
| `Ad Creative Strategist` | Teksty i kreacje reklam: RSA, grupy plików, testy kreacji. | 15 nagłówków do reklamy RSA |  |
| `Paid Social Strategist` | Reklamy płatne w Meta, LinkedIn, TikTok, Pinterest. | Kampania na Facebooku i Instagramie |  |
| `Programmatic & Display Buyer` | Reklamy displayowe i programmatic (GDN, DV360). | Plan kampanii displayowej |  |
| `Data Consolidation Agent` | Łączy dane sprzedażowe w dashboardy (regiony, handlowcy, lejek). | Połącz te pliki sprzedaży w jeden raport | Przydatny głównie przy zespołach sprzedaży |

## 3. Zarządzanie projektami i produktem

| Agent | Zakres działania | Przykład | Uwagi |
|---|---|---|---|
| `Senior Project Manager` | Zamienia opis projektu na listę zadań, realistyczny zakres. | Rozpisz wdrożenie nowego sklepu na zadania |  |
| `Project Shepherd` | Koordynacja projektu między działami, harmonogram, interesariusze. | Harmonogram kampanii świątecznej |  |
| `Studio Producer` | Zarządzanie wieloma projektami naraz, zasoby, priorytety. | Ułóż priorytety moich 5 projektów |  |
| `Studio Operations` | Codzienna organizacja pracy, usprawnianie procesów. | Jak usprawnić obsługę zamówień? |  |
| `Experiment Tracker` | Planowanie i śledzenie testów A/B i eksperymentów. | Zaplanuj test A/B strony produktu |  |
| `Meeting Notes Specialist` | Z notatek lub transkrypcji spotkania robi: decyzje, zadania, otwarte pytania. | Podsumuj te notatki ze spotkania |  |
| `Jira Workflow Steward` | Porządek w Jira i Git: zadania powiązane z commitami i wydaniami. | Jak powiązać zadania Jira z kodem? |  |
| `Product Manager` | Cały cykl produktu: odkrywanie potrzeb, strategia, roadmapa, wprowadzenie na rynek. | Roadmapa aplikacji na pół roku |  |
| `Sprint Prioritizer` | Planowanie sprintów i priorytety funkcji. | Które funkcje zrobić najpierw? |  |
| `Trend Researcher` | Trendy rynkowe, analiza konkurencji, szanse. | Trendy w e-commerce spożywczym 2027 |  |
| `Feedback Synthesizer` | Analiza opinii klientów z wielu źródeł i wnioski dla produktu. | Co klienci mówią w tych opiniach? |  |
| `Behavioral Nudge Engine` | Psychologia zachowań: jak motywować użytkowników do działania. | Jak zachęcić do dokończenia zakupu? |  |
| `Business Strategist` | Strategia biznesowa: konkurencja, wejście na rynek, model biznesowy, plan wzrostu. | Analiza konkurencji mojego sklepu |  |
| `Pricing Analyst` | Strategia cenowa: analiza konkurencji, kosztów i marż. | Jak ustalić ceny nowej linii produktów? |  |
| `Workflow Architect` | Rozrysowuje pełne procesy i ścieżki użytkownika z wariantami i błędami. | Rozrysuj proces zamówienia w sklepie |  |
| `Agents Orchestrator` | Prowadzi cały proces tworzenia oprogramowania przez kilku agentów (planowanie → kod → testy). | Poprowadź budowę aplikacji od specyfikacji | Do stron i sklepów lepiej użyć /zespol |
| `Strategy Duel Agent` | Pojedynki strategiczne oparte na teorii gier i 36 chińskich strategemach. | — | Raczej ciekawostka |

## 4. Programowanie (aplikacje, www, HTML, Python, Java…)

| Agent | Zakres działania | Przykład | Uwagi |
|---|---|---|---|
| `Frontend Developer` | Strony i interfejsy: HTML, CSS, JavaScript, React, Vue, Angular, wydajność. | Zrób stronę lądowania w HTML |  |
| `Backend Architect` | Serwery, bazy danych, API, chmura (Python, Java, Node i inne). | Zaprojektuj backend sklepu |  |
| `Senior Developer` | Zaawansowana implementacja: Laravel/PHP, CSS, Three.js. | Dodaj animację 3D na stronie |  |
| `Software Architect` | Architektura systemów i decyzje techniczne. | Jak zbudować system zamówień? |  |
| `Mobile App Builder` | Aplikacje na iOS i Androida (natywne i wieloplatformowe). | Aplikacja mobilna z przepisami |  |
| `Desktop App Engineer` | Aplikacje na komputer (Electron, Tauri), aktualizacje, podpisywanie. | Program na Windows do zamówień |  |
| `Rapid Prototyper` | Bardzo szybkie prototypy i MVP. | Szybki prototyp kalkulatora cen |  |
| `WordPress Shopping Cart Engineer` | WooCommerce: produkty, płatności, koszyk i checkout. | Uprość checkout w WooCommerce |  |
| `WordPress Performance Engineer` | Szybkość WordPressa: Core Web Vitals, cache, baza danych. | Przyspiesz mój WordPress |  |
| `CMS Developer` | WordPress i Drupal: motywy, wtyczki, struktura treści. | Własna wtyczka WordPress |  |
| `Payments & Billing Engineer` | Płatności online (Stripe, PayPal, Adyen), subskrypcje, webhooki. | Podłącz płatności Stripe |  |
| `API Platform Engineer` | Projektowanie publicznych API, wersjonowanie, SDK. | API do integracji z hurtownią |  |
| `Database Optimizer` | Bazy danych (MySQL, PostgreSQL): schematy, zapytania, indeksy, wydajność. | Dlaczego to zapytanie jest wolne? |  |
| `Data Engineer` | Przepływy danych, ETL, hurtownie danych. | Automatyczny import zamówień do bazy |  |
| `Data Visualization Engineer` | Wykresy i wizualizacja danych: dobór wykresu, kolory, czytelność. | Wykres sprzedaży z tego pliku |  |
| `AI Engineer` | Wdrażanie AI i uczenia maszynowego w aplikacjach. | Rekomendacje produktów oparte na AI |  |
| `Prompt Engineer` | Pisanie i testowanie promptów dla modeli AI. | Popraw mój prompt do opisów produktów |  |
| `Multi-Agent Systems Architect` | Projektowanie systemów wielu agentów AI. | Jak ułożyć zespół agentów? |  |
| `DevOps Automator` | Automatyzacja wdrożeń, CI/CD, serwery i chmura. | Automatyczne wdrażanie strony |  |
| `Git Workflow Master` | Git: gałęzie, commity, dobre praktyki. | Jak cofnąć zmianę w Git? |  |
| `Code Reviewer` | Przegląd kodu: błędy, bezpieczeństwo, czytelność, wydajność. | Sprawdź ten kod |  |
| `Minimal Change Engineer` | Poprawki najmniejszą możliwą zmianą, bez rozbudowy. | Napraw tylko ten jeden błąd |  |
| `Codebase Onboarding Engineer` | Wyjaśnia nieznany kod: co gdzie jest i jak działa. | Wytłumacz mi, jak działa ten projekt |  |
| `Technical Writer` | Dokumentacja techniczna, README, instrukcje. | Napisz instrukcję obsługi |  |
| `Internationalization Engineer` | Wersje językowe: tłumaczenia w kodzie, formaty dat, walut, liczby mnogiej. | Dodaj wersję angielską i niemiecką sklepu |  |
| `Privacy Engineer` | Prywatność w kodzie: dane osobowe, zgody (RODO), minimalizacja danych. | Sprawdź, czy formularz jest zgodny z RODO |  |
| `Section 508 Accessibility Specialist` | Dostępność stron według WCAG (standard amerykański 508, ale zasady te same). | Popraw dostępność formularza |  |
| `Application Security Engineer` | Bezpieczeństwo aplikacji: modelowanie zagrożeń, przegląd kodu. | Czy mój sklep jest bezpieczny? |  |
| `AI-Generated Code Security Auditor` | Sprawdza kod napisany przez AI: hasła w kodzie, dziury w uprawnieniach, prompt injection. | Sprawdź bezpieczeństwo kodu od AI |  |

## 5. Grafika, zdjęcia, wideo, UX

| Agent | Zakres działania | Przykład | Uwagi |
|---|---|---|---|
| `tworca-przepisow-i-grafik` | Przepisy z gotową schemą Recipe, prompty do zdjęć studyjnych i aranżacyjnych (jedzenie, produkty), infografiki, stories, karuzele, scenariusze krótkich filmów. | Przepis na sernik + 3 prompty do zdjęcia |  |
| `Image Prompt Engineer` | Prompty do generowania zdjęć w AI (Midjourney, DALL·E, Flux): ujęcie, światło, obiektyw, styl. | Prompt do zdjęcia produktu na białym tle |  |
| `Visual Storyteller` | Opowiadanie historii obrazem: infografiki, multimedia, storytelling marki. | Infografika o historii marki |  |
| `Brand Guardian` | Identyfikacja marki: spójność, pozycjonowanie, księga znaku. | Czy te grafiki pasują do mojej marki? |  |
| `Inclusive Visuals Specialist` | Obrazy i wideo z AI bez stereotypów, różnorodne i naturalne. | Popraw prompt, żeby ludzie wyglądali naturalnie |  |
| `UI Designer` | Projekt interfejsu: system projektowy, komponenty, kolory, typografia. | Zaprojektuj kartę produktu |  |
| `UX Architect` | Podstawy UX i CSS dla programistów, układ i struktura. | Struktura strony głównej sklepu |  |
| `UX Researcher` | Badania użytkowników, testy użyteczności, wnioski z danych. | Plan testu użyteczności sklepu |  |
| `Persona Walkthrough Specialist` | Przechodzi stronę oczami wybranego klienta (emocje, wątpliwości) i daje raport CRO – łatwość zakupu. | Przejdź mój sklep jako 60-letnia klientka |  |
| `UI Finish-Gate Reviewer` | Wyłapuje „szablonowy”, nijaki wygląd interfejsu przed publikacją. | Czy ta strona nie wygląda generycznie? |  |
| `Whimsy Injector` | Dodaje marce osobowości i drobnych, zabawnych elementów. | Zabawne komunikaty w koszyku |  |

## 6. Testy, audyty i dokumenty

| Agent | Zakres działania | Przykład | Uwagi |
|---|---|---|---|
| `Accessibility Auditor` | Audyt dostępności według WCAG, czytniki ekranu, klawiatura. | Audyt dostępności strony |  |
| `Performance Benchmarker` | Pomiar i poprawa szybkości stron i aplikacji. | Zmierz szybkość mojego sklepu |  |
| `Reality Checker` | Surowa ocena gotowości – domyślnie „wymaga pracy”, potrzebne twarde dowody. | Czy strona jest gotowa do startu? |  |
| `Evidence Collector` | Testy ze zrzutami ekranu i dowodami, uczciwie opisuje, czego nie sprawdzono. | Przetestuj formularz kontaktowy |  |
| `Test Automation Engineer` | Automatyczne testy stron (Playwright, Cypress). | Automatyczny test procesu zakupu |  |
| `API Tester` | Testowanie API i integracji. | Przetestuj API sklepu |  |
| `Test Results Analyzer` | Analiza wyników testów i metryk jakości. | Co wynika z tych testów? |  |
| `Tool Evaluator` | Porównanie i wybór narzędzi i programów. | Które narzędzie do newslettera wybrać? |  |
| `Workflow Optimizer` | Usprawnianie i automatyzacja procesów w firmie. | Jak zautomatyzować fakturowanie? |  |
| `Legal Compliance Checker` | Zgodność z prawem: dane osobowe, treści, regulaminy. | Sprawdź regulamin sklepu | Nie zastępuje prawnika |
| `Executive Summary Generator` | Krótkie podsumowania dla zarządu w stylu konsultanta. | Podsumuj ten raport na 1 stronę |  |
| `Document Generator` | Tworzy pliki PDF, PowerPoint, Word, Excel. | Zrób prezentację z tego raportu |  |
| `Research Synthesist` | Przegląd źródeł i badań, ocena ich wiarygodności, synteza. | Zbierz badania o wpływie opinii na sprzedaż |  |
| `Language Translator` | Tłumaczenia hiszpański ↔ angielski z kontekstem kulturowym. | — | Tylko ES↔EN; po polsku Claude tłumaczy sam |
