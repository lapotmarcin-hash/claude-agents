/* Testy e2e aplikacji w przeglądarce (MASTERPROMPT 2.0, s. 19). Uruchom: node --test tests/e2e/app.e2e.js
   Wymaga: playwright (Chromium), poppler-utils (pdfinfo, pdftoppm, pdftotext), python3 + fontTools (pokrycie znaków czcionki).
   Serwuje katalog stolarz/ lokalnym serwerem HTTP (czcionki PDF są ładowane fetch()). */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'as2-e2e-'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.ttf': 'font/ttf', '.json': 'application/json', '.css': 'text/css' };
let server, base, browser, page;
const errors = [];

test.before(async () => {
  server = http.createServer((req, res) => {
    const f = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html'));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  await new Promise(r => server.listen(0, r)); base = `http://127.0.0.1:${server.address().port}/index.html`;
  browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto(base); await page.waitForFunction(() => window.AS && AS.app && AS.app.S.r);
});
test.after(async () => { await browser.close(); server.close(); });

const sample = async i => { await page.evaluate(n => { document.querySelectorAll('.modal-bg').forEach(m => m.remove()); const A = AS.app; A.S.p = A.SAMPLES[n].make(); A.S.sel = null; A.S.conflict = null; A.recalc(); A.go('projekt'); }, i); };
const setParam = async (id, v) => { await page.click('#tab-parametry'); await page.fill('#pi-' + id, String(v)); await page.press('#pi-' + id, 'Enter'); await page.waitForTimeout(150); };
const fam = (key) => page.evaluate(k => { const f = AS.app.S.r.fin.families.find(x => x.key === k); return f && { id: f.id, L: f.L, qty: f.qty }; }, key);

test('Opis + 10 zdjęć bez kategorii → propozycja z tabelą parametrów (miniatury, kolejność, usuwanie)', async () => {
  await sample(0);
  const files = [];
  for (let i = 0; i < 10; i++) {
    const f = path.join(OUT, `foto${i + 1}.png`);
    const png = await page.evaluate(n => { const c = document.createElement('canvas'); c.width = 64; c.height = 48; const x = c.getContext('2d'); x.fillStyle = `hsl(${n * 36},60%,50%)`; x.fillRect(0, 0, 64, 48); return c.toDataURL('image/png').split(',')[1]; }, i);
    fs.writeFileSync(f, Buffer.from(png, 'base64')); files.push(f);
  }
  await page.fill('#desc', 'Regał na książki 1200 × 400 × 1800 mm z płyty 18 mm, 3 półki.');
  await page.dispatchEvent('#desc', 'focusout');
  /* prawdziwa ścieżka użytkownika: kliknięcie pola „Dodaj zdjęcia” musi otworzyć okno wyboru plików */
  const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 5000 }), page.click('#drop')]);
  assert.ok(chooser.isMultiple(), 'wybór wielu zdjęć naraz');
  await chooser.setFiles(files.slice(0, 7));
  await page.waitForFunction(() => document.querySelectorAll('.thumbs li').length === 7);
  /* drugie dodanie (dokładanie zdjęć) + plik bez typu MIME z rozszerzeniem .jpg (Android) + plik, który nie jest zdjęciem */
  const noType = path.join(OUT, 'bez-typu.jpg'); fs.copyFileSync(files[7], noType);
  const txt = path.join(OUT, 'notatka.txt'); fs.writeFileSync(txt, 'to nie jest zdjęcie');
  const [ch2] = await Promise.all([page.waitForEvent('filechooser'), page.click('#drop')]);
  const buf = (f, mimeType) => ({ name: path.basename(f), mimeType, buffer: fs.readFileSync(f) });
  await ch2.setFiles([buf(files[8], 'image/png'), buf(files[9], 'image/png'), buf(noType, ''), buf(txt, 'text/plain')]);
  await page.waitForFunction(() => document.querySelectorAll('.thumbs li').length === 10);
  assert.ok(await page.$eval('#toasts', e => /Pominięto pliki.*notatka\.txt/.test(e.innerText)), 'plik, który nie jest zdjęciem, jest zgłoszony, a nie pominięty po cichu');
  /* 7 + 2 + 1 (bez typu MIME) = 10 zdjęć; plik tekstowy odrzucony */
  assert.equal(await page.$$eval('.thumbs li img', l => l.some(i => /bez-typu/.test(i.alt))), true, 'plik .jpg bez typu MIME przyjęty');
  const first = await page.$eval('.thumbs li:nth-child(1) img', e => e.alt.split(': ')[1]);
  await page.click('.thumbs li:nth-child(1) [data-act=photoMove][data-d="1"]');
  assert.equal(await page.$eval('.thumbs li:nth-child(2) img', e => e.alt.split(': ')[1]), first, 'zdjęcie przesunięte');
  await page.click('.thumbs li:nth-child(10) [data-act=photoDel]'); await page.click('.modal .pri');
  assert.equal(await page.$$eval('.thumbs li', l => l.length), 9);
  assert.equal(await page.evaluate(() => AS.app.S.p.category), '', 'kategoria nie wybrana');
  await page.click('[data-act=analyze]');
  await page.waitForSelector('#analysis');
  const rows = await page.$$eval('#analysis tbody tr', trs => trs.map(t => t.innerText));
  assert.ok(rows.some(r => /Szerokość/.test(r) && /Wymaganie z opisu/.test(r)), 'W z opisu jako wymaganie: ' + rows.join(' / '));
  assert.ok(await page.$eval('#analysis', e => /Niewiadome/.test(e.innerText)), 'lista niewiadomych');
  await page.click('[data-act=anApply]');
  await page.waitForSelector('table.params');
  assert.equal(await page.evaluate(() => AS.app.S.p.model), 'regal');
  assert.equal(await page.evaluate(() => AS.app.S.r.P.W), 1200);
  assert.equal(await page.evaluate(() => AS.app.S.p.desc.includes('Regał')), true, 'opis zachowany');
  assert.equal(await page.evaluate(() => AS.app.S.p.photos.length), 9, 'zdjęcia zachowane');
});

