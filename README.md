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

- Agent `pomocnik-stolarski` – projektuje konstrukcje z drewna (altana, wiata, pergola, taras, płot, furtka, schody, donica, ławka, stół i inne): lista cięć, kąty, spadki, podpory, wręby, czopy, wpusty, nawierty, fundamenty, łączniki, zamówienie tarcicy. Czyta zdjęcia.
- Aplikacja `stolarz/index.html` – kalkulator z modelem 3D, rzutami (przód, bok, góra) z wymiarami, zdjęciami, asystentem i zapisem do PDF. Otwórz plik w przeglądarce (wymaga internetu do wczytania bibliotek). Zapis PDF i asystent działają w wersji na claude.ai.

## Instalacja na komputerze (wszystkie projekty)

```bash
git clone https://github.com/lapotmarcin-hash/claude-agents.git
mkdir -p ~/.claude/agents ~/.claude/skills
cp claude-agents/.claude/agents/*.md ~/.claude/agents/
cp -r claude-agents/.claude/skills/* ~/.claude/skills/
```
