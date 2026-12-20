/* Asystent Stolarski 2.0 – rozkrój.
   1D (deski, kantówki, rolki): heurystyka FFD z wyborem długości handlowej; liczy rzeczywisty rzaz, docięcie końców i naddatek.
   2D (płyty): układ gilotynowy pasami – każdy podział da się wykonać pilarką z prowadnicą; uwzględnia rzaz, obrzeże i kierunek włókien.
   To heurystyki, nie gwarantowane optimum – tak też są opisane w raporcie. */
(function (g) {
  'use strict';
  const AS = g.AS || (g.AS = {});
  const U = AS.util;
  const C = AS.cutting = {};

  /* zużycie listwy: suma kawałków + rzaz po każdym kawałku, chyba że kawałek kończy się dokładnie na końcu */
  C.used = (pieces, kerf, cap) => {
    const s = U.sum(pieces, p => p.len);
    const cuts = pieces.length;
    const u = s + kerf * cuts;
    if (u > cap + 1e-6 && u - kerf <= cap + 1e-6) return u - kerf; // ostatni kawałek dochodzi do końca – bez rzazu
    return u;
  };

  /* pieces: [{id,len,label}], options: [{stockId,len,garage,avail}] settings {kerf,trim,allow,minRest} */
  C.linear = (pieces, options, set) => {
    const kerf = set.kerf || 0, trim = set.trim || 0, allow = set.allow || 0, minRest = set.minRest == null ? 300 : set.minRest;
    const list = pieces.map(p => Object.assign({}, p, { cutLen: p.len + allow })).sort((a, b) => b.cutLen - a.cutLen || a.id.localeCompare(b.id));
    const opts = options.map(o => Object.assign({ left: o.avail == null ? Infinity : o.avail }, o));
    const bars = [], unplaced = [];
    const cap = len => len - 2 * trim;
    const fits = (bar, p) => C.used(bar.pieces.concat([{ len: p.cutLen }]), kerf, bar.cap) <= bar.cap + 1e-6;
    for (const p of list) {
      let bar = null;
      // najlepsze dopasowanie w otwartych sztukach (najmniejsza reszta)
      let bestRest = Infinity;
      bars.forEach(b => { if (fits(b, p)) { const r = b.cap - C.used(b.pieces.concat([{ len: p.cutLen }]), kerf, b.cap); if (r < bestRest) { bestRest = r; bar = b; } } });
      if (!bar) {
        // nowa sztuka: najpierw zapas z garażu, potem najkrótsza długość handlowa mieszcząca kawałek
        // i jak najwięcej z pozostałych największych kawałków
        const rest = list.filter(q => !q._placed && q !== p);
        let best = null;
        opts.filter(o => o.left > 0 && cap(o.len) >= p.cutLen - 1e-6).forEach(o => {
          const sim = [{ len: p.cutLen }];
          for (const q of rest) if (C.used(sim.concat([{ len: q.cutLen }]), kerf, cap(o.len)) <= cap(o.len) + 1e-6) sim.push({ len: q.cutLen });
          const util = U.sum(sim, x => x.len) / o.len;
          const score = (o.garage ? 10 : 0) + util;
          if (!best || score > best.score + 1e-9 || (Math.abs(score - best.score) < 1e-9 && o.len < best.o.len)) best = { o, score };
        });
        if (!best) { unplaced.push(p); p._placed = true; continue; }
        best.o.left--;
        bar = { stockId: best.o.stockId, len: best.o.len, cap: cap(best.o.len), garage: !!best.o.garage, pieces: [] };
        bars.push(bar);
      }
      bar.pieces.push({ id: p.id, fam: p.fam, len: p.cutLen, fin: p.len, label: p.label, ang: p.ang });
      p._placed = true;
    }
    bars.forEach((b, i) => {
      let x = trim;
      b.pieces.forEach((q, k) => { q.x = x; q.order = k + 1; x += q.len + kerf; });
      const used = C.used(b.pieces, kerf, b.cap);
      b.kerfTotal = used - U.sum(b.pieces, q => q.len);
      b.rest = b.len - 2 * trim - used;
      b.trimTotal = 2 * trim;
      b.usefulRest = b.rest >= minRest;
      b.util = U.sum(b.pieces, q => q.fin) / b.len;
      b.no = i + 1;
    });
    const tot = U.sum(bars, b => b.len), useful = U.sum(bars, b => U.sum(b.pieces, q => q.fin));
    return { bars, unplaced, total: tot, useful, waste: tot - useful, wastePct: tot ? (tot - useful) / tot : 0, heuristic: 'FFD + dobór długości handlowej' };
  };

  /* 2D gilotynowo, pasy wzdłuż długości arkusza.
     pieces: [{id,l,w,grain}] – l wzdłuż włókien/długości części */
  C.sheet = (pieces, sheet, set) => {
    const kerf = set.kerf || 0, trim = sheet.trim == null ? 10 : sheet.trim;
    const SL = sheet.L - 2 * trim, SW = sheet.W - 2 * trim;
    const list = pieces.map(p => Object.assign({}, p)).sort((a, b) => Math.max(b.l, b.w) - Math.max(a.l, a.w) || b.l * b.w - a.l * a.w);
    const sheets = [], unplaced = [];
    const orient = p => {
      const o = [{ x: p.l, y: p.w, rot: false }];
      if (!(p.grain && sheet.grain)) o.push({ x: p.w, y: p.l, rot: true });
      return o.filter(q => q.x <= SL + 1e-6 && q.y <= SW + 1e-6);
    };
    const tryPlace = (sh, p) => {
      let best = null;
      for (const o of orient(p)) {
        for (const s of sh.strips) {
          if (o.y <= s.h + 1e-6 && s.used + o.x <= SL + 1e-6) { const waste = (s.h - o.y) * o.x; if (!best || waste < best.waste) best = { s, o, waste }; }
        }
      }
      if (best) { const r = { id: p.id, fam: p.fam, x: trim + best.s.used, y: trim + best.s.y, w: best.o.x, h: best.o.y, rot: best.o.rot }; best.s.used += best.o.x + kerf; best.s.items.push(r); return r; }
      // nowy pas
      const usedH = sh.strips.reduce((m, s) => Math.max(m, s.y + s.h + kerf), 0);
      const os = orient(p).sort((a, b) => a.y - b.y);
      for (const o of os) {
        if (usedH + o.y <= SW + 1e-6) {
          const s = { y: usedH, h: o.y, used: o.x + kerf, items: [] };
          const r = { id: p.id, fam: p.fam, x: trim, y: trim + usedH, w: o.x, h: o.y, rot: o.rot }; s.items.push(r); sh.strips.push(s); return r;
        }
      }
      return null;
    };
    for (const p of list) {
      let r = null;
      for (const sh of sheets) { r = tryPlace(sh, p); if (r) break; }
      if (!r) {
        if (!orient(p).length) { unplaced.push(p); continue; }
        const sh = { strips: [] }; sheets.push(sh); r = tryPlace(sh, p);
        if (!r) { unplaced.push(p); sheets.pop(); }
      }
    }
    const out = sheets.map((sh, i) => {
      const rects = [].concat(...sh.strips.map(s => s.items));
      const area = U.sum(rects, r => r.w * r.h);
      return { no: i + 1, L: sheet.L, W: sheet.W, trim, rects, strips: sh.strips.map(s => ({ y: trim + s.y, h: s.h })), util: area / (sheet.L * sheet.W) };
    });
    const tot = out.length * sheet.L * sheet.W, useful = U.sum(pieces, p => p.l * p.w);
    return { sheets: out, unplaced, total: tot, useful, wastePct: tot ? (tot - useful) / tot : 0, heuristic: 'gilotynowo pasami (każde cięcie przelotowe)' };
  };

  /* plan dla całego projektu z rodzin części */
  C.plan = (project, built) => {
    const set = project.cut, stock = project.stock;
    const bySect = U.groupBy(built.parts, p => p.sect);
    const res = { lin: [], sheets: [], rolls: [], area: [], order: [], unit: [], errors: [] };
    Object.keys(bySect).forEach(sect => {
      const parts = bySect[sect];
      const items = stock.filter(s => s.sect === sect);
      const st = items.find(s => !s.garage) || items[0];
      if (!st) { res.errors.push('Brak surowca ' + sect); return; }
      if (st.kind === 'lin' || st.kind === 'roll') {
        const options = [];
        items.forEach(s => (s.lengths || []).forEach(len => options.push({ stockId: s.id, len, garage: !!s.garage, avail: s.garage ? (s.qty || 0) : null })));
        const r = C.linear(parts.map(p => ({ id: p.id, fam: p.fam, len: p.L, label: p.name })), options, st.kind === 'roll' ? { kerf: 0, trim: 0, allow: 0, minRest: 500 } : set);
        r.sect = sect; r.stock = st;
        (st.kind === 'lin' ? res.lin : res.rolls).push(r);
        Object.values(U.groupBy(r.unplaced, u => u.fam || u.id)).forEach(g => res.errors.push(`${g[0].fam || g[0].id}${g.length > 1 ? ` (${g.length} szt.)` : ''}: ${U.fmt(g[0].len)} mm nie mieści się w żadnej długości ${st.name}.`));
      } else if (st.kind === 'sheet') {
        const r = C.sheet(parts.map(p => ({ id: p.id, fam: p.fam, l: p.L, w: p.W, grain: p.grainLock !== false })), st, set);
        r.sect = sect; r.stock = st; res.sheets.push(r);
        r.unplaced.forEach(u => res.errors.push(`${u.id}: ${U.fmt(u.l)}×${U.fmt(u.w)} mm nie mieści się na arkuszu ${st.name}.`));
      } else if (st.kind === 'area') {
        const a = U.sum(parts, p => p.L * p.W) / 1e6;
        res.area.push({ sect, stock: st, m2: a, packs: Math.ceil(a * (1 + (st.waste || 0)) / st.pack - 1e-9), parts });
      } else if (st.kind === 'order') {
        res.order.push({ sect, stock: st, parts, m2: U.sum(parts, p => p.L * p.W) / 1e6 });
      } else if (st.kind === 'unit') {
        res.unit.push({ sect, stock: st, parts, n: parts.length });
      }
    });
    return res;
  };

  /* lista zakupów surowca z planu (bez podwójnego liczenia części gotowych) */
  C.purchases = (plan) => {
    const out = [];
    plan.lin.concat(plan.rolls).forEach(r => {
      const byLen = U.groupBy(r.bars, b => b.stockId + '@' + b.len);
      Object.keys(byLen).forEach(k => {
        const b0 = byLen[k][0]; const st = r.stock; const garage = byLen[k][0].garage;
        out.push({ src: k, stockId: b0.stockId, sect: r.sect, name: `${st.name} – ${U.fmt(b0.len)} mm`, unit: 'szt', qty: byLen[k].length, mb: byLen[k].length * b0.len / 1000, len: b0.len, garage, cat: st.cat });
      });
    });
    plan.sheets.forEach(r => out.push({ src: r.stock.id + '@arkusz', stockId: r.stock.id, sect: r.sect, name: `${r.stock.name} ${U.fmt(r.stock.L)}×${U.fmt(r.stock.W)}`, unit: 'szt', qty: r.sheets.length, m2: r.sheets.length * r.stock.L * r.stock.W / 1e6, cat: r.stock.cat }));
    plan.area.forEach(a => out.push({ src: a.stock.id + '@op', stockId: a.stock.id, sect: a.sect, name: a.stock.name, unit: 'op.', qty: a.packs, m2: a.m2, cat: a.stock.cat }));
    plan.order.forEach(o => out.push({ src: o.stock.id + '@m2', stockId: o.stock.id, sect: o.sect, name: o.stock.name + ` (${o.parts.length} szt. na wymiar)`, unit: o.stock.priceUnit === 'm2' ? 'm²' : 'szt', qty: o.stock.priceUnit === 'm2' ? Math.round(o.m2 * 100) / 100 : o.parts.length, m2: o.m2, cat: o.stock.cat }));
    plan.unit.forEach(u => out.push({ src: u.stock.id + '@szt', stockId: u.stock.id, sect: u.sect, name: u.stock.name, unit: 'szt', qty: u.n, cat: u.stock.cat }));
    return out;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