test('Regał: W, D, t zablokowane; H → 2000 ⇒ boki 2000, półki 1164, światło 477,5; podświetlenie przed → po', async () => {
  await sample(1);
  await setParam('H', 2000);
  assert.equal((await fam('bok-L')).L, 2000);
  assert.equal((await fam('polka')).L, 1164);
  assert.equal(await page.evaluate(() => AS.app.S.r.P.Hc), 477.5);
  assert.ok(await page.$eval('#row-Hc', e => e.classList.contains('chg') && /było 427,5/.test(e.innerText)), 'wiersz światła podświetlony z poprzednią wartością');
});

test('Półka zablokowana 1180 przy W, t zablokowanych → konflikt 16 mm, stan bez zmian, propozycja odblokowania', async () => {
  await sample(1);
  await page.click('#tab-parametry');
  await page.fill('#pi-Lp', '1180'); await page.press('#pi-Lp', 'Enter');
  await page.waitForSelector('.modal');
  await page.check('.modal input[value="c"]'); await page.click('.modal .pri');
  await page.waitForSelector('#conflict');
  const txt = await page.$eval('#conflict', e => e.innerText);
  assert.match(txt, /Różnica 16 mm/);
  assert.match(txt, /Odblokuj/);
  assert.equal((await fam('polka')).L, 1164, 'ostatni poprawny model');
});

test('Rozkrój: 2 × 1200 z 3000, rzaz 4 → 8 mm rzazu, reszta 592', async () => {
  const r = await page.evaluate(() => {
    const res = AS.cutting.linear([{ id: 'a', fam: 'X', len: 1200 }, { id: 'b', fam: 'X', len: 1200 }], [{ stockId: 'S', len: 3000 }], { kerf: 4, trim: 0, allow: 0, minRest: 0 });
    return res.bars.map(b => b.rest);
  });
  assert.deepEqual(r, [592]);
});

