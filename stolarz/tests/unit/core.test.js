/* Testy odbiorcze rdzenia (MASTERPROMPT 2.0, s. 19). Uruchom: node --test tests/unit */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const root = path.join(__dirname, '..', '..', 'js');
['core/util.js', 'core/params.js', 'core/catalog.js', 'core/model.js', 'core/cutting.js', 'core/costs.js', 'core/project.js', 'core/analyze.js']
  .concat(fs.readdirSync(path.join(root, 'models')).sort().map(f => 'models/' + f))
  .forEach(f => { if (fs.existsSync(path.join(root, f))) require(path.join(root, f)); });
const AS = globalThis.AS;
const U = AS.util, PJ = AS.project;

const fam = (r, key) => r.fin.families.find(f => f.key === key);

test('Regał 1200×400×1800, t=18, 3 półki; W, D, t zablokowane; H → 2000', () => {
  const p = PJ.create('regal');
  ['W', 'D', 't'].forEach(id => assert.equal(PJ.apply(p, { lock: { id, on: true } }).ok, true));
  let r = PJ.rebuild(p);
  assert.equal(fam(r, 'bok-L').L, 1800);
  assert.equal(fam(r, 'polka').L, 1164);
  assert.equal(r.P.Hc, 427.5);
  const res = PJ.apply(p, { set: { id: 'H', value: 2000 } });
  assert.equal(res.ok, true);
  r = PJ.rebuild(p);
  assert.equal(fam(r, 'bok-L').L, 2000);
  assert.equal(fam(r, 'bok-P').L, 2000);
  assert.equal(fam(r, 'polka').L, 1164);
  assert.equal(fam(r, 'polka').qty, 3);
  assert.equal(r.P.Hc, 477.5);
  assert.deepEqual([p.params.v.W, p.params.v.D, p.params.v.t], [1200, 400, 18], 'zablokowane wartości bez zmian');
  const ys = r.B.parts.filter(q => q.key === 'polka').map(q => q.o[1]).sort((a, b) => a - b);
  assert.ok(U.near(ys[0], 18 + 477.5), 'spód 1. półki = t + światło');
  assert.ok(U.near(ys[1] - (ys[0] + 18), 477.5), 'światło w modelu = 477,5');
  assert.equal(r.fin.consistency.length, 0);
  assert.equal(r.fin.collisions.length, 0, 'brak kolizji');
  assert.ok(res.diff.some(d => d.id === 'Hc' && d.from === 427.5 && d.to === 477.5), 'podświetlenie przed → po');
});

test('Konflikt: półka zablokowana na 1180 przy W = 1200 i t = 18 (oba zablokowane)', () => {
  const p = PJ.create('regal');
  PJ.apply(p, { lock: { id: 'W', on: true } }); PJ.apply(p, { lock: { id: 't', on: true } });
  const before = JSON.stringify(p.params);
  const res = PJ.apply(p, { set: { id: 'Lp', value: 1180, asConstraint: true } });
  assert.equal(res.ok, false); assert.equal(res.rejected, true);
  assert.equal(res.conflicts.length, 1);
  assert.equal(Math.abs(res.conflicts[0].diff), 16);
  assert.match(res.conflicts[0].msg, /16 mm/);
  assert.ok(res.conflicts[0].options.some(o => o.id === 'W'), 'propozycja odblokowania W');
  assert.equal(JSON.stringify(p.params), before, 'zachowany ostatni poprawny stan');
  PJ.apply(p, { lock: { id: 'W', on: false } });
  const ok = PJ.apply(p, { set: { id: 'Lp', value: 1180, asConstraint: true } });
  assert.equal(ok.ok, true); assert.equal(p.params.v.W, 1216); assert.equal(p.params.src.W, 'fit');
});

test('Edycja wartości pochodnej wymaga wyboru wartości sterującej', () => {
  const p = PJ.create('regal');
  const res = PJ.apply(p, { set: { id: 'Lp', value: 1000 } });
  assert.equal(res.needsChoice, true);
  assert.ok(res.options.find(o => o.driver === 'W' && o.to === 1036));
  assert.equal(PJ.apply(p, { set: { id: 'Lp', value: 1000, via: 'W' } }).ok, true);
  assert.equal(p.params.v.W, 1036);
});

test('Undo / redo', () => {
  const p = PJ.create('regal');
  PJ.apply(p, { set: { id: 'H', value: 2000 } }); PJ.apply(p, { set: { id: 'n', value: 4 } });
  assert.equal(p.params.v.n, 4); PJ.undo(p); assert.equal(p.params.v.n, 3); PJ.undo(p); assert.equal(p.params.v.H, 1800);
  PJ.redo(p); assert.equal(p.params.v.H, 2000);
});

