/* Model parametryczny: MAŁY BUDYNEK – KURNIK z wybiegiem / SZOPA (Budynki małe).
   Szkielet z kantówek na podwalinach i bloczkach, dach dwuspadowy z krokwiami osadzonymi w siodłach na oczepach,
   deska kalenicowa, jętki, łaty (lub deskowanie OSB), pokrycie, okładzina z desek, siatka wybiegu, drzwi, furtka,
   okienko wyjściowe z rampą, gniazda i grzędy.
   Wysokość w kalenicy jest parametrem pochodnym z jawnym odniesieniem (od czego do czego) – zablokowana wartość z opisu
   jest więzem: silnik dopasowuje kąt dachu (lub wysokość ściany), a jeśli się nie da – zgłasza konflikt. */
(function (g) {
  'use strict';
  const AS = g.AS; const U = AS.util, MD = AS.model;
  const RAD = Math.PI / 180;

  const rafterH = P => (P.krokiew === 'k45x195' ? 195 : 145);
  const coverT = P => (P.pokr === 'blacha' ? 38 + 8 : P.pokr === 'bitum' ? 38 + 3 : 18 + 1 + 3);
  const frameB = P => (P.wymRef === 'okladzina' ? P.B - 38 : P.wymRef === 'wew' ? P.B + 190 : P.B);
  const frameLh = P => (P.wymRef === 'okladzina' ? P.Lh - 19 : P.wymRef === 'wew' ? P.Lh + 142.5 : P.Lh);
  const fundH = P => (P.fund === 'plyty' ? 50 : 120);
  const ridgeOf = (P, kat) => {
    const a = kat * RAD, Bf = frameB(P);
    const top = P.Hw + (Bf / 2 - 95) * Math.tan(a) + rafterH(P) / Math.cos(a);
    if (P.hRef === 'konstr') return top;
    const cov = top + coverT(P) / Math.cos(a);
    return P.hRef === 'podloga' ? cov - (fundH(P) + 95) : cov;
  };
  const solveKat = (P, target) => {
    let lo = 3, hi = 60;
    if (ridgeOf(P, lo) > target || ridgeOf(P, hi) < target) return NaN;
    for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (ridgeOf(P, m) < target) lo = m; else hi = m; }
    return (lo + hi) / 2;
  };

  const params = project => [
    { id: 'typ', label: 'Rodzaj budynku', group: 'uklad', kind: 'choice', def: 'kurnik', options: [{ v: 'kurnik', label: 'kurnik z wybiegiem' }, { v: 'szopa', label: 'szopa / domek narzędziowy' }] },
    { id: 'Lh', label: 'Długość domku (wzdłuż kalenicy)', group: 'gabaryty', unit: 'mm', def: 2000, min: 1000, max: 6000 },
    { id: 'B', label: 'Szerokość (w poprzek kalenicy)', group: 'gabaryty', unit: 'mm', def: 3000, min: 1200, max: 4000 },
    { id: 'Lr', label: 'Długość wybiegu (wzdłuż kalenicy)', group: 'gabaryty', unit: 'mm', def: 4000, min: 0, max: 8000, positive: false, help: '0 = bez wybiegu' },
    { id: 'wymRef', label: 'Wymiary domku mierzone', group: 'gabaryty', kind: 'choice', def: 'szkielet', options: [{ v: 'szkielet', label: 'po zewnętrznej szkieletu (bez okładziny)' }, { v: 'okladzina', label: 'po zewnętrznej okładziny' }, { v: 'wew', label: 'w świetle (wewnątrz)' }] },
    { id: 'Hw', label: 'Wysokość ściany bocznej (grunt → wierzch oczepu)', group: 'gabaryty', unit: 'mm', def: 1500, min: 900, max: 2400 },
    { id: 'kat', label: 'Kąt dachu', group: 'dach', unit: '°', def: 25, min: 8, max: 45 },
    { id: 'hRef', label: 'Wysokość w kalenicy mierzona', group: 'dach', kind: 'choice', def: 'pokrycie', options: [{ v: 'pokrycie', label: 'od gruntu do wierzchu pokrycia' }, { v: 'konstr', label: 'od gruntu do wierzchu krokwi' }, { v: 'podloga', label: 'od podłogi domku do wierzchu pokrycia' }] },
    { id: 'Hk', label: 'Wysokość w kalenicy', group: 'dach', unit: 'mm', f: P => ridgeOf(P, P.kat), deps: ['Hw', 'kat', 'B', 'wymRef', 'hRef', 'pokr', 'krokiew', 'fund'], expl: 'Hw + (B/2 − 95)·tg α + (h krokwi + pokrycie)/cos α', inv: { kat: (v, P) => solveKat(P, v), Hw: (v, P) => v - (ridgeOf(P, P.kat) - P.Hw) } },
    { id: 'ov', label: 'Okap (wysięg poziomy)', group: 'dach', unit: 'mm', def: 300, min: 0, max: 600, positive: false },
    { id: 'ovG', label: 'Wysięg dachu przy szczytach', group: 'dach', unit: 'mm', def: 300, min: 0, max: 500, positive: false },
    { id: 'pokr', label: 'Pokrycie dachu', group: 'dach', kind: 'choice', def: 'blacha', options: [{ v: 'blacha', label: 'blacha trapezowa z filcem antykondensacyjnym na łatach' }, { v: 'gont', label: 'gont bitumiczny na OSB + papa' }, { v: 'bitum', label: 'płyty bitumiczne faliste na łatach' }] },
    { id: 'krokiew', label: 'Przekrój krokwi', group: 'dach', kind: 'choice', def: 'k45x145', options: [{ v: 'k45x145', label: '45×145' }, { v: 'k45x195', label: '45×195' }] },
    { id: 'rozst', label: 'Maks. rozstaw krokwi (osiowo)', group: 'dach', unit: 'mm', def: 800, min: 400, max: 1000 },
    { id: 'fund', label: 'Posadowienie', group: 'miejsce', kind: 'choice', def: 'bloczki', options: [{ v: 'bloczki', label: 'bloczki betonowe 38×24×12 na podsypce' }, { v: 'plyty', label: 'płyty betonowe 50×50×5 na utwardzonym' }] },
    { id: 'drzwiW', label: 'Drzwi domku – szerokość otworu', group: 'otwory', unit: 'mm', def: 700, min: 500, max: 1000 },
    { id: 'drzwiH', label: 'Drzwi domku – wysokość otworu', group: 'otwory', unit: 'mm', def: 1400, min: 800, max: 2000 },
    { id: 'furtkaW', label: 'Furtka wybiegu – szerokość otworu', group: 'otwory', unit: 'mm', def: 800, min: 500, max: 1000, show: P => P.Lr > 0 },
    { id: 'furtkaH', label: 'Furtka wybiegu – wysokość otworu', group: 'otwory', unit: 'mm', def: 1500, min: 800, max: 2000, show: P => P.Lr > 0 },
    { id: 'okno', label: 'Okienko w ścianie frontowej', group: 'otwory', kind: 'bool', def: true },
    { id: 'kury', label: 'Liczba kur (do wymiarowania)', group: 'uklad', kind: 'int', unit: 'szt', def: 12, min: 1, max: 40, show: P => P.typ === 'kurnik' },
    { id: 'fartuch', label: 'Siatka wybiegu w gruncie (przeciw lisom)', group: 'uklad', kind: 'choice', def: 'zakop', options: [{ v: 'zakop', label: 'zakopana 300 mm' }, { v: 'brak', label: 'nie' }], show: P => P.Lr > 0 },
    { id: 'miejsce', label: 'Lokalizacja (do danych śniegu, wiatru, gruntu)', group: 'miejsce', kind: 'text', def: '' },
    { id: 'gn', label: 'Liczba gniazd', group: 'uklad', kind: 'int', unit: 'szt', f: P => Math.max(2, Math.ceil(P.kury / 5)), deps: ['kury'], expl: '1 gniazdo na 4–5 kur', inv: { kury: v => v * 5 } },
  ];

  const build = (P, B) => {
    const kur = P.typ === 'kurnik';
    const a = P.kat * RAD, ta = Math.tan(a), ca = Math.cos(a), sa = Math.sin(a);
    const Bf = frameB(P), Lh = frameLh(P), Lr = P.Lr, Lt = Lh + Lr, run = Lr > 0;
    const hr = rafterH(P), tR = 45;
    const yF = fundH(P), yS0 = yF, yS1 = yF + 95, yPT = P.Hw, yP0 = yPT - 95;
    const zr = Bf / 2 - tR / 2;
    const half = z => (z <= Bf / 2 ? z : Bf - z);
    const yb = z => yPT + (half(z) - 95) * ta;
    const yt = z => yb(z) + hr / ca;
    const ytCap = z => Math.min(yt(z), yt(zr));
    const zOnTop = y => 95 + (y - yPT - hr / ca) / ta; // tylna połać: z, w którym linia górna krokwi ma wysokość y
    const xs0 = run ? Lh - 47.5 : Lh - 95, xs1 = run ? Lh + 47.5 : Lh;
    const K = { s95: 'k95x95', s45: 'k45x95', s70: 'k45x70', s45s: 'k45x45' };
    const sect = s => B.sect(s);

    const mF = B.mod('fund', 'Fundament', { stage: 'miejsce', prefab: false });
    const mS = B.mod('szkielet', 'Szkielet ścian', { stage: 'miejsce', prefab: false });
    const mD = B.mod('dach', 'Konstrukcja dachu', { stage: 'miejsce', prefab: false });
    const mP = B.mod('pokrycie', 'Pokrycie i obróbki', { stage: 'miejsce', prefab: false });
    const mO = B.mod('okladzina', 'Okładzina i podłoga', { stage: 'miejsce', prefab: false });
    const mSi = run ? B.mod('siatka', 'Siatka wybiegu', { stage: 'miejsce', prefab: false }) : null;
    const mDr = B.mod('drzwi', 'Drzwi domku', { stage: 'warsztat', prefab: true });
    const mFu = run ? B.mod('furtka', 'Furtka wybiegu', { stage: 'warsztat', prefab: true }) : null;
    const mG = kur ? B.mod('gniazda', 'Skrzynka gniazd', { stage: 'warsztat', prefab: true }) : null;
    const mW = kur ? B.mod('wypos', 'Grzędy, okienko i rampa', { stage: 'miejsce', prefab: false }) : null;

    /* --- fundament --- */
    const blk = P.fund === 'plyty' ? { l: 500, w: 500, s: 'plytka50' } : { l: 380, w: 240, s: 'bloczek' };
    const blocks = [];
    const blockAt = (x, z, along) => blocks.push(MD.boxPart(B, along === 'x'
      ? { key: 'fund', name: P.fund === 'plyty' ? 'Płyta betonowa' : 'Bloczek betonowy', sect: blk.s, mat: 'beton', mod: mF, box: { x: [x - blk.l / 2, x + blk.l / 2], y: [0, yF], z: [z - blk.w / 2, z + blk.w / 2] }, Lax: '+x', Wax: '+z', layer: 'fundament' }
      : { key: 'fund', name: P.fund === 'plyty' ? 'Płyta betonowa' : 'Bloczek betonowy', sect: blk.s, mat: 'beton', mod: mF, box: { x: [x - blk.w / 2, x + blk.w / 2], y: [0, yF], z: [z - blk.l / 2, z + blk.l / 2] }, Lax: '+z', Wax: '-x', layer: 'fundament' }));
    const spread = (a0, a1, max) => { const n = Math.max(1, Math.ceil((a1 - a0) / max)); return U.range(n + 1).map(i => a0 + i * (a1 - a0) / n); };
    const blockXs = U.uniq(spread(blk.l / 2, Lh, 1500).concat(run ? spread(Lh, Lt - blk.l / 2, 1500) : []).map(x => Math.round(x * 10) / 10));
    if (!run) { blockXs[blockXs.length - 1] = Lt - blk.l / 2; }
    blockXs.forEach(x => { blockAt(x, 47.5, 'x'); blockAt(x, Bf - 47.5, 'x'); });
    const shortSillXs = [47.5, (xs0 + xs1) / 2].concat(run ? [Lt - 47.5] : []);
    if (Bf - 190 > 1500) shortSillXs.forEach(x => blockAt(x, Bf / 2, 'z'));

    /* --- podwaliny --- */
    const sills = [];
    const sillX = (key, name, x0, x1, z0) => { const p = MD.boxPart(B, { key, name, sect: K.s95, mod: mF, box: { x: [x0, x1], y: [yS0, yS1], z: [z0, z0 + 95] }, Lax: '+x', Wax: '+z', split: { supports: blockXs.filter(x => x > x0 && x < x1).map(x => x - x0), name: 'styk na bloczku + łubek', hw: [['wkret-6x120', 4], ['lacznik-plaski', 2]] } }); sills.push(p); return p; };
    sillX('podw-dl', 'Podwalina boczna domku', 0, xs1 === Lh + 47.5 ? Lh : Lh, 0); sillX('podw-dl', 'Podwalina boczna domku', 0, Lh, Bf - 95);
    if (run) { sillX('podw-wyb', 'Podwalina boczna wybiegu', Lh, Lt, 0); sillX('podw-wyb', 'Podwalina boczna wybiegu', Lh, Lt, Bf - 95); }
    const sillZ = (key, name, x0, x1) => { const p = MD.boxPart(B, { key, name, sect: K.s95, mod: mF, box: { x: [x0, x1], y: [yS0, yS1], z: [95, Bf - 95] }, Lax: '+z', Wax: '+x' }); sills.push(p); return p; };
    sillZ('podw-szczyt', 'Podwalina ściany szczytowej', 0, 95);
    sillZ(run ? 'podw-wsp' : 'podw-szczyt', run ? 'Podwalina ściany wewnętrznej' : 'Podwalina ściany szczytowej', xs0, xs1);
    if (run) sillZ('podw-szczyt', 'Podwalina ściany szczytowej', Lt - 95, Lt);
    B.joint({ key: 'j-podw', type: 'wkrety', name: 'Narożniki i styki podwalin', a: sills, b: sills, hw: [['wkret-6x160', 2 * sills.length], ['katownik-90', 2 * sills.length]], desc: 'Na styk: 2 wkręty 6×160 przez czoło + kątownik od wewnątrz. Podwaliny zaimpregnuj, pod nie papa izolacyjna.' });
    B.hwAdd('kotwa-blok', Math.ceil(blocks.length / 2), 'kotwienie podwalin (wiatr)');
    B.touch = (B.touch || []);

    /* --- legary i podłoga domku --- */
    const floorX0 = 95, floorX1 = xs0, fz0 = 95, fz1 = Bf - 95;
    const joists = [];
    spread(floorX0 + 22.5, floorX1 - 22.5, 600).forEach(xc => joists.push(MD.boxPart(B, { key: 'legar', name: 'Legar podłogi', sect: K.s70, mod: mO, box: { x: [xc - 22.5, xc + 22.5], y: [yS1 - 18 - 70, yS1 - 18], z: [fz0, fz1] }, Lax: '+z', Wax: '+y' })));
    B.joint({ key: 'j-legar', type: 'wieszaki', name: 'Legary w wieszakach', a: joists, b: sills, hw: [['wieszak-45', 2 * joists.length]], desc: 'Legary 45×70 zawieszone w wieszakach przykręconych do podwalin; wierzch legara 18 mm poniżej wierzchu podwaliny.' });
    const floor = [];
    const rowsZ = Math.ceil((fz1 - fz0) / 1250);
    /* podział płyt wzdłuż X tylko na osi legara (płyta 2500 mm) */
    const jc = joists.map(j => j.o[0] + 22.5).sort((p, q) => p - q);
    const xC = [floorX0];
    while (floorX1 - xC[xC.length - 1] > 2480) { const c = jc.filter(x => x > xC[xC.length - 1] + 300 && x - xC[xC.length - 1] <= 2480).pop(); if (!c) break; xC.push(c); }
    xC.push(floorX1);
    U.range(rowsZ).forEach(i => {
      const z0 = fz0 + i * (fz1 - fz0) / rowsZ, z1 = fz0 + (i + 1) * (fz1 - fz0) / rowsZ;
      for (let k = 0; k < xC.length - 1; k++) {
        const lx = xC[k + 1] - xC[k], along = lx >= (z1 - z0);
        floor.push(MD.boxPart(B, { key: 'podloga-' + Math.round(lx) + 'x' + Math.round(z1 - z0), name: 'Podłoga OSB 18 (pióro-wpust)', sect: 'osb18', mat: 'plyta', mod: mO, box: { x: [xC[k], xC[k + 1]], y: [yS1 - 18, yS1], z: [z0, z1] }, Lax: along ? '+x' : '+z', Wax: along ? '+z' : '+x', grainLock: false }));
      }
    });
    B.hwAdd('wkret-4x50', Math.ceil(joists.length * (fz1 - fz0) / 200), 'podłoga OSB');

    /* --- słupy i oczepy --- */
    const posts = [];
    const post = (x0, z0) => posts.push(MD.boxPart(B, { key: 'slup', name: 'Słup 95×95', sect: K.s95, mod: mS, box: { x: [x0, x0 + 95], y: [yS1, yP0], z: [z0, z0 + 95] }, Lax: '+y', Wax: '+z' }));
    const postXs = [0, xs0];
    if (run) { const nI = Math.ceil(Lr / 2000) - 1; U.range(nI).forEach(i => postXs.push(Lh + (i + 1) * Lr / (nI + 1) - 47.5)); postXs.push(Lt - 95); }
    postXs.forEach(x => { post(x, 0); post(x, Bf - 95); });
    const plates = [];
    const plate = (key, name, x0, x1, z0) => { const sup = postXs.map(x => x + 47.5).filter(x => x > x0 && x < x1).map(x => x - x0); const p = MD.boxPart(B, { key, name, sect: K.s95, mod: mS, box: { x: [x0, x1], y: [yP0, yPT], z: [z0, z0 + 95] }, Lax: '+x', Wax: '+z', split: { supports: sup, name: 'styk nad słupem + łącznik płaski', hw: [['lacznik-plaski', 2], ['wkret-4x40', 16]] } }); plates.push(p); return p; };
    plate('oczep-d', 'Oczep domku', 0, Lh, 0); plate('oczep-d', 'Oczep domku', 0, Lh, Bf - 95);
    if (run) { plate('oczep-w', 'Oczep wybiegu', Lh, Lt, 0); plate('oczep-w', 'Oczep wybiegu', Lh, Lt, Bf - 95); }
    B.joint({ key: 'j-slup', type: 'katowniki', name: 'Słupy z podwaliną i oczepem', a: posts, b: sills.concat(plates), hw: [['katownik-90', 4 * posts.length], ['wkret-4x40', 32 * posts.length]], desc: 'Słup na styk: u dołu i u góry po 2 kątowniki 90×90 (wkręty 4×40 w każdy otwór). Na czas montażu tymczasowe zastrzały z łat.' });

    /* --- ściany: słupki, otwory, nadproża --- */
    const studs = [], headers = [];
    const openings = { gable0: [], shared: [], end: [], front: [] };
    const studV = (key, name, band, zs, z45) => { // słupek ściany szczytowej, góra ścięta pod krokwią
      const h0 = yb(zs) - yS1, h1 = yb(zs + z45) - yS1;
      const p = B.part({ key, name, sect: K.s45, mod: mS, L: Math.max(h0, h1), W: z45, T: 95, o: [band, yS1, zs], x: [0, 1, 0], y: [0, 0, 1], outline: [[0, 0], [h0, 0], [h1, z45], [0, z45]] });
      if (Math.abs(h1 - h0) > 0.5) B.op(p, { t: 'angle', end: 'P', ang: 90 - (h1 > h0 ? -1 : 1) * P.kat, why: 'górny koniec ścięty pod spadek dachu (kąt ' + U.deg(P.kat) + ')' });
      studs.push(p); return p;
    };
    const gableWall = (band, opening, tag) => {
      const zMin = 95, zMax = Bf - 95, spans = [];
      const forbid = [[Bf / 2 - 22.5 - 46, Bf / 2 + 22.5 + 1]];
      if (opening) { forbid.push([opening.z0 - 45, opening.z1 + 45]); }
      // słupki przy otworze
      if (opening) {
        studV('slupek-' + tag + '-o1', 'Słupek przy otworze', band, opening.z0 - 45, 45);
        studV('slupek-' + tag + '-o2', 'Słupek przy otworze', band, opening.z1, 45);
        headers.push(MD.boxPart(B, { key: 'nadproze-' + tag, name: 'Nadproże ' + opening.name, sect: K.s95, mod: mS, box: { x: [band, band + 95], y: [yS1 + opening.h, yS1 + opening.h + 95], z: [opening.z0, opening.z1] }, Lax: '+z', Wax: '+y' }));
      }
      // pozostałe słupki co ≤ 600
      const free = [[zMin, zMax]];
      const cut = (iv, f) => iv.flatMap(([a0, a1]) => (f[1] <= a0 || f[0] >= a1) ? [[a0, a1]] : [[a0, f[0]], [f[1], a1]].filter(([p, q]) => q - p > 1));
      let iv = free; forbid.forEach(f => { iv = cut(iv, f); });
      iv.forEach(([a0, a1]) => { const w = a1 - a0; const n = Math.floor(w / 600); U.range(n).forEach(i => { const zc = a0 + (i + 1) * w / (n + 1); if (zc - 22.5 > a0 + 40 && zc + 22.5 < a1 - 40) spans.push(zc - 22.5); }); });
      spans.forEach((zs, i) => studV('slupek-' + tag + '-' + (i + 1), 'Słupek ściany szczytowej nr ' + (i + 1), band, zs, 45));
    };
    const zc = Bf / 2;
    const door = { z0: zc - P.drzwiW / 2, z1: zc + P.drzwiW / 2, h: P.drzwiH, name: 'drzwi' };
    gableWall(0, door, 'szczyt');
    let pop = null, furt = null;
    if (kur && run) { pop = { z0: Math.max(500, 120 + 360), h: 400, name: 'okienka wyjściowego' }; pop.z1 = pop.z0 + 300; }
    gableWall(xs0, pop, run ? 'wsp' : 'szczyt2');
    if (run) { furt = { z0: zc - P.furtkaW / 2, z1: zc + P.furtkaW / 2, h: P.furtkaH, name: 'furtki' }; gableWall(Lt - 95, furt, 'kon'); }
    // ściany podłużne domku
    const winX0 = Lh / 2 - 250, winX1 = Lh / 2 + 250, winY0 = yS1 + 600, winY1 = Math.min(yS1 + 950, yP0 - 60);
    const hasWin = P.okno && winY1 - winY0 >= 200;
    const longStud = (key, name, x, z0) => studs.push(MD.boxPart(B, { key, name, sect: K.s45, mod: mS, box: { x: [x, x + 45], y: [yS1, yP0], z: [z0, z0 + 95] }, Lax: '+y', Wax: '+z' }));
    [[0, false], [Bf - 95, hasWin]].forEach(([z0, win]) => {
      let iv = [[95, xs0]];
      if (win) iv = [[95, winX0 - 45], [winX1 + 45, xs0]];
      iv.forEach(([a0, a1]) => { const w = a1 - a0; const n = Math.floor(w / 600); U.range(n).forEach(i => { const xc = a0 + (i + 1) * w / (n + 1); longStud('slupek-dl', 'Słupek ściany bocznej', xc - 22.5, z0); }); });
      if (win) {
        longStud('slupek-okno', 'Słupek przy okienku', winX0 - 45, z0); longStud('slupek-okno', 'Słupek przy okienku', winX1, z0);
        headers.push(MD.boxPart(B, { key: 'nadproze-okno', name: 'Nadproże okienka', sect: K.s45, mod: mS, box: { x: [winX0, winX1], y: [winY1, winY1 + 45], z: [z0, z0 + 95] }, Lax: '+x', Wax: '+z' }));
        headers.push(MD.boxPart(B, { key: 'podokiennik', name: 'Podokiennik okienka', sect: K.s45, mod: mS, box: { x: [winX0, winX1], y: [winY0 - 45, winY0], z: [z0, z0 + 95] }, Lax: '+x', Wax: '+z' }));
      }
    });
    B.joint({ key: 'j-slupki', type: 'wkrety', name: 'Słupki i nadproża', a: studs.concat(headers), b: sills.concat(plates, posts, studs, headers), hw: [['wkret-5x70', 4 * (studs.length + headers.length)]], desc: 'Słupki na styk, po 2 wkręty 5×70 skośnie na każdym końcu; nadproża przykręcone do słupków przy otworze.' });

    /* --- więźba: krokwie w siodłach, deska kalenicowa, jętki --- */
    const zE = -P.ov;
    const sB = [0, sa, ca], nB = [0, ca, -sa], sF = [0, sa, -ca], nF = [0, ca, sa];
    const rafterPts = (() => {
      const raw = [[zE, yb(zE)], [0, yPT - 95 * ta], [0, yPT], [95, yPT], [zr, yb(zr)], [zr, yt(zr)], [zE, yt(zE)]];
      const o = raw[0];
      const loc = raw.map(([z, y]) => [(y - o[1]) * sa + (z - o[0]) * ca, (y - o[1]) * ca - (z - o[0]) * sa]);
      return loc.filter((q, i) => i === 0 || Math.hypot(q[0] - loc[i - 1][0], q[1] - loc[i - 1][1]) > 0.01);
    })();
    const rafLen = Math.max(...rafterPts.map(q => q[0]));
    const seatDepth = 95 * ta;
    const pairXs = [];
    const seg = (x0, x1) => { const n = Math.max(1, Math.ceil((x1 - x0) / P.rozst)); return U.range(n + 1).map(i => x0 + i * (x1 - x0) / n); };
    seg(0, run ? Lh - 22.5 : Lh - 45).forEach(x => pairXs.push(x));
    if (run) seg(Lh - 22.5, Lt - 45).slice(1).forEach(x => pairXs.push(x));
    const wallPair = x => x < 1 || Math.abs(x - (Lh - 22.5)) < 1 || Math.abs(x - (Lt - 45)) < 1;
    const rafters = [];
    pairXs.forEach(xr => {
      [[sB, nB, [xr + 45, yb(zE), zE]], [sF, nF, [xr, yb(zE), Bf - zE]]].forEach(([s, n, o]) => {
        const p = B.part({ key: 'krokiew', name: 'Krokiew', sect: P.krokiew, mod: mD, layer: 'dach', L: rafLen, W: hr, T: 45, o, x: s, y: n, outline: rafterPts.map(q => q.slice()) });
        B.op(p, { t: 'angle', end: 'L', ang: 90 - P.kat, why: 'cięcie pionowe okapu' });
        B.op(p, { t: 'angle', end: 'P', ang: 90 - P.kat, why: 'cięcie pionowe przy kalenicy' });
        const n0 = rafterPts[1], n1 = rafterPts[2], n2 = rafterPts[3];
        B.op(p, { t: 'notch', name: 'Siodło (wrąb) na oczep', poly: [n0, n1, n2], seat: 95, plumb: seatDepth, depthPerp: 95 * sa, x: n1[0], why: 'wrąb: siodło 95 mm na oczepie, cięcie pionowe ' + U.fmt(seatDepth) + ' mm' });
        rafters.push(p);
      });
    });
    const plumbH = hr / ca;
    const ridge = MD.boxPart(B, { key: 'kalenica', name: 'Deska kalenicowa', sect: 'k45x195', mod: mD, layer: 'dach', box: { x: [0, Lt], y: [yb(zr), yt(zr)], z: [zr, zr + tR] }, Lax: '+x', Wax: '+y',
      split: { supports: pairXs.slice(1, -1).map(x => x + 22.5), name: 'styk nad parą krokwi + łubki', hw: [['wkret-6x120', 4]] } });
    if (plumbH < 194.5) B.op(ridge, { t: 'rip', from: 195, to: plumbH, why: 'zwęż (cięcie wzdłużne) z 195 do ' + U.fmt(plumbH) + ' mm = pionowa wysokość krokwi' });
    B.joint({ key: 'j-siodlo', type: 'siodlo', name: 'Krokwie w siodłach na oczepach', a: rafters, b: plates, geom: { seat: 95, plumb: seatDepth }, hw: [['lacznik-krokw', rafters.length], ['wkret-6x160', rafters.length]],
      desc: `Wrąb (siodło): podcięcie poziome 95 mm na oczepie i pionowe ${U.fmt(seatDepth)} mm (głębokość prostopadła ${U.fmt(95 * sa)} mm ≤ h/3 = ${U.fmt(hr / 3)} mm). Mocowanie: łącznik krokwiowy + wkręt 6×160.` });
    B.joint({ key: 'j-kalenica', type: 'wkrety', name: 'Krokwie przy desce kalenicowej', a: rafters, b: ridge, hw: [['wkret-6x120', 2 * rafters.length]], desc: 'Krokwie docięte pionowo, dosunięte do deski kalenicowej, po 2 wkręty 6×120 skośnie / przez deskę.' });
    const jetki = [];
    const yj0 = yPT + (yb(zr) - yPT) * 0.5;
    if (yj0 + 145 < yt(zr) - 30) {
      pairXs.filter(x => !wallPair(x)).forEach(xr => {
        const zb = zOnTop(yj0), ztop = zOnTop(yj0 + 145);
        const Lb = Bf - 2 * zb, dz = ztop - zb;
        const p = B.part({ key: 'jetka', name: 'Jętka', sect: 'd25x145', mod: mD, layer: 'dach', L: Lb, W: 145, T: 25, o: [xr + 70, yj0, zb], x: [0, 0, 1], y: [0, 1, 0], outline: [[0, 0], [Lb, 0], [Lb - dz, 145], [dz, 145]] });
        B.op(p, { t: 'angle', end: 'L', ang: P.kat, why: 'koniec ścięty równolegle do krokwi' }); B.op(p, { t: 'angle', end: 'P', ang: P.kat, why: 'koniec ścięty równolegle do krokwi' });
        jetki.push(p);
      });
      if (jetki.length) B.joint({ key: 'j-jetka', type: 'wkrety', name: 'Jętki przy krokwiach', a: jetki, b: rafters, hw: [['wkret-6x120', 4 * jetki.length]], desc: 'Jętka z boku pary krokwi, po 2 wkręty 6×120 na końcu (lub śruba M10).' });
    }

    /* --- łaty / deskowanie, pokrycie, wiatrownice --- */
    const xL0 = -P.ovG, LL = Lt + 2 * P.ovG;
    const sup = pairXs.map(x => x + 22.5 - xL0);
    const battens = [];
    const covers = [];
    const slopeTopZ = Bf / 2;
    if (P.pokr === 'blacha' || P.pokr === 'bitum') {
      const sp = P.pokr === 'blacha' ? 500 : 400, wL = 50, tL = 38;
      const zs = []; for (let z = zE; z + wL * ca <= zr - 20 * ca; z += sp * ca) zs.push(z);
      const zLast = zr - 20 * ca - wL * ca; if (zLast - zs[zs.length - 1] > 120 * ca) zs.push(zLast);
      zs.forEach((z, i) => {
        const zu = z + wL * ca;
        battens.push(B.part({ key: 'lata', name: 'Łata', sect: 'l38x50', mod: mP, layer: 'dach', L: LL, W: wL, T: tL, o: [xL0, yt(zu), zu], x: [1, 0, 0], y: [0, -sa, -ca], split: { supports: sup, name: 'styk na krokwi', stagger: i % 2 === 1, hw: [['wkret-5x70', 2]] } }));
        battens.push(B.part({ key: 'lata', name: 'Łata', sect: 'l38x50', mod: mP, layer: 'dach', L: LL, W: wL, T: tL, o: [xL0, yt(z), Bf - z], x: [1, 0, 0], y: [0, sa, -ca], split: { supports: sup, name: 'styk na krokwi', stagger: i % 2 === 0, hw: [['wkret-5x70', 2]] } }));
      });
      B.joint({ key: 'j-laty', type: 'wkrety', name: 'Łaty na krokwiach', a: battens, b: rafters, hw: [['wkret-5x70', battens.length * pairXs.length]], desc: 'Łata na każdej krokwi 1 wkręt 5×70; styki łat tylko na krokwi, sąsiednie łaty ze stykami na różnych krokwiach.' });
      const slopeW = (slopeTopZ - zE) / ca, off = tL;
      const st = P.pokr === 'blacha' ? B.stockOf('blacha') : B.stockOf('bitfala');
      [[[0, -sa, -ca], nB, 1], [[0, sa, -ca], nF, -1]].forEach(([y, n, side]) => {
        const apex = [xL0, yt(slopeTopZ), slopeTopZ];
        const o = side === 1 ? U.v.add(apex, U.v.mul(n, off)) : U.v.add([xL0, yt(zE), Bf - zE], U.v.mul(n, off));
        const p = B.part({ key: 'pokrycie', name: P.pokr === 'blacha' ? 'Blacha trapezowa (połać)' : 'Płyty bitumiczne (połać)', sect: P.pokr === 'blacha' ? 'blacha' : 'bitfala', mat: 'blacha', mod: mP, layer: 'pokrycie', noCollide: true, L: LL, W: slopeW, T: P.pokr === 'blacha' ? 8 : 3, o, x: [1, 0, 0], y });
        p.order = P.pokr === 'blacha' ? { n: Math.ceil(LL / st.coverW), len: Math.ceil(slopeW + 50) } : { n: Math.ceil(LL / st.coverW) * Math.ceil(slopeW / 1800), len: 2000 };
        covers.push(p);
      });
      B.hwAdd(P.pokr === 'blacha' ? 'wkret-dach' : 'wkret-dach', Math.ceil(2 * LL * slopeW / 1e6 * 8), 'mocowanie pokrycia');
    } else {
      /* gont: OSB 18 na krokwiach, papa, gont */
      const slopeW = (slopeTopZ - 18 * sa - 5 - zE) / ca;
      const rows = Math.ceil(slopeW / 1250);
      const xCuts = [xL0];
      while (LL + xL0 - xCuts[xCuts.length - 1] > 2500) { const lim = xCuts[xCuts.length - 1] + 2500; const c = pairXs.map(x => x + 22.5).filter(x => x < lim - 1 && x > xCuts[xCuts.length - 1] + 300).pop(); if (!c) break; xCuts.push(c); }
      xCuts.push(LL + xL0);
      [[[0, -sa, -ca], nB, 1], [[0, sa, -ca], nF, -1]].forEach(([y, n, side]) => {
        U.range(rows).forEach(r => {
          const u0 = r * slopeW / rows, u1 = (r + 1) * slopeW / rows;
          for (let k = 0; k < xCuts.length - 1; k++) {
            const zA = side === 1 ? zE + (slopeW - u0) * ca : 0; void zA;
            // początek pasa (krawędź bliżej okapu) w świecie
            const zLow = zE + u0 * ca, zUp = zE + u1 * ca;
            const o = side === 1 ? [xCuts[k], yt(zUp), zUp] : [xCuts[k], yt(zLow), Bf - zLow];
            covers.push(B.part({ key: 'deskowanie-r' + r + '-' + Math.round(xCuts[k + 1] - xCuts[k]), name: 'Deskowanie OSB 18', sect: 'osb18', mat: 'plyta', mod: mP, layer: 'dach', L: xCuts[k + 1] - xCuts[k], W: u1 - u0, T: 18, o, x: [1, 0, 0], y, grainLock: false }));
          }
        });
        const apex = [xL0, yt(slopeTopZ - 18 * sa - 5) , slopeTopZ - 18 * sa - 5];
        const o1 = side === 1 ? U.v.add(apex, U.v.mul(n, 18)) : U.v.add([xL0, yt(zE), Bf - zE], U.v.mul(n, 18));
        covers.push(B.part({ key: 'papa', name: 'Papa podkładowa (połać)', sect: 'papa', mat: 'papa', mod: mP, layer: 'pokrycie', noCollide: true, L: LL, W: slopeW, T: 1, o: o1, x: [1, 0, 0], y }));
        covers.push(B.part({ key: 'gont', name: 'Gont bitumiczny (połać)', sect: 'gont', mat: 'papa', mod: mP, layer: 'pokrycie', noCollide: true, L: LL, W: slopeW, T: 3, o: U.v.add(o1, U.v.mul(n, 1)), x: [1, 0, 0], y }));
      });
      B.hwAdd('wkret-4x50', Math.ceil(covers.filter(c => c.sect === 'osb18').length * 20), 'deskowanie OSB');
      B.hwAdd('gwozdz-pap', Math.ceil(LL * 2 / 1000) * 50, 'papa i gont');
    }
    B.hwAdd('gasior', Math.ceil(LL / 1000), 'kalenica'); B.hwAdd('filc-tasma', Math.ceil(LL / 1000), 'kalenica');
    /* wiatrownice */
    const barges = [];
    const cOff = P.pokr === 'gont' ? 18 : 38;
    const bargePts = (() => {
      const vb = cOff - 145, vt = cOff; // względem płaszczyzny górnej krokwi
      const pt = (z, v) => [z - v * sa, yPT + (z - 95) * ta + hr / ca + v * ca]; // linia tylnej połaci bez załamania w kalenicy // punkt w (z,y) przesunięty o v po normalnej tylnej połaci
      const zAt = (zTarget, v) => zTarget + v * sa; // z na linii górnej, aby po przesunięciu trafić w pion zTarget
      const raw = [pt(zAt(zE, vb), vb), pt(zAt(Bf / 2, vb), vb), pt(zAt(Bf / 2, vt), vt), pt(zAt(zE, vt), vt)];
      const o = raw[0];
      return { raw, loc: raw.map(([z, y]) => [(y - o[1]) * sa + (z - o[0]) * ca, (y - o[1]) * ca - (z - o[0]) * sa]), o };
    })();
    const bL = Math.max(...bargePts.loc.map(q => q[0])), bShift = Math.min(...bargePts.loc.map(q => q[0]));
    const bLoc = bargePts.loc.map(([u, v]) => [u - bShift, v]);
    const bO = [bargePts.o[0] + bShift * ca, bargePts.o[1] + bShift * sa]; // (z,y)
    [[-P.ovG, 0], [Lt + P.ovG + 25, 1]].forEach(([xo]) => {
      barges.push(B.part({ key: 'wiatrownica', name: 'Wiatrownica', sect: 'd25x145', mod: mP, layer: 'dach', L: bL, W: 145, T: 25, o: [xo, bO[1], bO[0]], x: sB, y: nB, outline: bLoc.map(q => q.slice()) }));
      barges.push(B.part({ key: 'wiatrownica', name: 'Wiatrownica', sect: 'd25x145', mod: mP, layer: 'dach', L: bL, W: 145, T: 25, o: [xo - 25, bO[1], Bf - bO[0]], x: sF, y: nF, outline: bLoc.map(q => q.slice()) }));
    });
    barges.forEach(b => { B.op(b, { t: 'angle', end: 'L', ang: 90 - P.kat, why: 'cięcie pionowe przy okapie' }); B.op(b, { t: 'angle', end: 'P', ang: 90 - P.kat, why: 'cięcie pionowe w szczycie (styk z drugą wiatrownicą)' }); });
    B.joint({ key: 'j-wiatr', type: 'wkrety', name: 'Wiatrownice na czołach łat', a: barges, b: battens.concat(covers, barges), hw: [['wkret-5x70', barges.length * 6]], desc: 'Wiatrownica przykręcona do czół łat / krawędzi deskowania, w szczycie styk na pion.' });

    /* --- okładzina z desek (z otworami) --- */
    const clad = [];
    const bw = 121, bt = 19;
    /* deski okładziny: każdy rząd = prostokąt rzędu przycięty (Sutherland–Hodgman) do obszaru pod linią dachu
       i podzielony przez otwory – obrys deski wynika z geometrii, kąty liczy silnik z obrysu */
    const cladWall = (tag, plane, a0, a1, yBot, topPts, opens) => {
      const region = [[a0, yBot - 1], [a1, yBot - 1]].concat(topPts.slice().reverse());
      const yMax = Math.max(...topPts.map(q => q[1]));
      for (let y0 = yBot, row = 0; y0 < yMax - 30; y0 += bw, row++) {
        let ivs = [[a0, a1]];
        opens.filter(o => o.y0 < y0 + bw - 1 && o.y1 > y0 + 1).forEach(o => { ivs = ivs.flatMap(([p, q]) => (o.a1 <= p || o.a0 >= q) ? [[p, q]] : [[p, o.a0], [o.a1, q]].filter(([r, t]) => t - r > 1)); });
        ivs.forEach(([p, q], k) => {
          let poly = MD.clipRect(region, { x0: p, x1: q, y0, y1: y0 + bw });
          poly = poly.filter((pt, i) => { const nx = poly[(i + 1) % poly.length]; return Math.hypot(nx[0] - pt[0], nx[1] - pt[1]) > 0.05; });
          poly = poly.filter((pt, i) => { const pr = poly[(i + poly.length - 1) % poly.length], nx = poly[(i + 1) % poly.length]; return Math.abs((pt[0] - pr[0]) * (nx[1] - pt[1]) - (pt[1] - pr[1]) * (nx[0] - pt[0])) > 1e-3; });
          if (poly.length < 3) return;
          const bb = U.p2.bbox(poly);
          if (bb.w < 100 || bb.h < 30) return;
          const pts = poly.map(([a, y]) => [a - bb.x0, y - y0]), h = bb.y1 - y0;
          const rect = pts.length === 4 && Math.abs(Math.abs(U.p2.area(pts)) - bb.w * h) < 1;
          const key = 'okl-' + tag + (rect ? '-pelna-' + Math.round(bb.w) + 'x' + Math.round(h) : '-r' + row + '-' + k);
          const p0 = B.part({ key, name: 'Deska okładziny – ' + plane.name, sect: 'd19x121', mod: mO, layer: 'okladzina', L: bb.w, W: h, T: bt, o: plane.o(bb.x0, y0), x: plane.x, y: [0, 1, 0], outline: pts });
          if (h < bw - 0.1) B.op(p0, { t: 'rip', from: bw, to: h, why: 'zwęź deskę do ' + U.fmt(h) + ' mm' });
          if (!rect) ['L', 'P'].forEach(end => { const e = MD.endAngle(p0, end); if (e && e.ang < 89.5) B.op(p0, { t: 'angle', end, why: 'skos pod dach' }); });
          clad.push(p0);
        });
      }
    };
    const ytl = z => yPT + (z - 95) * ta + hr / ca; // górna linia krokwi tylnej połaci (bez załamania)
    const gableTop = (a0, a1) => [[a0, ytl(a0)], [zr, ytl(zr)], [Bf - zr, ytl(zr)], [a1, ytl(Bf - a1)]];
    const capLong = yb(-bt) - 8;
    cladWall('tyl', { name: 'ściana tylna domku', o: (a, y) => [a, y, -bt], x: [1, 0, 0] }, 0, xs1, yS0, [[0, capLong], [xs1, capLong]], []);
    cladWall('przod', { name: 'ściana frontowa domku', o: (a, y) => [a, y, Bf], x: [1, 0, 0] }, 0, xs1, yS0, [[0, capLong], [xs1, capLong]], hasWin ? [{ a0: winX0, a1: winX1, y0: winY0, y1: winY1 }] : []);
    cladWall('szczyt', { name: 'ściana szczytowa z drzwiami', o: (a, y) => [0, y, a], x: [0, 0, 1] }, -bt, Bf + bt, yS0, gableTop(-bt, Bf + bt), [{ a0: door.z0, a1: door.z1, y0: yS1 - 1, y1: yS1 + door.h }]);
    if (run) {
      const Y = yb(zr) - 1, zq = 95 + (Y - yPT - hr / ca) / ta;
      const top = zq > 95 ? [[95, ytl(95)], [zq, Y], [Bf - zq, Y], [Bf - 95, ytl(95)]] : [[95, Y], [Bf - 95, Y]];
      cladWall('wsp', { name: 'ściana od wybiegu', o: (a, y) => [Lh + 47.5 + bt, y, a], x: [0, 0, 1] }, 95, Bf - 95, yS1, top, pop ? [{ a0: pop.z0, a1: pop.z1, y0: yS1 - 1, y1: yS1 + pop.h }] : []);
    } else cladWall('szczyt2', { name: 'ściana szczytowa tylna', o: (a, y) => [Lh + bt, y, a], x: [0, 0, 1] }, -bt, Bf + bt, yS0, gableTop(-bt, Bf + bt), []);
    // „x” deski musi dać grubość na zewnątrz: ściana tylna: x=+X,y=+Y → z=+Z (do środka) → przesunięta o -bt (OK), szczyt: x=+Z → z=−X (na zewnątrz) OK
    let cross = 0; clad.forEach(c => { cross += Math.ceil(c.L / 600) + 1; });
    B.hwAdd('wkret-4x60', cross * 2, 'okładzina');
    B.joint({ key: 'j-okl', type: 'wkrety', name: 'Okładzina na słupkach', a: clad, b: studs.concat(posts, sills, plates, headers, clad), desc: 'Deski na każdym słupku po 2 wkręty 4×60; szczelina dylatacyjna 2 mm.' });
    let glass = null;
    if (hasWin) glass = MD.boxPart(B, { key: 'okienko', name: 'Szyba okienka (poliwęglan 4 mm)', sect: 'pc4', mat: 'pc', mod: mO, layer: 'okladzina', box: { x: [winX0 - 15, winX1 + 15], y: [winY0 - 15, winY1 + 15], z: [Bf + bt, Bf + bt + 4] }, Lax: '+x', Wax: '+y', grainLock: false });
    if (glass) B.hwAdd('wkret-3.5x16', 12, 'okienko');

    /* --- siatka wybiegu --- */
    const mesh = [];
    if (run) {
      const yM0 = P.fartuch === 'zakop' ? -300 : yS0;
      const meshPiece = (key, name, o, xAx, yAx, Lm, Wm, outline) => { const p = B.part({ key, name, sect: 'siatka1000', mat: 'siatka', mod: mSi, layer: 'siatka', noCollide: true, L: Lm, W: Wm, T: 1.5, o, x: xAx, y: yAx, outline }); mesh.push(p); return p; };
      const yTopSide = yt(-1.5);
      [[0, -1], [Bf, 1]].forEach(([zw, s]) => {
        let x = xs1; let k = 0;
        while (x < Lt - 1) {
          const w = Math.min(1000, Lt - x);
          meshPiece('siatka-bok-' + Math.round(w), 'Siatka – bok wybiegu', [x, yM0, s < 0 ? zw : zw + 1.5], [0, 1, 0], [1, 0, 0], yTopSide - yM0, w);
          x += 950; k++;
          if (Lt - x < 60) break;
        }
      });
      // ściana końcowa z furtką: pasy pionowe w poprzek, góra pod dach
      const pieces = [[-1.5, furt.z0 - 45], [furt.z1 + 45, Bf + 1.5]]; let endN = 0;
      pieces.forEach(([z0, z1]) => {
        let z = z0;
        while (z < z1 - 1) {
          const w = Math.min(1000, z1 - z);
          const h0 = ytCap(z) - yM0, h1 = ytCap(z + w) - yM0;
          meshPiece('siatka-koniec-' + (++endN), 'Siatka – ściana końcowa, pas ' + endN, [Lt, yM0, z], [0, 1, 0], [0, 0, 1], Math.max(h0, h1), w, [[0, 0], [h0, 0], [h1, w], [0, w]]);
          z += Math.min(w, 950);
          if (z1 - z < 60) break;
        }
      });
      const yH = yS1 + furt.h + 95, wD = furt.z1 - furt.z0 + 90;
      const h0 = ytCap(furt.z0 - 45) - yH, h1 = ytCap(furt.z1 + 45) - yH, hm = ytCap(Bf / 2) - yH;
      meshPiece('siatka-nad-furtka', 'Siatka – nad furtką', [Lt, yH, furt.z0 - 45], [0, 1, 0], [0, 0, 1], Math.max(h0, h1, hm), wD, [[0, 0], [h0, 0], [hm, wD / 2], [h1, wD], [0, wD]].map(q => q));
      B.hwAdd('zszywki', Math.ceil(U.sum(mesh, m => 2 * (m.L + m.W)) / 100), 'mocowanie siatki');
    }
    // szczelina okapowa domku: wentylacja + siatka
    const ventMesh = [];
    if (capLong < yt(0) - 30) {
      [[0, -1], [Bf, 1]].forEach(([zw, s]) => {
        const hgt = yt(-bt) - capLong;
        ventMesh.push(B.part({ key: 'siatka-went', name: 'Siatka szczeliny okapowej (wentylacja)', sect: 'siatka1000', mat: 'siatka', mod: mO, layer: 'siatka', noCollide: true, L: xs1, W: hgt, T: 1.5, o: [0, capLong, s < 0 ? -bt : Bf + bt], x: [1, 0, 0], y: [0, 1, 0] }));
      });
    }
    B.hwAdd('kratka-went', 2, 'wentylacja szczytów');

    /* --- drzwi domku (deski na ramie Z, nakładane od zewnątrz) --- */
    const dParts = [];
    {
      const z0 = door.z0 - 20, z1 = door.z1 + 20, yb0 = yS1 - 40, yb1 = yS1 + door.h + 20, wd = z1 - z0, hd = yb1 - yb0;
      const n = Math.ceil(wd / 100), last = wd - (n - 1) * 100;
      U.range(n).forEach(i => {
        const w = i < n - 1 ? 100 : last;
        const p = MD.boxPart(B, { key: i < n - 1 ? 'drzwi-deska' : 'drzwi-deska-w', name: i < n - 1 ? 'Deska drzwi' : 'Deska drzwi (zwężona)', sect: 'd22x100', mod: mDr, box: { x: [-bt - 22, -bt], y: [yb0, yb1], z: [z0 + i * 100, z0 + i * 100 + w] }, Lax: '+y', Wax: '+z' });
        if (w < 100) B.op(p, { t: 'rip', from: 100, to: w, why: 'zwęź do ' + U.fmt(w) + ' mm' });
        dParts.push(p);
      });
      const lz0 = door.z0 + 10, lz1 = door.z1 - 10, lA = yS1 + 150, lB = yS1 + door.h - 250;
      const ledge = y => MD.boxPart(B, { key: 'drzwi-poprzeczka', name: 'Poprzeczka drzwi', sect: 'd22x100', mod: mDr, box: { x: [-bt, -bt + 22], y: [y, y + 100], z: [lz0, lz1] }, Lax: '+z', Wax: '+y' });
      const l1 = ledge(lA), l2 = ledge(lB); dParts.push(l1, l2);
      const br = MD.brace([lz0, lA + 100], [lz1, lB], 100, { x0: lz0, x1: lz1, y0: lA + 100, y1: lB });
      const wu = [0, br.u[1], br.u[0]], wn = [0, br.n[1], br.n[0]];
      const bp = B.part({ key: 'drzwi-zastrzal', name: 'Zastrzał drzwi', sect: 'd22x100', mod: mDr, L: br.L, W: 100, T: 22, o: [-bt + 22, br.origin2[1], br.origin2[0]], x: wu, y: wn, outline: br.outline });
      B.op(bp, { t: 'angle', end: 'L', ang: br.angle, why: 'oparcie na dolnej poprzeczce (od strony zawiasów)' }); B.op(bp, { t: 'angle', end: 'P', ang: br.angle, why: 'oparcie na górnej poprzeczce (od strony zamka)' });
      dParts.push(bp);
      B.joint({ key: 'j-drzwi', type: 'wkrety', name: 'Skrzydło drzwi (deski + rama Z)', a: dParts, b: dParts.concat(clad, studs, sills, headers), hw: [['wkret-4x40', dParts.length * 6], ['zawias-pas', 3], ['zasuwa', 1]], insert: [-1, 0, 0], desc: 'Deski przykręcone od wewnątrz do poprzeczek i zastrzału (po 2 wkręty 4×40 na skrzyżowanie). Zastrzał opiera się dołem po stronie zawiasów.' });
    }

    /* --- furtka wybiegu (rama z kantówki + siatka) --- */
    const fParts = [];
    if (run) {
      const z0 = furt.z0 + 5, z1 = furt.z1 - 5, y0 = yS1 + 5, y1 = yS1 + furt.h - 5, x0 = Lt - 45, x1 = Lt;
      const stile = (za) => MD.boxPart(B, { key: 'furtka-pion', name: 'Rama furtki – pion', sect: K.s45s, mod: mFu, box: { x: [x0, x1], y: [y0, y1], z: [za, za + 45] }, Lax: '+y', Wax: '+z' });
      const rail = (ya) => MD.boxPart(B, { key: 'furtka-poziom', name: 'Rama furtki – poprzeczka', sect: K.s45s, mod: mFu, box: { x: [x0, x1], y: [ya, ya + 45], z: [z0 + 45, z1 - 45] }, Lax: '+z', Wax: '+y' });
      const s1 = stile(z0), s2 = stile(z1 - 45), r1 = rail(y0), r2 = rail((y0 + y1) / 2 - 22.5), r3 = rail(y1 - 45);
      fParts.push(s1, s2, r1, r2, r3);
      const br = MD.brace([z0 + 45, y0 + 45], [z1 - 45, (y0 + y1) / 2 - 22.5], 45, { x0: z0 + 45, x1: z1 - 45, y0: y0 + 45, y1: (y0 + y1) / 2 - 22.5 });
      const bp = B.part({ key: 'furtka-zastrzal', name: 'Zastrzał furtki', sect: K.s45s, mod: mFu, L: br.L, W: 45, T: 45, o: [x1, br.origin2[1], br.origin2[0]], x: [0, br.u[1], br.u[0]], y: [0, br.n[1], br.n[0]], outline: br.outline });
      B.op(bp, { t: 'angle', end: 'L', ang: br.angle, why: 'oparcie w narożniku dolnym (zawiasy)' }); B.op(bp, { t: 'angle', end: 'P', ang: br.angle, why: 'oparcie w narożniku górnym' });
      fParts.push(bp);
      const fm = B.part({ key: 'siatka-furtka', name: 'Siatka furtki', sect: 'siatka1000', mat: 'siatka', mod: mFu, layer: 'siatka', noCollide: true, L: y1 - y0, W: z1 - z0, T: 1.5, o: [Lt, y0, z0], x: [0, 1, 0], y: [0, 0, 1] });
      fParts.push(fm);
      B.joint({ key: 'j-furtka', type: 'wkrety', name: 'Rama furtki', a: fParts, b: fParts.concat(studs, headers, sills), hw: [['wkret-5x70', 12], ['katownik-90', 4], ['zawias-pas', 2], ['zasuwa', 1]], desc: 'Poprzeczki między pionami na styk, po 2 wkręty 5×70 (nawierć Ø3) + kątowniki w narożach; zastrzał od dołu po stronie zawiasów.' });
    }

    /* --- wyposażenie kurnika --- */
    const nests = [], perch = [], popParts = [];
    if (kur) {
      const nG = P.gn, yN = yS1 + 450, x0 = 125, Lbox = nG * 312 + 12, z0 = 95, z1 = 95 + 350;
      if (x0 + Lbox > xs0 - 10) B.issue('error', 'Gniazda', `Skrzynka ${nG} gniazd (${U.fmt(Lbox)} mm) nie mieści się wzdłuż ściany (${U.fmt(xs0 - 10 - x0)} mm).`, 'Gniazda kolidowałyby ze ścianą.', 'Zmniejsz liczbę gniazd lub wydłuż domek.');
      const pl = (key, name, box, Lax, Wax) => { const p = MD.boxPart(B, { key, name, sect: 'skl12', mat: 'plyta', mod: mG, box, Lax, Wax, grainLock: true }); nests.push(p); return p; };
      pl('gn-dno', 'Dno gniazd', { x: [x0, x0 + Lbox], y: [yN, yN + 12], z: [z0, z1] }, '+x', '+z');
      pl('gn-daszek', 'Daszek gniazd', { x: [x0, x0 + Lbox], y: [yN + 312, yN + 324], z: [z0, z1] }, '+x', '+z');
      U.range(nG + 1).forEach(i => pl('gn-przegroda', 'Przegroda / bok gniazda', { x: [x0 + i * 312, x0 + i * 312 + 12], y: [yN + 12, yN + 312], z: [z0, z1 - 12] }, '+z', '+y'));
      pl('gn-listwa', 'Listwa przednia gniazd', { x: [x0, x0 + Lbox], y: [yN + 12, yN + 112], z: [z1 - 12, z1] }, '+x', '+y');
      [[x0, z0], [x0 + Lbox - 45, z0], [x0, z1 - 45], [x0 + Lbox - 45, z1 - 45]].forEach(([x, z]) => nests.push(MD.boxPart(B, { key: 'gn-noga', name: 'Noga skrzynki gniazd', sect: K.s45s, mod: mG, box: { x: [x, x + 45], y: [yS1, yN], z: [z, z + 45] }, Lax: '+y', Wax: '+z' })));
      B.joint({ key: 'j-gn', type: 'wkrety', name: 'Skrzynka gniazd', a: nests, b: nests.concat(floor, studs, posts), hw: [['wkret-4x40', nests.length * 4], ['klej-d3', 1]], desc: 'Sklejka 12 mm na klej i wkręty 4×40 (nawierć Ø2,5); nogi przykręcone od środka.' });
      // grzędy
      const yR1 = yS1 + 600, need = P.kury * 250, Lp = xs0 - 95;
      const nP = Math.max(2, Math.ceil(need / Lp));
      const zTop = Bf - 95 - 250, zMinR = door.z1 + 45 + 60;
      const zsP = U.range(nP).map(i => zTop - 45 - i * 320).filter(z => z - 50 >= zMinR);
      if (zsP.length < nP) B.issue('warn', 'Grzędy', `Mieści się ${zsP.length} z ${nP} potrzebnych grzęd (${U.fmt(zsP.length * Lp / 1000, 1)} m z ${U.fmt(need / 1000, 1)} m).`, '25 cm grzędy na kurę.', 'Dodaj drugi poziom grzęd albo zmniejsz liczbę kur.');
      if (zsP.length) {
        const rz0 = Math.min(...zsP) - 50, rz1 = Math.max(...zsP) + 45 + 50;
        [[95, 140], [xs0 - 45, xs0]].forEach(([a, b]) => perch.push(MD.boxPart(B, { key: 'grzeda-listwa', name: 'Listwa nośna grzęd', sect: K.s45, mod: mW, box: { x: [a, b], y: [yR1 - 95, yR1], z: [rz0, rz1] }, Lax: '+z', Wax: '+y' })));
        zsP.forEach(z => { const p = MD.boxPart(B, { key: 'grzeda', name: 'Grzęda', sect: K.s45s, mod: mW, box: { x: [95, xs0], y: [yR1, yR1 + 45], z: [z, z + 45] }, Lax: '+x', Wax: '+z' }); B.op(p, { t: 'chamfer', size: 5, edges: 'górne krawędzie', bit: 'zaokr', why: 'zaokrąglenie R5 – zdrowe stopy kur' }); perch.push(p); });
        B.joint({ key: 'j-grzedy', type: 'wkrety', name: 'Grzędy na listwach', a: perch, b: perch.concat(studs, posts), hw: [['wkret-6x120', 4 * 2], ['wkret-5x70', 2 * zsP.length * 2]], desc: 'Listwy nośne przykręcone do słupków ścian (min. 2 słupki, po 2 wkręty 6×120); grzędy oparte i przykręcone 5×70 – wyjmowane do czyszczenia.' });
      }
      // okienko wyjściowe z zasuwą i rampa
      if (pop) {
        const xw = Lh + 47.5 + bt;
        popParts.push(MD.boxPart(B, { key: 'okienko-zasuwa', name: 'Zasuwa okienka wyjściowego', sect: 'skl12', mat: 'plyta', mod: mW, box: { x: [xw, xw + 12], y: [yS1 - 20, yS1 + pop.h + 20], z: [pop.z0 - 15, pop.z1 + 15] }, Lax: '+y', Wax: '+z', grainLock: true }));
        [[pop.z0 - 55, pop.z0 - 15], [pop.z1 + 15, pop.z1 + 55]].forEach(([a, b]) => popParts.push(MD.boxPart(B, { key: 'okienko-prowadnica', name: 'Prowadnica zasuwy', sect: 'l20x40', mod: mW, box: { x: [xw, xw + 20], y: [yS1 - 20, yS1 + 2 * pop.h + 60], z: [a, b] }, Lax: '+y', Wax: '+z' })));
        const beta = 30 * RAD, x0r = xw + 25, Lram = yS1 / Math.sin(beta);
        const d = [Math.cos(beta), -Math.sin(beta), 0];
        [pop.z0, pop.z0 + 150].forEach(zz => popParts.push(B.part({ key: 'rampa', name: 'Deska rampy', sect: 'd28x145', mod: mW, L: Lram, W: 145, T: 28, o: [x0r, yS1, zz], x: d, y: [0, 0, 1] })));
        const nC = Math.floor((Lram - 60) / 120);
        U.range(nC).forEach(i => { const u = 40 + i * 120; popParts.push(B.part({ key: 'rampa-listewka', name: 'Listewka rampy', sect: 'l20x40', mod: mW, L: 295, W: 40, T: 20, o: [x0r + u * d[0], yS1 + u * d[1], pop.z0], x: [0, 0, 1], y: d })); });
        B.joint({ key: 'j-okienko', type: 'wkrety', name: 'Okienko wyjściowe i rampa', a: popParts, b: popParts.concat(clad), hw: [['wkret-4x40', 30]], desc: 'Prowadnice przykręcone do okładziny; zasuwa podnoszona linką przez bloczek (linka w zakresie użytkownika). Rampa oparta o próg okienka, listewki co 12 cm.' });
      }
    }

    /* --- kroki montażu --- */
    const diag = (l, w) => Math.hypot(l, w);
    B.step({ key: 'k-fund', title: 'Rozstaw i wypoziomuj ' + (P.fund === 'plyty' ? 'płyty' : 'bloczki'), mod: mF, stage: 'miejsce', add: blocks, tools: [],
      text: [`Wytycz prostokąt ${U.fmt(Lt)} × ${U.fmt(Bf)} mm (sznurek i kołki). Zdejmij darń, ułóż podsypkę żwirową i zagęść.`, `Ustaw ${blocks.length} ${P.fund === 'plyty' ? 'płyt' : 'bloczków'} w osiach podwalin (rozstaw na rysunku fundamentu), wierzch na jednym poziomie +${yF} mm.`],
      check: `Przekątne prostokąta: ${U.fmt(diag(Lt, Bf))} mm (różnica ≤ 5 mm). Poziomica / niwelator: różnica wierzchów ≤ 3 mm.` });
    B.step({ key: 'k-podw', title: 'Ułóż i połącz podwaliny', mod: mF, stage: 'miejsce', add: sills, hw: [['wkret-6x160', 2 * sills.length], ['katownik-90', 2 * sills.length], ['kotwa-blok', Math.ceil(blocks.length / 2)]],
      text: ['Pod podwaliny połóż pasy papy izolacyjnej. Ułóż podwaliny boczne, potem poprzeczne między nimi.', 'Skręć narożniki wkrętami 6×160, od środka kątowniki. Zakotw podwaliny do bloczków.'],
      check: `Przekątne domku ${U.fmt(diag(Lh, Bf))} mm${run ? `, wybiegu ${U.fmt(diag(Lr, Bf))} mm` : ''} (różnica ≤ 3 mm).` });
    B.step({ key: 'k-podloga', title: 'Legary i podłoga domku', mod: mO, stage: 'miejsce', add: joists.concat(floor), hw: [['wieszak-45', 2 * joists.length], ['wkret-4x50', Math.ceil(joists.length * (fz1 - fz0) / 200)]],
      text: ['Przykręć wieszaki do podwalin (wierzch legara 18 mm poniżej wierzchu podwaliny), włóż legary co ok. 600 mm.', 'Ułóż płyty OSB na pióro-wpust, wkręty 4×50 co 200 mm w każdy legar.'], check: 'Podłoga równa z wierzchem podwalin, nie ugina się między legarami.' });
    B.step({ key: 'k-slupy', title: 'Postaw słupy', mod: mS, stage: 'miejsce', add: posts, hw: [['katownik-90', 2 * posts.length], ['wkret-4x40', 16 * posts.length]], tools: ['wkretarka'],
      text: ['Ustaw słupy narożne i pośrednie na podwalinach (rozstaw na rzucie), przykręć kątownikami u dołu.', 'Każdy słup ustaw w pionie i usztywnij tymczasowo dwiema łatami-zastrzałami (z zapasu).'], check: 'Pion w dwóch kierunkach (poziomica 1 m) – odchyłka ≤ 2 mm.' });
    B.step({ key: 'k-oczep', title: 'Załóż oczepy', mod: mS, stage: 'miejsce', add: plates, hw: [['katownik-90', 2 * posts.length], ['wkret-4x40', 16 * posts.length]],
      text: ['Połóż oczepy na słupach, styki oczepów tylko nad słupem (łącznik płaski z wierzchu).', 'Przykręć kątownikami do słupów.'], check: `Wierzch oczepu na wysokości ${U.fmt(yPT)} mm nad gruntem (= wysokość ściany).` });
    B.step({ key: 'k-sciany', title: 'Słupki ścian, otwory i nadproża', mod: mS, stage: 'miejsce', add: studs.concat(headers), hw: [['wkret-5x70', 4 * (studs.length + headers.length)]],
      text: ['Wstaw słupki ścian bocznych domku co ok. 600 mm, potem słupki ścian szczytowych (górne końce ścięte pod spadek – zgodnie z kartą, oznaczenie ID na każdym).', 'Słupki przy otworach i nadproża drzwi' + (pop ? ', okienka wyjściowego' : '') + (run ? ', furtki' : '') + (hasWin ? ' i okienka' : '') + '.'], check: `Światło drzwi ${U.fmt(P.drzwiW)} × ${U.fmt(P.drzwiH)} mm. Słupki szczytowe na razie luźno u góry – przykręcisz po założeniu krokwi.` });
    B.step({ key: 'k-krokwie', title: 'Krokwie i deska kalenicowa', mod: mD, stage: 'miejsce', add: rafters.concat([ridge]), hw: [['lacznik-krokw', rafters.length], ['wkret-6x160', rafters.length], ['wkret-6x120', 2 * rafters.length]], tools: ['wkretarka'],
      text: ['Najpierw para skrajnych krokwi (szczyt) z deską kalenicową podpartą tymczasowo na wysokości kalenicy.', 'Krokwie siodłem na oczep, cięciem pionowym do deski kalenicowej. Kolejne pary według rozstawu z rysunku.'], check: `Wierzch krokwi w kalenicy: ${U.fmt(yt(Bf / 2))} mm nad gruntem; połacie równe – sznurek wzdłuż okapu.` });
    if (jetki.length) B.step({ key: 'k-jetki', title: 'Jętki', mod: mD, stage: 'miejsce', add: jetki, hw: [['wkret-6x120', 4 * jetki.length]], text: ['Jętki z boku każdej pary krokwi poza ścianami szczytowymi.'], check: `Spód jętki ${U.fmt(yj0)} mm nad gruntem.` });
    B.step({ key: 'k-laty', title: P.pokr === 'gont' ? 'Deskowanie OSB' : 'Łaty', mod: mP, stage: 'miejsce', add: battens.concat(covers.filter(c => c.layer === 'dach')), hw: P.pokr === 'gont' ? [['wkret-4x50', Math.ceil(covers.filter(c => c.sect === 'osb18').length * 20)]] : [['wkret-5x70', battens.length * pairXs.length]],
      text: P.pokr === 'gont' ? ['Płyty OSB pióro-wpust w poprzek krokwi, styki pionowe tylko na krokwiach, mijankowo.'] : ['Pierwsza łata przy okapie, kolejne co ' + (P.pokr === 'blacha' ? 500 : 400) + ' mm (kawałek łaty jako przymiar).', 'Styki łat tylko na krokwi; sąsiednie łaty łącz na różnych krokwiach.'], check: 'Łaty w linii (sznurek), wysięg przy szczytach ' + U.fmt(P.ovG) + ' mm.' });
    B.step({ key: 'k-pokrycie', title: 'Pokrycie, wiatrownice, kalenica', mod: mP, stage: 'miejsce', add: covers.filter(c => c.layer === 'pokrycie').concat(barges), hw: [['wkret-5x70', barges.length * 6], ['gasior', Math.ceil(LL / 1000)], ['filc-tasma', Math.ceil(LL / 1000)]].concat(P.pokr === 'gont' ? [['gwozdz-pap', Math.ceil(LL * 2 / 1000) * 50]] : [['wkret-dach', Math.ceil(2 * LL * ((slopeTopZ - zE) / ca) / 1e6 * 8)]]),
      text: ['Przykręć wiatrownice do czół łat.', P.pokr === 'blacha' ? 'Arkusze blachy z filcem od strony przeciwnej do przeważających wiatrów, wkręty farmerskie w dolną falę co 2. falę na każdej łacie. Filc antykondensacyjny przejmuje skropliny – nie przebijaj go.' : P.pokr === 'gont' ? 'Papa podkładowa od okapu w górę (zakład 10 cm), gont od okapu wg instrukcji producenta.' : 'Płyty od okapu, zakład boczny 1 fala, wkręty z podkładkami w grzbiet fali.', 'Gąsior z taśmą uszczelniającą.'], check: 'Brak szczelin przy kalenicy; woda spływa poza ścianę (okap).' });
    B.step({ key: 'k-okl', title: 'Okładzina ścian domku', mod: mO, stage: 'miejsce', add: clad.concat(glass ? [glass] : [], ventMesh), hw: [['wkret-4x60', cross * 2]].concat(glass ? [['wkret-3.5x16', 12]] : []),
      text: ['Deski od dołu do góry, każda przykręcona do każdego słupka. Deski skośne w szczytach dopasuj wg kart (ID na desce).', 'Pod okapem zostaw szczelinę wentylacyjną i zamknij ją siatką.' + (hasWin ? ' Okienko z poliwęglanu przykręć z zewnątrz na uszczelce.' : '')], check: 'Deski poziomo (poziomica co 3–4 rzędy).' });
    if (run) B.step({ key: 'k-siatka', title: 'Siatka wybiegu', mod: mSi, stage: 'miejsce', add: mesh, hw: [['zszywki', Math.ceil(U.sum(mesh, m => 2 * (m.L + m.W)) / 100)]],
      text: [P.fartuch === 'zakop' ? 'Wykop rowek 300 mm wzdłuż ścian wybiegu; siatka schodzi w grunt i jest odgięta 20 cm na zewnątrz.' : 'Siatka od podwaliny do dachu.', 'Pasy pionowe z zakładem 50 mm, zszywki co 10 cm do słupów, podwalin, oczepów i krokwi; pod dachem zamknij każdą szczelinę.'], check: 'Brak otworu większego niż oczko siatki – sprawdź narożniki i okolice krokwi.' });
    B.step({ key: 'k-drzwi', title: 'Złóż i zawieś drzwi domku', mod: mDr, stage: 'warsztat', add: dParts, hw: [['wkret-4x40', dParts.length * 6], ['zawias-pas', 3], ['zasuwa', 1]],
      text: ['W garażu: ułóż deski licem w dół, połóż poprzeczki i zastrzał (dołem po stronie zawiasów), przykręć od wewnątrz.', 'Na miejscu: zawieś na 3 zawiasach pasowych przykręconych do słupka przy otworze, załóż zasuwę.'], check: 'Szczelina wokół skrzydła równa, drzwi nie ocierają.' });
    if (run) B.step({ key: 'k-furtka', title: 'Złóż i zawieś furtkę', mod: mFu, stage: 'warsztat', add: fParts, hw: [['wkret-5x70', 12], ['katownik-90', 4], ['zawias-pas', 2], ['zasuwa', 1]],
      text: ['W garażu: skręć ramę (piony, poprzeczki), wstaw zastrzał, napnij siatkę zszywkami.', 'Na miejscu: zawieś na 2 zawiasach, zasuwa od zewnątrz.'], check: 'Przekątne ramy równe (±2 mm) przed wstawieniem zastrzału.' });
    if (kur) {
      B.step({ key: 'k-gniazda', title: 'Skrzynka gniazd', mod: mG, stage: 'warsztat', add: nests, hw: [['wkret-4x40', nests.length * 4], ['klej-d3', 1]],
        text: ['W garażu: dno, przegrody, listwa przednia i daszek na klej + wkręty. Nogi od dołu.', 'Na miejscu: wstaw przy ścianie tylnej domku i przykręć do słupków.'], check: `Gniazdo w świetle 300 × 300 × 338 mm, ${P.gn} szt.` });
      if (perch.length) B.step({ key: 'k-grzedy', title: 'Grzędy', mod: mW, stage: 'miejsce', add: perch, hw: [['wkret-6x120', 8], ['wkret-5x70', 4 * Math.max(0, perch.length - 2)]], text: ['Przykręć listwy nośne do słupków ścian szczytowych na wysokości 600 mm nad podłogą, połóż grzędy (zaokrągloną krawędzią do góry).'], check: 'Grzędy poziomo, odstęp między nimi ok. 32 cm.' });
      if (popParts.length) B.step({ key: 'k-okienko', title: 'Okienko wyjściowe i rampa', mod: mW, stage: 'miejsce', add: popParts, hw: [['wkret-4x40', 30]], text: ['Prowadnice po bokach otworu, zasuwa w prowadnicach; rampa oparta o próg okienka.'], check: 'Zasuwa przesuwa się lekko i domyka otwór.' });
    }

    /* wymiary i meta */
    B.dim({ kind: 'overall', axis: 'x', a: -P.ovG, b: Lt + P.ovG, label: 'z wysięgiem' }); B.dim({ kind: 'overall', axis: 'x', a: 0, b: Lt, label: 'obrys szkieletu' });
    B.dim({ kind: 'overall', axis: 'z', a: 0, b: Bf, label: 'szerokość' }); B.dim({ kind: 'overall', axis: 'y', a: 0, b: ridgeOf(P, P.kat) + (P.hRef === 'podloga' ? yS1 : 0), label: 'kalenica' });
    B.dim({ kind: 'assembly', axis: 'x', chain: U.uniq(postXs.map(x => x + 47.5)).sort((a, b) => a - b), label: 'osie słupów' });
    B.dim({ kind: 'assembly', axis: 'y', chain: [0, yS1, yPT], label: 'poziomy' });
    B.sections.push({ axis: 'x', at: pairXs.length > 2 ? pairXs[1] + 30 : Lh / 2, name: 'A–A' });
    B.meta = { overall: [Lt + 2 * P.ovG, ridgeOf(P, P.kat), Bf + 2 * P.ov], summary: `${kur ? 'Kurnik' : 'Szopa'}: domek ${U.fmt(Lh)} × ${U.fmt(Bf)} mm${run ? ` + wybieg ${U.fmt(Lr)} mm` : ''}, dach ${U.deg(P.kat)}, kalenica ${U.fmt(ridgeOf(P, P.kat))} mm (${params(B.project).find(d => d.id === 'hRef').options.find(o => o.v === P.hRef).label})`, ridgeConstr: yt(Bf / 2), plateTop: yPT, floor: yS1, notchPerp: 95 * sa, frame: { Bf, Lh, Lt } };
    /* dane konstrukcyjne do weryfikacji – nie zgadujemy */
    const loc = P.miejsce ? ` dla lokalizacji „${P.miejsce}”` : '';
    B.verifyItem('snieg', `Obciążenie śniegiem${loc} ustalone (strefa i wartość charakterystyczna wg PN-EN 1991-1-3 + załącznik krajowy) i przekrój krokwi ${P.krokiew.slice(1).replace('x', '×')} przy rozstawie ${U.fmt(P.rozst)} mm sprawdzony.`, 'Śnieg decyduje o przekroju krokwi i łat.');
    B.verifyItem('wiatr', `Obciążenie wiatrem${loc} ustalone (PN-EN 1991-1-4) i kotwienie budynku do fundamentu dobrane (lekki budynek może zostać uniesiony).`, 'Lekka konstrukcja wymaga zakotwienia.');
    B.verifyItem('grunt', `Rodzaj gruntu${loc} rozpoznany (przemarzanie, woda gruntowa) i posadowienie na ${P.fund === 'plyty' ? 'płytach' : 'bloczkach'} potwierdzone.`, 'Posadowienie zależy od podłoża.');
    if (run) B.verifyItem('drapiezniki', 'Siatka sprawdzona pod kątem drapieżników (drut ≥ 1,45 mm, oczko ≤ 19 mm, zakopana / z fartuchem).', 'Siatka heksagonalna nie chroni przed lisem i kuną.');
    B.verifyItem('formalnosci', 'Sprawdzono wymagania formalne (zgłoszenie / odległości od granicy działki) w starostwie lub gminie.', 'Zależą od lokalizacji i powierzchni.');
    B.verifyItem('wentylacja', 'Wentylacja wystarczająca: szczelina okapowa + kratki w szczytach, bez przeciągu na grzędach.', 'Wilgoć i amoniak szkodzą kurom; dach bez skraplania wymaga wentylacji.');
  };

  const checks = (P, B) => {
    const a = P.kat;
    const minA = P.pokr === 'blacha' ? 8 : P.pokr === 'gont' ? 15 : 10;
    if (a < minA) B.issue('error', 'Kąt dachu', `Kąt ${U.deg(a)} jest mniejszy niż minimum ${minA}° dla wybranego pokrycia.`, 'Pokrycie będzie przeciekać.', 'Zwiększ kąt lub zmień pokrycie.');
    const hr = rafterH(P), m = B.meta;
    if (m.notchPerp > hr / 3 + 0.01) B.issue('error', 'Krokwie – siodło', `Głębokość wrębu ${U.fmt(m.notchPerp)} mm przekracza h/3 = ${U.fmt(hr / 3)} mm.`, 'Zbyt głęboki wrąb osłabia krokiew.', 'Zmniejsz kąt dachu lub zwiększ przekrój krokwi.');
    const yb = z => m.plateTop + (Math.min(z, m.frame.Bf - z) - 95) * Math.tan(a * RAD);
    const dz0 = m.frame.Bf / 2 - P.drzwiW / 2;
    if (m.floor + P.drzwiH + 95 > yb(dz0) + 0.01) B.issue('error', 'Drzwi domku', `Nadproże drzwi (${U.fmt(m.floor + P.drzwiH + 95)} mm) wypada powyżej spodu krokwi przy otworze (${U.fmt(yb(dz0))} mm).`, 'Drzwi nie zmieszczą się w ścianie szczytowej.', 'Zmniejsz wysokość lub szerokość drzwi, podnieś ścianę albo zwiększ kąt.');
    if (P.Lr > 0 && m.floor + P.furtkaH + 95 > yb(m.frame.Bf / 2 - P.furtkaW / 2) + 0.01) B.issue('error', 'Furtka', 'Nadproże furtki wypada powyżej spodu krokwi.', 'Furtka nie zmieści się w ścianie.', 'Zmniejsz wysokość furtki.');
    if (P.typ === 'kurnik') {
      const inner = (m.frame.Lh - 142.5) * (m.frame.Bf - 190) / 1e6;
      if (inner < P.kury * 0.25) B.issue('warn', 'Część nocna', `Podłoga domku ${U.fmt(inner, 1)} m² to mniej niż 0,25 m² na kurę (${P.kury} kur → ${U.fmt(P.kury * 0.25, 1)} m²).`, 'Za ciasno w nocy i zimą.', 'Zmniejsz liczbę kur lub powiększ domek.');
      if (P.Lr > 0) { const ra = P.Lr * m.frame.Bf / 1e6; if (ra < P.kury * 1) B.issue('warn', 'Wybieg', `Wybieg ${U.fmt(ra, 1)} m² to ${U.fmt(ra / P.kury, 2)} m² na kurę – zalecane min. 1 m² (lepiej 2–3 m²).`, 'Mały wybieg = stres i błoto.', 'Wydłuż wybieg lub zmniejsz liczbę kur.'); }
      if (P.Hw < 1800 && P.Lr > 0) B.issue('info', 'Wysokość wybiegu', `Przy ścianach wybiegu ${U.fmt(P.Hw)} mm – przy sprzątaniu trzeba się schylić.`, '', '');
    }
  };

  const questions = (P, project) => {
    const q = [];
    const a = U.fmt(P.Lh / 1000, 1), b = U.fmt(P.B / 1000, 1);
    if (P.Lr > 0) q.push({ id: 'uklad', required: true, q: `Do którego boku domku dołączony jest wybieg (${U.fmt(P.Lr / 1000, 1)} m)? – wspólna krawędź`, why: 'Od tego zależy długość całości, długość łat i oczepów oraz kierunek kalenicy.',
      options: [{ v: 'A', label: `Do boku ${b} m: domek ${a} m wzdłuż kalenicy, całość ${U.fmt((P.Lh + P.Lr) / 1000, 1)} × ${b} m`, set: { Lh: P.Lh, B: P.B }, lock: true },
        { v: 'B', label: `Do boku ${a} m: domek ${b} m wzdłuż kalenicy, całość ${U.fmt((P.B + P.Lr) / 1000, 1)} × ${a} m`, set: { Lh: P.B, B: P.Lh }, lock: true }] });
    q.push({ id: 'wysokosc', required: true, q: `Wysokość w kalenicy ${U.fmt(P.Hk)} mm – od czego do czego mierzona?`, why: 'Różnica między „do krokwi” a „do pokrycia” to kilka centymetrów; nie zgadujemy.',
      options: [{ v: 'pokrycie', label: 'Od gruntu do wierzchu pokrycia (najwyższy punkt dachu)', set: { hRef: 'pokrycie' } }, { v: 'konstr', label: 'Od gruntu do wierzchu krokwi (konstrukcja)', set: { hRef: 'konstr' } }, { v: 'podloga', label: 'Od podłogi domku do wierzchu pokrycia', set: { hRef: 'podloga' } }] });
    q.push({ id: 'wymiary', required: true, q: `Wymiary domku ${a} × ${b} m to:`, why: 'Zmienia rozstaw słupów o grubość okładziny lub słupów.',
      options: [{ v: 'szkielet', label: 'Obrys szkieletu (bez desek okładziny)', set: { wymRef: 'szkielet' } }, { v: 'okladzina', label: 'Obrys gotowy – po zewnętrznej desek', set: { wymRef: 'okladzina' } }, { v: 'wew', label: 'Wymiar wewnętrzny (światło)', set: { wymRef: 'wew' } }] });
    q.push({ id: 'podloze', required: false, q: 'Jakie jest podłoże w miejscu budowy?', why: 'Dobór posadowienia; dane konstrukcyjne i tak wymagają weryfikacji.',
      options: [{ v: 'piasek', label: 'Piasek / żwir, sucho – bloczki na podsypce', set: { fund: 'bloczki' } }, { v: 'glina', label: 'Glina, nasyp lub wysoka woda – bloczki, posadowienie do weryfikacji', set: { fund: 'bloczki' } }, { v: 'twarde', label: 'Utwardzone / kostka – płyty betonowe', set: { fund: 'plyty' } }] });
    q.push({ id: 'pokrycie', required: false, q: 'Jak ma być pokryty dach, żeby nie kapało na zwierzęta?', why: 'Skraplanie pary pod pokryciem.',
      options: [{ v: 'blacha', label: 'Blacha trapezowa z fabrycznym filcem antykondensacyjnym', set: { pokr: 'blacha' } }, { v: 'gont', label: 'Gont bitumiczny na OSB + papa (nie skrapla się)', set: { pokr: 'gont' } }, { v: 'bitum', label: 'Płyty bitumiczne faliste', set: { pokr: 'bitum' } }] });
    q.push({ id: 'orientacja', required: false, q: 'Z której strony świata będzie wybieg (strona z siatką)?', why: 'Słońce i wiatr: najlepiej wybieg od południa / wschodu, ściana pełna od zachodu i północy.',
      options: [{ v: 'S', label: 'Od południa' }, { v: 'E', label: 'Od wschodu' }, { v: 'W', label: 'Od zachodu' }, { v: 'N', label: 'Od północy' }] });
    return q;
  };

  /* parser opisu: wybieg, domek a×b, wysokość w szczycie/kalenicy, liczba kur, lokalizacja */
  const parseText = text => {
    const t = text.toLowerCase().replace(/\u2013|\u2014/g, '-');
    const out = [], notes = [];
    const N = '(\\d+(?:[.,]\\d+)?)', Un = '\\s*(mm|cm|m)?';
    const mm = (n, u) => AS.analyze.toMM(n, u).v;
    const szopa = /szop|komórk|komork|narzędziow|narzedziow/.test(t) && !/kur|kurnik/.test(t);
    if (szopa) out.push({ id: 'typ', value: 'szopa', quote: 'szopa' });
    let m = t.match(new RegExp('wybieg\\w*[^\\d]{0,40}?' + N + Un));
    if (m) out.push({ id: 'Lr', value: mm(m[1], m[2] || 'm'), quote: m[0] });
    m = t.match(new RegExp(N + '\\s*[x×*]\\s*' + N + Un));
    if (m) { const u = m[3] || (U.parseNum(m[1]) < 10 ? 'm' : undefined); out.push({ id: 'Lh', value: mm(m[1], u), quote: m[0] }); out.push({ id: 'B', value: mm(m[2], u), quote: m[0] }); notes.push('Wymiary domku przyjęte jako długość × szerokość – potwierdź w pytaniu o wspólną krawędź.'); }
    m = t.match(new RegExp('(?:szczy\\w*|kalenic\\w*)[^\\d]{0,30}?' + N + Un)) || t.match(new RegExp(N + Un + '[^\\d.]{0,20}(?:w\\s+)?(?:szczy|kalenic)'));
    if (m) { const n = m[1], u = m[2] || (U.parseNum(n) < 10 ? 'm' : undefined); out.push({ id: 'Hk', value: mm(n, u), quote: m[0], lock: true }); }
    m = t.match(/(\d+)\s*(?:-|do)\s*(\d+)\s*kur/) || t.match(/(\d+)\s*kur/);
    if (m) { const v = parseInt(m[2] || m[1], 10); out.push({ id: 'kury', value: v, quote: m[0] }); if (m[2]) notes.push(`Liczba kur ${m[1]}–${m[2]}: do wymiarowania przyjęto górną granicę ${v}.`); }
    m = text.match(/\b\d{2}-\d{3}\b[^\n,.]*|\bKarczew\b/i);
    const city = text.match(/(?:w|we)\s+([A-ZĄĆĘŁŃÓŚŹŻ][a-ząćęłńóśźż]+)(?:\s+\d{2}-\d{3})?/);
    if (m || city) out.push({ id: 'miejsce', value: (city ? city[1] + ' ' : '') + (m && /\d/.test(m[0]) ? m[0].match(/\d{2}-\d{3}/)[0] : ''), quote: (city || m)[0], lock: false });
    if (/skrapl|kondens|kapa|kapało|kapal/.test(t)) notes.push('Dach bez skraplania: blacha z filcem antykondensacyjnym lub gont na OSB + wentylacja okapowa – wybierz w pytaniu o pokrycie.');
    if (/gniazd/.test(t)) notes.push('Gniazda: liczone automatycznie 1 na 4–5 kur.');
    return { proposals: out.map(o => Object.assign({ src: 'opis' }, o)), notes };
  };

  AS.models.budynek = {
    id: 'budynek', name: 'Mały budynek: kurnik z wybiegiem / szopa', cat: ['budynki', 'kurniki'], status: 'sprawdzony geometrycznie, konstrukcja do weryfikacji', params, build, checks, questions, parseText,
    keywords: ['kurnik', 'kur', 'wybieg', 'szop', 'komórk', 'domek narzędz', 'domek ogrod', 'drewutni(?!a ot)'],
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