test('Kurnik: łata 6600 vs 6000 → błąd; po zatwierdzeniu podziału odcinki ≤ 6000; pytania o układ i wysokość', async () => {
  await sample(2);
  await page.click('#tab-parametry');
  assert.equal(await page.evaluate(() => AS.app.S.r.status), 'SZKIC');
  assert.ok(await page.$eval('#questions', e => /wspólna krawędź/.test(e.innerText)), 'pytanie o wspólną krawędź');
  for (const [q, v] of [['uklad', 'A'], ['wysokosc', 'pokrycie'], ['wymiary', 'szkielet']]) { await page.click(`[data-act=answer][data-q=${q}][data-v=${v}]`); await page.waitForTimeout(150); }
  const dec = await page.$$eval('#decisions [data-act=decide]', b => b.map(x => x.dataset.v));
  assert.ok(dec.length >= 1, 'jest decyzja o podziale');
  assert.ok(await page.evaluate(() => AS.app.S.r.B.issues.some(i => /6600/.test(i.msg))), 'błąd 6600 > 6000');
  for (const d of dec) { await page.click(`#decisions [data-act=decide][data-v="${d}"]`); await page.waitForTimeout(150); }
  const maxBar = await page.evaluate(() => Math.max(...AS.app.S.r.plan.lin.flatMap(x => x.bars.map(b => b.len))));
  assert.ok(maxBar <= 6000);
  assert.deepEqual(await page.evaluate(() => AS.app.S.r.B.issues.filter(i => i.level === 'error').map(i => i.msg)), []);
  assert.equal(await page.evaluate(() => AS.app.S.r.status), 'DO WERYFIKACJI', 'dane konstrukcyjne nadal do weryfikacji');
  assert.equal(await page.evaluate(() => AS.app.S.r.P.Hk), 2300, 'kalenica 2300 nie została zmieniona');
});

test('Koszty: 307 zł, wartość ręczna zachowana po zmianie projektu, brak ceny ≠ 0', async () => {
  await sample(1);
  const res = await page.evaluate(() => {
    const p = AS.app.S.p, K = AS.costs;
    p.costs = null; const auto = [{ src: 'a', name: 'A', unit: 'szt', qty: 5, defPrice: 24, cat: 'drewno', mode: 'auto' }, { src: 'b', name: 'B', unit: 'op', qty: 2, defPrice: 18.5, cat: 'okucia', mode: 'auto' }, { src: 'c', name: 'C', unit: 'l', qty: 2, defPrice: 35, cat: 'wykonczenie', mode: 'auto' }];
    const id = K.addManual(p, { name: 'Transport', value: 80 });
    const t = K.totals(K.compose(p, auto).lines);
    auto.push({ src: 'd', name: 'D', unit: 'szt', qty: 3, defPrice: null, cat: 'okucia', mode: 'auto' });
    const t2 = K.totals(K.compose(p, auto).lines);
    return { t: t.total, t2: t2.total, miss: t2.missing, manual: K.state(p).manual.find(m => m.id === id).value };
  });
  assert.deepEqual(res, { t: 307, t2: 307, miss: 1, manual: 80 });
  await page.evaluate(() => { AS.app.S.p.costs = null; AS.app.recalc(); });
  await page.click('#tab-zakupy');
  await page.click('[data-act=manAdd]');
  const sel = '#costs input[data-chg=manVal][data-row="1"]';
  await page.waitForSelector(sel);
  await page.fill(sel, '80'); await page.press(sel, 'Enter'); await page.waitForTimeout(150);
  await setParam('H', 1900); await page.click('#tab-zakupy');
  assert.equal(await page.$eval(sel, e => e.value), '80,00', 'wartość ręczna przetrwała zmianę projektu');
});

