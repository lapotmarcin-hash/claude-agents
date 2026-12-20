/* Asystent Stolarski 2.0 – model części i połączeń (jedyny stan projektu dla 2D/3D, BOM, rozkroju, montażu i kosztów).
   Układ lokalny części: x = długość (koniec L: x=0, koniec P: x=L), y = szerokość (krawędź D: y=0, krawędź B: y=W),
   z = grubość (strona C: z=0, strona A: z=T). Baza pomiarowa: koniec L i krawędź D.
   Układ świata: X w prawo, Y w górę, Z do patrzącego (przód). */
(function (g) {
  'use strict';
  const AS = g.AS || (g.AS = {});
  const U = AS.util, V = U.v;
  const M = AS.model = {};

  /* ---------- pomocnicze kształty ---------- */
  /* zarys z kątami końców: kąt między linią cięcia a krawędzią D (90 = prostopadle).
     Kąt < 90 przy końcu L: krawędź B krótsza (skos „do środka”). */
  M.endCutOutline = (Lb, W, angL = 90, angP = 90) => {
    const cl = W / Math.tan(angL * Math.PI / 180), cp = W / Math.tan(angP * Math.PI / 180);
    let pts = [[0, 0], [Lb, 0], [Lb - cp, W], [cl, W]];
    const bb = U.p2.bbox(pts); pts = pts.map(([x, y]) => [x - bb.x0, y]);
    return pts;
  };

  /* przycięcie wielokąta do prostokąta (Sutherland–Hodgman) */
  M.clipRect = (poly, r) => {
    const clip = (pts, inside, inter) => { const out = []; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const ia = inside(a), ib = inside(b); if (ia) out.push(a); if (ia !== ib) out.push(inter(a, b)); } return out; };
    const lx = (x0) => (a, b) => { const t = (x0 - a[0]) / (b[0] - a[0]); return [x0, a[1] + t * (b[1] - a[1])]; };
    const ly = (y0) => (a, b) => { const t = (y0 - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), y0]; };
    let p = poly;
    p = clip(p, q => q[0] >= r.x0 - 1e-9, lx(r.x0)); if (!p.length) return p;
    p = clip(p, q => q[0] <= r.x1 + 1e-9, lx(r.x1)); if (!p.length) return p;
    p = clip(p, q => q[1] >= r.y0 - 1e-9, ly(r.y0)); if (!p.length) return p;
    p = clip(p, q => q[1] <= r.y1 + 1e-9, ly(r.y1));
    return p;
  };
  /* zastrzał (ukośnik) o szerokości w wzdłuż osi p0→p1, przycięty do prostokąta ramy (płaszczyzna 2D a,y).
     Zwraca zarys w układzie lokalnym zastrzału (x wzdłuż osi) i dane do przeniesienia do świata. */
  M.brace = (p0, p1, w, rect) => {
    const d = [p1[0] - p0[0], p1[1] - p0[1]], l = Math.hypot(d[0], d[1]); const u = [d[0] / l, d[1] / l], n = [-u[1], u[0]];
    const ext = l + 4 * w;
    const c0 = [p0[0] - u[0] * 2 * w, p0[1] - u[1] * 2 * w];
    const strip = [[c0[0] - n[0] * w / 2, c0[1] - n[1] * w / 2], [c0[0] + u[0] * ext - n[0] * w / 2, c0[1] + u[1] * ext - n[1] * w / 2], [c0[0] + u[0] * ext + n[0] * w / 2, c0[1] + u[1] * ext + n[1] * w / 2], [c0[0] + n[0] * w / 2, c0[1] + n[1] * w / 2]];
    const poly = M.clipRect(strip, rect);
    const loc = poly.map(q => [(q[0] - c0[0]) * u[0] + (q[1] - c0[1]) * u[1], (q[0] - c0[0]) * n[0] + (q[1] - c0[1]) * n[1] + w / 2]);
    const mu = Math.min(...loc.map(q => q[0]));
    const out = loc.map(q => [q[0] - mu, q[1]]);
    const origin2 = [c0[0] + u[0] * mu - n[0] * w / 2, c0[1] + u[1] * mu - n[1] * w / 2];
    return { outline: out, L: Math.max(...out.map(q => q[0])), W: w, origin2, u, n, angle: Math.atan2(u[1], u[0]) * 180 / Math.PI };
  };

  /* ---------- kontekst budowy ---------- */
  M.ctx = (P, project) => {
    const stock = project.stock;
    const B = { P, project, parts: [], joints: [], hw: [], steps: [], mods: [], dims: [], verify: [], issues: [], notes: [], sections: [], meta: {} };
    B.sect = s => { const d = AS.catalog.sectDims(stock, s); if (!d) throw new Error('Brak surowca ' + s + ' w katalogu'); return d; };
    B.stockOf = s => stock.find(x => x.sect === s && !x.garage);
    B.mod = (key, name, o = {}) => { if (!B.mods.find(m => m.key === key)) B.mods.push(Object.assign({ key, name, stage: 'warsztat' }, o)); return key; };
    B.part = o => {
      const p = Object.assign({ ops: [], layer: 'konstrukcja', hand: null, mat: 'drewno' }, o);
      p.o = o.o || [0, 0, 0];
      p.M = U.basis(o.x || [1, 0, 0], o.y || [0, 1, 0]);
      if (!p.outline) p.outline = U.p2.rect(0, 0, p.L, p.W);
      if (!p.solids) p.solids = [{ pts: p.outline, z0: 0, z1: p.T }];
      B.parts.push(p); return p;
    };
    B.op = (p, op) => { p.ops.push(op); return op; };
    B.hwAdd = (key, qty, why, jkey) => { if (qty > 0) B.hw.push({ key, qty, why, j: jkey || null }); };
    B.joint = o => { const j = Object.assign({ hw: [] }, o); B.joints.push(j); (j.hw || []).forEach(([k, q]) => B.hwAdd(k, q, j.name, j.key)); return j; };
    B.step = o => { const s = Object.assign({ add: [], hw: [], tools: [], text: [], stage: 'miejsce' }, o); B.steps.push(s); return s; };
    B.dim = o => B.dims.push(o);
    B.issue = (level, where, msg, why, fix, extra) => B.issues.push(Object.assign({ level, where, msg, why, fix }, extra || {}));
    B.verifyItem = (key, text, why) => B.verify.push({ key, text, why });
    return B;
  };

  /* ---------- część-prostopadłościan z pudełka w świecie ----------
     Lax / Wax: oś świata dla długości i szerokości, np. '+y', '-z'. Grubość = Lax × Wax. */
  const axv = s => { const v = [0, 0, 0]; v['xyz'.indexOf(s[1])] = s[0] === '-' ? -1 : 1; return v; };
  M.boxPart = (B, o) => {
    const xl = axv(o.Lax), yl = axv(o.Wax), zl = V.cross(xl, yl);
    const idx = v => v.findIndex(c => c !== 0);
    const ext = v => { const a = 'xyz'[idx(v)]; return o.box[a][1] - o.box[a][0]; };
    const org = [0, 1, 2].map(i => { const a = 'xyz'[i]; const s = xl[i] || yl[i] || zl[i]; return s > 0 ? o.box[a][0] : o.box[a][1]; });
    const q = Object.assign({}, o, { L: ext(xl), W: ext(yl), T: ext(zl), o: org, x: xl, y: yl });
    delete q.box; delete q.Lax; delete q.Wax;
    return B.part(q);
  };
  /* ściana części, na którą wskazuje normalna świata */
  M.faceOf = (p, nWorld) => {
    const d = [V.dot(nWorld, p.M[0]), V.dot(nWorld, p.M[1]), V.dot(nWorld, p.M[2])];
    const i = d.map(Math.abs).indexOf(Math.max(...d.map(Math.abs)));
    return [['L', 'P'], ['D', 'B'], ['C', 'A']][i][d[i] > 0 ? 1 : 0];
  };
  M.FACE = { A: 'strona A', C: 'strona C', B: 'krawędź B', D: 'krawędź D', L: 'czoło L', P: 'czoło P' };
  /* otwór zadany w świecie: wejście w punkcie w (na powierzchni), kierunek wiercenia dir (do wnętrza części) */
  M.holeAt = (p, w, dir, d, depth, purpose, j) => {
    const loc = U.toLocal(p, w);
    const face = M.faceOf(p, V.mul(dir, -1));
    const op = { t: 'hole', face, x: loc[0], y: loc[1], z: loc[2], d, depth: depth || null, why: purpose, j: j || null };
    p.ops.push(op); return op;
  };
  /* współrzędne operacji na danej ścianie (u,v) od bazy */
  M.faceUV = (p, op) => {
    const f = op.face;
    if (f === 'A' || f === 'C') return [op.x, op.y];
    if (f === 'B' || f === 'D') return [op.x, op.z];
    return [op.y, op.z];
  };
  M.faceDepthAxis = f => (f === 'A' || f === 'C') ? 2 : (f === 'B' || f === 'D') ? 1 : 0;

  /* ---------- geometria w świecie ---------- */
  M.solidWorld = (p, s) => {
    const bot = s.pts.map(([x, y]) => U.toWorld(p, [x, y, s.z0]));
    const top = s.pts.map(([x, y]) => U.toWorld(p, [x, y, s.z1]));
    return { bot, top };
  };
  M.partAABB = p => {
    let a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
    p.solids.forEach(s => { const w = M.solidWorld(p, s); w.bot.concat(w.top).forEach(q => { for (let i = 0; i < 3; i++) { if (q[i] < a[i]) a[i] = q[i]; if (q[i] > b[i]) b[i] = q[i]; } }); });
    return { min: a, max: b };
  };
  M.bbox = parts => {
    let a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity];
    parts.forEach(p => { const bb = p._aabb || M.partAABB(p); for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], bb.min[i]); b[i] = Math.max(b[i], bb.max[i]); } });
    return { min: a, max: b, size: V.sub(b, a) };
  };

  /* ---------- kolizje (SAT na wypukłych otoczkach brył) ---------- */
  const solidSAT = (p, s) => {
    const hull = U.p2.hull(s.pts);
    const verts = [];
    hull.forEach(([x, y]) => { verts.push(U.toWorld(p, [x, y, s.z0])); verts.push(U.toWorld(p, [x, y, s.z1])); });
    const ex = p.M[2], axes = [ex], edges = [ex];
    for (let i = 0; i < hull.length; i++) {
      const a = hull[i], b = hull[(i + 1) % hull.length];
      const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]); if (l < 1e-9) continue;
      const dw = V.add(V.mul(p.M[0], d[0] / l), V.mul(p.M[1], d[1] / l));
      edges.push(dw); axes.push(V.cross(dw, ex));
    }
    return { verts, axes, edges };
  };
  const proj = (vs, ax) => { let lo = Infinity, hi = -Infinity; for (const v of vs) { const d = V.dot(v, ax); if (d < lo) lo = d; if (d > hi) hi = d; } return [lo, hi]; };
  M.penetration = (A, Bs) => {
    let best = Infinity;
    const test = ax => {
      const l = V.len(ax); if (l < 1e-6) return true; const n = V.mul(ax, 1 / l);
      const [a0, a1] = proj(A.verts, n), [b0, b1] = proj(Bs.verts, n);
      const o = Math.min(a1, b1) - Math.max(a0, b0);
      if (o < best) best = o; return o > 0;
    };
    for (const ax of A.axes) if (!test(ax)) return 0;
    for (const ax of Bs.axes) if (!test(ax)) return 0;
    for (const e1 of A.edges) for (const e2 of Bs.edges) if (!test(V.cross(e1, e2))) return 0;
    return Math.max(0, best);
  };
  M.collisions = (parts, allowPairs, tol = 0.6) => {
    const out = [];
    const items = parts.filter(p => p.layer !== 'pokrycie' && p.layer !== 'siatka' && !p.noCollide);
    items.forEach(p => { p._aabb = M.partAABB(p); p._sat = null; });
    const sorted = items.slice().sort((a, b) => a._aabb.min[0] - b._aabb.min[0]);
    for (let i = 0; i < sorted.length; i++) {
      const a = sorted[i];
      for (let j = i + 1; j < sorted.length; j++) {
        const b = sorted[j];
        if (b._aabb.min[0] > a._aabb.max[0] - tol) break;
        let ov = true; for (let k = 1; k < 3; k++) if (b._aabb.min[k] > a._aabb.max[k] - tol || a._aabb.min[k] > b._aabb.max[k] - tol) ov = false;
        if (!ov) continue;
        if (allowPairs.has(a.uid + '|' + b.uid) || allowPairs.has(b.uid + '|' + a.uid)) continue;
        a._sat = a._sat || a.solids.map(s => solidSAT(a, s));
        b._sat = b._sat || b.solids.map(s => solidSAT(b, s));
        let pen = 0;
        for (const sa of a._sat) for (const sb of b._sat) pen = Math.max(pen, M.penetration(sa, sb));
        if (pen > tol) out.push({ a, b, pen });
      }
    }
    return out;
  };

  /* ---------- sygnatura części (grupowanie tylko w pełni identycznych) ---------- */
  const rr = v => Math.round(v * 10) / 10;
  M.signature = p => U.hash(JSON.stringify({
    s: p.sect, L: rr(p.L), W: rr(p.W), T: rr(p.T), h: p.hand,
    o: p.outline.map(q => q.map(rr)),
    so: p.solids.map(s => [s.pts.map(q => q.map(rr)), rr(s.z0), rr(s.z1)]),
    op: p.ops.filter(o => o.t !== 'mark').map(o => JSON.stringify(Object.keys(o).sort().filter(k => k !== 'j' && k !== 'why').map(k => [k, typeof o[k] === 'number' ? rr(o[k]) : o[k]]))).sort(), // kolejność operacji nie zmienia części
  }));

  /* ---------- rejestr stabilnych ID ---------- */
  M.registry = project => {
    const r = project.ids || (project.ids = {});
    ['P', 'M', 'J', 'H', 'K'].forEach(k => { r[k] = r[k] || {}; });
    r.next = r.next || { P: 1, M: 1, J: 1, H: 1, K: 1 };
    return r;
  };
  M.idFor = (reg, kind, key) => {
    if (!reg[kind][key]) { reg[kind][key] = kind + U.pad(reg.next[kind]++); }
    return reg[kind][key];
  };

  /* ---------- podział za długich elementów ---------- */
  M.maxLen = (stock, sect) => {
    const items = stock.filter(s => s.sect === sect);
    let m = 0; items.forEach(s => (s.lengths || []).forEach(l => { if (l > m) m = l; }));
    return m;
  };
  M.planSplit = (L, supports, maxL, stagger) => {
    const cuts = []; let start = 0; const sup = (supports || []).slice().sort((a, b) => a - b);
    let guard = 0;
    while (L - start > maxL + 1e-6 && guard++ < 20) {
      const cand = sup.filter(x => x > start + 300 && x - start <= maxL);
      if (!cand.length) return null;
      let c = cand[cand.length - 1];
      if (stagger && cand.length > 1) c = cand[cand.length - 2];
      cuts.push(c); start = c;
    }
    return cuts;
  };

  /* zastosowanie podziału (po zatwierdzeniu przez użytkownika) */
  M.applySplit = (B, p, cuts, how) => {
    const segs = [];
    const bounds = [0].concat(cuts, [p.L]);
    for (let i = 0; i < bounds.length - 1; i++) {
      const x0 = bounds[i], x1 = bounds[i + 1], Ls = x1 - x0;
      const q = Object.assign({}, p, {
        key: p.key + '-s' + (i + 1), name: p.name + ' – odcinek ' + (i + 1) + '/' + (bounds.length - 1), L: Ls,
        o: U.toWorld(p, [x0, 0, 0]), outline: U.p2.rect(0, 0, Ls, p.W), solids: null, ops: [], splitFrom: p.key, split: null,
      });
      q.solids = [{ pts: q.outline, z0: 0, z1: p.T }];
      q.M = p.M;
      p.ops.forEach(o => { if (U.isNum(o.x) && o.x >= x0 - 1e-6 && o.x <= x1 + 1e-6) q.ops.push(Object.assign({}, o, { x: o.x - x0 })); });
      segs.push(q);
    }
    const idx = B.parts.indexOf(p); B.parts.splice(idx, 1, ...segs);
    B.steps.forEach(s => { const k = s.add.indexOf(p); if (k >= 0) s.add.splice(k, 1, ...segs); });
    const remap = v => Array.isArray(v) ? v.flatMap(x => x === p ? segs : [x]) : (v === p ? segs.slice() : v);
    B.joints.forEach(j => { j.a = remap(j.a); j.b = remap(j.b); });
    if (B.touch) B.touch = B.touch.flatMap(([a, b]) => a === p ? segs.map(s => [s, b]) : b === p ? segs.map(s => [a, s]) : [[a, b]]);
    for (let i = 0; i < segs.length - 1; i++) {
      const at = cuts[i];
      B.joint({ key: 'split-' + p.key + '-' + (i + 1), type: 'styk', name: how.name || 'Styk na podporze', a: segs[i], b: segs[i + 1], geom: { at, support: how.support }, hw: how.hw || [], desc: how.desc || '' });
    }
    return segs;
  };

  /* ---------- kąty końców z obrysu (prawda geometryczna, nie deklaracja) ----------
     ang = kąt między linią cięcia a krawędzią długą (90° = cięcie proste), saw = nastawa piły od zera (90 − ang),
     cutLen = długość linii cięcia; sides = długości krawędzi D (y = min) i B (y = max) – dłuższy / krótszy bok. */
  M.endAngle = (p, end) => {
    const pts = p.outline, bb = U.p2.bbox(pts);
    let best = null;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      if (Math.abs(dy) < 1e-6 || len < 1) continue;
      const mx = (a[0] + b[0]) / 2;
      if ((end === 'L') !== (mx < (bb.x0 + bb.x1) / 2)) continue;
      if (!best || len > best.len) best = { len, a, b, dx, dy };
    }
    if (!best) return null;
    const ang = Math.atan2(Math.abs(best.dy), Math.abs(best.dx)) * 180 / Math.PI;
    /* od której krawędzi mierzony kąt ostry: D (y min) czy B (y max) */
    const lowX = best.a[1] < best.b[1] ? best.a[0] : best.b[0], highX = best.a[1] < best.b[1] ? best.b[0] : best.a[0];
    const longerAt = end === 'L' ? (lowX < highX ? 'D' : 'B') : (lowX > highX ? 'D' : 'B');
    return { ang, saw: 90 - ang, cutLen: best.len, from: longerAt, pts: [best.a, best.b] };
  };
  M.sides = p => {
    const bb = U.p2.bbox(p.outline); const pts = p.outline; let D = 0, Bq = 0;
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if (Math.abs(a[1] - b[1]) < 1e-6) { if (Math.abs(a[1] - bb.y0) < 0.5) D += Math.abs(b[0] - a[0]); else if (Math.abs(a[1] - bb.y1) < 0.5) Bq += Math.abs(b[0] - a[0]); } }
    return { D, B: Bq, long: Math.max(D, Bq), short: Math.min(D, Bq) };
  };

  /* ---------- finalizacja: podział, ID, BOM, kontrola spójności ---------- */
  M.finalize = (project, B) => {
    const reg = M.registry(project);
    const decisions = project.decisions || {};
    /* 1. elementy dłuższe niż dostępny surowiec (jeden komunikat na rodzaj części) */
    const reported = new Set();
    B.parts.slice().forEach(p => {
      const st = B.stockOf(p.sect); if (!st || st.kind !== 'lin') return;
      const maxL = M.maxLen(project.stock, p.sect);
      const rawL = p.L + (project.cut.allow || 0) + 2 * (project.cut.trim || 0);
      if (rawL <= maxL + 1e-6) return;
      const dkey = 'split:' + p.key;
      const plan = p.split ? M.planSplit(p.L, p.split.supports, maxL - (project.cut.allow || 0) - 2 * (project.cut.trim || 0), p.split.stagger) : null;
      if (decisions[dkey] === 'tak' && plan) { M.applySplit(B, p, plan, p.split); return; }
      if (reported.has(dkey)) return; reported.add(dkey);
      B.issue('error', p.name, `Element ${U.fmt(p.L)} mm jest dłuższy niż najdłuższy surowiec ${st.name} (${U.fmt(maxL)} mm${project.cut.allow || project.cut.trim ? ', z naddatkiem i docięciem' : ''}).`,
        'Takiej części nie da się wyciąć z dostępnego materiału.',
        plan ? `Zatwierdź podział na ${plan.length + 1} odcinki (${p.split.name}), dodaj dłuższy surowiec w katalogu albo zmień wymiar.` : 'Dodaj dłuższy surowiec w katalogu albo zmień geometrię.',
        { decision: plan ? { key: dkey, label: `Podziel: ${p.split.name} (${[0].concat(plan).map((c, i, a) => U.fmt((i < a.length - 1 ? a[i + 1] : p.L) - c)).join(' + ')} mm)` } : null, partKey: p.key, sameKeyGroup: true });
    });
    /* 1b. kąty cięć wyliczone z obrysu */
    B.parts.forEach(p => {
      p.ops.filter(o => o.t === 'angle').forEach(o => { const e = M.endAngle(p, o.end); if (e) Object.assign(o, { ang: e.ang, saw: e.saw, cutLen: e.cutLen, from: e.from }); });
      p.sides = M.sides(p);
    });
    /* 2. unikalne uid instancji */
    B.parts.forEach((p, i) => { p.uid = 'u' + i; });
    /* 3. rodziny: ten sam klucz + identyczna sygnatura */
    const fams = {}; const famOrder = [];
    B.parts.forEach(p => {
      p.sig = M.signature(p);
      let key = p.key, k2 = key, n = 2;
      while (fams[k2] && fams[k2].sig !== p.sig) { k2 = key + '#' + n++; }
      if (k2 !== key && !fams[k2]) B.issue('warn', p.name, 'Części o tym samym przeznaczeniu różnią się geometrią – rozdzielono na osobne ID.', 'Grupowane są tylko w pełni identyczne części.', '');
      if (!fams[k2]) { fams[k2] = { key: k2, sig: p.sig, parts: [] }; famOrder.push(k2); }
      fams[k2].parts.push(p);
    });
    const families = famOrder.map(k => {
      const f = fams[k], p0 = f.parts[0];
      f.id = M.idFor(reg, 'P', k);
      f.parts.forEach((p, i) => { p.fam = f.id; p.id = f.id + '-' + U.pad(i + 1); });
      Object.assign(f, { name: p0.name.replace(/ – odcinek.*$/, '') + (p0.splitFrom ? p0.name.match(/ – odcinek.*$/)[0] : ''), sect: p0.sect, L: p0.L, W: p0.W, T: p0.T, mat: p0.mat, hand: p0.hand, layer: p0.layer, mod: p0.mod, qty: f.parts.length, p0 });
      return f;
    }).sort((a, b) => a.id.localeCompare(b.id));
    /* zbiorowe ID usuniętych (wycofane) */
    const liveKeys = new Set(famOrder);
    reg.retired = Object.keys(reg.P).filter(k => !liveKeys.has(k)).map(k => reg.P[k]);
    /* 4. moduły, połączenia, łączniki */
    B.mods.forEach(m => { m.id = M.idFor(reg, 'M', m.key); });
    B.joints.forEach(j => { j.id = M.idFor(reg, 'J', j.key); });
    const hwSum = {};
    B.hw.forEach(h => { const e = hwSum[h.key] || (hwSum[h.key] = { key: h.key, qty: 0, uses: [] }); e.qty += h.qty; e.uses.push(h.why); });
    const hardware = Object.values(hwSum).map(h => Object.assign(h, { id: M.idFor(reg, 'H', h.key), def: AS.catalog.hw[h.key] || { name: h.key } })).sort((a, b) => a.id.localeCompare(b.id));
    /* 5. kroki montażu */
    B.steps.forEach((s, i) => { s.n = i + 1; s.id = 'K' + U.pad(i + 1); });
    const stepOf = {};
    B.steps.forEach(s => s.add.forEach(p => { (stepOf[p.uid] = stepOf[p.uid] || []).push(s.n); }));
    /* 6. kolizje (bez par z deklarowanych połączeń i styków) */
    const allow = new Set();
    B.joints.forEach(j => { [].concat(j.a || []).forEach(a => [].concat(j.b || []).forEach(b => { if (a && b) allow.add(a.uid + '|' + b.uid); })); });
    (B.touch || []).forEach(([a, b]) => allow.add(a.uid + '|' + b.uid));
    const col = project.settings && project.settings.skipCollisions ? [] : M.collisions(B.parts, allow);
    col.slice(0, 12).forEach(c => B.issue('error', `${c.a.id} × ${c.b.id}`, `Kolizja części ${c.a.id} (${c.a.name}) i ${c.b.id} (${c.b.name}) – przenikanie ok. ${U.fmt(c.pen)} mm.`, 'Elementy nie zmieszczą się fizycznie.', 'Zmień wymiary lub układ; jeśli to zamierzone połączenie, musi być zdefiniowane.'));
    if (col.length > 12) B.issue('error', 'model', `…i jeszcze ${col.length - 12} kolizji.`, '', '');
    /* 7. spójność BOM ↔ model ↔ montaż */
    const consistency = [];
    B.parts.forEach(p => {
      if (!p.id) consistency.push(`Część bez ID: ${p.name}`);
      const n = (stepOf[p.uid] || []).length;
      if (n === 0) consistency.push(`${p.id} (${p.name}) nie jest przypisana do żadnego kroku montażu.`);
      if (n > 1) consistency.push(`${p.id} występuje w ${n} krokach montażu (duplikat).`);
      if (!project.stock.find(s => s.sect === p.sect)) consistency.push(`${p.id}: brak surowca ani pozycji zakupowej (${p.sect}).`);
    });
    const ids = B.parts.map(p => p.id); if (new Set(ids).size !== ids.length) consistency.push('Zduplikowane ID instancji.');
    consistency.forEach(c => B.issue('error', 'spójność', c, 'Każda część z modelu musi mieć ID, surowiec i krok montażu.', 'Błąd generatora – zgłoś.'));
    B.parts.forEach(p => { p.steps = stepOf[p.uid] || []; });
    return { families, hardware, stepOf, collisions: col, consistency };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
