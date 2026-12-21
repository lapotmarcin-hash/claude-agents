/* Testy warstwy dokumentacji (karty, etykiety, bramki, CSV) dla wszystkich modeli. Uruchom: node --test tests/unit/*.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');
const root = path.join(__dirname, '..', '..', 'js');
['core/util.js', 'core/params.js', 'core/catalog.js', 'core/model.js', 'core/cutting.js', 'core/costs.js', 'core/project.js', 'core/analyze.js']
  .concat(fs.readdirSync(path.join(root, 'models')).sort().map(f => 'models/' + f)).concat(['ui/docs.js'])
  .forEach(f => require(path.join(root, f)));
const AS = globalThis.AS; const PJ = AS.project, DOC = AS.docs;

for (const id of ['regal', 'stol', 'donica', 'budynek', 'wlasny']) {
  test(`Dokumentacja ${id}: każda rodzina ma operacje z narzędziem, etykiety dla każdej sztuki, CSV kompletny`, () => {
    const p = PJ.create(id); const r = PJ.rebuild(p);
    const bom = DOC.bom(p, r);
    assert.equal(bom.length, r.fin.families.length);
    assert.equal(bom.reduce((s, b) => s + b.qty, 0), r.B.parts.length, 'suma ilości = liczba części');
    r.fin.families.forEach(f => {
      const ops = DOC.ops(p, f);
      assert.ok(ops.length >= 2, f.id + ' ma cięcie i oznaczenie');
      assert.deepEqual(ops.map(o => o.n), ops.map((o, i) => i + 1), 'numeracja kolejna');
      ops.filter(o => o.t !== 'mark').forEach(o => assert.ok(o.tools.pref.length + o.tools.alt.length > 0, `${f.id} ${o.t}: brak narzędzia`));
      ops.forEach(o => assert.ok(o.check, `${f.id} ${o.t}: brak kontroli`));
    });
    const labels = DOC.labels(p, r);
    assert.equal(labels.length, r.B.parts.length);
    assert.equal(new Set(labels.map(l => l.id)).size, labels.length, 'etykiety mają unikalne ID');
    const csv = DOC.csv(p, r);
    bom.forEach(b => assert.ok(csv.includes(';' + b.id + ';'), 'CSV zawiera ' + b.id));
    assert.ok(csv.startsWith('\ufeff'), 'CSV z BOM UTF-8 (polskie znaki w Excelu)');
    const gates = DOC.gates(p, r);
    assert.ok(gates.length >= 8 && gates.every(gt => typeof gt.ok === 'boolean' && gt.detail));
  });
}

test('Karta krokwi kurnika: skos z nastawą piły i kontrolą długości boków', () => {
  const p = PJ.create('budynek'); const r = PJ.rebuild(p);
  const f = r.fin.families.find(x => /Krokiew/.test(x.name));
  const ops = DOC.ops(p, f);
  const ang = ops.find(o => o.t === 'angle');
  assert.ok(ang && /piły/.test(ang.hint) && /krawędź D = /.test(ang.check));
  assert.ok(ops.some(o => o.t === 'notch' && /1\/3/.test(o.check)));
});

test('Stół: czop i gniazdo jako operacje z wymiarami; połączenie z kontrolą luzu', () => {
  const p = PJ.create('stol'); const r = PJ.rebuild(p);
  const leg = r.fin.families.find(x => /Noga/.test(x.name));
  assert.ok(DOC.ops(p, leg).some(o => o.t === 'mortise' && /gł\. 32/.test(o.what)));
  const js = DOC.joints(r, leg);
  assert.ok(js.length && js.every(j => j.id.startsWith('J') && j.tol));
});