test('Klik P05 w modelu 3D → podświetlenie, karta, operacje, kroki; obrót kamery działa; zrzut nie jest pusty', async () => {
  await sample(1);
  await page.click('#tab-rysunki'); await page.waitForFunction(() => AS.app.S.v3 && AS.app.S.v3.ok);
  await page.waitForTimeout(400);
  const uid = await page.evaluate(() => AS.app.S.r.B.parts.find(p => p.fam === 'P05').uid);
  const pt = await page.evaluate(u => AS.app.S.v3.screenOf(u), uid);
  assert.ok(pt, 'P05 widoczna na ekranie');
  await page.mouse.click(pt.x, pt.y);
  await page.waitForFunction(() => AS.app.S.sel === 'P05');
  const info = await page.$eval('#v3info', e => e.innerText);
  assert.match(info, /P05/); assert.match(info, /Operacje/); assert.match(info, /K0\d/);
  await page.screenshot({ path: path.join(OUT, 'rysunki-p05.png') });
  await page.click('#v3info [data-act=card]');
  await page.waitForSelector('#card');
  assert.match(await page.$eval('#card', e => e.innerText), /P05 · Półka/);
  assert.ok(await page.$eval('#card', e => /Wiercenie/.test(e.innerText)), 'karta ma operacje');
  await page.click('#tab-rysunki'); await page.waitForTimeout(300);
  const c0 = await page.evaluate(() => AS.app.S.v3.cameraState().pos);
  const box = await page.$eval('#v3host canvas', e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await page.mouse.move(box.x, box.y); await page.mouse.down(); await page.mouse.move(box.x + 160, box.y + 30, { steps: 8 }); await page.mouse.up();
  await page.waitForTimeout(300);
  const c1 = await page.evaluate(() => AS.app.S.v3.cameraState().pos);
  assert.notDeepEqual(c0, c1, 'kamera obróciła się');
  assert.equal(await page.evaluate(() => AS.app.S.v3.snapshot().empty), false);
});

/* eksport: PDF zapisany do pliku, sprawdzony popplerem */
const buildPdf = async (variant, file) => {
  const b64 = await page.evaluate(async v => {
    AS.pdf.seen.clear();
    const res = await AS.pdf.build(AS.app.S.p, AS.app.S.r, v);
    const a = new Uint8Array(res.doc.output('arraybuffer')); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
    return { pdf: btoa(s), seen: [...AS.pdf.seen].join('') };
  }, variant);
  fs.writeFileSync(file, Buffer.from(b64.pdf, 'base64'));
  /* każdy znak wysłany do PDF (tekst strony i teksty rysunków) musi mieć glif w obu odmianach czcionki */
  for (const fnt of ['DejaVuSans.ttf', 'DejaVuSans-Bold.ttf']) {
    const miss = execFileSync('python3', ['-c', 'import sys\nfrom fontTools.ttLib import TTFont\ncm=TTFont(sys.argv[1]).getBestCmap()\nprint("".join(c for c in sys.argv[2] if ord(c) not in cm))', path.join(ROOT, 'fonts', fnt), b64.seen || ' ']).toString().trim();
    assert.equal(miss, '', `${fnt}: znaki bez glifu w eksporcie ${variant}: ${miss}`);
  }
  return file;
};
const pgmStats = f => {
  const b = fs.readFileSync(f); let i = 0, nl = 0; while (nl < 3) { if (b[i] === 10) nl++; i++; }
  const hdr = b.slice(0, i).toString().split(/\s+/); const w = +hdr[1], h = +hdr[2]; const px = b.slice(i);
  let dark = 0, mid = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[y * w + x] < 200) { dark++; if (y > h * 0.25 && y < h * 0.75) mid++; }
  return { w, h, dark: dark / (w * h), mid: mid / (w * h * 0.5) };
};
const checkPdf = (file, opt = {}) => {
  const pages = +execFileSync('pdfinfo', [file]).toString().match(/Pages:\s+(\d+)/)[1];
  const dir = fs.mkdtempSync(path.join(OUT, 'pg-'));
  execFileSync('pdftoppm', ['-r', '24', '-gray', file, path.join(dir, 'p')]);
  const stats = fs.readdirSync(dir).sort().map(f => pgmStats(path.join(dir, f)));
  stats.forEach((s, i) => assert.ok(s.dark > 0.004, `strona ${i + 1} nie jest pusta`));
  const bbox = execFileSync('pdftotext', ['-bbox', file, '-'], { maxBuffer: 1 << 28 }).toString();
  [...bbox.matchAll(/<page width="([\d.]+)" height="([\d.]+)">([\s\S]*?)<\/page>/g)].forEach((m, i) => {
    const W = +m[1], H = +m[2];
    [...m[3].matchAll(/xMin="([\d.-]+)" yMin="([\d.-]+)" xMax="([\d.-]+)" yMax="([\d.-]+)">([^<]*)</g)].forEach(w => assert.ok(+w[1] >= -0.5 && +w[3] <= W + 0.5 && +w[2] >= -0.5 && +w[4] <= H + 0.5, `strona ${i + 1}: słowo „${w[5]}” poza stroną`));
  });
  const text = execFileSync('pdftotext', [file, '-'], { maxBuffer: 1 << 28 }).toString();
  const chars = [...new Set(text)].filter(c => c.charCodeAt(0) > 126).join('');
  const missing = execFileSync('python3', ['-c', 'import sys\nfrom fontTools.ttLib import TTFont\ncm=TTFont(sys.argv[1]).getBestCmap()\nprint("".join(c for c in sys.argv[2] if ord(c) not in cm))', path.join(ROOT, 'fonts', 'DejaVuSans.ttf'), chars]).toString().trim();
  assert.equal(missing, '', 'znaki bez glifu: ' + missing);
  for (const w of ['Spis treści', 'ą', 'ł', 'ż'].concat(opt.expect || [])) assert.ok(text.includes(w), 'brak tekstu: ' + w);
  return { pages, stats, text };
};

