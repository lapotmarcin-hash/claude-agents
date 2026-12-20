# claude-agents

Moi agenci do Claude Code: marketing (SEO, GEO, AI), reklamy, analityka, projekty, programowanie, grafika i wideo, testy i audyty stron.

Większość agentów pochodzi z projektu [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents) (licencja MIT). Agenci z polskimi nazwami (`zespol-*`, `audytor-seo-geo-ai`, `analityk-ga4-ahrefs`, `specjalista-opinii-trusted-shops`, `tworca-przepisow-i-grafik`, `badacz-marketingu-online`, `pomocnik-stolarski`) zostali napisani dla tego repozytorium.

## Zespół 4 kroków

| Krok | Agent | Rola |
|---|---|---|
| 1 | `zespol-1-krytyk` | mówi, co jest źle – z dowodami i kryteriami akceptacji |
| 2 | `zespol-2-naprawiacz` | naprawia zgłoszone problemy |
| 3 | `zespol-3-weryfikator` | niezależnie sprawdza, czy naprawione (domyślnie „nie zaliczone”) |
| 4 | `zespol-4-sedzia` | po ~30 dniach ocenia efekty na danych (GA4, Search Console, Ahrefs…) |

Uruchamianie (w Claude Code otwartym w tym repozytorium):

- `/zespol https://twojsklep.pl` – kroki 1–3 i plan oceny
- `/ocena-po-miesiacu` – krok 4

Raporty trafiają do folderu `raporty/`.

## Pomocnik stolarski

- Agent `pomocnik-stolarski` – projektuje konstrukcje z drewna (altana, wiata, pergola, domek, kurnik z wybiegiem, szopa, taras, płot, furtka, schody, donica, ławka, stół i dowolne inne). Wymiary i kształt bierze z opisu i zdjęć razem (liczby z opisu mają pierwszeństwo, zdjęcia uzupełniają braki), zależne wymiary dopasowuje sam. Zawsze daje plan przygotowania materiału w garażu (rozkrój, cięcia, skosy, wpusty, czopy, nawiercenia), kartę z rysunkiem każdego elementu i instrukcję montażu krok po kroku jak LEGO.
- Aplikacja `stolarz/index.html` – przycisk „Zaprojektuj z opisu i zdjęć”, plakietki przy polach (z opisu / ze zdjęcia / dopasowane / Twoje), automatyczne dopasowanie zależnych wymiarów, typ „Domek / kurnik / szopa” (domek z desek + wybieg z siatki pod jednym dachem), typ „Inne”, model 3D, rzuty, rysunki elementów z przerwami (kreskowane miejsca obróbki, kąty z ustawieniem piły, dymki z numerami operacji, rzędne od lewego końca), obrazki każdego kroku montażu z częściami i łącznikami, rozkrój, asystent i zapis do PDF oraz drukowanie z przeglądarki. Otwórz plik w przeglądarce (wymaga internetu do wczytania bibliotek). Zapis PDF i asystent działają w wersji na claude.ai; drukowanie („Drukuj” → „Zapisz jako PDF”) działa wszędzie.

## Instalacja na komputerze (wszystkie projekty)

```bash
git clone https://github.com/lapotmarcin-hash/claude-agents.git
mkdir -p ~/.claude/agents ~/.claude/skills
cp claude-agents/.claude/agents/*.md ~/.claude/agents/
cp -r claude-agents/.claude/skills/* ~/.claude/skills/
```
