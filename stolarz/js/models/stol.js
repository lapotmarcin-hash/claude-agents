/* Model parametryczny: STÓŁ WARSZTATOWY (Warsztat → Stoły). Nogi z kantówki, oskrzynia i podnóżki na czop i gniazdo,
   półka na podnóżkach, blat ze sklejki (2 warstwy) albo klejony z desek. Czopy i gniazda liczone ze wspólnej geometrii:
   gniazdo = obrys czopa + luz, głębokość = długość czopa + rezerwa. Sprawdzane: spotkanie czopów w nodze, ścianki gniazda. */
(function (g) {
  'use strict';
  const AS = g.AS; const U = AS.util, MD = AS.model;

  const params = () => [
    { id: 'L', label: 'Długość blatu', group: 'gabaryty', unit: 'mm', def: 1800, min: 800, max: 2400 },
    { id: 'D', label: 'Głębokość blatu', group: 'gabaryty', unit: 'mm', def: 700, min: 450, max: 1000 },
    { id: 'H', label: 'Wysokość robocza (podłoga → wierzch blatu)', group: 'gabaryty', unit: 'mm', def: 900, min: 650, max: 1100, help: 'Typowo: wysokość nadgarstka przy opuszczonej ręce.' },
    { id: 'noga', label: 'Przekrój nogi', group: 'material', kind: 'choice', def: 'k70x70', options: [{ v: 'k70x70', label: 'kantówka 70×70' }, { v: 'k95x95', label: 'kantówka 95×95' }] },
    { id: 'blat', label: 'Blat', group: 'material', kind: 'choice', def: 'skl', options: [{ v: 'skl', label: 'sklejka 2 × 18 mm klejona (36 mm)' }, { v: 'deski', label: 'deski 45×145 klejone krawędziami (45 mm)' }] },
    { id: 'ov', label: 'Wysięg blatu poza nogi', group: 'gabaryty', unit: 'mm', def: 60, min: 0, max: 250, positive: false },
    { id: 'polka', label: 'Półka dolna', group: 'uklad', kind: 'bool', def: true },
    { id: 'hp', label: 'Wysokość podnóżków (spód)', group: 'uklad', unit: 'mm', def: 150, min: 80, max: 400 },
    { id: 'czop', label: 'Długość czopa', group: 'okucia', unit: 'mm', def: 30, min: 15, max: 60, help: 'Dłuższy czop = mocniej, ale czopy z dwóch stron nie mogą się spotkać w nodze.' },
    { id: 'czopT', label: 'Grubość czopa', group: 'okucia', unit: 'mm', def: 15, min: 8, max: 25, help: 'Zasada: ok. 1/3 grubości oskrzyni (45 mm → 15 mm), dobrana do posiadanego dłuta.' },
    { id: 'cof', label: 'Cofnięcie oskrzyni od lica nogi', group: 'uklad', unit: 'mm', def: 10, min: 0, max: 20, positive: false },
    /* pochodne */
    { id: 'Hn', label: 'Długość nogi', group: 'gabaryty', unit: 'mm', f: P => P.H - (P.blat === 'skl' ? 36 : 45), deps: ['H', 'blat'], expl: 'H − grubość blatu', inv: { H: (v, P) => v + (P.blat === 'skl' ? 36 : 45) } },
    { id: 'Lo', label: 'Rozstaw nóg (po zewnętrznej) – długość', group: 'gabaryty', unit: 'mm', f: P => P.L - 2 * P.ov, deps: ['L', 'ov'], expl: 'L − 2·wysięg', inv: { L: (v, P) => v + 2 * P.ov, ov: (v, P) => (P.L - v) / 2 } },
    { id: 'Do', label: 'Rozstaw nóg (po zewnętrznej) – głębokość', group: 'gabaryty', unit: 'mm', f: P => P.D - 2 * P.ov, deps: ['D', 'ov'], expl: 'D − 2·wysięg', inv: { D: (v, P) => v + 2 * P.ov } },
    { id: 'czopMax', label: 'Największy czop bez spotkania w nodze', group: 'okucia', unit: 'mm', f: P => (P.noga === 'k95x95' ? 95 : 70) - P.cof - (45 + P.czopT) / 2, deps: ['noga', 'cof', 'czopT'], expl: 'a − cofnięcie − (45 + grubość czopa)/2' },
  ];

  const build = (P, B) => {
    const a = P.noga === 'k95x95' ? 95 : 70, tb = P.blat === 'skl' ? 36 : 45, Hn = P.H - tb, L = P.L, D = P.D, ov = P.ov, s = P.cof;
    const tl = P.czop, tt = P.czopT, sh = 10, luz = 0.5, rez = 2, ah = 95, at = 45;
    const mR = B.mod('rama', 'Rama stołu', { stage: 'warsztat', prefab: true });
    const mB = B.mod('blat', 'Blat', { stage: 'warsztat', prefab: true });
    const x0 = ov, x1 = L - ov, z0 = ov, z1 = D - ov;
    const legs = [];
    /* orientacja nóg dobrana tak, by gniazda leżały zawsze na ścianach A i B (strony wewnętrzne):
       nogi po przekątnej są identyczne, a para sąsiednia to ich odbicie lustrzane (osobne ID, L/P) */
    [[x0, z0, '+z', 'L'], [x1 - a, z1 - a, '-z', 'L'], [x0, z1 - a, '+x', 'P'], [x1 - a, z0, '-x', 'P']].forEach(([x, z, wax, hand]) =>
      legs.push(MD.boxPart(B, { key: 'noga-' + hand, name: hand === 'L' ? 'Noga – wersja L' : 'Noga – wersja P (lustrzana)', hand, sect: P.noga, mod: mR, box: { x: [x, x + a], y: [0, Hn], z: [z, z + a] }, Lax: '+y', Wax: wax,
        faceNote: 'A i B = strony wewnętrzne z gniazdami; baza: dolny koniec (L) i krawędź D' })));
    const legAt = (xa, za) => legs.find(l => { const bb = MD.partAABB(l); return Math.abs(bb.min[0] - xa) < 1 && Math.abs(bb.min[2] - za) < 1; });
    /* element z czopami na obu końcach; o: początek korpusu (bez czopa) w świecie */
    const rail = (key, name, along, yb, zc, xc) => {
      const between = along === 'x' ? (x1 - x0 - 2 * a) : (z1 - z0 - 2 * a);
      const Lr = between + 2 * tl;
      const solids = [{ pts: U.p2.rect(tl, 0, between, ah), z0: 0, z1: at }, { pts: U.p2.rect(0, sh, tl, ah - 2 * sh), z0: (at - tt) / 2, z1: (at + tt) / 2 }, { pts: U.p2.rect(tl + between, sh, tl, ah - 2 * sh), z0: (at - tt) / 2, z1: (at + tt) / 2 }];
      const outline = [[0, sh], [tl, sh], [tl, 0], [tl + between, 0], [tl + between, sh], [Lr, sh], [Lr, ah - sh], [tl + between, ah - sh], [tl + between, ah], [tl, ah], [tl, ah - sh], [0, ah - sh]];
      const o = along === 'x' ? [x0 + a - tl, yb, zc - at / 2] : [xc + at / 2, yb, z0 + a - tl];
      const p = B.part({ key, name, sect: 'k45x95', mod: mR, L: Lr, W: ah, T: at, o, x: along === 'x' ? [1, 0, 0] : [0, 0, 1], y: [0, 1, 0], outline, solids });
      ['L', 'P'].forEach(end => B.op(p, { t: 'tenon', end, len: tl, th: tt, w: ah - 2 * sh, sh: { top: sh, bottom: sh, side: (at - tt) / 2 }, why: `czop ${U.fmt(tl)} × ${U.fmt(tt)} × ${U.fmt(ah - 2 * sh)} mm, odsadzenia ${sh} mm góra/dół, ${U.fmt((at - tt) / 2)} mm z boków`, j: key }));
      return p;
    };
    /* gniazdo w nodze odpowiadające czopowi: z geometrii czopa w świecie */
    const mortise = (leg, railP, end, jkey) => {
      const xs = end === 'L' ? [0, tl] : [railP.L - tl, railP.L];
      const corners = [];
      xs.forEach(x => [sh, ah - sh].forEach(y => [(at - tt) / 2, (at + tt) / 2].forEach(z => corners.push(U.toLocal(leg, U.toWorld(railP, [x, y, z]))))));
      const lo = [0, 1, 2].map(i => Math.min(...corners.map(c => c[i]))), hi = [0, 1, 2].map(i => Math.max(...corners.map(c => c[i])));
      const dirIn = U.v.mul(railP.M[0], end === 'L' ? -1 : 1);
      const face = MD.faceOf(leg, U.v.mul(dirIn, -1));
      const op = { t: 'mortise', face, x0: lo[0] - luz, x1: hi[0] + luz, depth: tl + rez, why: `gniazdo pod czop ${railP.name.toLowerCase()} (luz ${luz} mm na stronę, rezerwa dna ${rez} mm)`, j: jkey };
      if (face === 'A' || face === 'C') { op.v0 = lo[1] - luz; op.v1 = hi[1] + luz; } else { op.v0 = lo[2] - luz; op.v1 = hi[2] + luz; }
      const across = op.v1 - op.v0, wallAcross = Math.min(op.v0, (face === 'A' || face === 'C' ? leg.W : leg.T) - op.v1);
      op.wall = wallAcross;
      leg.ops.push(op); return op;
    };
    const join = (railP, legA, legB, jkey, name) => {
      mortise(legA, railP, 'L', jkey); mortise(legB, railP, 'P', jkey);
      B.joint({ key: jkey, type: 'czop', name, a: railP, b: [legA, legB], insert: railP.M[0].map(c => -c),
        geom: { tl, tt, w: ah - 2 * sh, luz, rez, sh }, hw: [['klej-d3', 0]],
        desc: `Czop ${U.fmt(tl)} × ${U.fmt(tt)} mm w gnieździe ${U.fmt(tt + 2 * luz)} × ${U.fmt(ah - 2 * sh + 2 * luz)} × gł. ${U.fmt(tl + rez)} mm. Klej D3, dociśnięcie ściskiem do zamknięcia szczeliny na odsadzeniu.` });
    };
    const yA = Hn - ah, yS = P.hp;
    const zBack = z0 + s + at / 2, zFront = z1 - s - at / 2, xLeft = x0 + s + at / 2, xRight = x1 - s - at / 2;
    const rails = [];
    const add = (r, la, lb, jkey, name) => { rails.push(r); join(r, la, lb, jkey, name); return r; };
    const oT = add(rail('oskrz-dl', 'Oskrzynia długa', 'x', yA, zBack), legAt(x0, z0), legAt(x1 - a, z0), 'j-oskrz-t', 'Oskrzynia tylna w nogach');
    const oP = add(rail('oskrz-dl', 'Oskrzynia długa', 'x', yA, zFront), legAt(x0, z1 - a), legAt(x1 - a, z1 - a), 'j-oskrz-p', 'Oskrzynia przednia w nogach');
    const oL = add(rail('oskrz-kr', 'Oskrzynia krótka', 'z', yA, null, xLeft), legAt(x0, z0), legAt(x0, z1 - a), 'j-oskrz-l', 'Oskrzynia lewa w nogach');
    const oR = add(rail('oskrz-kr', 'Oskrzynia krótka', 'z', yA, null, xRight), legAt(x1 - a, z0), legAt(x1 - a, z1 - a), 'j-oskrz-r', 'Oskrzynia prawa w nogach');
    const pT = add(rail('podn-dl', 'Podnóżek długi', 'x', yS, zBack), legAt(x0, z0), legAt(x1 - a, z0), 'j-podn-t', 'Podnóżek tylny w nogach');
    const pP = add(rail('podn-dl', 'Podnóżek długi', 'x', yS, zFront), legAt(x0, z1 - a), legAt(x1 - a, z1 - a), 'j-podn-p', 'Podnóżek przedni w nogach');
    const pL = add(rail('podn-kr', 'Podnóżek krótki', 'z', yS + ah + 30, null, xLeft), legAt(x0, z0), legAt(x0, z1 - a), 'j-podn-l', 'Podnóżek lewy w nogach');
    const pR = add(rail('podn-kr', 'Podnóżek krótki', 'z', yS + ah + 30, null, xRight), legAt(x1 - a, z0), legAt(x1 - a, z1 - a), 'j-podn-r', 'Podnóżek prawy w nogach');
    B.hwAdd('klej-d3', 1, 'czopy i blat');
    /* kołkowanie czopów (opcjonalnie) – otwory Ø8 przez nogę i czop, przesunięte 1 mm (przeciąganie) – tylko opis */
    /* półka */
    let shelf = null;
    if (P.polka) {
      const ys = yS + ah;
      shelf = MD.boxPart(B, { key: 'polka', name: 'Półka OSB 18', sect: 'osb18', mat: 'plyta', mod: mR, box: { x: [x0 + a, x1 - a], y: [ys, ys + 18], z: [zBack - at / 2, zFront + at / 2] }, Lax: '+x', Wax: '+z', grainLock: false });
      B.joint({ key: 'j-polka', type: 'wkrety', name: 'Półka na podnóżkach', a: shelf, b: [pT, pP], hw: [['wkret-4x40', 8]], desc: 'Półka położona na podnóżkach długich, 4 wkręty 4×40 na stronę.' });
    }
    /* blat */
    const top = [];
    if (P.blat === 'skl') {
      const nx = Math.ceil(L / 2480), ny = Math.ceil(D / 1240);
      [0, 1].forEach(layer => {
        U.range(nx).forEach(i => U.range(ny).forEach(j => {
          const xa = i * L / nx, xb = (i + 1) * L / nx, za = j * D / ny, zb = (j + 1) * D / ny;
          top.push(MD.boxPart(B, { key: 'blat-w' + (layer + 1) + '-' + Math.round(xb - xa) + 'x' + Math.round(zb - za), name: 'Blat – warstwa ' + (layer + 1), sect: 'skl18', mat: 'plyta', mod: mB, box: { x: [xa, xb], y: [Hn + layer * 18, Hn + (layer + 1) * 18], z: [za, zb] }, Lax: '+x', Wax: '+z', grainLock: true }));
        }));
      });
      if (nx > 1 || ny > 1) B.notes.push('Blat dzielony – styki warstw przesuń względem siebie (klej + wkręty od spodu).');
      B.joint({ key: 'j-blat-kl', type: 'klej', name: 'Klejenie warstw blatu', a: top, b: top, hw: [['wkret-3.5x16', 0]], desc: 'Warstwy na klej D3, dociśnięte wkrętami 4×30 od spodu co 250 mm (wkręty krótsze niż 36 mm).' });
      B.hwAdd('wkret-4x40', Math.ceil(L / 250) * Math.ceil(D / 250), 'docisk warstw blatu');
    } else {
      const n = Math.ceil(D / 145), last = D - (n - 1) * 145;
      U.range(n).forEach(i => {
        const w = i < n - 1 ? 145 : last;
        const p = MD.boxPart(B, { key: i < n - 1 ? 'blat-deska' : 'blat-deska-w', name: i < n - 1 ? 'Deska blatu' : 'Deska blatu (zwężona)', sect: 'k45x145', mod: mB, box: { x: [0, L], y: [Hn, Hn + 45], z: [i * 145, i * 145 + w] }, Lax: '+x', Wax: '+z' });
        if (w < 145) B.op(p, { t: 'rip', from: 145, to: w, why: 'zwęź do ' + U.fmt(w) + ' mm' });
        top.push(p);
      });
      B.joint({ key: 'j-blat-kl', type: 'klej', name: 'Klejenie desek blatu', a: top, b: top, desc: 'Deski klejone krawędziami (D3), słoje naprzemiennie, ściski co 300 mm. Po wyschnięciu wyrównaj strugiem / szlifierką.' });
    }
    const nK = 2 * Math.ceil((L - 2 * ov) / 500) + 2 * Math.ceil((D - 2 * ov) / 500);
    B.joint({ key: 'j-blat', type: 'okucia', name: 'Blat na ramie (zabieraki / kątowniki z fasolką)', a: top, b: rails, hw: [['katownik-90', nK], ['wkret-4x40', nK * 4]],
      desc: P.blat === 'deski' ? 'Kątowniki z podłużnym otworem (fasolka) w poprzek słojów – blat z litego drewna pracuje do kilku mm na szerokości.' : 'Kątowniki 90 co ok. 500 mm, wkręty 4×40 (nie dłuższe niż grubość blatu + 15 mm).' });

    /* kroki */
    B.step({ key: 'k-proba', title: 'Próba na sucho jednego złącza (KONTROLA WARSZTATOWA)', mod: mR, stage: 'warsztat', add: [legAt(x0, z0), oL], tools: ['dluto', 'pila-r', 'suwmiarka'],
      text: ['Najpierw wytnij jedno gniazdo w nodze i jeden czop. Zmierz rzeczywistą grubość kantówki – nominalne 45 mm bywa 44 mm.', 'Czop powinien wchodzić z oporem dłoni, bez młotka i bez luzu na boki.'], check: 'Pasowanie czopa w gnieździe: ciasno, bez szczelin na odsadzeniu. Dopiero potem tnij resztę.' });
    B.step({ key: 'k-bok-l', title: 'Sklej lewy bok ramy', mod: mR, stage: 'warsztat', add: [legAt(x0, z1 - a), pL],
      text: ['Klej na ścianki gniazd i czopów. Złóż nogi lewe z oskrzynią krótką i podnóżkiem krótkim.', 'Ściśnij, wyrównaj w kątowniku, zmyj nadmiar kleju.'], check: 'Przekątne boku równe (±1 mm).' });
    B.step({ key: 'k-bok-r', title: 'Sklej prawy bok ramy', mod: mR, stage: 'warsztat', add: [legAt(x1 - a, z0), legAt(x1 - a, z1 - a), oR, pR],
      text: ['Tak samo jak lewy bok: nogi prawe, oskrzynia i podnóżek krótki.'], check: 'Przekątne boku równe (±1 mm).' });
    B.step({ key: 'k-rama', title: 'Połącz boki oskrzyniami i podnóżkami długimi', mod: mR, stage: 'warsztat', add: [oT, oP, pT, pP],
      text: ['Ułóż jeden bok na podłodze, wklej oskrzynie i podnóżki długie, nałóż drugi bok.', 'Ściski wzdłuż, sprawdź przekątne ramy z góry.'], check: `Przekątne ramy ${U.fmt(Math.hypot(L - 2 * ov, D - 2 * ov))} mm (różnica ≤ 2 mm), rama nie kiwa się na płaskiej podłodze.` });
    if (shelf) B.step({ key: 'k-polka', title: 'Półka', mod: mR, stage: 'warsztat', add: [shelf], hw: [['wkret-4x40', 8]], text: ['Połóż płytę na podnóżkach długich i przykręć.'], check: 'Półka nie ugina się przy nacisku dłonią.' });
    B.step({ key: 'k-blat', title: P.blat === 'skl' ? 'Sklej blat i przykręć do ramy' : 'Sklej blat z desek i przykręć do ramy', mod: mB, stage: 'warsztat', add: top, hw: [['katownik-90', nK], ['wkret-4x40', nK * 4]],
      text: [P.blat === 'skl' ? 'Druga warstwa sklejki na klej, dociśnięta wkrętami od spodu.' : 'Deski klejone krawędziami, po wyschnięciu wyrównane.', `Połóż blat na ramie z równym wysięgiem ${U.fmt(ov)} mm, przykręć kątownikami od spodu.`], check: 'Blat płaski – łata 1 m na przekątnych, prześwit ≤ 1 mm.' });

    B.dim({ kind: 'overall', axis: 'x', a: 0, b: L, label: 'L' }); B.dim({ kind: 'overall', axis: 'y', a: 0, b: P.H, label: 'H' }); B.dim({ kind: 'overall', axis: 'z', a: 0, b: D, label: 'D' });
    B.dim({ kind: 'assembly', axis: 'x', chain: [x0, x0 + a, x1 - a, x1], label: 'nogi' });
    B.dim({ kind: 'assembly', axis: 'y', chain: [0, yS, yS + ah, yA, Hn, P.H], label: 'wysokości' });
    B.sections.push({ axis: 'x', at: x0 + a / 2, name: 'A–A (przez nogi i gniazda)' });
    B.meta = { overall: [L, P.H, D], summary: `Stół warsztatowy ${U.fmt(L)} × ${U.fmt(D)} mm, wysokość ${U.fmt(P.H)} mm, nogi ${a}×${a}, czop ${U.fmt(tl)}×${U.fmt(tt)}`, legs, a };
  };

  const checks = (P, B) => {
    if (P.czop > P.czopMax + 0.01) B.issue('error', 'Czopy w nodze', `Czop ${U.fmt(P.czop)} mm jest dłuższy niż ${U.fmt(P.czopMax)} mm – czopy oskrzyni długiej i krótkiej spotkają się w nodze.`, 'Złącze nie da się złożyć.', `Skróć czop do ${U.fmt(Math.floor(P.czopMax))} mm, zetnij końce czopów pod 45° albo zmień nogę na 95×95.`);
    if (P.czopT < 45 / 4) B.issue('warn', 'Czopy', `Czop ${U.fmt(P.czopT)} mm jest cieńszy niż 1/4 grubości oskrzyni.`, 'Słaby czop łatwo się ukręca.', 'Zwiększ grubość czopa do ok. 15 mm.');
    const legA = B.meta.legs[0];
    legA.ops.filter(o => o.t === 'mortise').forEach(o => { if (o.wall < 8) B.issue('error', 'Gniazda w nodze', `Ścianka gniazda tylko ${U.fmt(o.wall)} mm.`, 'Noga pęknie przy klejeniu lub obciążeniu.', 'Zmień cofnięcie oskrzyni lub grubość czopa.'); });
    if (P.ov > 200) B.issue('warn', 'Wysięg blatu', `Wysięg ${U.fmt(P.ov)} mm – stół może się przechylić przy pracy na krawędzi.`, '', 'Zmniejsz wysięg lub obciąż półkę.');
  };

  AS.models.stol = { id: 'stol', name: 'Stół warsztatowy (czop i gniazdo)', cat: ['warsztat', 'stoly'], status: 'sprawdzony geometrycznie', params, build, checks,
    questions: P => [{ id: 'wzrost', required: false, q: `Wysokość robocza ${U.fmt(P.H)} mm – czy to wysokość Twojego nadgarstka przy opuszczonej ręce?`, why: 'Za niski stół męczy plecy, za wysoki utrudnia strugowanie.', options: [{ v: 'tak', label: 'Tak, zgadza się' }, { v: 'zmienie', label: 'Zmierzę i poprawię w tabeli' }] }],
    keywords: ['stół warsztat', 'stol warsztat', 'stół roboczy', 'warsztatow', 'stanowisk'], triple: ['L', 'D', 'H'], parse: { L: ['długo', 'dlugo'], D: ['głębok', 'glebok', 'szerok'], H: ['wysok'] } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
