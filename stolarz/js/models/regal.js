/* Model parametryczny: REGAŁ / SZAFKA OTWARTA (Meble → Regały). Sprawdzony model Etapu 1.
   Układ: boki na pełną wysokość, wieńce i półki stałe między bokami (długość = W − 2·t),
   światło między półkami = (H − cokół − (n+2)·t) / (n+1). */
(function (g) {
  'use strict';
  const AS = g.AS; const U = AS.util, MD = AS.model;

  const sheetChoices = project => AS.catalog.choices(project.stock, ['sheet'], s => s.T >= 12);

  const params = project => [
    { id: 'W', label: 'Szerokość całkowita W', group: 'gabaryty', unit: 'mm', def: 1200, min: 250, max: 2400, help: 'Zewnętrzna szerokość regału (po bokach).' },
    { id: 'D', label: 'Głębokość D', group: 'gabaryty', unit: 'mm', def: 400, min: 150, max: 800, help: 'Głębokość boków.' },
    { id: 'H', label: 'Wysokość całkowita H', group: 'gabaryty', unit: 'mm', def: 1800, min: 300, max: 2700, help: 'Od podłogi do górnej powierzchni wieńca.' },
    { id: 'mat', label: 'Materiał korpusu', group: 'material', kind: 'choice', def: 'plw18', options: sheetChoices(project) },
    { id: 't', label: 'Rzeczywista grubość płyty t', group: 'material', unit: 'mm', def: 18, min: 10, max: 40, help: 'Zmierz suwmiarką – nominalne 18 mm bywa 18,3 mm.' },
    { id: 'n', label: 'Liczba półek (bez wieńców)', group: 'uklad', kind: 'int', unit: 'szt', def: 3, min: 0, max: 12, positive: false },
    { id: 'polki', label: 'Półki', group: 'uklad', kind: 'choice', def: 'stale', options: [{ v: 'stale', label: 'stałe (przykręcane)' }, { v: 'ruchome', label: 'ruchome na nośnikach Ø5' }] },
    { id: 'c', label: 'Wysokość cokołu', group: 'uklad', unit: 'mm', def: 0, min: 0, max: 150, positive: false, help: '0 = bez cokołu (wieniec dolny przy podłodze).' },
    { id: 'plecy', label: 'Plecy', group: 'uklad', kind: 'choice', def: 'wpust', options: [{ v: 'brak', label: 'brak' }, { v: 'wpust', label: 'HDF 3 mm we wpuście' }, { v: 'nakl', label: 'HDF 3 mm nakładane z tyłu' }] },
    { id: 'lacz', label: 'Łączenie korpusu', group: 'okucia', kind: 'choice', def: 'konfirmat', options: [{ v: 'konfirmat', label: 'konfirmaty 7×50' }, { v: 'kolki', label: 'kołki Ø8 + klej' }] },
    { id: 'q', label: 'Obciążenie jednej półki', group: 'uklad', unit: 'kg', def: 20, min: 0, max: 150, positive: false, help: 'Do orientacyjnej oceny ugięcia.' },
    /* pochodne */
    { id: 'Hs', label: 'Długość boku', group: 'gabaryty', unit: 'mm', f: P => P.H, deps: ['H'], expl: 'H', inv: { H: v => v } },
    { id: 'Lw', label: 'Długość wieńca', group: 'gabaryty', unit: 'mm', f: P => P.W - 2 * P.t, deps: ['W', 't'], expl: 'W − 2·t', inv: { W: (v, P) => v + 2 * P.t, t: (v, P) => (P.W - v) / 2 } },
    { id: 'Lp', label: 'Długość półki', group: 'gabaryty', unit: 'mm', f: P => P.W - 2 * P.t - (P.polki === 'ruchome' ? 2 : 0), deps: ['W', 't', 'polki'], expl: 'W − 2·t (ruchome: − 2 mm luzu)', inv: { W: (v, P) => v + 2 * P.t + (P.polki === 'ruchome' ? 2 : 0), t: (v, P) => (P.W - v - (P.polki === 'ruchome' ? 2 : 0)) / 2 } },
    { id: 'Dp', label: 'Głębokość półki', group: 'gabaryty', unit: 'mm', f: P => P.D - (P.plecy === 'wpust' ? 14 : 0), deps: ['D', 'plecy'], expl: 'D (z wpustem: D − 14)', inv: { D: (v, P) => v + (P.plecy === 'wpust' ? 14 : 0) } },
    { id: 'Hc', label: 'Światło między półkami', group: 'uklad', unit: 'mm', f: P => (P.H - P.c - (P.n + 2) * P.t) / (P.n + 1), deps: ['H', 'c', 'n', 't'], expl: '(H − cokół − (n+2)·t) / (n+1)',
      inv: { H: (v, P) => v * (P.n + 1) + (P.n + 2) * P.t + P.c, n: (v, P) => (P.H - P.c - v - 2 * P.t) / (v + P.t), c: (v, P) => P.H - (P.n + 2) * P.t - v * (P.n + 1) }, min: 60 },
  ];

  const build = (P, B) => {
    const { W, D, H, t, n, c } = P; const sect = P.mat; const Lw = P.Lw, Lp = P.Lp, Dp = P.Dp, Hc = P.Hc;
    const korpus = B.mod('korpus', 'Korpus regału', { stage: 'warsztat', prefab: true });
    const common = { sect, mod: korpus, mat: 'plyta', grainLock: true };
    const bokL = MD.boxPart(B, Object.assign({ key: 'bok-L', name: 'Bok lewy', hand: 'L', box: { x: [0, t], y: [0, H], z: [0, D] }, Lax: '+y', Wax: '+z', faceNote: 'A = strona wewnętrzna; baza: dolny koniec (L) i tylna krawędź (D)' }, common));
    const bokP = MD.boxPart(B, Object.assign({ key: 'bok-P', name: 'Bok prawy', hand: 'P', box: { x: [W - t, W], y: [0, H], z: [0, D] }, Lax: '+y', Wax: '+z', faceNote: 'C = strona wewnętrzna; baza: dolny koniec (L) i tylna krawędź (D)' }, common));
    const horiz = (key, name, y0, depth) => MD.boxPart(B, Object.assign({ key, name, box: { x: [t, W - t], y: [y0, y0 + t], z: [D - depth, D] }, Lax: '+x', Wax: '-z', faceNote: 'A = strona górna; baza: lewy koniec (L) i przednia krawędź (D)' }, common));
    const wd = horiz('wieniec-d', 'Wieniec dolny', c, D);
    const wg = horiz('wieniec-g', 'Wieniec górny', H - t, D);
    const shelves = [];
    for (let i = 1; i <= n; i++) {
      const y0 = c + t + i * Hc + (i - 1) * t;
      const s = P.polki === 'ruchome'
        ? MD.boxPart(B, Object.assign({ key: 'polka', name: 'Półka ruchoma', box: { x: [t + 1, W - t - 1], y: [y0, y0 + t], z: [D - Dp, D] }, Lax: '+x', Wax: '-z', faceNote: 'A = strona górna' }, common))
        : horiz('polka', 'Półka stała', y0, Dp);
      shelves.push(s);
    }
    const coks = [];
    if (c > 0) {
      coks.push(MD.boxPart(B, Object.assign({ key: 'cokol-p', name: 'Listwa cokołu przednia', box: { x: [t, W - t], y: [0, c], z: [D - 20 - t, D - 20] }, Lax: '+x', Wax: '+y' }, common)));
      coks.push(MD.boxPart(B, Object.assign({ key: 'cokol-t', name: 'Listwa cokołu tylna', box: { x: [t, W - t], y: [0, c], z: [20, 20 + t] }, Lax: '+x', Wax: '+y' }, common)));
    }

    /* --- połączenia boków z elementami poziomymi: wspólne otwory z jednej geometrii w świecie --- */
    const kon = P.lacz === 'konfirmat';
    const zPositions = (z0, z1) => { const d = z1 - z0; const m = Math.min(50, d / 4); return d > 450 ? [z0 + m, (z0 + z1) / 2, z1 - m] : [z0 + m, z1 - m]; };
    const joinSide = (board, yMid, z0, z1, keyBase, name) => {
      [[bokL, 0, 1], [bokP, W, -1]].forEach(([side, xo, s]) => {
        const zs = zPositions(z0, z1);
        const jkey = keyBase + '-' + side.hand;
        zs.forEach(z => {
          if (kon) {
            MD.holeAt(side, [xo, yMid, z], [s, 0, 0], 7, null, 'konfirmat – otwór Ø7 przelotowy + pogłębienie Ø10', jkey);
            MD.holeAt(board, [xo + s * t, yMid, z], [s, 0, 0], 5, 35, 'konfirmat – otwór Ø5 w czole, gł. 35', jkey);
          } else {
            MD.holeAt(side, [xo + s * t, yMid, z], [-s, 0, 0], 8, 12, 'kołek Ø8 – gł. 12', jkey);
            MD.holeAt(board, [xo + s * t, yMid, z], [s, 0, 0], 8, 25, 'kołek Ø8 – gł. 25', jkey);
          }
        });
        B.joint({ key: jkey, type: kon ? 'konfirmat' : 'kolki', name: `${name} – ${side.name.toLowerCase()}`, a: board, b: side,
          geom: { n: zs.length, y: yMid, zs }, hw: kon ? [['konfirmat-7x50', zs.length]] : [['kolek-8x35', zs.length]], insert: [s, 0, 0],
          desc: kon ? `Konfirmat 7×50: w boku Ø7 przelot (pogłębienie Ø10), w czole elementu Ø5 gł. 35 na osi grubości.` : `Kołki Ø8×35 na klej: w boku gł. 12, w czole gł. 25 (rezerwa 2 mm).` });
      });
    };
    joinSide(wd, c + t / 2, D - wd.W, D, 'j-wd', 'Wieniec dolny');
    joinSide(wg, H - t / 2, D - wg.W, D, 'j-wg', 'Wieniec górny');
    if (P.polki === 'stale') shelves.forEach((s, i) => joinSide(s, s.o[1] + t / 2, D - Dp, D, 'j-polka' + (i + 1), 'Półka ' + (i + 1)));
    coks.forEach(k => {
      const zc = k.o[2] + t / 2; const ys = c >= 60 ? [c / 3, 2 * c / 3] : [c / 2];
      [[bokL, 0, 1], [bokP, W, -1]].forEach(([side, xo, s]) => {
        const jkey = 'j-' + k.key + '-' + side.hand;
        ys.forEach(y => { MD.holeAt(side, [xo, y, zc], [s, 0, 0], 7, null, 'konfirmat cokołu', jkey); MD.holeAt(k, [xo + s * t, y, zc], [s, 0, 0], 5, 35, 'konfirmat cokołu', jkey); });
        B.joint({ key: jkey, type: 'konfirmat', name: k.name + ' – ' + side.name.toLowerCase(), a: k, b: side, hw: [['konfirmat-7x50', ys.length]], desc: 'Konfirmat 7×50.' });
      });
    });
    if (P.polki === 'ruchome') shelves.forEach((s, i) => {
      const y = s.o[1] - 4; const zs = [D - 37, D - Dp + 37];
      [[bokL, t, -1], [bokP, W - t, 1]].forEach(([side, xs, dir]) => {
        zs.forEach(z => [-64, -32, 0, 32, 64].forEach(dy => MD.holeAt(side, [xs, y + dy, z], [dir, 0, 0], 5, 10, 'nośnik półki Ø5, gł. 10 (rząd regulacji co 32 mm)', 'j-nos' + (i + 1))));
      });
      B.joint({ key: 'j-nos' + (i + 1), type: 'nosniki', name: `Półka ${i + 1} na nośnikach`, a: s, b: [bokL, bokP], hw: [['nosnik-5', 4]], desc: 'Oś środkowego otworu = spód półki − 4 mm (sprawdź u producenta nośnika). Regulacja ±64 mm co 32 mm.' });
    });

    /* --- plecy --- */
    let back = null;
    if (P.plecy === 'wpust') {
      const g0 = 10, gw = 4, gd = 8;
      [bokL, bokP].forEach(s => B.op(s, { t: 'groove', face: s === bokL ? 'A' : 'C', x0: 0, x1: s.L, y0: g0, y1: g0 + gw, depth: gd, bit: 'prosty', why: 'wpust na plecy HDF, przelotowy', j: 'j-plecy' }));
      B.op(wg, { t: 'groove', face: 'C', x0: 0, x1: wg.L, y0: D - g0 - gw, y1: D - g0, depth: gd, bit: 'prosty', why: 'wpust na plecy HDF', j: 'j-plecy' });
      B.op(wd, { t: 'groove', face: 'A', x0: 0, x1: wd.L, y0: D - g0 - gw, y1: D - g0, depth: gd, bit: 'prosty', why: 'wpust na plecy HDF', j: 'j-plecy' });
      const bw = Lw + 2 * (gd - 1), bh = H - c - 2 * t + 2 * (gd - 1);
      back = MD.boxPart(B, { key: 'plecy', name: 'Plecy HDF we wpuście', sect: 'hdf3', mat: 'plyta', mod: korpus, box: { x: [t - gd + 1, W - t + gd - 1], y: [c + t - gd + 1, H - t + gd - 1], z: [g0 + 0.5, g0 + 3.5] }, Lax: bh >= bw ? '+y' : '+x', Wax: bh >= bw ? '+x' : '+y', grainLock: false });
      B.joint({ key: 'j-plecy', type: 'wpust', name: 'Plecy HDF we wpustach', a: back, b: [bokL, bokP, wg, wd], geom: { g0, gw, gd, luz: 1 }, desc: `Wpust ${gw}×${gd} mm, ${g0} mm od tylnej krawędzi. Plecy mniejsze o 1 mm na stronę od dna wpustu.` });
    } else if (P.plecy === 'nakl') {
      back = MD.boxPart(B, { key: 'plecy', name: 'Plecy HDF nakładane', sect: 'hdf3', mat: 'plyta', mod: korpus, box: { x: [0, W], y: [c, H], z: [-3, 0] }, Lax: (H - c) >= W ? '+y' : '+x', Wax: (H - c) >= W ? '+x' : '+y', grainLock: false });
      const nScrew = Math.ceil(2 * (W + H - c) / 150);
      B.joint({ key: 'j-plecy', type: 'wkrety', name: 'Plecy HDF przykręcone', a: back, b: [bokL, bokP, wg, wd], hw: [['wkret-3.5x16', nScrew]], desc: 'Wkręty 3,5×16 co ok. 150 mm po obwodzie; najpierw ustaw równe przekątne korpusu.' });
    }

    /* --- montaż: kolejność wykonalna (plecy we wpuście PRZED drugim bokiem) --- */
    const hwOf = keys => { const m = {}; B.joints.filter(j => keys.some(k => j.key === k)).forEach(j => j.hw.forEach(([k, q]) => { m[k] = (m[k] || 0) + q; })); return Object.entries(m); };
    const fastener = kon ? 'konfirmatami 7×50 (bit / klucz imbusowy 4 mm)' : 'kołkami Ø8 na klej D3';
    B.step({ key: 's1', title: 'Połóż lewy bok wnętrzem do góry', mod: korpus, stage: 'warsztat', add: [bokL],
      text: ['Połóż bok lewy na czystym, płaskim podłożu (koc, karton) stroną A (wewnętrzną, z otworami) do góry.', 'Tylna krawędź' + (P.plecy === 'wpust' ? ' (z wpustem)' : '') + ' od Ciebie, dolny koniec w lewo – tak jak na rysunku.'], check: 'Bok leży płasko, nic go nie podpiera punktowo.' });
    B.step({ key: 's2', title: 'Wstaw wieńce' + (coks.length ? ' i listwy cokołu' : ''), mod: korpus, stage: 'warsztat', add: [wd, wg].concat(coks), hw: hwOf(['j-wd-L', 'j-wg-L', 'j-cokol-p-L', 'j-cokol-t-L']), tools: ['wkretarka', 'scisk'], lift: [0, 0, 0],
      text: ['Ustaw wieniec dolny i górny pionowo na boku, czołem z otworami Ø5 w otwory boku.' + (P.plecy === 'wpust' ? ' Wpusty wieńców w jednej linii z wpustem boku (od tyłu).' : ''), `Połącz ${fastener}. Dokręcaj z wyczuciem – płyta łatwo się przekręca.`],
      check: 'Kątownikiem stolarskim sprawdź kąt 90° między bokiem a wieńcami.' });
    if (shelves.length && P.polki === 'stale') B.step({ key: 's3', title: 'Wstaw półki stałe', mod: korpus, stage: 'warsztat', add: shelves, hw: hwOf(shelves.map((s, i) => 'j-polka' + (i + 1) + '-L')), tools: ['wkretarka'],
      text: [`Wstaw ${shelves.length} ${shelves.length === 1 ? 'półkę stałą' : 'półki stałe'} od dołu, przednią krawędzią równo z przodem boku.`, `Połącz ${fastener}.`], check: `Zmierz światło między półkami: ${U.fmt(Hc)} mm (±1 mm).` });
    if (back && P.plecy === 'wpust') B.step({ key: 's4', title: 'Wsuń plecy HDF we wpusty', mod: korpus, stage: 'warsztat', add: [back],
      text: ['Wsuń plecy od strony otwartego (prawego) boku we wpusty wieńców i lewego boku, gładką stroną do wnętrza.', 'Tego nie da się zrobić po założeniu prawego boku – dlatego teraz.'], check: 'Plecy siedzą we wpustach na całej długości, bez dobijania młotkiem.' });
    B.step({ key: 's5', title: 'Nałóż prawy bok', mod: korpus, stage: 'warsztat', add: [bokP], hw: hwOf(['j-wd-P', 'j-wg-P', 'j-cokol-p-P', 'j-cokol-t-P'].concat(P.polki === 'stale' ? shelves.map((s, i) => 'j-polka' + (i + 1) + '-P') : [])), tools: ['wkretarka'],
      text: ['Nałóż prawy bok od góry, stroną C (wewnętrzną, z otworami) w dół, tak by czoła wszystkich poziomych elementów trafiły w otwory boku' + (back && P.plecy === 'wpust' ? ', a plecy w jego wpust.' : '.'), `Połącz ${fastener}, zaczynając od wieńców.`],
      check: 'Zmierz obie przekątne korpusu – różnica maks. 2 mm. Jeśli większa, poluzuj i dociśnij po dłuższej przekątnej.' });
    if (back && P.plecy === 'nakl') B.step({ key: 's6', title: 'Przykręć plecy HDF', mod: korpus, stage: 'warsztat', add: [back], hw: hwOf(['j-plecy']), tools: ['wkretarka'], text: ['Najpierw wyrównaj przekątne korpusu, potem przyłóż plecy i przykręć w narożnikach, następnie co ok. 150 mm.'], check: 'Przekątne równe (różnica ≤ 2 mm) po przykręceniu pleców.' });
    if (P.polki === 'ruchome' && shelves.length) B.step({ key: 's7', title: 'Włóż nośniki i półki ruchome', mod: korpus, stage: 'miejsce', add: shelves, hw: hwOf(shelves.map((s, i) => 'j-nos' + (i + 1))),
      text: ['Postaw regał. Włóż nośniki w środkowe otwory każdego rzędu (albo wybrane wyżej / niżej), połóż półki.'], check: 'Każda półka leży na 4 nośnikach i nie kiwa się.' });
    const anchor = H > 1200;
    if (anchor) B.hwAdd('antywyw', 1, 'zabezpieczenie antywywrotne');
    const last = B.steps[B.steps.length - 1];
    last.text.push(anchor ? 'Na miejscu: postaw regał, wypoziomuj i przykręć zabezpieczenie antywywrotne do ściany (kołki dobrane do rodzaju ściany).' : 'Na miejscu: postaw regał i wypoziomuj.');
    if (anchor) last.hw = last.hw.concat([['antywyw', 1]]);

    /* --- wymiary do rysunków --- */
    B.dim({ kind: 'overall', axis: 'x', a: 0, b: W, label: 'W' }); B.dim({ kind: 'overall', axis: 'y', a: 0, b: H, label: 'H' }); B.dim({ kind: 'overall', axis: 'z', a: P.plecy === 'nakl' ? -3 : 0, b: D, label: 'D' });
    const ys = [c, c + t]; shelves.forEach(s => ys.push(s.o[1], s.o[1] + t)); ys.push(H - t, H);
    B.dim({ kind: 'assembly', axis: 'y', chain: ys, label: 'wysokości półek' });
    B.sections.push({ axis: 'x', at: W / 2, name: 'A–A' });
    B.meta = { overall: [W, H, D + (P.plecy === 'nakl' ? 3 : 0)], summary: `Regał ${U.fmt(W)} × ${U.fmt(D)} × ${U.fmt(H)} mm, półki: ${n} (${P.polki === 'stale' ? 'stałe' : 'ruchome'}), płyta ${U.fmt(t)} mm` };
    if (anchor) B.verifyItem('kotwienie', 'Mocowanie antywywrotne dobrano do rodzaju ściany (kołki, nośność).', 'Regał wyższy niż 1200 mm może się przewrócić.');
    if (P.q > 30) B.verifyItem('obciazenie', `Obciążenie półek ${P.q} kg potwierdzone dla wybranego materiału (ugięcie i nośność złączy).`, 'Duże obciążenie wymaga sprawdzenia.');
  };

  /* orientacyjne ugięcie półki (belka swobodnie podparta, obciążenie równomierne, pełzanie ×2) */
  const E = { plw18: 2500, skl18: 6000, skl12: 6000, osb18: 3500, osb12: 3500 };
  const checks = (P, B, project) => {
    const st = project.stock.find(s => s.sect === P.mat);
    if (st && Math.abs(st.T - P.t) > 0.05) B.issue('warn', 'Grubość t', `Grubość t = ${U.fmt(P.t)} mm, a w katalogu „${st.name}” ma ${U.fmt(st.T)} mm.`, 'Wymiary półek zależą od rzeczywistej grubości.', 'Zmierz płytę i wpisz tę samą wartość w obu miejscach.');
    if (P.n > 0 && P.Hc < 100) B.issue('error', 'Światło między półkami', `Światło ${U.fmt(P.Hc)} mm jest za małe.`, 'Półki nie będą użyteczne, a wkrętarka się nie zmieści.', 'Zmniejsz liczbę półek lub zwiększ wysokość.');
    const L = P.Lp, b = P.Dp, t = P.t, e = E[P.mat] || 3000;
    if (P.q > 0 && P.n > 0) {
      const w = P.q * 9.81 / L, I = b * t ** 3 / 12;
      const d = 2 * 5 * w * L ** 4 / (384 * e * I);
      B.meta.deflection = d;
      if (d > L / 200) B.issue('warn', 'Półki', `Szacowane ugięcie długotrwałe półki ≈ ${U.fmt(d, 1)} mm przy ${P.q} kg (orientacyjny limit L/200 = ${U.fmt(L / 200, 1)} mm).`, 'Długa półka z płyty pod stałym obciążeniem ugina się i pełza.', 'Zmniejsz rozpiętość (przegroda), zwiększ grubość albo dodaj listwę wzmacniającą.', { estimate: true });
    }
  };

  const questions = () => [
    { id: 'sciana', q: 'Czy regał będzie stał przy ścianie, do której można go przykręcić?', why: 'Od tego zależy zabezpieczenie antywywrotne.', required: false,
      options: [{ v: 'tak', label: 'Tak, ściana murowana / betonowa' }, { v: 'gk', label: 'Tak, ściana z płyt g-k (kołki do g-k)' }, { v: 'nie', label: 'Nie – wolnostojący (rozważ niższy lub szerszy)' }] },
  ];

  AS.models.regal = {
    id: 'regal', name: 'Regał / szafka otwarta', cat: ['meble', 'regaly'], status: 'sprawdzony', params, build, checks, questions,
    keywords: ['regał', 'regal', 'półk', 'polk', 'biblioteczk', 'szafk', 'witryn'],
    parse: { W: ['szerok', 'szer'], D: ['głębok', 'glebok', 'głęb', 'gleb'], H: ['wysok', 'wys'], n: ['półek', 'półki', 'polek', 'polki'], t: ['grubo', 'płyt'], c: ['cokoł', 'cokol'] },
    triple: ['W', 'D', 'H'],
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
