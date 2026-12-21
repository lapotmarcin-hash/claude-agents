/* Asystent Stolarski 2.0 – treść dokumentacji wspólna dla ekranu i PDF (jedno źródło prawdy).
   Wywołują: js/ui/app.js (zakładki Elementy, Obróbka, Montaż, Zakupy, Kontrola) i js/ui/pdf.js (eksporty).
   Wejście: wynik AS.project.rebuild (r) i projekt. Wyjście: zwykłe obiekty / wiersze tabel (bez HTML). */
(function (g) {
  'use strict';
  const AS = g.AS; const U = AS.util, MD = AS.model, CAT = AS.catalog;
  const DOC = AS.docs = {};
  const f1 = x => U.fmt(x);

  DOC.modName = (r, key) => { const m = r.B.mods.find(x => x.key === key); return m ? `${m.id} ${m.name}` : '—'; };
  DOC.stockName = (project, sect) => { const s = project.stock.find(x => x.sect === sect && !x.garage); return s ? `${s.id} ${s.name}` : sect; };
  DOC.handTxt = h => h === 'L' ? 'lewa (L)' : h === 'P' ? 'prawa (P)' : '—';

  /* surowy wymiar do cięcia: długość + naddatek; elementy z płyt – wymiar netto (docięcie na formatyzerce) */
  DOC.rawDims = (project, f) => {
    const st = project.stock.find(s => s.sect === f.sect && !s.garage) || {};
    if (st.kind === 'lin') return `${f1(f.L + (project.cut.allow || 0))} × ${f1(st.W)} × ${f1(st.T)} (z surowca ${f1(st.T)}×${f1(st.W)})`;
    if (st.kind === 'sheet') return `${f1(f.L)} × ${f1(f.W)} z arkusza ${f1(st.L)}×${f1(st.W)}`;
    return `${f1(f.L)} × ${f1(f.W)}`;
  };

  /* wiersze BOM (tylko identyczne części razem) */
  DOC.bom = (project, r) => r.fin.families.map(f => {
    const ps = f.parts; const steps = U.uniq(ps.flatMap(p => p.steps)).sort((a, b) => a - b);
    return { id: f.id, fam: f, name: f.name, group: DOC.modName(r, f.mod), mod: f.mod, sect: f.sect, mat: DOC.stockName(project, f.sect), L: f.L, W: f.W, T: f.T, qty: f.qty, hand: f.hand,
      ops: f.p0.ops.filter(o => o.t !== 'angle' || o.ang < 89.5).length, steps, stepIds: steps.map(n => 'K' + U.pad(n)), layer: f.layer,
      base: f.p0.faceNote || 'baza: koniec L i krawędź D', uids: ps.map(p => p.uid) };
  });

  /* narzędzia: preferencja użytkownika, potem alternatywy */
  const toolName = id => (CAT.tools.find(t => t[0] === id) || [id, id])[1];
  DOC.tools = (project, t) => {
    const all = (CAT.ops[t] || {}).tools || [];
    const mine = all.filter(x => (project.tools || []).includes(x));
    return { pref: (mine.length ? mine : all.slice(0, 1)).map(toolName), alt: all.filter(x => !mine.includes(x)).map(toolName), missing: !mine.length && all.length > 0 };
  };

  /* operacje jednej rodziny: kolejność warsztatowa, gdzie (od bazy), wskazówka, kontrola */
  DOC.ops = (project, f) => {
    const p = f.p0, rows = [];
    const add = (t, what, where, hint, check, extra) => rows.push(Object.assign({ t, name: (CAT.ops[t] || {}).name || t, what, where, hint, check, tools: DOC.tools(project, t) }, extra || {}));
    const st = project.stock.find(s => s.sect === p.sect && !s.garage) || {};
    const angles = p.ops.filter(o => o.t === 'angle' && U.isNum(o.ang) && o.ang < 89.5);
    if (st.kind === 'sheet') add('cut', `Formatuj ${f1(p.L)} × ${f1(p.W)} mm`, 'cały element', `Tnij według planu rozkroju arkusza; rzaz ${f1(project.cut.kerf)} mm po stronie odpadu.${st.grain ? ' Pilnuj kierunku słojów wzdłuż długości L.' : ''}`, `Przekątne równe (±1 mm), wymiar ±0,5 mm.`);
    else add('cut', `Utnij na długość ${f1(p.sides && p.sides.long ? p.sides.long : p.L)} mm${angles.length ? ' (dłuższy bok, przed skosami)' : ''}`, 'od końca L', `Najpierw obetnij ${f1(project.cut.trim)} mm z czoła surowca (wyrównanie), odmierz od tego czoła. Rzaz ${f1(project.cut.kerf)} mm po stronie odpadu.`, `Zmierz po krawędzi D i B; różnica ≤ 0,5 mm.`);
    p.ops.forEach(o => {
      const n0 = rows.length;
      switch (o.t) {
        case 'angle':
          if (!U.isNum(o.ang) || o.ang >= 89.5) return;
          add('angle', `Skos końca ${o.end}: ${U.deg(o.ang)} do krawędzi ${o.from}`, `koniec ${o.end}; linia cięcia ${f1(o.cutLen)} mm`,
            `Nastawa piły: ${U.deg(o.saw)} od zera (cięcie w płaszczyźnie strony A – „miter”, nie pochylenie tarczy „bevel”). Dłuższy bok przy krawędzi ${o.from}. ${o.why || ''}`.trim(),
            `Po cięciu: krawędź D = ${f1(p.sides.D)} mm, krawędź B = ${f1(p.sides.B)} mm. Przyłóż do części współpracującej przed cięciem serii.`, { ang: o.ang, saw: o.saw });
          break;
        case 'rip': add('rip', `Zwęź z ${f1(o.from)} do ${f1(o.to)} mm`, 'na całej długości, od krawędzi D', 'Prowadź po krawędzi D (bazowej), odpad po stronie B.', `Szerokość ${f1(o.to)} mm w 3 miejscach.`); break;
        case 'notch': add('notch', o.name || 'Wrąb', `x = ${f1(o.x)} mm od końca L, od krawędzi D`, `Siodło: poziomo ${f1(o.seat)} mm, pionowo ${f1(o.plumb)} mm (głębokość prostopadle ${f1(o.depthPerp)} mm). Nacinaj piłą do linii, wybierz dłutem. ${o.why || ''}`.trim(),
          `Głębokość ≤ 1/3 wysokości (${f1(p.W / 3)} mm). Przymierz na odcinku oczepu.`); break;
        case 'tenon': add('tenon', `Czop na końcu ${o.end}: ${f1(o.len)} × ${f1(o.th)} × ${f1(o.w)} mm`, `koniec ${o.end}; odsadzenia: góra ${f1(o.sh.top)}, dół ${f1(o.sh.bottom)}, boki ${f1(o.sh.side)} mm`,
          `Najpierw ramiona (odsadzenia) piłą do linii, potem policzki. Grubość czopa dopasuj do RZECZYWISTEGO gniazda – zostaw 0,5 mm i doszlifuj.`, `Czop wchodzi w gniazdo próbne na wcisk ręką, bez młotka.`); break;
        case 'mortise': add('mortise', `Gniazdo ${f1(o.x1 - o.x0)} × ${f1(o.v1 - o.v0)} mm, gł. ${f1(o.depth)} mm`, `${MD.FACE[o.face]}; od końca L: ${f1(o.x0)}–${f1(o.x1)} mm; w poprzek: ${f1(o.v0)}–${f1(o.v1)} mm`,
          `Frez prosty Ø${f1(Math.min(12, o.v1 - o.v0))} z prowadnicą lub szablonem; kilka przejść po 5–6 mm. Alternatywa: nawierć Ø${f1(Math.max(6, Math.floor(o.v1 - o.v0 - 2)))} i wyczyść dłutem. ${o.wall ? 'Ścianka ' + f1(o.wall) + ' mm.' : ''}`,
          `Głębokość ${f1(o.depth)} mm (sonda / suwmiarka). Dno płaskie.`); break;
        case 'groove': add('groove', `Wpust ${f1(o.y1 - o.y0)} × gł. ${f1(o.depth)} mm`, `${MD.FACE[o.face]}; od krawędzi D: ${f1(o.y0)}–${f1(o.y1)} mm; wzdłuż: ${f1(o.x0)}–${f1(o.x1)} mm`,
          `${CAT.bits[o.bit] || 'Frez prosty'}; średnica ≤ szerokości wpustu, głębokość w 2 przejściach. Prowadnica równoległa od krawędzi D.`, `Wsuń próbny kawałek materiału (np. HDF) – bez luzu > 0,5 mm.`); break;
        case 'hole': add('hole', `Otwór Ø${f1(o.d)} ${o.depth ? 'gł. ' + f1(o.depth) + ' mm' : 'przelotowy'}`, (() => { const uv = MD.faceUV(p, o); return `${MD.FACE[o.face]}; od bazy: ${f1(uv[0])} / ${f1(uv[1])} mm`; })(),
          `${o.why || ''}. Wierć prostopadle do ${MD.FACE[o.face]}${o.depth ? '; ogranicznik głębokości na wiertle' : '; od spodu podłóż deskę (bez wyrwań)'}.`.replace(/^\. /, ''), o.depth ? `Głębokość ${f1(o.depth)} mm.` : 'Wiertło wychodzi w zaznaczonym punkcie po drugiej stronie.', { hole: o }); break;
        case 'chamfer': add('chamfer', `Zaokrąglenie / faza ${f1(o.size)} mm`, o.edges, `${CAT.bits[o.bit] || 'frez z łożyskiem'}; prędkość obrotów dobierz do średnicy frezu wg instrukcji producenta.`, 'Brak przypaleń i wyrwań.'); break;
        default: break;
      }
      if (rows.length > n0) rows[rows.length - 1].src = [o];
    });
    /* otwory zgrupowane do jednej pozycji na stronę i średnicę (lista współrzędnych zostaje w tabeli otworów) */
    const holes = rows.filter(x => x.t === 'hole');
    const other = rows.filter(x => x.t !== 'hole');
    const grouped = Object.values(U.groupBy(holes, h => h.hole.face + '|' + h.hole.d + '|' + h.hole.depth)).map(hs => Object.assign({}, hs[0], { what: hs[0].what + (hs.length > 1 ? ` × ${hs.length}` : ''), where: `${MD.FACE[hs[0].hole.face]} – współrzędne w tabeli otworów`, holes: hs.map(h => h.hole), src: hs.map(h => h.hole) }));
    const all = other.concat(grouped);
    all.push({ t: 'mark', name: CAT.ops.mark.name, what: `Etykieta ${p.fam}${f.qty > 1 ? ' (każda sztuka: ' + f.parts.map(q => q.id).join(', ') + ')' : ''}`, where: 'strona C (niewidoczna) przy końcu L', hint: 'Oznacz bazę: trójkąt przy końcu L wskazujący krawędź D; strona zewnętrzna = „Z”.', check: 'Etykieta czytelna po złożeniu.', tools: { pref: [], alt: [] } });
    all.sort((a, b) => ((CAT.ops[a.t] || {}).order || 8) - ((CAT.ops[b.t] || {}).order || 8));
    all.forEach((x, i) => { x.n = i + 1; });
    return all;
  };

  /* numer operacji dla obiektu geometrii – bąbelki na rysunkach karty = kolumna „#” tabeli operacji */
  DOC.numbers = ops => { const m = new Map(); ops.forEach(x => (x.src || []).forEach(o => m.set(o, x.n))); return o => m.get(o) || null; };

  /* otwory zgrupowane (strona, średnica, głębokość, cel) – zwarta tabela na karcie; współrzędne od bazy */
  DOC.holeGroups = (p, ops) => {
    const num = DOC.numbers(ops || []);
    return Object.values(U.groupBy(DOC.holeTable(p).map((h, i) => Object.assign(h, { op: num(p.ops.filter(o => o.t === 'hole')[i]) })), h => [h.face, h.d, h.depth, h.why].join('|')))
      .map(hs => ({ op: hs[0].op, face: hs[0].face, d: hs[0].d, depth: hs[0].depth, thru: hs[0].thru, why: hs[0].why, n: hs.length, pts: hs.map(h => [h.u, h.v]) }));
  };

  /* tabela otworów od bazy */
  DOC.holeTable = p => p.ops.filter(o => o.t === 'hole').map((o, i) => { const uv = MD.faceUV(p, o); return { n: i + 1, face: o.face, u: uv[0], v: uv[1], d: o.d, depth: o.depth, thru: !o.depth, why: o.why || '' }; });

  /* połączenia, w których bierze udział rodzina */
  DOC.joints = (r, f) => {
    const uids = new Set(f.parts.map(p => p.uid));
    return r.B.joints.filter(j => [].concat(j.a || [], j.b || []).some(x => x && uids.has(x.uid))).map(j => DOC.joint(r, j));
  };
  /* lista ID w zwartej postaci: P11–P12, P14–P17 … */
  DOC.idRanges = ids => {
    const xs = U.uniq(ids).map(id => { const m = /^([A-Z]+)(\d+)$/.exec(id); return m ? { p: m[1], n: +m[2], w: m[2].length, id } : { p: id, n: NaN, id }; }).sort((a, b) => a.p === b.p ? a.n - b.n : a.p < b.p ? -1 : 1);
    const out = []; let run = null;
    const flush = () => { if (!run) return; const a = run[0], b = run[run.length - 1]; out.push(run.length === 1 ? a.id : run.length === 2 ? a.id + ', ' + b.id : a.id + '–' + b.id); run = null; };
    xs.forEach(x => { if (run && x.p === run[0].p && x.n === run[run.length - 1].n + 1) run.push(x); else { flush(); run = [x]; } });
    flush(); return out.join(', ');
  };
  /* połączenia rodziny zgrupowane (ten sam typ, opis, łączniki, tolerancja) – zwarta tabela na karcie; „z częściami” = części współpracujące */
  DOC.jointGroups = (r, f, o = {}) => {
    const split = s => String(s || '').split(/,\s*/).filter(Boolean);
    let js = DOC.joints(r, f);
    /* o.relevant: część jest wstawiana (strona A połączenia) albo strona B ma ≤ 8 rodzin; reszta (zbiorcze połączenia ścian) tylko jako lista ID */
    if (o.relevant) { const keep = j => split(j.a).includes(f.id) || split(j.b).length <= 8; o.other = js.filter(j => !keep(j)).map(j => j.id); js = js.filter(keep); }
    return Object.values(U.groupBy(js, j => [j.type, j.desc, j.hw.map(h => h.replace(/ × [\d,.]+$/, '')).join(';'), j.tol, j.insert].join('|'))).map(g => ({
      ids: g.map(j => j.id), name: g.length > 1 ? g.map(j => j.name).join('; ') : g[0].name, desc: g[0].desc, type: g[0].type,
      partners: DOC.idRanges(g.flatMap(j => split(j.a).concat(split(j.b))).filter(x => x !== f.id)) || '—',
      hw: g[0].hw.map(h => h.replace(/ × [\d,.]+$/, '')), qty: g.map(j => j.hw.map(h => (/ × ([\d,.]+)$/.exec(h) || [])[1]).join('+')), insert: g[0].insert, tol: g[0].tol,
    }));
  };
  DOC.joint = (r, j) => {
    const famsOf = xs => U.uniq([].concat(xs || []).filter(Boolean).map(x => x.fam)).join(', ');
    const hw = (j.hw || []).map(([k, q]) => { const h = r.fin.hardware.find(x => x.key === k); return `${h ? h.id : ''} ${(CAT.hw[k] || { name: k }).name} × ${f1(q)}`; });
    const ins = j.insert ? (() => { const a = ['x', 'y', 'z']; const i = j.insert.map(Math.abs).indexOf(Math.max(...j.insert.map(Math.abs))); return `wzdłuż ${j.insert[i] > 0 ? '+' : '−'}${a[i]} (${['w prawo/lewo', 'w górę/dół', 'do przodu/tyłu'][i]})`; })() : 'dosunięcie do styku';
    return { id: j.id, key: j.key, type: j.type, name: j.name, a: famsOf(j.a), b: famsOf(j.b), desc: j.desc || '', hw, insert: ins, tol: j.tol || (j.type === 'czop' ? 'luz 0,5 mm na stronę, rezerwa dna 2 mm' : j.type === 'wpust' ? 'luz 0,5–1 mm' : 'styk na docisk, otwory pilotowe'), check: j.check || '' };
  };

  /* etykiety: jedna na każdą sztukę */
  DOC.labels = (project, r) => {
    const pk = {}; (r.packages || []).forEach(k => k.parts.forEach(p => { pk[p.uid] = k.no; }));
    return r.B.parts.map(p => ({ project: project.name, rev: project.rev ? 'R' + U.pad(project.rev) : 'R—', id: p.id, fam: p.fam, name: p.name, hand: p.hand ? (p.hand === 'L' ? 'L' : 'P') : '—',
      top: 'GÓRA = koniec P', group: DOC.modName(r, p.mod), pkg: pk[p.uid] || '—', dims: `${f1(p.L)}×${f1(p.W)}×${f1(p.T)}`, steps: p.steps.map(n => 'K' + U.pad(n)).join(', ') }));
  };

  /* kolejka warsztatowa wg surowca: najpierw cięcie, potem karty */
  DOC.queue = (project, r) => Object.entries(U.groupBy(r.fin.families, f => f.sect)).map(([sect, fs]) => ({
    sect, stock: DOC.stockName(project, sect), fams: fs.map(f => ({ id: f.id, name: f.name, qty: f.qty, L: f.L, ops: DOC.ops(project, f).filter(o => o.t !== 'mark' && o.t !== 'cut').map(o => o.name) })),
  }));

  /* odpad dla planów 1D */
  DOC.waste = bars => { const tot = U.sum(bars, b => b.len), rest = U.sum(bars, b => b.rest); return { tot, rest, pct: tot ? rest / tot * 100 : 0 }; };

  /* bramki jakości (s. 18) */
  DOC.gates = (project, r) => {
    const issues = r.B.issues;
    const has = re => issues.filter(i => i.level === 'error' && re.test((i.where || '') + ' ' + i.msg));
    const cutErr = r.plan.errors.length + has(/dłuższy niż najdłuższy/).length;
    const colErr = r.fin.collisions.length;
    const jointErr = has(/czop|gniazd|ścian|połącz|wrąb|nadproż/i).length;
    return [
      { key: 'pomiary', name: 'Komplet pomiarów i odpowiedzi', ok: r.requiredOpen === 0, detail: r.requiredOpen ? `${r.requiredOpen} wymaganych pytań bez odpowiedzi` : 'wymagane pytania rozstrzygnięte' },
      { key: 'blokady', name: 'Zablokowane wartości zachowane', ok: r.sol.conflicts.length === 0, detail: r.sol.conflicts.length ? r.sol.conflicts.map(c => c.msg).join(' ') : 'brak konfliktów więzów' },
      { key: 'zakresy', name: 'Wartości w dopuszczalnych zakresach', ok: r.sol.errors.length === 0, detail: r.sol.errors.map(e => e.msg).join('; ') || 'OK' },
      { key: 'surowiec', name: 'Surowiec wystarcza (rozkrój)', ok: cutErr === 0, detail: cutErr ? `${cutErr} element(ów) nie mieści się w surowcu` : 'każda część ma miejsce w planie cięcia' },
      { key: 'polaczenia', name: 'Połączenia poprawne', ok: jointErr === 0, detail: jointErr ? `${jointErr} błędów połączeń` : 'czopy, gniazda, wręby w normie' },
      { key: 'kolizje', name: 'Brak kolizji części', ok: colErr === 0, detail: colErr ? `${colErr} kolizji` : 'model sprawdzony testem przenikania' },
      { key: 'spojnosc', name: 'Spójność BOM ↔ model ↔ montaż', ok: r.fin.consistency.length === 0, detail: r.fin.consistency.length ? r.fin.consistency.slice(0, 3).join(' ') : 'każda część ma ID, surowiec i dokładnie jeden krok' },
      { key: 'koszty', name: 'Koszty kompletne lub luka nazwana', ok: true, warn: !r.costTotals.complete, detail: r.costTotals.complete ? 'wszystkie pozycje wycenione' : `${r.costTotals.missing} pozycji „nie wyceniono” – suma niepełna` },
      { key: 'weryfikacja', name: 'Kontrole wymagane potwierdzone', ok: r.verify.every(v => v.done), detail: `${r.verify.filter(v => v.done).length} / ${r.verify.length} potwierdzonych` },
    ];
  };

  /* lista przed wyjazdem */
  DOC.departure = (project, r) => {
    const items = [];
    (r.packages || []).forEach(k => items.push({ key: 'pk-' + k.no, text: `Pakiet ${k.no} (${k.id} ${k.mod.name}): ${k.parts.length} części, ${k.dims.map(f1).join(' × ')} mm, ok. ${U.fmt(k.mass, 0)} kg – ${k.prefabOk ? 'złożony w garażu' : 'części luzem, złożenie na miejscu'}` }));
    const steps = r.B.steps.filter(s => s.stageEff === 'miejsce');
    if (steps.length) items.push({ key: 'woreczki', text: `Łączniki rozłożone do woreczków opisanych numerami kroków: ${steps.map(s => s.id).join(', ')}` });
    const tools = U.uniq(r.B.steps.filter(s => s.stageEff === 'miejsce').flatMap(s => s.tools)).map(toolName);
    items.push({ key: 'narzedzia', text: 'Narzędzia na miejsce: ' + (tools.length ? tools.join(', ') : 'wkrętarka, poziomica, miara, ściski') + ', poziomica, miara, ołówek, kątownik' });
    items.push({ key: 'zapas', text: 'Zapas łączników (+10%) i kilka klinów / podkładek do poziomowania' });
    items.push({ key: 'etykiety', text: 'Każda część ma etykietę z ID, stroną L/P i oznaczeniem bazy' });
    items.push({ key: 'dok', text: 'Wydrukowana instrukcja montażu (eksport „Montaż”) w aktualnej rewizji' });
    return items;
  };

  /* CSV (średnik, UTF-8 z BOM) */
  const csvCell = v => { const s = v == null ? '' : String(v); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  DOC.csv = (project, r) => {
    const rows = [['Sekcja', 'ID', 'Nazwa', 'Grupa', 'Materiał', 'Dł. [mm]', 'Szer. [mm]', 'Grub. [mm]', 'Ilość', 'Strona', 'Kroki', 'Jedn.', 'Cena jedn.', 'Wartość', 'Tryb', 'Uwagi']];
    DOC.bom(project, r).forEach(b => rows.push(['BOM', b.id, b.name, b.group, b.mat, b.L, b.W, b.T, b.qty, b.hand || '', b.stepIds.join(' '), 'szt', '', '', '', '']));
    r.fin.hardware.forEach(h => rows.push(['Łączniki', h.id, h.def.name, '', '', '', '', '', U.fmt(h.qty), '', '', h.def.unit || 'szt', '', '', '', h.uses.slice(0, 3).join(', ')]));
    r.purchases.forEach(p => rows.push(['Zakup surowca', p.stockId, p.name, '', p.sect, p.len || '', '', '', p.qty, '', '', p.unit, '', '', '', p.garage ? 'z zapasów garażu' : '']));
    r.costLines.forEach(l => rows.push(['Koszt', l.src, l.name, AS.costs.CATS[l.cat] || l.cat, '', '', '', '', l.mode === 'manual' ? '' : l.qty, '', '', l.unit, l.mode === 'manual' ? '' : (U.isNum(l.price) ? l.price.toFixed(2).replace('.', ',') : 'nie wyceniono'),
      U.isNum(l.val) ? l.val.toFixed(2).replace('.', ',') : 'nie wyceniono', l.mode === 'manual' ? 'RĘCZNY' : 'AUTO', l.est ? 'cena szacunkowa' : '']));
    const t = r.costTotals;
    rows.push(['Suma', '', t.complete ? 'Razem' : 'Razem (NIEPEŁNE – są pozycje nie wycenione)', '', '', '', '', '', '', '', '', 'zł', '', t.total.toFixed(2).replace('.', ','), '', `netto ${t.netto.toFixed(2)} / brutto ${t.brutto.toFixed(2)}`]);
    return '\ufeff' + rows.map(rw => rw.map(csvCell).join(';')).join('\r\n');
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
