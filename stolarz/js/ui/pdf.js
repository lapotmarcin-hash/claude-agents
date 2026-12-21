/* Asystent Stolarski 2.0 – eksport PDF (jsPDF + svg2pdf, czcionka DejaVu z polskimi znakami) i CSV.
   Warianty: pełny, warsztat, montaż, zakupy. Rysunki wyłącznie WEKTOROWE z tych samych brył co model 3D (nigdy pusty kadr WebGL).
   Każda sekcja od nowej strony, spis treści z numerami stron i odnośnikami, nagłówek i stopka na każdej stronie,
   jedna karta / jeden krok na stronę (przy przejściu na kolejną stronę – powtórzone ID „cd.”), znak „WERSJA ROBOCZA” poza statusem GOTOWE.
   Wywołuje: js/ui/app.js (przycisk „Eksport”). Treść: js/ui/docs.js, rysunki: js/ui/draw.js. */
(function (g) {
  'use strict';
  const AS = g.AS; const U = AS.util, D = AS.draw, DOC = AS.docs, PJ = AS.project, PR = AS.params, K = AS.costs, CAT = AS.catalog, MD = AS.model;
  const PDF = AS.pdf = {};
  const f1 = x => U.fmt(x);
  const FONT = 'DejaVu Sans';
  /* znaki spoza czcionki → zamienniki (sprawdzane testem e2e) */
  const SUB = { '↻': '(obr.)', '∅': 'Ø', '☐': '□', '↔': '–', '\u2009': ' ', '\u00a0': ' ' };
  /* PDF.seen – wszystkie znaki, które trafiły do PDF (test e2e sprawdza je z tablicą znaków czcionki; brakujący glif nie pojawia się w pdftotext) */
  PDF.seen = new Set();
  const T = s => { const out = String(s == null ? '' : s).replace(/[↻∅☐↔\u2009\u00a0]/g, c => SUB[c]); for (const c of out) if (c.charCodeAt(0) > 126) PDF.seen.add(c); return out; };

  let fontCache = null;
  const b64 = buf => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  PDF.fonts = async () => {
    if (fontCache) return fontCache;
    const get = async f => { const r = await fetch('fonts/' + f); if (!r.ok) throw new Error('Brak czcionki ' + f); return b64(await r.arrayBuffer()); };
    fontCache = { n: await get('DejaVuSans.ttf'), b: await get('DejaVuSans-Bold.ttf') };
    return fontCache;
  };

  /* przygotowanie SVG do svg2pdf: zamienniki znaków i „halo” tekstu jako osobna kopia pod spodem (svg2pdf nie zna paint-order) */
  PDF.prep = el => {
    /* teksty rysunku przez te same zamienniki znaków co tekst strony */
    const tw = el.ownerDocument.createTreeWalker(el, 4); for (let n = tw.nextNode(); n; n = tw.nextNode()) n.nodeValue = T(n.nodeValue);
    /* svg2pdf nie obsługuje paint-order: białe „halo” (stroke) przykryłoby znaki wymiarów → kopia-halo pod spodem, oryginał bez obrysu */
    el.querySelectorAll('[paint-order]').forEach(t => {
      const halo = t.cloneNode(true); halo.removeAttribute('paint-order'); halo.setAttribute('fill', t.getAttribute('stroke') || '#fff');
      t.parentNode.insertBefore(halo, t);
      t.removeAttribute('paint-order'); t.removeAttribute('stroke'); t.removeAttribute('stroke-width'); t.removeAttribute('stroke-linejoin');
    });
    return el;
  };

  /* ---------- prosty silnik układu strony ---------- */
  class Lay {
    constructor(doc, meta) { this.doc = doc; this.meta = meta; this.M = 14; this.top = 18; this.y = 18; this.toc = []; this.links = []; this.anchors = {}; this.sec = {}; this.cont = null; this.orient = 'p'; this.holder = meta.holder; }
    get W() { return this.doc.internal.pageSize.getWidth(); }
    get H() { return this.doc.internal.pageSize.getHeight(); }
    get bottom() { return this.H - 14; }
    get cw() { return this._cw != null ? this._cw : this.W - 2 * this.M; }
    /* kolumna: tymczasowo zmienia lewy margines i szerokość (tekst, tabele, ramki rysują się w kolumnie) */
    col(x, w, y) { this._save = this._save || []; this._save.push([this.M, this._cw, this.y]); this.M = x; this._cw = w; if (y != null) this.y = y; }
    endCol() { const s = this._save.pop(); const yy = this.y; this.M = s[0]; this._cw = s[1]; return yy; }
    pageM() { return this._save && this._save.length ? this._save[0][0] : this.M; }
    page() { return this.doc.getNumberOfPages(); }
    newPage(orient, section) {
      this.orient = orient || this.orient;
      this.doc.addPage('a4', this.orient === 'l' ? 'landscape' : 'portrait');
      this.y = this.top; if (section) this.curSec = section; this.sec[this.page()] = this.curSec;
      if (this.cont) { this.text(this.cont + ' (cd.)', { size: 10, bold: true, color: [110, 110, 110] }); this.y += 1; }
    }
    ensure(h) { if (this.y + h > this.bottom) { this.newPage(); return true; } return false; }
    font(size, bold) { this.doc.setFont(FONT, bold ? 'bold' : 'normal'); this.doc.setFontSize(size); }
    lh(size) { return size * 0.3528 * 1.28; }
    text(s, o = {}) {
      const size = o.size || 10; this.font(size, o.bold); this.doc.setTextColor(...(o.color || [20, 20, 20]));
      const x = this.M + (o.indent || 0), w = (o.w || this.cw) - (o.indent || 0);
      const lines = this.doc.splitTextToSize(T(s), w);
      lines.forEach(ln => { this.ensure(this.lh(size)); this.doc.text(ln, x, this.y + size * 0.3528); this.y += this.lh(size); });
      this.y += o.after != null ? o.after : 1.2;
    }
    h1(title, key, o = {}) {
      this.cont = null;
      this.newPage(o.orient || 'p', title);
      this.toc.push({ title, page: this.page(), level: 1, key });
      if (key) this.anchors[key] = this.page();
      this.font(16, true); this.doc.setTextColor(20, 20, 20); this.doc.text(T(title), this.M, this.y + 6); this.y += 9;
      this.doc.setDrawColor(217, 98, 30); this.doc.setLineWidth(0.8); this.doc.line(this.M, this.y, this.M + 40, this.y); this.y += 4;
    }
    h2(title, key, o = {}) {
      if (o.page) { this.cont = null; this.newPage(o.orient, this.curSec); }
      else this.ensure(14);
      if (o.toc) this.toc.push({ title, page: this.page(), level: 2, key });
      if (key) this.anchors[key] = this.page();
      this.text(title, { size: 12.5, bold: true, after: 1.5 });
    }
    /* tabela: kolumny {h, w (mm), al}, wiersze tekstowe; nagłówek powtarzany na nowej stronie; linki w komórkach */
    /* wysokość tabeli bez rysowania (do decyzji o układzie karty) */
    tableH(cols, rows, o = {}) {
      const size = o.size || 10, lh = this.lh(size), pad = 1.2, doc = this.doc;
      const tw = U.sum(cols, c => c.w), k = this.cw / tw; const ws = cols.map(c => c.w * k);
      const hOf = (cells, bold) => Math.max(...cells.map((c, i) => { const v = c && typeof c === 'object' && !Array.isArray(c) ? c : { t: c }; this.font(size, bold || v.b); return doc.splitTextToSize(T(v.t), ws[i] - 2 * pad).length; })) * lh + 2 * pad;
      return (o.head !== false ? hOf(cols.map(c => c.h), true) : 0) + U.sum(rows, r => hOf(r)) + 3;
    }
    textH(s, o = {}) { const size = o.size || 10; this.font(size, o.bold); return this.doc.splitTextToSize(T(s), (o.w || this.cw) - (o.indent || 0)).length * this.lh(size) + (o.after != null ? o.after : 1.2); }
    table(cols, rows, o = {}) {
      const size = o.size || 10, lh = this.lh(size), pad = 1.2, doc = this.doc;
      const tw = U.sum(cols, c => c.w), k = this.cw / tw; const ws = cols.map(c => c.w * k);
      const head = () => {
        this.font(size, true); const hl = cols.map((c, i) => doc.splitTextToSize(T(c.h), ws[i] - 2 * pad));
        const h = Math.max(...hl.map(l => l.length)) * lh + 2 * pad;
        this.ensure(h + lh * 2); doc.setFillColor(238, 232, 222); doc.rect(this.M, this.y, this.cw, h, 'F');
        let x = this.M; doc.setTextColor(20, 20, 20); hl.forEach((l, i) => { l.forEach((s, j) => doc.text(s, x + pad, this.y + pad + size * 0.3528 + j * lh)); x += ws[i]; });
        this.y += h;
      };
      if (o.head !== false) head();
      rows.forEach((row, ri) => {
        const cells = row.map((c, i) => { const v = c && typeof c === 'object' && !Array.isArray(c) ? c : { t: c }; this.font(size, v.b); return Object.assign(v, { lines: doc.splitTextToSize(T(v.t), ws[i] - 2 * pad) }); });
        const h = Math.max(...cells.map(c => c.lines.length)) * lh + 2 * pad;
        if (this.y + h > this.bottom) { this.newPage(); if (o.head !== false) head(); }
        if (o.zebra !== false && ri % 2) { doc.setFillColor(248, 246, 242); doc.rect(this.M, this.y, this.cw, h, 'F'); }
        if (row.hl) { doc.setFillColor(255, 236, 214); doc.rect(this.M, this.y, this.cw, h, 'F'); }
        let x = this.M;
        cells.forEach((c, i) => {
          this.font(size, c.b); doc.setTextColor(...(c.color || [20, 20, 20]));
          c.lines.forEach((s, j) => doc.text(s, x + pad, this.y + pad + size * 0.3528 + j * lh));
          if (c.link) this.links.push({ page: this.page(), x, y: this.y, w: ws[i], h, key: c.link, pageText: c.pageText ? { x: x + pad, y: this.y + pad + size * 0.3528, size } : null });
          x += ws[i];
        });
        doc.setDrawColor(205, 200, 190); doc.setLineWidth(0.15); doc.line(this.M, this.y + h, this.M + this.cw, this.y + h);
        this.y += h;
      });
      this.y += 3;
    }
    /* rysunek SVG jako wektory; dopasowanie do szerokości i maks. wysokości */
    async svg(svg, o = {}) {
      const el = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
      if (el.nodeName !== 'svg') throw new Error('Rysunek nie jest poprawnym SVG.');
      PDF.prep(el);
      const vb = (el.getAttribute('viewBox') || '0 0 100 100').split(/\s+/).map(Number);
      const maxW = o.w || this.cw, maxH = o.h || (this.bottom - this.y);
      const s = Math.min(maxW / vb[2], maxH / vb[3]); const w = vb[2] * s, h = vb[3] * s;
      if (!o.x && this.y + h > this.bottom) this.newPage();
      const x = o.x != null ? o.x : this.M + (o.center ? (this.cw - w) / 2 : 0), y = o.y != null ? o.y : this.y;
      this.holder.appendChild(el);
      try { await this.doc.svg(el, { x, y, width: w, height: h }); } finally { el.remove(); }
      if (o.frame) { this.doc.setDrawColor(190, 185, 175); this.doc.setLineWidth(0.2); this.doc.rect(x, y, w, h); }
      if (o.y == null) this.y += h + (o.after != null ? o.after : 3);
      return { x, y, w, h };
    }
    box(lines, o = {}) {
      const size = o.size || 10; this.font(size, false);
      const ls = lines.flatMap(l => this.doc.splitTextToSize(T(l), this.cw - 6)); const h = ls.length * this.lh(size) + 4;
      this.ensure(h);
      this.doc.setFillColor(...(o.fill || [255, 243, 224])); this.doc.setDrawColor(...(o.stroke || [217, 98, 30])); this.doc.setLineWidth(0.4); this.doc.rect(this.M, this.y, this.cw, h, 'FD');
      this.doc.setTextColor(20, 20, 20); ls.forEach((s, i) => { this.font(size, i === 0 && o.boldFirst); this.doc.text(s, this.M + 3, this.y + 2 + size * 0.3528 + i * this.lh(size)); });
      this.y += h + 3;
    }
  }

  /* ---------- sekcje ---------- */
  const VAR = {
    pelny: { name: 'Dokumentacja pełna', s: ['zal', 'plan', 'bom', 'zakupy', 'karty', 'obrobka', 'montaz', 'kontrola', 'koszty'] },
    warsztat: { name: 'Pakiet warsztatowy', s: ['zal', 'plan', 'bom', 'zakupy', 'karty', 'obrobka', 'etykiety', 'kontrola'] },
    montaz: { name: 'Instrukcja montażu', s: ['plan', 'bom', 'montaz'] },
    zakupy: { name: 'Zakupy i koszty', s: ['zakupy', 'koszty'] },
  };
  PDF.VARIANTS = VAR;

  PDF.build = async (project, r, variant = 'pelny', onProgress) => {
    const V = VAR[variant]; if (!V) throw new Error('Nieznany wariant ' + variant);
    if (!g.jspdf || !g.jspdf.jsPDF) throw new Error('Biblioteka jsPDF nie załadowała się.');
    const cover = D.project(r.B.parts, D.isoDir(), { w: 900, h: 620, labels: false, noScale: true });
    if (cover.empty) throw new Error('Render okładki jest pusty – eksport zablokowany (model nie ma części do pokazania).');
    const fonts = await PDF.fonts();
    const doc = new g.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    doc.addFileToVFS('DejaVuSans.ttf', fonts.n); doc.addFont('DejaVuSans.ttf', FONT, 'normal');
    doc.addFileToVFS('DejaVuSans-Bold.ttf', fonts.b); doc.addFont('DejaVuSans-Bold.ttf', FONT, 'bold');
    doc.setFont(FONT, 'normal');
    const holder = document.createElement('div'); holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:1000px;visibility:hidden'; document.body.appendChild(holder);
    const L = new Lay(doc, { holder });
    const ready = r.status === 'GOTOWE DO WARSZTATU';
    const rev = r.approved ? r.approved.rev : (project.rev ? 'R' + U.pad(project.rev) + ' (zmieniony)' : 'brak rewizji');
    const prog = m => onProgress && onProgress(m);
    try {
      /* okładka z prawdziwym renderem */
      L.curSec = 'Okładka'; L.sec[1] = 'Okładka';
      L.font(22, true); doc.setTextColor(20, 20, 20); doc.text(T(project.name), L.M, 26);
      L.font(12, false); doc.text(T(`${V.name} · ${(AS.models[project.model] || {}).name || ''}`), L.M, 34);
      await L.svg(cover.svg, { y: 42, h: 150, center: true });
      L.y = 198;
      const bb = MD.bbox(r.B.parts.filter(p => p.layer !== 'siatka'));
      L.table([{ h: 'Pole', w: 50 }, { h: 'Wartość', w: 130 }], [
        ['Rewizja', rev], ['Data wydruku', U.today()], ['Status', r.status + ' – ' + PJ.STATUS[r.status]],
        ['Gabaryt całkowity', `${f1(bb.size[0])} × ${f1(bb.size[2])} × ${f1(bb.size[1])} mm (dł. × gł. × wys.)`],
        ['Części / pozycji BOM', `${r.B.parts.length} szt. / ${r.fin.families.length} pozycji · łączniki: ${r.fin.hardware.length} pozycji`],
        ['Kroki montażu', `${r.B.steps.length} (warsztat: ${r.B.steps.filter(s => s.stageEff === 'warsztat').length}, miejsce: ${r.B.steps.filter(s => s.stageEff !== 'warsztat').length})`],
      ]);
      if (!ready) L.box(['WERSJA ROBOCZA – nie jest to dokumentacja „gotowe do warsztatu”.', 'Lista braków jest w sekcji „Założenia”. Wymiary i karty mogą się jeszcze zmienić.'], { boldFirst: true });

      /* spis treści – miejsce zarezerwowane (wypełniany na końcu) */
      const nTocEntries = 12 + (V.s.includes('karty') ? r.fin.families.length : 0) + (V.s.includes('montaz') ? r.B.steps.length : 0);
      const tocPages = Math.max(1, Math.ceil(nTocEntries / 40));
      const tocStart = L.page() + 1;
      for (let i = 0; i < tocPages; i++) { L.newPage('p', 'Spis treści'); }

      const S = V.s;
      if (S.includes('zal')) { prog('Założenia'); await secAssumptions(L, project, r, ready); }
      if (S.includes('plan')) { prog('Rysunki'); await secPlan(L, project, r, variant); }
      if (S.includes('bom')) { prog('BOM'); secBom(L, project, r, S.includes('karty')); }
      if (S.includes('zakupy')) { prog('Rozkrój'); await secPurchases(L, project, r); }
      if (S.includes('karty')) { prog('Karty części'); await secCards(L, project, r, prog); }
      if (S.includes('obrobka')) { prog('Obróbka'); secQueue(L, project, r); }
      if (S.includes('montaz')) { prog('Montaż'); await secAssembly(L, project, r, prog); }
      if (S.includes('etykiety')) { prog('Etykiety'); secLabels(L, project, r); }
      if (S.includes('kontrola')) { prog('Kontrola'); secControl(L, project, r); }
      if (S.includes('koszty')) { prog('Koszty'); secCosts(L, project, r); }

      /* spis treści */
      doc.setPage(tocStart); L.y = L.top; L.orient = 'p';
      L.font(16, true); doc.setTextColor(20, 20, 20); doc.text('Spis treści', L.M, L.y + 6); L.y += 12;
      let tp = tocStart;
      L.toc.forEach(e => {
        if (L.y > L.bottom - 6) { tp++; doc.setPage(tp); L.y = L.top; }
        const size = e.level === 1 ? 11 : 10; L.font(size, e.level === 1); doc.setTextColor(20, 20, 20);
        const x = L.M + (e.level === 1 ? 0 : 6), W = doc.internal.pageSize.getWidth();
        const title = doc.splitTextToSize(T(e.title), W - 2 * L.M - 20 - (x - L.M))[0];
        doc.text(title, x, L.y + 4); doc.text(String(e.page), W - L.M, L.y + 4, { align: 'right' });
        doc.setDrawColor(200, 200, 200); doc.setLineDashPattern([0.5, 1], 0); doc.line(x + doc.getTextWidth(title) + 2, L.y + 4, W - L.M - 8, L.y + 4); doc.setLineDashPattern([], 0);
        doc.link(L.M, L.y, W - 2 * L.M, 5.5, { pageNumber: e.page });
        L.y += e.level === 1 ? 7 : 5.8;
      });
      /* odnośniki krzyżowe (BOM → karta) */
      L.links.forEach(lk => {
        const pg = L.anchors[lk.key]; if (!pg) return;
        doc.setPage(lk.page); doc.link(lk.x, lk.y, lk.w, lk.h, { pageNumber: pg });
        if (lk.pageText) { L.font(lk.pageText.size, false); doc.setTextColor(31, 78, 95); doc.text('s. ' + pg, lk.pageText.x, lk.pageText.y); }
      });
      /* nagłówki, stopki, znak wersji roboczej */
      const N = doc.getNumberOfPages();
      for (let i = 1; i <= N; i++) {
        doc.setPage(i); const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
        L.font(8.5, false); doc.setTextColor(90, 90, 90);
        if (i > 1) { doc.text(T(`${project.name} · ${rev} · ${r.status}`), L.M, 9); doc.text(T(L.sec[i] || ''), W - L.M, 9, { align: 'right' }); doc.setDrawColor(200, 200, 200); doc.setLineWidth(0.2); doc.line(L.M, 11, W - L.M, 11); }
        doc.text(T(`Asystent Stolarski 2.0 · ${V.name} · ${U.today()} · wymiary w mm`), L.M, H - 7);
        doc.text(`strona ${i} z ${N}`, W - L.M, H - 7, { align: 'right' });
        if (!ready) {
          doc.saveGraphicsState(); doc.setGState(new doc.GState({ opacity: 0.1 })); L.font(40, true); doc.setTextColor(200, 40, 20);
          doc.text('WERSJA ROBOCZA', W / 2, H / 2, { align: 'center', angle: 30 }); doc.restoreGraphicsState();
        }
      }
      return { doc, pages: N, toc: L.toc, ready };
    } finally { holder.remove(); }
  };

  async function secAssumptions(L, p, r, ready) {
    L.h1('1. Założenia i parametry', 'zal');
    if (p.desc) { L.text('Opis (wymagania):', { bold: true }); L.text(p.desc); }
    if (!ready) {
      const gaps = [];
      r.openQ.filter(q => q.required).forEach(q => gaps.push('Pytanie bez odpowiedzi: ' + q.q));
      r.B.issues.filter(i => i.level === 'error').forEach(i => gaps.push(`${i.where}: ${i.msg} → ${i.fix || ''}`));
      r.sol.conflicts.forEach(c => gaps.push(c.msg));
      r.verify.filter(v => !v.done).forEach(v => gaps.push('Do potwierdzenia: ' + v.text));
      if (!r.costTotals.complete) gaps.push(`Koszty niepełne: ${r.costTotals.missing} pozycji bez ceny.`);
      if (gaps.length) L.box(['Lista braków (projekt niegotowy):'].concat(gaps.map(x => '• ' + x)), { boldFirst: true });
    }
    const C = r.C, P = r.P;
    const rows = [];
    Object.keys(PR.GROUPS).forEach(gk => C.defs.filter(d => d.group === gk && (!d.show || d.show(P))).forEach(d => {
      const lk = p.params.lock[d.id];
      rows.push([PR.GROUPS[gk], { t: d.label, b: true }, PR.show(d, P[d.id]), lk ? 'tak' : '', d.f && !lk ? 'wyliczone: ' + (d.expl || '') : (PR.SRC[p.params.src[d.id]] || '')]);
    }));
    L.table([{ h: 'Grupa', w: 26 }, { h: 'Parametr', w: 58 }, { h: 'Wartość', w: 36 }, { h: 'Blok.', w: 12 }, { h: 'Źródło / wzór', w: 50 }], rows);
    if ((p.extra || []).length) L.table([{ h: 'Parametr dodatkowy (informacyjny)', w: 90 }, { h: 'Wartość', w: 60 }, { h: 'Jedn.', w: 30 }], p.extra.map(x => [x.name, x.value, x.unit]));
    const ans = r.questions.filter(q => p.answers[q.id] !== undefined);
    if (ans.length) { L.h2('Ustalenia'); L.table([{ h: 'Pytanie', w: 100 }, { h: 'Odpowiedź', w: 80 }], ans.map(q => { const o = q.options.find(x => x.v === p.answers[q.id]); return [q.q, o ? o.label : p.answers[q.id]]; })); }
    const dec = Object.entries(p.decisions || {}).filter(([, v]) => v === 'tak');
    if (dec.length) L.text('Zatwierdzone decyzje: ' + dec.map(([k]) => k.replace(/^split:/, 'podział ')).join(', '));
    if (r.B.notes.length) r.B.notes.forEach(n => L.text('• ' + n));
  }

  async function secPlan(L, p, r, variant) {
    const parts = r.B.parts, dims = r.B.dims.filter(d => d.kind === 'overall'), ad = r.B.dims.filter(d => d.kind === 'assembly');
    L.h1('2. Rysunki: widoki, przekroje, rozstrzelenie', 'plan', { orient: 'l' });
    const half = (L.cw - 6) / 2, vh = (L.bottom - L.y - 12);
    /* rysunek w proporcjach pola na stronie (wypełnia kadr); 600 jednostek szerokości = czytelny tekst wymiarów */
    const cellW = 600, cellH = Math.round(600 * vh / half);
    const views = variant === 'montaz' ? [] : [['front', 'Widok z przodu'], ['left', 'Widok z lewej'], ['top', 'Widok z góry'], ['back', 'Widok z tyłu']];
    for (let i = 0; i < views.length; i += 2) {
      if (i) { L.newPage('l'); }
      const y0 = L.y;
      for (let j = 0; j < 2 && i + j < views.length; j++) {
        const [k, n] = views[i + j];
        L.font(11, true); L.doc.setTextColor(20, 20, 20); L.doc.text(T(n + ' – wymiary całkowite [mm]'), L.M + j * (half + 6), y0 + 4);
        await L.svg(D.project(parts, D.DIRS[k], { w: cellW, h: cellH, dims, paperMM: half }).svg, { x: L.M + j * (half + 6), y: y0 + 7, w: half, h: vh, frame: true });
      }
      L.y = L.bottom;
    }
    if (variant !== 'montaz') {
      /* wymiary montażowe i przekroje – po dwa rysunki na stronę (bez stron z małym rysunkiem na środku) */
      const sheets = [{ t: 'Wymiary montażowe (' + ad.map(d => d.label).join(', ') + ')', svg: () => D.project(parts, D.DIRS.front, { w: cellW, h: cellH, dims: ad }).svg }]
        .concat(r.B.sections.map(sc => ({ t: `Przekrój ${sc.name}`, svg: () => D.section(parts, sc, { w: cellW, h: cellH, dims }).svg })));
      for (let i = 0; i < sheets.length; i += 2) {
        L.newPage('l'); const y0 = L.y;
        for (let j = 0; j < 2 && i + j < sheets.length; j++) {
          L.font(11, true); L.doc.setTextColor(20, 20, 20); L.doc.text(T(sheets[i + j].t), L.M + j * (half + 6), y0 + 4);
          await L.svg(sheets[i + j].svg(), { x: L.M + j * (half + 6), y: y0 + 7, w: half, h: vh, frame: true });
        }
        L.y = L.bottom;
      }
    }
    L.newPage('l'); L.text('Widok rozstrzelony – podzespoły i ID części', { bold: true, size: 11 });
    const legend = 'Legenda: kolor jasny drewno – drewno; kremowy – płyta; szary – beton/pokrycie; pomarańczowy – część wyróżniona; kreskowanie – materiał usuwany; linia przerywana – otwór/gniazdo od drugiej strony. Rysunek wektorowy z modelu 3D.';
    await L.svg(D.project(AS.app.exploded(parts), D.isoDir(), { w: 1000, h: 600, labels: 'fam', noScale: true }).svg, { h: L.bottom - L.y - L.textH(legend, { size: 10 }) - 4, center: true, frame: true });
    L.text(legend, { size: 10 });
  }

  function secBom(L, p, r, withCards) {
    L.h1('3. Lista elementów (BOM)', 'bom');
    L.text('Razem są tylko części w pełni identyczne. Części lustrzane (L/P) mają osobne ID. Kolumna „Karta” prowadzi do karty części.', { size: 10 });
    L.table([{ h: 'ID', w: 14 }, { h: 'Nazwa', w: 46 }, { h: 'Materiał', w: 40 }, { h: 'Wymiar gotowy', w: 34 }, { h: 'Szt.', w: 10 }, { h: 'L/P', w: 9 }, { h: 'Kroki', w: 20 }].concat(withCards ? [{ h: 'Karta', w: 13 }] : []),
      DOC.bom(p, r).map(b => [{ t: b.id, b: true }, b.name, b.mat, `${f1(b.L)}×${f1(b.W)}×${f1(b.T)}`, String(b.qty), b.hand || '—', b.stepIds.join(' ')].concat(withCards ? [{ t: '', link: 'card-' + b.id, pageText: true }] : [])));
    L.h2('Łączniki i okucia');
    L.table([{ h: 'ID', w: 14 }, { h: 'Nazwa', w: 80 }, { h: 'Ilość', w: 22 }, { h: 'Gdzie', w: 64 }], r.fin.hardware.map(h => [{ t: h.id, b: true }, h.def.name, `${f1(h.qty)} ${h.def.unit || 'szt'}`, U.uniq(h.uses).slice(0, 4).join('; ')]));
  }

  async function secPurchases(L, p, r) {
    L.h1('4. Zakupy surowca i plan cięcia', 'zakupy');
    L.text('Zakupy = całe deski, arkusze i opakowania (to nie jest BOM). Zapasy z garażu użyte najpierw.', { size: 10 });
    L.table([{ h: 'Surowiec', w: 100 }, { h: 'Ilość', w: 20 }, { h: 'Jedn.', w: 18 }, { h: 'Razem', w: 26 }, { h: 'Uwagi', w: 30 }], r.purchases.map(x => [x.name, f1(x.qty), x.unit, x.mb ? U.fmt(x.mb, 2) + ' mb' : x.m2 ? U.fmt(x.m2, 2) + ' m²' : '', x.garage ? 'z garażu' : '']));
    L.text(`Ustawienia cięcia: rzaz ${f1(p.cut.kerf)} mm, docięcie czoła ${f1(p.cut.trim)} mm, naddatek ${f1(p.cut.allow)} mm. Plan jest heurystyczny (nie gwarantuje optimum).`, { size: 10 });
    const fams = r.fin.families.map(f => f.id);
    for (const x of r.plan.lin) {
      const w = DOC.waste(x.bars);
      L.h2(`${x.stock.id} ${x.stock.name}: ${x.bars.length} szt., odpad ${f1(w.rest)} mm (${U.fmt(w.pct, 1)}%)`, null, { page: true, orient: 'l' });
      for (let i = 0; i < x.bars.length; i++) { L.ensure(22); L.text(`Sztuka #${i + 1}${x.bars[i].garage ? ' (z garażu)' : ''}`, { size: 10, bold: true, after: 0.3 }); await L.svg(D.bar(x.bars[i], { fams, w: 1000 }), { after: 1.5 }); }
    }
    for (const x of r.plan.sheets) for (const s of x.sheets) {
      L.h2(`${x.stock.id} ${x.stock.name} – arkusz ${s.no} z ${x.sheets.length}`, null, { page: true, orient: 'l' });
      await L.svg(D.sheetPlan(s, x.stock, { fams, w: 900 }), { h: L.bottom - L.y, center: true });
    }
  }

  /* krótka nazwa narzędzia (bez dopisków w nawiasach) i zestaw: preferowane + jedna alternatywa */
  const shortTool = n => String(n).replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const toolsTxt = t => { const pref = U.uniq(t.pref.map(shortTool)), alt = U.uniq(t.alt.map(shortTool)).filter(x => !pref.includes(x)); return (pref.slice(0, 1).join(', ') + (alt.length ? (pref.length ? '; lub ' : '') + alt[0] : '')) || '—'; };

  /* widoki części do karty: strona A zawsze, C gdy ma operacje, krawędzie D/B i czoła L/P gdy coś na nich jest */
  function cardViews(pp, num) {
    const fc = new Set(pp.ops.map(x => x.face).filter(Boolean)), v = [];
    const vb = svg => { const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg); return m ? { w: +m[1], h: +m[2] } : { w: 760, h: 270 }; };
    const add = (t, svg) => v.push(Object.assign({ t, svg }, vb(svg)));
    add('Strona A (widok z góry) – operacje i wymiary od bazy', D.faceView(pp, { face: 'A', w: 760, h: 300, minH: 110, fitH: true, numbers: num }));
    if (fc.has('C')) add('Strona C (spód)', D.faceView(pp, { face: 'C', w: 760, h: 300, minH: 110, fitH: true, numbers: num }));
    for (const e of ['D', 'B']) if (fc.has(e) || pp.ops.some(x => x.t === 'tenon' || x.t === 'notch' || x.t === 'rip')) add('Krawędź ' + e, D.edgeView(pp, e, { w: 760, h: 140, numbers: num }));
    const ends = ['L', 'P'].filter(e => fc.has(e) || pp.ops.some(x => x.t === 'tenon' && x.end === e));
    if (ends.length) v.push({ t: ends.map(e => 'Czoło ' + e).join(' · '), ends: ends.map(e => D.edgeView(pp, e, { w: 320, h: 220, numbers: num })), w: 320 * ends.length, h: 220 });
    return v;
  }

  PDF.cardLog = [];
  async function secCards(L, p, r, prog) {
    PDF.cardLog = [];
    L.h1('5. Karty części', 'karty', { orient: 'l' });
    L.text('Jak czytać kartę: ▲ baza = koniec L + krawędź D (od niej mierzysz wszystkie współrzędne). Kółko z numerem na rysunku = wiersz tabeli operacji o tym numerze. Kreskowanie = materiał usuwany, linia przerywana = otwór lub gniazdo od drugiej strony. ✓ = kontrola po operacji.', { size: 10 });
    L.text('Karta ma jedną stronę. Jeśli tabele nie mieszczą się obok czytelnych rysunków, karta ma stałe dwie strony: 1 – rysunki, 2 – tabele z tym samym ID („cd.”). Tabela nigdy nie jest dzielona w połowie.', { size: 10 });
    L.table([{ h: 'ID', w: 14 }, { h: 'Nazwa', w: 70 }, { h: 'Szt.', w: 10 }, { h: 'Wymiar gotowy', w: 40 }, { h: 'Materiał', w: 70 }, { h: 'Strona', w: 16 }],
      r.fin.families.map(f => [{ t: f.id, b: true }, f.name, String(f.qty), `${f1(f.L)} × ${f1(f.W)} × ${f1(f.T)}`, DOC.stockName(p, f.sect), { t: '', link: 'card-' + f.id, pageText: true }]), { size: 9 });
    const TS = 9; /* tabele kart: 9 pt (gęsta treść warsztatowa); tekst główny 10 pt */
    for (const f of r.fin.families) {
      prog && prog('Karta ' + f.id);
      const pp = f.p0, ops = DOC.ops(p, f), num = DOC.numbers(ops), hg = DOC.holeGroups(pp, ops), jo = { relevant: true }, joints = DOC.jointGroups(r, f, jo);
      L.cont = null;
      L.newPage('l', '5. Karty części');
      L.toc.push({ title: `${f.id} ${f.name}`, page: L.page(), level: 2 }); L.anchors['card-' + f.id] = L.page();
      L.text(`${f.id} · ${f.name} · ${f.qty} szt.${f.hand ? ' · strona ' + f.hand : ''}`, { size: 14, bold: true, after: 1 });
      L.cont = `${f.id} · ${f.name}`;
      const X0 = L.M, CW = L.cw, y0 = L.y;
      /* nagłówek: dane (lewo) + lokalizator i izometria (prawo) */
      L.col(X0, CW * 0.7, y0);
      const info = [
        ['Materiał', DOC.stockName(p, f.sect)], ['Wymiar gotowy', `${f1(f.L)} × ${f1(f.W)} × ${f1(f.T)} mm` + (pp.sides && Math.abs(pp.sides.long - pp.sides.short) > 0.5 ? ` (dłuższy bok ${f1(pp.sides.long)}, krótszy ${f1(pp.sides.short)})` : '')],
        ['Wymiar surowy', DOC.rawDims(p, f)], ['Sztuki', f.parts.map(q => q.id).join(', ')],
        ['Etap / kroki', DOC.modName(r, f.mod) + ' · ' + U.uniq(f.parts.flatMap(q => q.steps)).map(n => 'K' + U.pad(n)).join(', ')], ['Baza', pp.faceNote || 'koniec L + krawędź D; A – strona górna/zewnętrzna'],
      ];
      L.table([{ h: '', w: 18 }, { h: '', w: 52 }, { h: '', w: 18 }, { h: '', w: 52 }], [0, 2, 4].map(i => [{ t: info[i][0], b: true }, info[i][1], { t: info[i + 1][0], b: true }, info[i + 1][1]]), { zebra: false, head: false, size: TS });
      const yT = L.endCol() - 2;
      const hw = CW * 0.3 - 4, bw = hw / 2 - 2, bh = Math.max(24, Math.min(34, yT - y0));
      await L.svg(D.locator(r.B.parts, f.parts.map(q => q.uid), { w: 300, h: 220 }), { x: X0 + CW * 0.7 + 4, y: y0, w: bw, h: bh, frame: true });
      await L.svg(D.partIso(pp, { w: 300, h: 220 }), { x: X0 + CW * 0.7 + 8 + bw, y: y0, w: bw, h: bh, frame: true });
      const yB = Math.max(yT, y0 + bh) + 2, avail = L.bottom - yB;
      /* treść prawej kolumny */
      const opCols = [{ h: '#', w: 5 }, { h: 'Operacja', w: 38 }, { h: 'Gdzie (od bazy)', w: 30 }, { h: 'Narzędzie', w: 24 }, { h: 'Wskazówka · kontrola', w: 50 }];
      const opRows = ops.map(x => [{ t: String(x.n), b: true }, { t: x.name + ': ' + x.what }, x.where, toolsTxt(x.tools), x.hint + ' ✓ ' + x.check]);
      const hCols = [{ h: '#', w: 5 }, { h: 'Strona', w: 15 }, { h: 'Ø / głęb.', w: 18 }, { h: 'Szt.', w: 8 }, { h: 'Współrzędne od bazy: od końca L ; od krawędzi D [mm]', w: 58 }, { h: 'Cel', w: 40 }];
      const hRows = hg.map(h => [{ t: String(h.op || ''), b: true }, MD.FACE[h.face], `Ø${f1(h.d)} ${h.thru ? 'przel.' : '/ ' + f1(h.depth)}`, String(h.n), h.pts.map(q => f1(q[0]) + ' ; ' + f1(q[1])).join(' · '), h.why]);
      const jCols = [{ h: 'ID', w: 13 }, { h: 'Połączenie', w: 38 }, { h: 'Z częściami', w: 34 }, { h: 'Łącznik', w: 40 }, { h: 'Tolerancja', w: 24 }];
      const jName = j => j.ids.length > 1 ? `${(/^([^:]{3,40}):/.exec(j.desc) || [, j.type])[1]} (${j.ids.length}×)` : j.name;
      const shortList = (txt, n) => { const a = String(txt).split(', '); return a.length > n ? a.slice(0, n).join(', ') + ` … (+${a.length - n})` : txt; };
      const jRows = joints.map(j => [{ t: j.ids.join(', '), b: true }, jName(j), shortList(j.partners, 3), j.hw.map(shortTool).join('; ') || '—', j.tol]);
      const KW = 'KONTROLA WARSZTATOWA: najpierw komplet próbny z rzeczywistego materiału; zmierz suwmiarką grubość i szerokość przed ustawieniem maszyny. Opis połączeń: sekcja 6.';
      const blocks = [{ k: 'ops', title: 'Operacje (kolejno)', cols: opCols, rows: opRows }];
      if (hRows.length) blocks.push({ k: 'holes', title: 'Otwory – współrzędne od bazy', cols: hCols, rows: hRows });
      if (jo.other.length) jRows.push([{ t: DOC.idRanges(jo.other), b: true }, { t: 'zbiorcze połączenia ścian / podzespołów z udziałem tej części – opis w sekcji 6', color: [90, 90, 90] }, '', '', '']);
      if (jRows.length) blocks.push({ k: 'joints', title: 'Połączenia (opis i wstawianie – sekcja 6)', cols: jCols, rows: jRows, box: KW });
      const views = cardViews(pp, num);
      /* układ A (jedna strona): rysunki w lewej kolumnie ≥ 50% szerokości, wszystkie tabele w prawej, 9 pt.
         układ B (gdy treść się nie mieści): strona 1 – duże rysunki na pełną szerokość, strona 2 – tabele z tym samym ID („cd.”).
         Karta nigdy nie jest dzielona w przypadkowym miejscu i rysunki nie są zmniejszane poniżej czytelności. */
      const blockH = (bk, w, ts) => { L.col(X0, w); const h = L.textH(bk.title, { size: 10, bold: true, after: 0.5 }) + L.tableH(bk.cols, bk.rows, { size: ts }) + (bk.box ? L.textH(bk.box, { size: ts, w: w - 6 }) + 7 : 0); L.endCol(); return h; };
      const capH = 4.6, gap = 1.5;
      let mode = 'B', leftW = CW, rightW = CW, viewW = CW;
      const natAt = w => U.sum(views, v => v.h * w / v.w) + views.length * (capH + gap);
      /* A1: rysunki w lewej kolumnie, tabele w prawej */
      for (const lf of [0.56, 0.5]) {
        const lw = CW * lf, rw = CW - lw - 5;
        if (U.sum(blocks, bk => blockH(bk, rw, TS)) <= avail) { mode = 'A1'; leftW = viewW = lw; rightW = rw; break; }
      }
      /* A2: rysunki na pełną (lub ≥ 60%) szerokość, tabele pod nimi na pełną szerokość */
      let split = null;
      if (mode === 'B') {
        const tH = U.sum(blocks, bk => blockH(bk, CW, TS));
        /* A3: tabele pod rysunkami w dwóch kolumnach – operacje po lewej, otwory i połączenia po prawej */
        const lw2 = CW * 0.56, rw2 = CW - lw2 - 5;
        const tH2 = blocks.length > 1 ? Math.max(blockH(blocks[0], lw2, TS), U.sum(blocks.slice(1), bk => blockH(bk, rw2, TS))) : Infinity;
        for (const wf of [1, 0.85, 0.72, 0.6]) {
          if (natAt(CW * wf) + tH <= avail) { mode = 'A2'; viewW = CW * wf; break; }
          if (natAt(CW * wf) + tH2 <= avail) { mode = 'A2'; viewW = CW * wf; split = [lw2, rw2]; break; }
        }
      }
      PDF.cardLog.push({ id: f.id, mode: mode + (split ? 's' : ''), avail: Math.round(avail), views: views.map(v => v.t.slice(0, 8) + ' ' + Math.round(v.w) + 'x' + Math.round(v.h)), nat: Math.round(natAt(CW)), blocks: blocks.map(bk => ({ k: bk.k, h: Math.round(blockH(bk, mode === 'A1' ? rightW : CW, TS)) })) });
      /* rysunki: wspólna skala; w A1 w lewej kolumnie, w A2 i B wyśrodkowane */
      const viewsAvail = mode === 'A2' ? natAt(viewW) : avail;
      const nat = views.map(v => v.h * viewW / v.w);
      const k = Math.min(1, (viewsAvail - views.length * (capH + gap)) / Math.max(1, U.sum(nat)));
      let y = yB;
      for (let i = 0; i < views.length; i++) {
        const v = views[i], h = Math.max(14, nat[i] * k), w = Math.min(viewW, v.w * h / v.h), x = mode === 'A1' ? X0 : X0 + (CW - w) / 2;
        L.font(10, true); L.doc.setTextColor(20, 20, 20); L.doc.text(T(v.t), x, y + 3.4); y += capH;
        if (v.ends) { const ew = w / v.ends.length - 2; for (let j = 0; j < v.ends.length; j++) await L.svg(v.ends[j], { x: x + j * (ew + 4), y, w: ew, h, frame: true }); }
        else await L.svg(v.svg, { x, y, w, h, frame: true });
        y += h + gap;
      }
      const putBlocks = (bs = blocks) => { for (const bk of bs) { L.text(bk.title, { size: 10, bold: true, after: 0.5 }); L.table(bk.cols, bk.rows, { size: TS }); if (bk.box) L.box([bk.box], { size: TS }); } };
      if (mode === 'A1') { L.col(X0 + leftW + 5, rightW, yB); putBlocks(); L.endCol(); }
      else if (mode === 'A2' && split) {
        const yt = y + 1; L.col(X0, split[0], yt); putBlocks([blocks[0]]); L.endCol();
        L.col(X0 + split[0] + 5, split[1], yt); putBlocks(blocks.slice(1)); L.endCol();
      }
      else if (mode === 'A2') { L.y = y + 1; putBlocks(); }
      else {
        L.newPage('l', '5. Karty części');
        const a2 = L.bottom - L.y;
        if (blocks.length > 1 && U.sum(blocks, bk => blockH(bk, CW, TS)) > a2) {
          const lw2 = CW * 0.56, rw2 = CW - lw2 - 5, yt = L.y;
          L.col(X0, lw2, yt); putBlocks([blocks[0]]); L.endCol();
          L.col(X0 + lw2 + 5, rw2, yt); putBlocks(blocks.slice(1)); L.endCol();
        } else putBlocks();
      }
    }
    L.cont = null;
  }

  function secQueue(L, p, r) {
    L.h1('6. Obróbka – kolejka warsztatowa', 'obrobka');
    L.text('Kolejność: (1) cięcie wg planu rozkroju, (2) skosy i formatowanie, (3) wręby, czopy, (4) gniazda i wpusty, (5) wiercenie, (6) fazy, (7) etykiety, (9) wykończenie.', { size: 10 });
    DOC.queue(p, r).forEach(q => { L.h2(q.stock); L.table([{ h: 'ID', w: 16 }, { h: 'Nazwa', w: 64 }, { h: 'Szt.', w: 12 }, { h: 'Długość', w: 20 }, { h: 'Operacje poza cięciem', w: 68 }], q.fams.map(x => [{ t: x.id, b: true }, x.name, String(x.qty), f1(x.L), U.uniq(x.ops).join(', ') || '—'])); });
    L.text('Profil narzędzi (preferencja): ' + (p.tools || []).map(id => (CAT.tools.find(t => t[0] === id) || [id, id])[1]).join(', '), { size: 10 });
    L.h2('Połączenia – opis, wstawianie, tolerancje', 'polaczenia', { toc: true });
    L.text('Te same ID co na kartach części i w krokach montażu. Tolerancje dotyczą rzeczywistego, zmierzonego materiału.', { size: 10 });
    L.table([{ h: 'ID', w: 12 }, { h: 'Połączenie i opis', w: 70 }, { h: 'Części', w: 34 }, { h: 'Łączniki', w: 34 }, { h: 'Wstawianie · tolerancja', w: 32 }],
      r.B.joints.map(j => DOC.joint(r, j)).map(j => [{ t: j.id, b: true }, j.name + (j.desc ? ' – ' + j.desc : ''), DOC.idRanges(String(j.a).split(/,\s*/).concat(String(j.b).split(/,\s*/)).filter(Boolean)), j.hw.join('; ') || '—', j.insert + ' · ' + j.tol]), { size: 9 });
  }

  async function secAssembly(L, p, r, prog) {
    L.h1('7. Montaż krok po kroku', 'montaz');
    const ws = r.B.steps.filter(s => s.stageEff === 'warsztat'), ms = r.B.steps.filter(s => s.stageEff !== 'warsztat');
    L.text(`Etapy: 1. garaż / warsztat (${ws.length} kroków) → 2. pakowanie i transport → 3. miejsce docelowe (${ms.length} kroków). Na rysunkach: nowe części pomarańczowe, zamontowane szare, strzałka – kierunek wstawiania; ta sama perspektywa w każdym kroku.`);
    L.h2('Pakiety i transport');
    L.table([{ h: 'Pakiet', w: 16 }, { h: 'Podzespół', w: 50 }, { h: 'Części', w: 14 }, { h: 'Gabaryt [mm]', w: 36 }, { h: 'Masa', w: 16 }, { h: 'Drzwi / pojazd', w: 24 }, { h: 'Złożenie', w: 28 }],
      r.packages.map(k => [{ t: k.no, b: true }, `${k.id} ${k.mod.name}`, String(k.parts.length), k.dims.map(f1).join(' × '), '≈ ' + U.fmt(k.mass, 0) + ' kg', `${k.fitsDoor ? 'tak' : 'NIE'} / ${k.fitsCar ? 'tak' : 'NIE'}`, k.prefabOk ? 'w garażu' : 'na miejscu']));
    L.h2('Lista przed wyjazdem');
    DOC.departure(p, r).forEach(d => L.text('☐ ' + d.text));
    for (const st of r.B.steps) {
      prog && prog('Krok ' + st.id);
      L.cont = null; L.newPage('l', '7. Montaż');
      L.toc.push({ title: `${st.id} ${st.title}`, page: L.page(), level: 2 }); L.anchors['step-' + st.n] = L.page();
      L.text(`${st.id} · ${st.title}`, { size: 14, bold: true, after: 0.5 });
      L.text(`${DOC.modName(r, st.mod)} · ${st.stageEff === 'warsztat' ? 'garaż / warsztat' : 'miejsce docelowe'}${st.stageWhy ? ' – ' + st.stageWhy : ''}`, { size: 10, color: [90, 90, 90] });
      L.cont = st.id + ' · ' + st.title;
      const y0 = L.y, X0 = L.M, imgW = L.cw * 0.66;
      await L.svg(D.stepView(r, st, { w: 900, h: 560 }).svg, { x: X0, y: y0, w: imgW, h: L.bottom - y0, frame: true });
      /* prawa kolumna: zbliżenie, części, łączniki, narzędzia, czynności i kontrola */
      const cu = AS.app.closeUp(r, st);
      const colX = X0 + imgW + 4, colW = L.cw - imgW - 4;
      let yc = y0;
      if (cu) { await L.svg(cu, { x: colX, y: y0, w: colW, h: 52, frame: true }); yc = y0 + 55; }
      L.col(colX, colW, yc);
      L.text('Części:', { bold: true, size: 10, after: 0.3 }); AS.app.stepParts(st).forEach(x => L.text(x, { size: 10, after: 0.3 }));
      if (st.hw && st.hw.length) { L.text('Łączniki:', { bold: true, size: 10, after: 0.3 }); AS.app.stepHw(st).forEach(x => L.text(x, { size: 10, after: 0.3 })); }
      if (st.tools && st.tools.length) L.text('Narzędzia: ' + st.tools.map(id => shortTool((CAT.tools.find(t => t[0] === id) || [id, id])[1])).join(', '), { size: 10 });
      L.y += 1.5; L.text('Czynności:', { bold: true, size: 10, after: 0.3 });
      st.text.forEach((t, i) => L.text(`${i + 1}. ${t}`, { size: 10, after: 0.6 }));
      if (st.check) { L.y += 1; L.box(['Sprawdź: ' + st.check], { size: 10, fill: [232, 244, 236], stroke: [46, 125, 80] }); }
      L.endCol();
    }
    L.cont = null;
  }

  function secLabels(L, p, r) {
    L.h1('8. Etykiety części', 'etykiety');
    L.text('Wytnij i przyklej na stronie C (niewidocznej) przy końcu L. ▲ = baza (koniec L + krawędź D), „Z” = strona zewnętrzna.', { size: 10 });
    const labs = DOC.labels(p, r), cols = 3, w = L.cw / cols, h = 26;
    labs.forEach((l, i) => {
      const c = i % cols; if (c === 0) { if (L.y + h > L.bottom) L.newPage('p'); }
      const x = L.M + c * w, y = L.y, doc = L.doc;
      doc.setDrawColor(120, 120, 120); doc.setLineDashPattern([1, 1], 0); doc.rect(x + 1, y, w - 2, h - 2); doc.setLineDashPattern([], 0);
      L.font(14, true); doc.setTextColor(20, 20, 20); doc.text(T(l.id + (l.hand !== '—' ? '  ' + l.hand : '')), x + 3, y + 6);
      L.font(10, false); doc.text(doc.splitTextToSize(T(l.name), w - 6)[0], x + 3, y + 11);
      doc.text(T(`${l.dims} · ${l.pkg} · ${l.steps}`), x + 3, y + 16); doc.text(T(`${l.project} · ${l.rev}`).slice(0, 48), x + 3, y + 21);
      if (c === cols - 1 || i === labs.length - 1) L.y += h;
    });
  }

  function secControl(L, p, r) {
    L.h1('9. Kontrola jakości i status', 'kontrola');
    L.text(`Status: ${r.status} – ${PJ.STATUS[r.status]}`, { bold: true });
    L.table([{ h: 'Bramka', w: 60 }, { h: 'Wynik', w: 18 }, { h: 'Szczegóły', w: 102 }], DOC.gates(p, r).map(gt => [gt.name, { t: gt.ok ? (gt.warn ? 'uwaga' : 'OK') : 'BŁĄD', b: true, color: gt.ok ? [30, 110, 50] : [180, 30, 20] }, gt.detail]));
    const iss = r.B.issues.filter(i => i.level !== 'info');
    if (iss.length) { L.h2('Błędy i ostrzeżenia'); L.table([{ h: 'Miejsce', w: 30 }, { h: 'Problem', w: 60 }, { h: 'Skutek', w: 40 }, { h: 'Naprawa', w: 50 }], iss.map(i => [i.where || '', (i.level === 'error' ? 'BŁĄD: ' : 'Uwaga: ') + i.msg, i.why || '', i.fix || ''])); }
    L.h2('Do potwierdzenia przed warsztatem');
    L.table([{ h: '', w: 8 }, { h: 'Kontrola', w: 110 }, { h: 'Notatka / źródło', w: 62 }], r.verify.map(v => [v.done ? '☑' : '☐', v.text, v.note || '']));
  }

  function secCosts(L, p, r) {
    L.h1('10. Koszty', 'koszty');
    const t = r.costTotals, zl = v => U.isNum(v) ? v.toFixed(2).replace('.', ',') + ' zł' : 'nie wyceniono';
    L.table([{ h: 'Pozycja', w: 82 }, { h: 'Jedn.', w: 14 }, { h: 'Ilość', w: 16 }, { h: 'Cena jedn.', w: 24 }, { h: 'Wartość', w: 26 }, { h: 'Tryb', w: 18 }],
      r.costLines.map(l => [l.name + (l.est ? ' (szac.)' : '') + (l.garage ? ' (z garażu)' : ''), l.unit || '', l.mode === 'manual' ? '—' : f1(l.qty), l.mode === 'manual' ? '—' : zl(l.price), { t: zl(l.val), b: true }, l.mode === 'manual' ? 'RĘCZNY' : 'AUTO']));
    L.table([{ h: 'Kategoria', w: 100 }, { h: 'Suma', w: 80 }], Object.entries(K.CATS).map(([k, n]) => [n, zl(t.byCat[k] || 0)]).concat([[{ t: 'RAZEM' + (t.complete ? '' : ' (NIEPEŁNE)'), b: true }, { t: `${zl(t.total)} (netto ${zl(t.netto)}, brutto ${zl(t.brutto)})`, b: true }]]), { zebra: false });
    if (!t.complete) L.box([`Koszt niepełny: ${t.missing} pozycji bez ceny („nie wyceniono”) – nie są wliczone w sumę.`]);
  }

  /* ---------- okno eksportu ---------- */
  PDF.run = async variant => {
    const A = AS.app, S = A.S;
    if (!S.r) return A.toast('Brak modelu do eksportu.', 'err');
    A.toast('Generuję PDF…');
    try {
      const res = await PDF.build(S.p, S.r, variant, m => { S.pdfProg = m; });
      const blob = res.doc.output('blob');
      PDF.last = { blob, pages: res.pages, variant };
      await A.download(A.fileName('pdf').replace(/\.pdf$/, '-' + variant + '.pdf'), blob);
    } catch (e) { console.error(e); A.toast('Eksport nie powiódł się: ' + e.message, 'err'); }
  };
  PDF.dialog = async () => {
    const A = AS.app, S = A.S, r = S.r; if (!r) return A.toast('Brak modelu do eksportu.', 'err');
    const ready = r.status === 'GOTOWE DO WARSZTATU';
    const v = await A.modal({ title: 'Eksport dokumentacji', body: `${ready ? `<p>Status <b>GOTOWE DO WARSZTATU</b> (${U.esc(r.approved.rev)}).</p>` : `<div class="box warn">Status <b>${U.esc(r.status)}</b>: eksport „gotowe do warsztatu” jest zablokowany. Możesz pobrać <b>wersję roboczą</b> z listą braków (znak wodny na każdej stronie).</div>`}
      <p>Wybierz zestaw. Rysunki są wektorowe (z tych samych brył co model 3D), A4, czcionka z polskimi znakami.</p>`,
    buttons: [{ label: 'Anuluj', v: null }, { label: 'CSV (BOM, zakupy, koszty)', v: 'csv' }, { label: 'JSON projektu', v: 'json' }, { label: 'PDF zakupy', v: 'zakupy' }, { label: 'PDF montaż', v: 'montaz' }, { label: 'PDF warsztat', v: 'warsztat' }, { label: 'PDF pełny', v: 'pelny', primary: true }] });
    if (!v) return;
    if (v === 'csv') return A.download(A.fileName('csv'), DOC.csv(S.p, r));
    if (v === 'json') return A.download(A.fileName('json'), PJ.serialize(S.p, false));
    return PDF.run(v);
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
