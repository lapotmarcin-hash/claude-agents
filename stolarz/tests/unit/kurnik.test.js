/* Projekt kontrolny 2 (MASTERPROMPT 2.0, s. 19): kurnik z wybiegiem.
   Uruchom: node --test tests/unit/*.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const root = path.join(__dirname, '..', '..', 'js');
['core/util.js', 'core/params.js', 'core/catalog.js', 'core/model.js', 'core/cutting.js', 'core/costs.js', 'core/project.js', 'core/analyze.js']
  .concat(fs.readdirSync(path.join(root, 'models')).sort().map(f => 'models/' + f))
  .forEach(f => require(path.join(root, f)));
const AS = globalThis.AS;
const PJ = AS.project, AN = AS.analyze;

const OPIS = 'Kurnik w Karczewie 05-480: wybieg 4 m, część nocna 2x3 m, wysokość w szczycie 2,3 m, 10-15 kur, gniazda, dach bez skraplania na zwierzęta.';
const fromDesc = () => {
  const p = PJ.create('budynek', { name: 'Kurnik' });
  const a = AN.fromText(p, OPIS);
  const bulk = a.proposals.filter(x => !x.err).map(x => ({ id: x.id, value: x.value, lock: !!x.lock, src: 'opis' }));
  assert.equal(PJ.apply(p, { bulk }).ok, true);
  return { p, a };
};

test('Opis kurnika: rozpoznany typ, wymiary, 2,3 m jako zablokowana wysokość, lokalizacja do weryfikacji', () => {
  const { p, a } = fromDesc();
  assert.equal(a.modelId, 'budynek');
  const by = Object.fromEntries(a.proposals.map(x => [x.id, x]));
  assert.equal(by.Lr.value, 4000);
  assert.equal(by.Lh.value, 2000);
  assert.equal(by.B.value, 3000);
  assert.equal(by.Hk.value, 2300);
  assert.equal(by.Hk.lock, true);
  assert.equal(by.kury.value, 15);
  assert.match(by.miejsce.value, /05-480/);
  const r = PJ.rebuild(p);
  assert.ok(Math.abs(r.P.Hk - 2300) < 0.5, 'wysokość w kalenicy dotrzymana');
  assert.ok(r.P.kat > 20 && r.P.kat < 25, 'kąt dopasowany przez silnik, nie zgadnięty');
  assert.notEqual(r.P.Hk, 2254);
  assert.ok(r.verify.some(v => v.key === 'snieg' && /05-480/.test(v.text)), 'śnieg do weryfikacji dla lokalizacji');
});

test('Kurnik: bez odpowiedzi na pytania obowiązkowe projekt zostaje SZKICEM; nie przyjmuje 6000×3000 automatycznie', () => {
  const { p } = fromDesc();
  let r = PJ.rebuild(p);
  assert.equal(r.status, 'SZKIC');
  const req = r.openQ.filter(q => q.required).map(q => q.id);
  assert.deepEqual(req, ['uklad', 'wysokosc', 'wymiary']);
  const uk = r.questions.find(q => q.id === 'uklad');
  assert.equal(uk.options.length, 2, 'dwie możliwe wspólne krawędzie, wybór użytkownika');
  assert.equal(PJ.apply(p, { answer: { qid: 'uklad', opt: 'B' } }).ok, true);
  r = PJ.rebuild(p);
  assert.equal(r.P.Lh, 3000);
  assert.equal(r.P.B, 2000);
});

test('Kurnik: łata 6600 przy surowcu 6000 → błąd; po zgodzie podział na krokwiach, spójny w BOM, rozkroju i montażu', () => {
  const { p } = fromDesc();
  ['uklad', 'wysokosc', 'wymiary'].forEach((qid, i) => PJ.apply(p, { answer: { qid, opt: ['A', 'pokrycie', 'szkielet'][i] } }));
  let r = PJ.rebuild(p);
  const errL = r.B.issues.find(i => i.level === 'error' && i.decision && i.decision.key === 'split:lata');
  assert.ok(errL, 'błąd długości łaty z propozycją podziału');
  assert.match(errL.msg, /6600/);
  assert.ok(!r.plan.lin.flatMap(x => x.bars).some(b => b.pieces.some(x => x.len > b.len)), 'nic nie jest „wycięte” z za krótkiego surowca');
  PJ.apply(p, { decision: { key: 'split:lata', value: 'tak' } });
  PJ.apply(p, { decision: { key: 'split:kalenica', value: 'tak' } });
  r = PJ.rebuild(p);
  assert.equal(r.B.issues.filter(i => i.level === 'error').length, 0);
  const segs = r.B.parts.filter(x => x.splitFrom === 'lata');
  assert.ok(segs.length >= 20);
  segs.forEach(sg => assert.ok(sg.L <= 6000 - 10));
  const rafterX = new Set(r.B.parts.filter(x => x.key === 'krokiew').map(x => Math.round(x.o[0] * 10) / 10));
  const centres = [...rafterX].map(x => x - 22.5);
  /* każdy styk łat leży na osi krokwi */
  r.B.joints.filter(j => j.type === 'styk' && /lata/.test(j.key)).forEach(j => {
    const a = j.a[0] || j.a, xw = a.o[0] + a.L;
    assert.ok(centres.some(c => Math.abs(c - xw) < 0.6), 'styk ' + xw + ' na krokwi');
  });
  segs.forEach(sg => assert.equal(sg.steps.length, 1));
  const linL = r.plan.lin.flatMap(x => x.bars).filter(b => b.stockId === 'S08');
  assert.ok(linL.length > 0 && linL.every(b => b.len <= 6000));
  assert.equal(r.status, 'DO WERYFIKACJI', 'dane konstrukcyjne (śnieg, wiatr, grunt) wymagają weryfikacji');
});