test('Zmiana liczby półek zmienia liczbę części, ID rodzin stabilne, wycofane ID nie wracają do innych części', () => {
  const p = PJ.create('regal');
  let r = PJ.rebuild(p); const idPolka = fam(r, 'polka').id, idBok = fam(r, 'bok-L').id;
  PJ.apply(p, { set: { id: 'n', value: 5 } }); r = PJ.rebuild(p);
  assert.equal(fam(r, 'polka').qty, 5); assert.equal(fam(r, 'polka').id, idPolka); assert.equal(fam(r, 'bok-L').id, idBok);
  const idPlecy = fam(r, 'plecy').id;
  PJ.apply(p, { set: { id: 'plecy', value: 'brak' } }); r = PJ.rebuild(p);
  assert.ok(!fam(r, 'plecy')); assert.ok(p.ids.retired.includes(idPlecy));
  PJ.apply(p, { set: { id: 'c', value: 80 } }); r = PJ.rebuild(p);
  assert.ok(r.fin.families.every(f => f.id !== idPlecy), 'nowe części dostają nowe ID');
});

test('Rozkrój 1D: 2 × 1200 z 3000, rzaz 4, bez naddatku i docięcia', () => {
  const r = AS.cutting.linear([{ id: 'P11-01', len: 1200 }, { id: 'P11-02', len: 1200 }], [{ stockId: 'S01', len: 3000 }], { kerf: 4, trim: 0, allow: 0 });
  assert.equal(r.bars.length, 1);
  assert.equal(r.bars[0].pieces.length, 2);
  assert.equal(r.bars[0].kerfTotal, 8);
  assert.equal(r.bars[0].rest, 592);
  assert.equal(r.unplaced.length, 0);
});

test('Rozkrój 1D: element dłuższy niż surowiec nie jest „wycinany”', () => {
  const r = AS.cutting.linear([{ id: 'X', len: 6600 }], [{ stockId: 'S08', len: 6000 }], { kerf: 4 });
  assert.equal(r.bars.length, 0); assert.equal(r.unplaced.length, 1);
});

test('Rozkrój 2D: części mieszczą się na arkuszach, żadna poza obrysem', () => {
  const p = PJ.create('regal'); const r = PJ.rebuild(p);
  r.plan.sheets.forEach(s => s.sheets.forEach(sh => sh.rects.forEach(q => {
    assert.ok(q.x >= sh.trim - 1e-6 && q.y >= sh.trim - 1e-6 && q.x + q.w <= sh.L - sh.trim + 1e-6 && q.y + q.h <= sh.W - sh.trim + 1e-6, q.id);
  })));
  const placed = U.sum(r.plan.sheets, s => U.sum(s.sheets, sh => sh.rects.length));
  assert.equal(placed, r.B.parts.filter(q => AS.catalog.bySect(p.stock, q.sect)[0].kind === 'sheet').length);
});

test('Koszty: 5 × 24; 2 × 18,50; 2 × 35; ręcznie 80 = 307 zł; brak ceny ≠ 0', () => {
  const lines = [
    { name: 'Kantówka 3 m', unit: 'szt', qty: 5, price: 24, mode: 'auto' },
    { name: 'Wkręty', unit: 'op.', qty: 2, price: 18.5, mode: 'auto' },
    { name: 'Impregnat', unit: 'l', qty: 2, price: 35, mode: 'auto' },
    { name: 'Transport', mode: 'manual', value: 80 },
  ];
  assert.equal(AS.costs.totals(lines).total, 307);
  const t2 = AS.costs.totals(lines.concat([{ name: 'Farba', qty: 1, price: null, mode: 'auto' }]));
  assert.equal(t2.total, 307); assert.equal(t2.missing, 1); assert.equal(t2.complete, false);
  assert.equal(U.zl(null), 'nie wyceniono');
});

test('Koszty: ręczna wartość i ceny trwają po zmianie projektu', () => {
  const p = PJ.create('regal');
  let r = PJ.rebuild(p);
  const hdf = r.costLines.find(l => /HDF/.test(l.name));
  AS.costs.setPrice(p, hdf.src, 60);
  const rowId = AS.costs.addManual(p, { name: 'Transport', value: 80 });
  const kon = r.costLines.find(l => /Konfirmat/.test(l.name));
  AS.costs.setMode(p, kon.src, 'manual', 25);
  PJ.apply(p, { set: { id: 'H', value: 2100 } }); r = PJ.rebuild(p);
  assert.equal(r.costLines.find(l => l.src === hdf.src).price, 60);
  assert.equal(r.costLines.find(l => l.src === rowId).value, 80);
  assert.equal(r.costLines.find(l => l.src === kon.src).val, 25);
});

