# claude-agents

Moi agenci do Claude Code: marketing (SEO, GEO, AI), reklamy, analityka, projekty, programowanie, grafika i wideo, testy i audyty stron.

Większość agentów pochodzi z projektu [msitarzewski/agency-agents](https://github.com/msitarzewski/agency-agents) (licencja MIT). Agenci z polskimi nazwami (`zespol-*`, `audytor-seo-geo-ai`, `analityk-ga4-ahrefs`, `specjalista-opinii-trusted-shops`, `tworca-przepisow-i-grafik`, `badacz-marketingu-online`) zostali napisani dla tego repozytorium.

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

Pełna lista agentów z opisem po polsku: [AGENCI.md](AGENCI.md) (oraz [AGENCI.xlsx](AGENCI.xlsx)).

## Instalacja na komputerze (wszystkie projekty)

```bash
git clone https://github.com/lapotmarcin-hash/claude-agents.git
mkdir -p ~/.claude/agents ~/.claude/skills
cp claude-agents/.claude/agents/*.md ~/.claude/agents/
cp -r claude-agents/.claude/skills/* ~/.claude/skills/
```
