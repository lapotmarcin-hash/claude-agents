/* Testy pozostałych modeli: stół warsztatowy (czop i gniazdo), donica, projekt własny. */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const root = path.join(__dirname, '..', '..', 'js');
['core/util.js', 'core/params.js', 'core/catalog.js', 'core/model.js', 'core/cutting.js', 'core/costs.js', 'core/project.js', 'core/analyze.js']
  .concat(fs.readdirSync(path.join(root, 'models')).sort().map(f => 'models/' + f))
  .forEach(f => require(path.join(root, f)));
const PJ = globalThis.AS.project;

test('Stół: gniazdo = czop + luz, głębokość = czop + rezerwa; nogi po przekątnej identyczne, sąsiednie lustrzane', () => {
  const r = PJ.rebuild(PJ.create('stol'));
  const legs = r.fin.families.filter(f => /^noga/.test(f.key));
  assert.equal(legs.length, 2);
  assert.deepEqual(legs.map(f => f.qty), [2, 2]);
  assert.notEqual(legs[0].hand, legs[1].hand);
  const m = legs[0].p0.ops.find(o => o.t === 'mortise');
  assert.equal(m.depth, 30 + 2);
  assert.equal(m.v1 - m.v0, 15 + 1);
  assert.ok(m.wall >= 8);
  const rail = r.fin.families.find(f => f.key === 'oskrz-dl');
  assert.equal(rail.p0.ops.filter(o => o.t === 'tenon').length, 2);
  assert.equal(r.fin.collisions.length, 0);
});

test('Stół: za długi czop → kolizja czopów w nodze wykryta i błąd z poprawką', () => {
  const r = PJ.rebuild(PJ.create('stol', { values: { czop: 40 } }));
  assert.ok(r.fin.collisions.length > 0);
  const e = r.B.issues.find(i => i.where === 'Czopy w nodze');
  assert.ok(e && e.level === 'error' && /45°|95×95/.test(e.fix));
  assert.equal(r.status, 'SZKIC');
});

test('Donica: wysokość zablokowana na wartość niepodzielną przez deskę → odrzucenie, stan zachowany', () => {
  const p = PJ.create('donica');
  PJ.apply(p, { lock: { id: 'nozki', on: true } });
  const res = PJ.apply(p, { set: { id: 'H', value: 500, via: 'n' } });
  assert.equal(res.ok, false);
  assert.equal(PJ.rebuild(p).P.H, 465);
  assert.equal(PJ.apply(p, { set: { id: 'H', value: 610, via: 'n' } }).ok, true);
  assert.equal(PJ.rebuild(p).P.n, 4);
});

test('Donica: słupki narożne jedną rodziną, otwory w słupku i nawiert w desce z tej samej geometrii', () => {
  const r = PJ.rebuild(PJ.create('donica'));
  const s = r.fin.families.filter(f => f.key === 'slupek');
  assert.equal(s.length, 1); assert.equal(s[0].qty, 4);
  const d = r.fin.families.find(f => f.key === 'deska-dl');
  assert.equal(d.qty, 6);
  assert.ok(d.p0.ops.every(o => o.t === 'hole' && o.d === 2.5 && o.depth === 18));
});

test('Projekt własny: lista części → BOM, rozkrój, kroki; geometria złożenia jawnie do weryfikacji; undo', () => {
  const p = PJ.create('wlasny');
  const res = PJ.apply(p, { custom: { parts: [{ key: 'a', name: 'Krokiew', sect: 'k45x145', L: 2500, qty: 4, angL: 65, angP: 65, step: 1 }, { key: 'b', name: 'Płyta', sect: 'osb18', L: 1200, W: 800, qty: 1, step: 2 }], steps: [{ title: 'Rama' }, { title: 'Poszycie' }] } });
  assert.equal(res.ok, true);
  const r = PJ.rebuild(p);
  assert.deepEqual(r.fin.families.map(f => f.qty), [4, 1]);
  assert.equal(r.B.steps.length, 2);
  assert.ok(r.verify.some(v => v.key === 'geometria'));
  assert.notEqual(r.status, 'GOTOWE DO WARSZTATU');
  const k = r.fin.families[0].p0.ops.filter(o => o.t === 'angle');
  assert.equal(k.length, 2);
  assert.ok(PJ.undo(p));
  assert.equal(PJ.rebuild(p).fin.families.length, 1);
});