test('Kurnik: zablokowana wysokość 2300 – zmiana kąta dopasowuje ścianę; zablokowana też ściana → konflikt z różnicą', () => {
  const { p } = fromDesc();
  let res = PJ.apply(p, { set: { id: 'kat', value: 30 } });
  assert.equal(res.ok, true);
  let r = PJ.rebuild(p);
  assert.ok(Math.abs(r.P.Hk - 2300) < 0.5);
  assert.ok(r.P.Hw < 1500, 'ściana obniżona, żeby kalenica została 2300');
  PJ.apply(p, { lock: { id: 'Hw', on: true } });
  res = PJ.apply(p, { set: { id: 'kat', value: 35 } });
  assert.equal(res.ok, false);
  assert.equal(res.rejected, true);
  assert.ok(res.conflicts[0].msg.includes('Różnica'));
  assert.ok(res.conflicts[0].options.some(o => o.act === 'unlock'));
  r = PJ.rebuild(p);
  assert.equal(r.P.kat, 30, 'ostatni poprawny stan zachowany');
});

test('Kurnik: części skośne mają kąty geometryczne i krokwie mają siodło ≤ h/3; wszystkie warianty bez kolizji', () => {
  const p = PJ.create('budynek');
  let r = PJ.rebuild(p);
  const kr = r.B.parts.find(x => x.key === 'krokiew');
  const notch = kr.ops.find(o => o.t === 'notch');
  assert.ok(notch && notch.depthPerp <= 145 / 3);
  assert.ok(kr.ops.filter(o => o.t === 'angle').every(o => Math.abs(o.geo - 25) < 1e-9));
  assert.ok(r.B.parts.some(x => /Słupek ściany szczytowej/.test(x.name) && x.ops.some(o => o.t === 'angle')));
  for (const v of [{}, { typ: 'szopa', Lr: 0 }, { pokr: 'gont' }, { pokr: 'bitum', fund: 'plyty' }, { wymRef: 'okladzina' }, { wymRef: 'wew', krokiew: 'k45x195' }, { Lh: 3000, B: 2000, drzwiH: 1200, furtkaH: 1300 }]) {
    const q = PJ.create('budynek', { values: v });
    r = PJ.rebuild(q);
    assert.equal(r.fin.collisions.length, 0, 'kolizje: ' + JSON.stringify(v) + ' ' + r.fin.collisions.slice(0, 3).map(c => c.a.name + '×' + c.b.name).join(', '));
    assert.equal(r.fin.consistency.length, 0, JSON.stringify(v) + ' ' + r.fin.consistency.join('; '));
  }
});

test('Kurnik: drzwi za wysokie dla ściany szczytowej → błąd z przyczyną i poprawką, nie cicha korekta', () => {
  const p = PJ.create('budynek', { values: { kat: 12, Hw: 1200 } });
  const r = PJ.rebuild(p);
  const e = r.B.issues.find(i => i.where === 'Drzwi domku');
  assert.ok(e && e.level === 'error' && e.why && e.fix);
  assert.equal(r.status, 'SZKIC');
});
