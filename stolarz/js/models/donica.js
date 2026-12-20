/* Model parametryczny: DONICA z desek (Ogród → Donice). Słupki narożne od wewnątrz, deski dłuższych boków na całą długość
   (zakrywają czoła krótszych), dno z listewek na listwach nośnych ze szczelinami odpływowymi.
   Wysokość = liczba rzędów × szerokość deski + nóżki – parametr pochodny: zablokowana wysokość niepodzielna przez deskę = konflikt. */
(function (g) {
  'use strict';
  const AS = g.AS; const U = AS.util, MD = AS.model;
  const BW = 145, BT = 28;

  const params = () => [
    { id: 'L', label: 'Długość zewnętrzna', group: 'gabaryty', unit: 'mm', def: 1000, min: 300, max: 2400 },
    { id: 'Wd', label: 'Szerokość zewnętrzna', group: 'gabaryty', unit: 'mm', def: 400, min: 250, max: 1200 },
    { id: 'n', label: 'Liczba rzędów desek', group: 'uklad', kind: 'int', unit: 'szt', def: 3, min: 1, max: 8 },
    { id: 'nozki', label: 'Nóżki (słupki poniżej desek)', group: 'uklad', unit: 'mm', def: 30, min: 0, max: 150, positive: false },
    { id: 'dno', label: 'Dno', group: 'uklad', kind: 'choice', def: 'listewki', options: [{ v: 'listewki', label: 'listewki 22×100 ze szczelinami 10 mm' }, { v: 'brak', label: 'bez dna (na grunt)' }] },
    { id: 'folia', label: 'Wyłożenie folią kubełkową', group: 'material', kind: 'bool', def: true },
    { id: 'H', label: 'Wysokość całkowita', group: 'gabaryty', unit: 'mm', f: P => P.n * BW + P.nozki, deps: ['n', 'nozki'], expl: 'rzędy × 145 + nóżki', inv: { n: (v, P) => (v - P.nozki) / BW, nozki: (v, P) => v - P.n * BW } },
    { id: 'Ls', label: 'Długość deski krótszego boku', group: 'gabaryty', unit: 'mm', f: P => P.Wd - 2 * BT, deps: ['Wd'], expl: 'szerokość − 2 × 28', inv: { Wd: v => v + 2 * BT } },
  ];

  const build = (P, B) => {
    const { L, Wd, n } = P, f = P.nozki, H = P.H, ps = 45;
    const m = B.mod('skrzynia', 'Skrzynia donicy', { stage: 'warsztat', prefab: true });
    const posts = [];
    const mid = L > 1200;
    /* orientacja słupków: otwory zawsze na ścianach A i B – wszystkie słupki narożne identyczne (jedno ID) */
    const postAt = (x, z, wax, key) => { const p = MD.boxPart(B, { key: key || 'slupek', name: key ? 'Słupek środkowy' : 'Słupek narożny', sect: 'k45x45', mod: m, box: { x: [x, x + ps], y: [0, H], z: [z, z + ps] }, Lax: '+y', Wax: wax }); posts.push(p); return p; };
    const c = [postAt(BT, BT, '+z'), postAt(L - BT - ps, BT, '-x'), postAt(BT, Wd - BT - ps, '+x'), postAt(L - BT - ps, Wd - BT - ps, '-z')];
    const mids = mid ? [postAt(L / 2 - ps / 2, BT, '-x', 'slupek-sr'), postAt(L / 2 - ps / 2, Wd - BT - ps, '+x', 'slupek-sr')] : [];
    const boards = [], shortB = [], longB = [];
    const holes = (post, board, wPt, dir) => [-35, 35].forEach(dy => {
      const pt = [wPt[0], wPt[1] + dy, wPt[2]];
      MD.holeAt(post, pt, dir, 4, null, 'otwór pod wkręt 4×50 przez słupek (od wewnątrz)', 'j-deski');
      const pb = U.v.add(pt, U.v.mul(dir, ps));
      MD.holeAt(board, pb, dir, 2.5, 18, 'nawiert pilotowy Ø2,5 gł. 18 (deska nie pęknie)', 'j-deski');
    });
    U.range(n).forEach(i => {
      const y0 = f + i * BW, yc = y0 + BW / 2;
      [[0, -1], [Wd - BT, 1]].forEach(([z0, s]) => {
        const b = MD.boxPart(B, { key: 'deska-dl', name: 'Deska dłuższego boku', sect: 'd28x145', mod: m, box: { x: [0, L], y: [y0, y0 + BW], z: [z0, z0 + BT] }, Lax: s < 0 ? '+x' : '-x', Wax: '+y' });
        longB.push(b);
        const zIn = s < 0 ? BT : Wd - BT;
        [c[s < 0 ? 0 : 2], c[s < 0 ? 1 : 3]].concat(mids.filter(p => (MD.partAABB(p).min[2] < Wd / 2) === (s < 0))).forEach(p => holes(p, b, [MD.partAABB(p).min[0] + ps / 2, yc, s < 0 ? zIn + ps : zIn - ps], [0, 0, s]));
      });
      [[0, -1], [L - BT, 1]].forEach(([x0, s]) => {
        const b = MD.boxPart(B, { key: 'deska-kr', name: 'Deska krótszego boku', sect: 'd28x145', mod: m, box: { x: [x0, x0 + BT], y: [y0, y0 + BW], z: [BT, Wd - BT] }, Lax: s < 0 ? '-z' : '+z', Wax: '+y' });
        shortB.push(b);
        const xIn = s < 0 ? BT : L - BT;
        [c[s < 0 ? 0 : 1], c[s < 0 ? 2 : 3]].forEach(p => holes(p, b, [s < 0 ? xIn + ps : xIn - ps, yc, MD.partAABB(p).min[2] + ps / 2], [s, 0, 0]));
      });
    });
    boards.push(...longB, ...shortB);
    const nScrew = 2 * (2 * n * (2 + (mid ? 1 : 0)) + 2 * n * 2);
    B.joint({ key: 'j-deski', type: 'wkrety', name: 'Deski do słupków', a: boards, b: posts, hw: [['wkret-4x50', nScrew / 2 * 1]], insert: [0, 0, 1],
      desc: 'Wkręty 4×50 od wewnątrz przez słupek w deskę (2 na każdy koniec deski). Deska nie ma otworów na zewnątrz – lico czyste.' });
    /* dno */
    const bottom = [];
    if (P.dno === 'listewki') {
      const yc0 = f + 25;
      const xs0 = BT + ps, xs1 = L - BT - ps;
      const segs = mid ? [[xs0, L / 2 - ps / 2], [L / 2 + ps / 2, xs1]] : [[xs0, xs1]];
      const cleats = [];
      segs.forEach(([a, b]) => [[BT, BT + 20], [Wd - BT - 20, Wd - BT]].forEach(([za, zb]) => cleats.push(MD.boxPart(B, { key: 'listwa-dna-' + Math.round(b - a), name: 'Listwa nośna dna', sect: 'l20x40', mod: m, box: { x: [a, b], y: [yc0, yc0 + 40], z: [za, zb] }, Lax: '+x', Wax: '+y' }))));
      const slats = [];
      const gap = 10, sw = 100;
      segs.forEach(([a, b]) => {
        const k = Math.max(1, Math.floor((b - a + gap) / (sw + gap)));
        const g2 = (b - a - k * sw) / (k + 1);
        U.range(k).forEach(i => { const x = a + g2 + i * (sw + g2); slats.push(MD.boxPart(B, { key: 'listewka-dna', name: 'Listewka dna', sect: 'd22x100', mod: m, box: { x: [x, x + sw], y: [yc0 + 40, yc0 + 62], z: [BT + 1, Wd - BT - 1] }, Lax: '+z', Wax: '+x' })); });
      });
      bottom.push(...cleats, ...slats);
      B.joint({ key: 'j-dno', type: 'wkrety', name: 'Dno: listwy i listewki', a: bottom, b: boards.concat(bottom), hw: [['wkret-3.5x16', 0], ['wkret-4x40', cleats.length * 4 + slats.length * 2]],
        desc: `Listwy nośne 20×40 przykręcone do desek dłuższych boków (4 wkręty 4×40); listewki dna luźno z odstępami ok. ${U.fmt(10)} mm (odpływ wody), po 1 wkręcie na końcu.` });
    }
    const liner = P.folia ? Math.ceil(((L - 2 * BT) * (Wd - 2 * BT) + 2 * (L + Wd) * n * BW) / 1e6 * 10) / 10 : 0;
    if (liner) B.hwAdd('folia-don', liner, 'wyłożenie ścian i dna (bez otworów w dnie)');
    B.hwAdd('impregnat', Math.max(1, Math.ceil(2 * (L + Wd) * (H) * 2 / 1e6 / 8)), 'dwie warstwy, przed montażem');
    B.step({ key: 'k-boki', title: 'Złóż krótsze boki ze słupkami', mod: m, stage: 'warsztat', add: c.concat(shortB), hw: [['wkret-4x50', 2 * 2 * n * 2]], tools: ['wkretarka', 'wiertarka'],
      text: ['Zaimpregnuj wszystkie elementy (także czoła) i odczekaj do wyschnięcia.', `Na płaskim stole: 2 słupki narożne, na nich ${n} deski krótszego boku – dolna deska ${U.fmt(f)} mm nad końcem słupka (nóżki).`, 'Przykręć od strony słupka (od wewnątrz).'], check: 'Deski równo z bokami słupków, kąt 90° (kątownik).' });
    B.step({ key: 'k-dl', title: 'Połącz boki deskami dłuższymi', mod: m, stage: 'warsztat', add: longB.concat(mids), hw: [['wkret-4x50', nScrew / 2 - 2 * 2 * n * 2]],
      text: ['Postaw oba krótsze boki, przyłóż deski dłuższe – zakrywają czoła desek krótszych.' + (mid ? ' Przy długości ponad 1200 mm wstaw słupki środkowe (ziemia rozpycha ściany).' : ''), 'Przykręć od wewnątrz przez słupki.'], check: `Przekątne skrzyni ${U.fmt(Math.hypot(L, Wd))} mm (różnica ≤ 3 mm).` });
    if (bottom.length) B.step({ key: 'k-dno', title: 'Dno', mod: m, stage: 'warsztat', add: bottom, hw: [['wkret-4x40', bottom.filter(b => /Listwa/.test(b.name)).length * 4 + bottom.filter(b => /Listewka/.test(b.name)).length * 2]],
      text: ['Przykręć listwy nośne do desek dłuższych od wewnątrz.', 'Połóż listewki dna z odstępami (odpływ wody).'], check: 'Woda wylana do środka wypływa szczelinami.' });
    const last = B.steps[B.steps.length - 1];
    if (P.folia) { last.text.push('Wyłóż ściany folią kubełkową (wypustkami do drewna), przypnij zszywkami pod górną krawędzią; dna nie zakrywaj folią.'); last.hw = last.hw.concat([['folia-don', liner]]); }
    B.dim({ kind: 'overall', axis: 'x', a: 0, b: L, label: 'L' }); B.dim({ kind: 'overall', axis: 'y', a: 0, b: H, label: 'H' }); B.dim({ kind: 'overall', axis: 'z', a: 0, b: Wd, label: 'W' });
    B.dim({ kind: 'assembly', axis: 'y', chain: [0, f].concat(U.range(n).map(i => f + (i + 1) * BW)), label: 'rzędy' });
    B.sections.push({ axis: 'x', at: L / 2 + (mid ? 120 : 0), name: 'A–A' });
    B.meta = { overall: [L, H, Wd], summary: `Donica ${U.fmt(L)} × ${U.fmt(Wd)} × ${U.fmt(H)} mm, ${n} rzędy desek 28×145` };
    B.verifyItem('drewno-ziemia', 'Drewno do kontaktu z ziemią: impregnacja ciśnieniowa lub gatunek trwały (modrzew, akacja) potwierdzony.', 'Zwykła sosna w wilgotnej ziemi butwieje w 2–3 sezony.');
  };

  const checks = (P, B) => {
    if (P.L > 1200 && P.n >= 3) B.notes.push('Słupki środkowe dodane automatycznie (długość > 1200 mm).');
    if (P.Wd - 2 * BT - 90 < 100) B.issue('error', 'Szerokość', 'Za wąska donica – słupki narożne zajmują całe wnętrze.', 'Brak miejsca na ziemię.', 'Zwiększ szerokość do min. ' + U.fmt(2 * BT + 90 + 100) + ' mm.');
  };

  AS.models.donica = { id: 'donica', name: 'Donica z desek', cat: ['ogrod', 'donice'], status: 'sprawdzony geometrycznie', params, build, checks,
    questions: () => [], keywords: ['donic', 'skrzyni\\w* na kwiat', 'warzywnik', 'grządk', 'grzadk'], triple: ['L', 'Wd', 'H'], parse: { L: ['długo', 'dlugo'], Wd: ['szerok', 'głębok'], H: ['wysok'] } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
