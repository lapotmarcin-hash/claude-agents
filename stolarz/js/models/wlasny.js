/* Projekt WŁASNY (Inne / własny): konstrukcja spoza szablonów. Użytkownik (albo analiza AI, po akceptacji) podaje listę części:
   nazwa, surowiec, wymiary gotowe, ilość, cięcia kątowe końców, otwory, krok montażu. Silnik liczy BOM, ID, rozkrój, zakupy,
   koszty, karty i kroki – ale NIE sprawdza geometrii złożenia (nie zna położenia części). Mówi to wprost (pozycja do weryfikacji). */
(function (g) {
  'use strict';
  const AS = g.AS; const U = AS.util, MD = AS.model;

  const params = () => [
    { id: 'zapas', label: 'Zapas ilości na błędy (szt. na pozycję)', group: 'uklad', kind: 'int', unit: 'szt', def: 0, min: 0, max: 5, positive: false, help: 'Dodatkowe sztuki tylko do zakupów i rozkroju, nie do montażu.' },
  ];

  /* domyślna, pusta lista – przykładowa pozycja, żeby było widać format */
  const defaults = () => ({ parts: [{ key: 'c1', name: 'Element 1', sect: 'k45x95', L: 1000, qty: 2, angL: 90, angP: 90, step: 1, holes: [] }], steps: [{ title: 'Złożenie', text: 'Opisz, jak łączysz elementy.' }] });

  const build = (P, B) => {
    const cust = (B.project.custom && B.project.custom.parts) ? B.project.custom : defaults();
    const m = B.mod('wlasny', 'Konstrukcja własna', { stage: 'warsztat', prefab: false });
    const byStep = {};
    let yRow = 0, zRow = 0;
    cust.parts.forEach((c, ci) => {
      const d = B.sect(c.sect); // rzuca błąd, gdy surowca nie ma w katalogu
      const sheet = d.kind === 'sheet';
      const T = sheet ? d.T : d.T, W = c.W || d.W || 100;
      const angL = c.angL || 90, angP = c.angP || 90;
      if (!(c.L > 0)) { B.issue('error', c.name || ('pozycja ' + (ci + 1)), 'Brak długości elementu.', 'Nie da się policzyć rozkroju.', 'Wpisz długość gotową w mm.'); return; }
      const outline = (angL !== 90 || angP !== 90) ? MD.endCutOutline(c.L, W, angL, angP) : null;
      for (let i = 0; i < (c.qty || 1); i++) {
        const p = B.part({ key: c.key || ('c' + (ci + 1)), name: c.name || ('Element ' + (ci + 1)), sect: c.sect, mat: sheet ? 'plyta' : 'drewno', mod: m, L: c.L, W, T, o: [0, yRow, zRow], x: [1, 0, 0], y: [0, 0, 1], outline, grainLock: sheet ? !!c.grain : undefined, noCollide: true, custom: true });
        if (angL !== 90) B.op(p, { t: 'angle', end: 'L', ang: angL, geo: 90 - angL, why: c.whyL || 'cięcie kątowe końca L' });
        if (angP !== 90) B.op(p, { t: 'angle', end: 'P', ang: angP, geo: 90 - angP, why: c.whyP || 'cięcie kątowe końca P' });
        (c.holes || []).forEach(h => B.op(p, { t: 'hole', face: h.face || 'A', x: h.x, y: h.y, z: h.face === 'B' || h.face === 'D' ? (h.z ?? T / 2) : (h.face === 'C' ? 0 : T), d: h.d, depth: h.depth || null, why: h.why || 'otwór' }));
        (byStep[c.step || 1] = byStep[c.step || 1] || []).push(p);
        zRow += W + 60;
      }
      zRow += 120;
      if (zRow > 2400) { zRow = 0; yRow += 200; }
      if (c.hw) c.hw.forEach(([k, q]) => B.hwAdd(k, q * (c.qty || 1), c.name));
    });
    const steps = cust.steps && cust.steps.length ? cust.steps : [{ title: 'Złożenie' }];
    Object.keys(byStep).map(Number).sort((a, b) => a - b).forEach(n => {
      const s = steps[n - 1] || { title: 'Krok ' + n };
      B.step({ key: 'w' + n, title: s.title, mod: m, stage: s.stage || 'warsztat', add: byStep[n], text: [s.text || 'Opis kroku do uzupełnienia.'], check: s.check || 'Sprawdź wymiary i kąty przed skręceniem.' });
    });
    B.meta = { overall: null, summary: `Konstrukcja własna: ${cust.parts.length} pozycji`, custom: true, layout: 'części ułożone obok siebie (nie w położeniu złożenia)' };
    B.verifyItem('geometria', 'Geometria złożenia sprawdzona ręcznie (model własny nie zna położenia części – kolizji i pasowania silnik nie sprawdza).', 'Bez szablonu nie ma modelu złożenia.');
    B.notes.push('Model 3D projektu własnego pokazuje części obok siebie (do kart i rozkroju), a nie złożoną konstrukcję.');
  };

  AS.models.wlasny = { id: 'wlasny', name: 'Projekt własny (lista części)', cat: ['inne'], status: 'bez modelu złożenia', params, build, checks: () => {}, questions: () => [], keywords: [], defaults };
})(typeof globalThis !== 'undefined' ? globalThis : window);