test('Eksport PDF regału (pełny): okładka z renderem, rysunki, BOM, karty, montaż; bez ucięć i brakujących znaków', async () => {
  await sample(1);
  const f = await buildPdf('pelny', path.join(OUT, 'regal-pelny.pdf'));
  const r = checkPdf(f, { expect: ['WERSJA ROBOCZA', 'Karty części', 'P05', 'K01', 'Lista elementów'] });
  assert.ok(r.stats[0].mid > 0.02, 'okładka ma rysunek (nie pusty kadr)');
  assert.ok(r.pages >= 15, 'stron: ' + r.pages);
  fs.copyFileSync(f, path.join(ROOT, 'przyklady', 'regal-dokumentacja-pelna.pdf'));
  fs.writeFileSync(path.join(ROOT, 'przyklady', 'regal.json'), await page.evaluate(() => AS.project.serialize(AS.app.S.p, false)));
});

test('PDF: cyfry wymiarów z białym „halo” są widoczne (svg2pdf nie zna paint-order)', async () => {
  const make = async prep => Buffer.from(await page.evaluate(async pr => {
    const svg = AS.draw.wrap(300, 80, AS.draw.dim(20, 60, 280, 60, 30, '8888', { size: 22 }));
    const el = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement; if (pr) AS.pdf.prep(el);
    document.body.appendChild(el); const doc = new jspdf.jsPDF({ unit: 'mm', format: [100, 30], orientation: 'landscape' });
    const fo = await AS.pdf.fonts(); doc.addFileToVFS('DejaVuSans.ttf', fo.n); doc.addFont('DejaVuSans.ttf', 'DejaVu Sans', 'normal'); doc.addFileToVFS('DejaVuSans-Bold.ttf', fo.b); doc.addFont('DejaVuSans-Bold.ttf', 'DejaVu Sans', 'bold');
    await doc.svg(el, { x: 0, y: 0, width: 100, height: 26.7 }); el.remove();
    const a = new Uint8Array(doc.output('arraybuffer')); let s = ''; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s);
  }, prep), 'base64');
  const dark = buf => { const f = path.join(OUT, 'halo-' + Math.random().toString(36).slice(2) + '.pdf'); fs.writeFileSync(f, buf); execFileSync('pdftoppm', ['-r', '150', '-gray', '-singlefile', f, f]); return pgmStats(f + '.pgm').dark; };
  const raw = dark(await make(false)), fixed = dark(await make(true));
  assert.ok(fixed > raw * 1.3, `po przygotowaniu cyfry muszą być widoczne (ciemne piksele: bez ${raw.toFixed(4)}, z ${fixed.toFixed(4)})`);
});

test('Eksport PDF kurnika (warsztat, montaż, zakupy) + CSV', async () => {
  await sample(2);
  await page.evaluate(() => { const A = AS.app; [['uklad', 'A'], ['wysokosc', 'pokrycie'], ['wymiary', 'szkielet']].forEach(([q, v]) => AS.project.apply(A.S.p, { answer: { qid: q, opt: v } })); A.recalc(); A.S.r.B.issues.filter(i => i.decision).forEach(i => AS.project.apply(A.S.p, { decision: { key: i.decision.key, value: 'tak' } })); A.recalc(); });
  for (const v of ['warsztat', 'montaz', 'zakupy']) {
    const f = await buildPdf(v, path.join(OUT, `kurnik-${v}.pdf`));
    const r = checkPdf(f);
    assert.ok(r.pages >= 3, v + ' stron: ' + r.pages);
    if (v === 'montaz') fs.copyFileSync(f, path.join(ROOT, 'przyklady', 'kurnik-montaz.pdf'));
  }
  assert.match(await page.evaluate(() => AS.docs.csv(AS.app.S.p, AS.app.S.r)), /Łata/);
  fs.writeFileSync(path.join(ROOT, 'przyklady', 'kurnik.json'), await page.evaluate(() => AS.project.serialize(AS.app.S.p, false)));
});

test('Brak błędów JavaScript w trakcie testów', () => { assert.deepEqual(errors, []); });