test('Wszystkie modele: budują się domyślnie bez kolizji i błędów spójności', () => {
  Object.keys(AS.models).filter(k => !k.startsWith('test')).forEach(k => {
    const p = PJ.create(k);
    const r = PJ.rebuild(p);
    assert.ok(r.B.parts.length > 0, k + ': brak części');
    assert.equal(r.fin.consistency.length, 0, k + ': ' + r.fin.consistency.join('; '));
    assert.equal(r.fin.collisions.length, 0, k + ': kolizje ' + r.fin.collisions.map(c => c.a.name + '×' + c.b.name + ' ' + c.pen.toFixed(1)).join('; '));
  });
});

test('Łata 6600 przy dostępnych 6000: błąd, po zatwierdzeniu podział spójny w BOM, rozkroju i montażu', () => {
  AS.models.test6600 = {
    id: 'test6600', name: 'test', params: [{ id: 'L', label: 'Długość łaty', unit: 'mm', def: 6600, min: 1000, max: 9000 }],
    build: (P, B) => {
      const m = B.mod('dach', 'Dach');
      const sup = []; for (let x = 0; x <= P.L; x += 600) sup.push(Math.min(x + 22.5, P.L - 22.5));
      const lata = AS.model.boxPart(B, { key: 'lata', name: 'Łata', sect: 'l38x50', mod: m, box: { x: [0, P.L], y: [0, 38], z: [0, 50] }, Lax: '+x', Wax: '+z', split: { supports: sup, name: 'styk na krokwi', hw: [['wkret-5x70', 4]] } });
      B.step({ key: 'k1', title: 'Łata', add: [lata] });
    },
  };
  const p = PJ.create('test6600');
  let r = PJ.rebuild(p);
  const err = r.B.issues.find(i => i.decision);
  assert.ok(err, 'błąd z propozycją decyzji');
  assert.equal(r.status, 'SZKIC');
  assert.equal(r.plan.lin[0].bars.length, 0, 'nie ma cięcia 6600 z 6000');
  assert.equal(PJ.apply(p, { decision: { key: err.decision.key, value: 'tak' } }).ok, true);
  r = PJ.rebuild(p);
  assert.ok(!r.B.issues.some(i => i.level === 'error'), r.B.issues.map(i => i.msg).join('|'));
  const segs = r.B.parts.filter(q => q.splitFrom === 'lata');
  assert.equal(segs.length, 2);
  assert.ok(U.near(U.sum(segs, s => s.L), 6600));
  assert.ok(segs.every(s => s.L <= 6000));
  assert.equal(new Set(segs.map(s => s.fam)).size, 2, 'różne długości = osobne ID');
  assert.equal(U.sum(r.plan.lin[0].bars, b => b.pieces.length), 2, 'rozkrój zawiera oba odcinki');
  assert.equal(r.B.steps[0].add.length, 2, 'montaż zawiera oba odcinki');
  assert.ok(r.B.joints.some(j => j.type === 'styk'));
  assert.ok(r.fin.hardware.some(h => h.key === 'wkret-5x70'));
  delete AS.models.test6600;
});

test('Zapis i odczyt JSON z wersją schematu', () => {
  const p = PJ.create('regal'); PJ.apply(p, { set: { id: 'H', value: 1950 } }); p.desc = 'Regał do garażu';
  const q = PJ.load(PJ.serialize(p));
  assert.equal(q.params.v.H, 1950); assert.equal(q.desc, 'Regał do garażu'); assert.equal(q.schema, 2);
  assert.throws(() => PJ.load('{"schema":1}'));
});

test('Status i zatwierdzenie rewizji; zmiana unieważnia karty zmienionych części', () => {
  const p = PJ.create('regal');
  let r = PJ.rebuild(p);
  assert.equal(r.status, 'DO WERYFIKACJI');
  r.verify.forEach(v => { p.verifyDone[v.key] = { note: 'ok' }; });
  r = PJ.rebuild(p); assert.equal(r.status, 'GEOMETRIA SPRAWDZONA');
  assert.equal(PJ.approve(p, r).ok, true);
  r = PJ.rebuild(p); assert.equal(r.status, 'GOTOWE DO WARSZTATU'); assert.equal(r.approved.rev, 'R01');
  PJ.apply(p, { set: { id: 'H', value: 1900 } }); r = PJ.rebuild(p);
  assert.equal(r.status, 'GEOMETRIA SPRAWDZONA');
  assert.ok(r.stale.changed.includes(fam(r, 'bok-L').id));
  assert.ok(!r.stale.changed.includes(fam(r, 'polka').id), 'półka bez zmian – karta aktualna');
});
