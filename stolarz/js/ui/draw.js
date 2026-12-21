/* Asystent Stolarski 2.0 – rysunki wektorowe (SVG) z jednej geometrii modelu.
   Wywołują: js/ui/app.js (zakładki Rysunki, Obróbka, Montaż) i js/ui/pdf.js (svg2pdf) – PDF nigdy nie zawiera pustej ramki WebGL.
   Rzuty prostokątne i aksonometria: malarz po ścianach brył (odrzucanie ścian tylnych), wymiary poza obrysem.
   Karty części: widok strony A, krawędzi D, czół L/P; otwory, gniazda, wpusty, wręby, czopy, skosy z kątem i nastawą piły. */
(function (g) {
  'use strict';
  const AS = g.AS; const U = AS.util, V = U.v, MD = AS.model;
  const D = AS.draw = {};
  const f1 = x => U.fmt(x);
  const esc = U.esc;
  const r1 = x => Math.round(x * 10) / 10;

  D.COL = { drewno: '#e2c193', plyta: '#efe3c8', beton: '#c3c3c3', siatka: 'none', blacha: '#9aabba', papa: '#6b6b6b', pc: '#d6eefa', stal: '#9aa' };
  D.HI = '#e8742a'; D.SEL = '#1f6feb'; D.OLD = '#dcdcdc'; D.INK = '#1b1b1b';
  D.DIRS = {
    front: { key: 'front', name: 'Widok z przodu', u: [1, 0, 0], v: [0, 1, 0], d: [0, 0, 1] },
    back: { key: 'back', name: 'Widok z tyłu', u: [-1, 0, 0], v: [0, 1, 0], d: [0, 0, -1] },
    left: { key: 'left', name: 'Widok z lewej', u: [0, 0, 1], v: [0, 1, 0], d: [-1, 0, 0] },
    right: { key: 'right', name: 'Widok z prawej', u: [0, 0, -1], v: [0, 1, 0], d: [1, 0, 0] },
    top: { key: 'top', name: 'Widok z góry', u: [1, 0, 0], v: [0, 0, -1], d: [0, 1, 0] },
  };
  D.isoDir = (az = -35, el = 28) => {
    const a = az * Math.PI / 180, e = el * Math.PI / 180;
    const d = [-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
    const fwd = V.mul(d, -1);
    const u = V.norm(V.cross(fwd, [0, 1, 0])), v = V.cross(u, fwd);
    return { key: 'iso', name: 'Aksonometria', u, v, d };
  };
  const shade = (hex, f) => { if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex; const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map(x => Math.round(Math.min(255, x * f + (1 - f) * 40))); return '#' + c.map(x => x.toString(16).padStart(2, '0')).join(''); };

  /* ---------- prymitywy SVG ---------- */
  D.defs = () => `<defs>
<pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#fff"/><line x1="0" y1="0" x2="0" y2="6" stroke="#b0281a" stroke-width="1.2"/></pattern>
<pattern id="hatchG" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#fafafa"/><line x1="0" y1="0" x2="0" y2="5" stroke="#777" stroke-width="0.7"/></pattern>
<pattern id="mesh" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0H6M0 0V6" stroke="#7a7a7a" stroke-width="0.4" fill="none"/></pattern>
<marker id="ar" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 1L10 5L0 9z" fill="${D.INK}"/></marker>
<marker id="arB" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${D.HI}"/></marker>
</defs>`;
  D.wrap = (w, h, body, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r1(w)} ${r1(h)}" width="${r1(w)}" height="${r1(h)}" font-family="DejaVu Sans, Arial, sans-serif" ${extra}>${D.defs()}<rect width="100%" height="100%" fill="#fff"/>${body}</svg>`;
  const pathOf = pts => 'M' + pts.map(p => r1(p[0]) + ' ' + r1(p[1])).join('L') + 'Z';
  D.text = (x, y, s, o = {}) => `<text x="${r1(x)}" y="${r1(y)}" font-size="${o.size || 11}" text-anchor="${o.anchor || 'middle'}"${o.bold ? ' font-weight="bold"' : ''} fill="${o.fill || D.INK}"${o.rot ? ` transform="rotate(${r1(o.rot)} ${r1(x)} ${r1(y)})"` : ''}${o.bg ? ' paint-order="stroke" stroke="#fff" stroke-width="3" stroke-linejoin="round"' : ''}>${esc(String(s))}</text>`;
  /* wymiar liniowy: od (x1,y1) do (x2,y2) odsunięty o off prostopadle (strona = znak off) */
  D.dim = (x1, y1, x2, y2, off, label, o = {}) => {
    const dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy) || 1, n = [dy / l, -dx / l];
    const a = [x1 + n[0] * off, y1 + n[1] * off], b = [x2 + n[0] * off, y2 + n[1] * off], sg = Math.sign(off) || 1;
    const ext = (p, q) => `<line x1="${r1(p[0] + n[0] * 2 * sg)}" y1="${r1(p[1] + n[1] * 2 * sg)}" x2="${r1(q[0] + n[0] * 3 * sg)}" y2="${r1(q[1] + n[1] * 3 * sg)}" stroke="#777" stroke-width="0.5"/>`;
    const ang = Math.atan2(dy, dx) * 180 / Math.PI; const rot = ang > 90.5 || ang < -89.5 ? ang + 180 : ang;
    const tiny = l < 24;
    const mx = (a[0] + b[0]) / 2 + n[0] * 5 * sg, my = (a[1] + b[1]) / 2 + n[1] * 5 * sg + 3.5;
    return (off ? ext([x1, y1], a) + ext([x2, y2], b) : '') + `<line x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}" stroke="${D.INK}" stroke-width="0.7" marker-start="url(#ar)" marker-end="url(#ar)"/>` +
      (tiny ? D.text(b[0] + 4 * Math.sign(dx || 1) + (dx ? 0 : 6), b[1] + (dx ? 3 : 0), label, { size: o.size || 9.5, bg: true, anchor: dx >= 0 ? 'start' : 'end' })
        : D.text(mx, my, label, { size: o.size || 9.5, rot: Math.abs(rot) > 1 ? rot : 0, bg: true }));
  };
  D.bubble = (x, y, n, o = {}) => `<g><circle cx="${r1(x)}" cy="${r1(y)}" r="${o.r || 8}" fill="${o.fill || '#fff'}" stroke="${o.stroke || D.INK}" stroke-width="0.8"/>${D.text(x, y + 3.3, String(n), { size: o.size || 9, bold: true, fill: o.color || D.INK })}</g>`;

  /* ---------- ściany brył w świecie ---------- */
  const faceList = (p, s) => {
    const w = MD.solidWorld(p, s), n = s.pts.length, out = [];
    const c = V.mul(w.bot.concat(w.top).reduce((a, q) => V.add(a, q), [0, 0, 0]), 1 / (2 * n));
    const push = pts => {
      let nn = [0, 0, 0];
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; nn = V.add(nn, [(a[1] - b[1]) * (a[2] + b[2]), (a[2] - b[2]) * (a[0] + b[0]), (a[0] - b[0]) * (a[1] + b[1])]); }
      if (V.len(nn) < 1e-9) return;
      nn = V.norm(nn);
      const fc = V.mul(pts.reduce((a, q) => V.add(a, q), [0, 0, 0]), 1 / pts.length);
      if (V.dot(nn, V.sub(fc, c)) < 0) nn = V.mul(nn, -1);
      out.push({ pts, n: nn, c: fc });
    };
    push(w.bot); push(w.top);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; push([w.bot[i], w.bot[j], w.top[j], w.top[i]]); }
    return out;
  };
  D.partFaces = p => { if (!p._faces || p._facesKey !== p.o.join() + p.M.join()) { p._faces = p.solids.flatMap(s => faceList(p, s)); p._facesKey = p.o.join() + p.M.join(); } return p._faces; };

  /* rzut części (malarz). opt: {w,h,margin, style(p)->{fill,stroke,sw,op}|false, labels:'fam'|'id', dims:[...], title, paperMM, hidden:Set, arrows} */
  D.project = (parts, dir, opt = {}) => {
    const W = opt.w || 900, H = opt.h || 600, M = opt.margin != null ? opt.margin : 64;
    const vis = parts.filter(p => !(opt.hidden && opt.hidden.has(p.uid)));
    const proj = q => [V.dot(q, dir.u), V.dot(q, dir.v), V.dot(q, dir.d)];
    const faces = [];
    vis.forEach(p => {
      const st = opt.style ? opt.style(p) : null; if (st === false) return;
      D.partFaces(p).forEach(f => {
        const nd = V.dot(f.n, dir.d);
        if (p.layer === 'siatka') { if (Math.abs(nd) < 1e-6 || nd < 0) return; }
        else if (nd <= 1e-6) return;
        faces.push({ p, P: f.pts.map(proj), depth: V.dot(f.c, dir.d) + (p.layer === 'siatka' ? 0.5 : 0), nd, st });
      });
    });
    if (!faces.length) return { svg: D.wrap(W, H, D.text(W / 2, H / 2, 'Brak części do pokazania')), empty: true, k: 0 };
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    faces.forEach(F => F.P.forEach(q => { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }));
    const bw = x1 - x0 || 1, bh = y1 - y0 || 1, top = opt.title ? 22 : 0;
    const dimRoomB = opt.dims ? 20 * (opt.dims.filter(d => d.axis && ['x', 'y', 'z'][dir.u.findIndex(c => Math.abs(c) > 0.99)] === d.axis).length) : 0;
    const dimRoomL = opt.dims ? 22 * (opt.dims.filter(d => d.axis && ['x', 'y', 'z'][dir.v.findIndex(c => Math.abs(c) > 0.99)] === d.axis).length) : 0;
    let k = Math.min((W - 2 * M - dimRoomL) / bw, (H - 2 * M - top - dimRoomB) / bh);
    let scaleNote = 'nie w skali – wymiary w mm';
    if (opt.paperMM) {
      const pxPerMM = W / opt.paperMM, need = bw * pxPerMM / (W - 2 * M - dimRoomL), needH = bh * pxPerMM / (H - 2 * M - top - dimRoomB);
      const S = [1, 2, 5, 10, 15, 20, 25, 50, 75, 100, 150, 200, 250].find(s => s >= Math.max(need, needH)) || Math.ceil(Math.max(need, needH));
      k = pxPerMM / S; scaleNote = `skala 1:${S} na arkuszu A4 – wymiary w mm`;
    }
    const ox = dimRoomL / 2 + (W - bw * k) / 2 - x0 * k, oy = M + top + (H - 2 * M - top - dimRoomB - bh * k) / 2 + y1 * k;
    const S = q => [ox + q[0] * k, oy - q[1] * k];
    faces.sort((a, b) => a.depth - b.depth);
    let body = '';
    faces.forEach(F => {
      const p = F.p, st = F.st || {};
      const base = st.fill || D.COL[p.mat] || D.COL.drewno;
      const fill = p.layer === 'siatka' && !st.fill ? 'url(#mesh)' : (base === 'none' ? 'none' : shade(base, Math.max(0.62, Math.min(1, 0.6 + 0.4 * Math.abs(F.nd)))));
      const sw = st.sw != null ? st.sw : (p.layer === 'siatka' ? 0.3 : 0.6);
      body += `<path d="${pathOf(F.P.map(S))}" fill="${fill}"${(st.op != null && st.op < 1) || p.layer === 'siatka' ? ` fill-opacity="${st.op != null ? st.op : 0.55}"` : ''} stroke="${st.stroke || '#3a2a1a'}" stroke-width="${sw}" stroke-linejoin="round"/>`;
    });
    let lab = '';
    if (opt.labels) {
      const seen = new Set(), placed = [];
      const byPart = U.groupBy(faces, F => F.p.uid);
      Object.values(byPart).sort((a, b) => Math.max(...b.map(f => f.depth)) - Math.max(...a.map(f => f.depth))).forEach(fs => {
        const p = fs[0].p; if (!p.fam || (opt.labels === 'fam' && seen.has(p.fam))) return;
        if (opt.labelOnly && !opt.labelOnly.has(p.uid)) return;
        const pts = fs.flatMap(F => F.P.map(S)), bb = U.p2.bbox(pts);
        if (bb.w * bb.h < (opt.labelMinArea || 240)) return;
        const c = [(bb.x0 + bb.x1) / 2, (bb.y0 + bb.y1) / 2];
        if (placed.some(q => Math.abs(q[0] - c[0]) < 34 && Math.abs(q[1] - c[1]) < 16)) return;
        placed.push(c); seen.add(p.fam);
        const t = opt.labels === 'id' ? p.id : p.fam;
        lab += `<g><rect x="${r1(c[0] - 5 - t.length * 3.4)}" y="${r1(c[1] - 8)}" width="${r1(10 + t.length * 6.8)}" height="15" rx="3" fill="#fff" fill-opacity="0.93" stroke="${D.INK}" stroke-width="0.6"/>${D.text(c[0], c[1] + 3.5, t, { size: 9.5, bold: true })}</g>`;
      });
    }
    let dims = '';
    if (opt.dims) {
      const bx0 = ox + x0 * k, by1 = oy - y0 * k;
      const axisOf = vct => { const i = vct.findIndex(c => Math.abs(c) > 0.99); return i < 0 ? null : { i, s: Math.sign(vct[i]) }; };
      const au = axisOf(dir.u), av = axisOf(dir.v);
      let rowB = 0, rowL = 0;
      opt.dims.forEach(d0 => {
        const ai = 'xyz'.indexOf(d0.axis), vals = d0.chain ? d0.chain : [d0.a, d0.b];
        if (au && au.i === ai) {
          const sx = vals.map(v => ox + au.s * v * k).sort((a, b) => a - b), y = by1 + 16 + rowB * 20; rowB++;
          for (let i = 0; i < sx.length - 1; i++) if (sx[i + 1] - sx[i] > 0.5) dims += D.dim(sx[i], y, sx[i + 1], y, 0, f1((sx[i + 1] - sx[i]) / k), { size: 9 });
          if (d0.label) dims += D.text(sx[sx.length - 1] + 6, y + 3, d0.label, { size: 8.5, anchor: 'start', fill: '#555' });
        } else if (av && av.i === ai) {
          const sy = vals.map(v => oy - av.s * v * k).sort((a, b) => a - b), x = bx0 - 16 - rowL * 22; rowL++;
          for (let i = 0; i < sy.length - 1; i++) if (sy[i + 1] - sy[i] > 0.5) dims += D.dim(x, sy[i + 1], x, sy[i], 0, f1((sy[i + 1] - sy[i]) / k), { size: 9 });
        }
      });
    }
    let arrows = '';
    (opt.arrows || []).forEach(a => {
      const p0 = S(proj(a.from)), p1 = S(proj(a.to));
      if (Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) < 8) return;
      arrows += `<line x1="${r1(p0[0])}" y1="${r1(p0[1])}" x2="${r1(p1[0])}" y2="${r1(p1[1])}" stroke="${D.HI}" stroke-width="2.6" marker-end="url(#arB)"/>`;
    });
    const title = opt.title ? D.text(12, 17, opt.title, { size: 12, bold: true, anchor: 'start' }) : '';
    const note = opt.noScale ? '' : D.text(W - 8, H - 7, scaleNote, { size: 8.5, anchor: 'end', fill: '#555' });
    return { svg: D.wrap(W, H, title + body + dims + arrows + lab + note), k, scaleNote, toScreen: q => S(proj(q)), faces: faces.length };
  };

  /* przekrój płaszczyzną osi: przecięte części kreskowane/wyróżnione, za płaszczyzną – szare */
  D.section = (parts, sec, opt = {}) => {
    const ai = 'xyz'.indexOf(sec.axis);
    const dir = sec.axis === 'x' ? D.DIRS.left : sec.axis === 'z' ? D.DIRS.front : D.DIRS.top;
    const cut = new Set(), behind = new Set();
    parts.forEach(p => { if (p.layer === 'siatka') return; const bb = MD.partAABB(p); if (bb.min[ai] <= sec.at && bb.max[ai] >= sec.at) cut.add(p.uid); else if (dir.d[ai] < 0 ? bb.min[ai] > sec.at : bb.max[ai] < sec.at) behind.add(p.uid); });
    const sel = parts.filter(p => cut.has(p.uid) || behind.has(p.uid));
    return D.project(sel, dir, Object.assign({}, opt, { title: opt.title || ('Przekrój ' + sec.name), style: p => cut.has(p.uid) ? { fill: '#f0cf9f', stroke: '#000', sw: 1.1 } : { fill: '#efefef', stroke: '#aaa', sw: 0.4 } }));
  };

  /* ---------- karty części ---------- */
  D.opLabel = o => {
    switch (o.t) {
      case 'hole': return `Otwór Ø${f1(o.d)} ${o.depth ? 'gł. ' + f1(o.depth) : 'przelotowy'} – ${MD.FACE[o.face] || o.face}`;
      case 'groove': return `Wpust ${f1(o.y1 - o.y0)} × gł. ${f1(o.depth)}, od ${f1(o.x0)} do ${f1(o.x1)} – ${MD.FACE[o.face]}`;
      case 'mortise': return `Gniazdo ${f1(o.x1 - o.x0)} × ${f1(o.v1 - o.v0)} × gł. ${f1(o.depth)} – ${MD.FACE[o.face]}`;
      case 'tenon': return `Czop ${f1(o.len)} × ${f1(o.th)} × ${f1(o.w)} na końcu ${o.end}`;
      case 'notch': return `Wrąb (siodło): poziomo ${f1(o.seat)}, pionowo ${f1(o.plumb)}, gł. prostopadła ${f1(o.depthPerp)}`;
      case 'angle': return `Cięcie końca ${o.end}: ${U.deg(o.ang)} do krawędzi ${o.from || 'D'}, piła ${U.deg(o.saw)} od zera`;
      case 'rip': return `Cięcie wzdłużne: z ${f1(o.from)} na ${f1(o.to)} mm`;
      case 'chamfer': return `Zaokrąglenie / fazka ${f1(o.size)} – ${o.edges}`;
      default: return o.why || o.t;
    }
  };
  /* widok przerwany długich elementów */
  D.breaker = (p, Wv, maxRatio = 7) => {
    if (p.L <= maxRatio * Wv * 1.3) return { f: x => x, L: p.L, breaks: [] };
    const xs = [0, p.L];
    p.outline.forEach(q => xs.push(q[0]));
    p.ops.forEach(o => { ['x', 'x0', 'x1'].forEach(k => { if (U.isNum(o[k])) xs.push(o[k]); }); if (o.t === 'tenon') xs.push(o.end === 'L' ? o.len : p.L - o.len); if (o.poly) o.poly.forEach(q => xs.push(q[0])); });
    const s = U.uniq(xs.map(x => Math.round(x * 10) / 10)).sort((a, b) => a - b);
    const keep = Math.max(40, 0.9 * Wv), breaks = [];
    for (let i = 0; i < s.length - 1; i++) if (s[i + 1] - s[i] > 3 * keep) breaks.push([s[i] + keep, s[i + 1] - keep]);
    if (!breaks.length) return { f: x => x, L: p.L, breaks: [] };
    /* szerokość przerw dobrana tak, by widok zachował smukłe proporcje (≈ maxRatio : 1), a nie skrócił się do „kikuta” */
    const cut = U.sum(breaks, ([a, b]) => b - a), target = Math.min(p.L, maxRatio * Wv);
    const gap = Math.max(0.5 * keep, Math.min(Math.min(...breaks.map(([a, b]) => b - a)), (target - (p.L - cut)) / breaks.length));
    const f = x => { let d = 0; for (const [a, b] of breaks) { if (x >= b) d += (b - a) - gap; else if (x > a) d += (x - a) * (1 - gap / (b - a)); } return x - d; };
    return { f, L: f(p.L), breaks: breaks.map(([a, b]) => [f(a), f(b)]) };
  };
  const zig = (x, yTop, yBot) => { let d = `M${r1(x)} ${r1(yBot)}`; const n = 6, hh = (yBot - yTop) / n; for (let i = 1; i <= n; i++) d += `L${r1(x + (i % 2 ? 4 : -4))} ${r1(yBot - i * hh)}`; return d; };

  /* widok strony A (z C kreskowanymi) – obrys (x,y), operacje, wymiary od bazy, kąty, bąbelki */
  D.faceView = (p, opt = {}) => {
    const face = opt.face || 'A', other = face === 'A' ? 'C' : 'A';
    const W = opt.w || 760, M = 66;
    const br = D.breaker(p, p.W);
    const bb = U.p2.bbox(p.outline);
    /* opt.fitH: wysokość rysunku z proporcji części (niska listwa = niski rysunek), w granicach [opt.minH, opt.h] */
    const nTop = U.uniq(p.ops.filter(o => (o.t === 'hole' || o.t === 'mortise' || o.t === 'groove') && (o.face === face || o.face === other)).map(o => r1(o.t === 'hole' ? o.x : o.x0))).length;
    const topNeed = nTop && nTop <= 8 ? 34 + nTop * 13 + 14 : 30; /* łańcuch wymiarów nad rysunkiem */
    let H, k, ox, oy;
    if (opt.fitH) {
      /* wysokość z proporcji: u góry tylko miejsce na tytuł i łańcuch wymiarów, na dole na wymiar całkowity */
      const Mb = 58, maxH = opt.h || 300;
      k = Math.min((W - 2 * M) / (br.L || 1), (maxH - topNeed - Mb) / (bb.h || 1));
      H = Math.max(opt.minH || 120, Math.ceil(topNeed + bb.h * k + Mb));
      ox = M + ((W - 2 * M) - br.L * k) / 2 - br.f(bb.x0) * k; oy = H - Mb;
    } else {
      H = opt.h || 300;
      k = Math.min((W - 2 * M) / (br.L || 1), (H - 2 * M) / (bb.h || 1));
      ox = M + ((W - 2 * M) - br.L * k) / 2 - br.f(bb.x0) * k; oy = H - M - ((H - 2 * M) - bb.h * k) / 2;
    }
    const S = (x, y) => [ox + br.f(x) * k, oy - (y - bb.y0) * k];
    const num = opt.numbers || (() => null);
    let body = `<path d="${pathOf(p.outline.map(q => S(q[0], q[1])))}" fill="${p.mat === 'plyta' ? '#f6eedb' : '#f4e2c4'}" stroke="${D.INK}" stroke-width="1.4"/>`;
    let nb = '';
    p.ops.forEach(o => {
      const n = num(o);
      if (o.t === 'notch' && o.poly) { body += `<path d="${pathOf(o.poly.map(q => S(q[0], q[1])))}" fill="url(#hatch)" stroke="#b0281a" stroke-width="0.9"/>`; const c = o.poly[1]; if (n) { const [sx, sy] = S(c[0], c[1]); nb += D.bubble(sx + 4, sy + 18, n, { r: 7 }); } }
      if (o.t === 'tenon') {
        const xa = o.end === 'L' ? 0 : p.L - o.len, xb = o.end === 'L' ? o.len : p.L;
        [[0, o.sh.bottom], [p.W - o.sh.top, p.W]].forEach(([y0, y1]) => body += `<path d="${pathOf([S(xa, y0), S(xb, y0), S(xb, y1), S(xa, y1)])}" fill="url(#hatch)" stroke="#b0281a" stroke-width="0.8"/>`);
        if (n) { const [sx, sy] = S((xa + xb) / 2, 0); nb += D.bubble(sx, sy + 18, n, { r: 7 }); }
      }
      if (o.t === 'rip') { body += `<path d="${pathOf([S(bb.x0, o.to), S(bb.x1, o.to), S(bb.x1, Math.min(o.from, o.to + 40)), S(bb.x0, Math.min(o.from, o.to + 40))])}" fill="url(#hatch)" fill-opacity="0.55" stroke="#b0281a" stroke-dasharray="4 3" stroke-width="0.7"/>`; if (n) { const [sx, sy] = S((bb.x0 + bb.x1) / 2, o.to); nb += D.bubble(sx, sy - 10, n, { r: 7 }); } }
      if (o.t === 'hole' && (o.face === face || o.face === other)) {
        const [x, y] = S(o.x, o.y), r = Math.max(2.4, o.d / 2 * k), through = !o.depth, hidden = o.face === other && !through;
        body += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${through ? '#444' : '#fff'}" stroke="${D.INK}" stroke-width="0.9"${hidden ? ' stroke-dasharray="2 2"' : ''}/>`;
        if (!through && !hidden) body += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(Math.max(0.8, r * 0.3))}" fill="#444"/>`;
        if (n) nb += D.bubble(x + r + 8, y - r - 8, n, { r: 7 });
      }
      if ((o.t === 'groove' || o.t === 'mortise') && (o.face === face || o.face === other)) {
        const ya = o.t === 'groove' ? o.y0 : o.v0, yb = o.t === 'groove' ? o.y1 : o.v1;
        const pts = [S(o.x0, ya), S(o.x1, ya), S(o.x1, yb), S(o.x0, yb)];
        body += `<path d="${pathOf(pts)}" fill="${o.face === face ? 'url(#hatch)' : 'none'}" stroke="#b0281a" stroke-width="1"${o.face === face ? '' : ' stroke-dasharray="4 3"'}/>`;
        if (n) nb += D.bubble(pts[1][0] + 10, pts[2][1] - 8, n, { r: 7 });
      }
      if (o.t === 'chamfer' && n) { const [sx, sy] = S((bb.x0 + bb.x1) / 2, bb.y1); nb += D.bubble(sx, sy - 12, n, { r: 7 }); }
    });
    br.breaks.forEach(([a, b]) => {
      const xa = ox + a * k, xb = ox + b * k, yT = oy - bb.h * k - 8, yB = oy + 8;
      body += `<rect x="${r1(xa + 3)}" y="${r1(yT)}" width="${r1(xb - xa - 6)}" height="${r1(yB - yT)}" fill="#fff"/><path d="${zig(xa + 3, yT, yB)}" fill="none" stroke="${D.INK}" stroke-width="0.9"/><path d="${zig(xb - 3, yT, yB)}" fill="none" stroke="${D.INK}" stroke-width="0.9"/>`;
    });
    p.ops.filter(o => o.t === 'angle').forEach(o => {
      const e = MD.endAngle(p, o.end); if (!e) return;
      const [a, b] = e.pts.map(q => S(q[0], q[1]));
      const low = a[1] > b[1] ? a : b, high = a[1] > b[1] ? b : a;
      const R = 28, base = (o.end === 'L') === (e.from === 'D') ? (o.end === 'L' ? 0 : Math.PI) : (o.end === 'L' ? 0 : Math.PI);
      const dirE = Math.atan2(high[1] - low[1], high[0] - low[0]);
      const ax = low[0] + R * Math.cos(base), ay = low[1] + R * Math.sin(base), bx = low[0] + R * Math.cos(dirE), by = low[1] + R * Math.sin(dirE);
      let dd = dirE - base; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI;
      body += `<path d="M${r1(ax)} ${r1(ay)} A${R} ${R} 0 0 ${dd > 0 ? 1 : 0} ${r1(bx)} ${r1(by)}" fill="none" stroke="#1f6feb" stroke-width="1.2"/>`;
      const mid = base + dd / 2, tx = low[0] + (R + 16) * Math.cos(mid), ty = low[1] + (R + 16) * Math.sin(mid);
      body += D.text(Math.max(48, Math.min(W - 48, tx)), Math.max(30, Math.min(H - 30, ty + 3)), `${U.deg(o.ang)} · piła ${U.deg(o.saw)}`, { size: 9.5, fill: '#1f6feb', bg: true });
      const n = num(o); if (n) nb += D.bubble(high[0] + (o.end === 'L' ? -14 : 14), high[1] - 12, n, { r: 7 });
    });
    const [bx0, by0] = S(bb.x0, bb.y0);
    body += `<path d="M${r1(bx0)} ${r1(by0)}l-8 9h16z" fill="#1f6feb"/>` + D.text(bx0 - 12, by0 + 20, 'baza L+D', { size: 8.5, anchor: 'start', fill: '#1f6feb' });
    const sides = p.sides || MD.sides(p);
    const xL = S(bb.x0, 0)[0], xP = S(bb.x1, 0)[0], yT = oy - bb.h * k, yB = oy;
    let dims = D.dim(xL, yB, xP, yB, -34, `${f1(bb.w)}${br.breaks.length ? ' (widok przerwany)' : ''}`) + D.dim(xL, yB, xL, yT, 34, f1(bb.h));
    const edgeDim = (yv, ylev, off, lbl) => { const xs = p.outline.filter(q => Math.abs(q[1] - yv) < 0.5).map(q => q[0]); if (xs.length < 2) return ''; return D.dim(S(Math.min(...xs), 0)[0], ylev, S(Math.max(...xs), 0)[0], ylev, off, lbl); };
    const showD = sides.D > 0 && Math.abs(sides.D - bb.w) > 0.5, showB = sides.B > 0 && Math.abs(sides.B - bb.w) > 0.5;
    if (showD) dims += edgeDim(bb.y0, yB, -16, 'krawędź D ' + f1(sides.D));
    if (showB) dims += edgeDim(bb.y1, yT, 16, 'krawędź B ' + f1(sides.B));
    const hx = U.uniq(p.ops.filter(o => (o.t === 'hole' && (o.face === face || o.face === other)) || ((o.t === 'mortise' || o.t === 'groove') && (o.face === face || o.face === other))).map(o => r1(o.t === 'hole' ? o.x : o.x0))).sort((a, b) => a - b);
    if (hx.length && hx.length <= 8) hx.forEach((x, i) => { dims += D.dim(S(0, bb.y1)[0], yT, S(x, bb.y1)[0], yT, ((showB ? 34 : 18) + i * 13), f1(x), { size: 8.5 }); });
    const title = D.text(12, 16, opt.title || ('Widok – ' + MD.FACE[face]), { size: 11, bold: true, anchor: 'start' });
    const scale = D.text(W - 8, H - 6, 'nie w skali – wymiary w mm, od bazy', { size: 8.5, anchor: 'end', fill: '#555' });
    return D.wrap(W, H, title + body + dims + nb + scale);
  };
  /* widok krawędzi D/B (x × z) albo czoła L/P (y × z) */
  D.edgeView = (p, edge, opt = {}) => {
    const W = opt.w || 760, H = opt.h || 150, M = 42;
    const isEnd = edge === 'L' || edge === 'P';
    const along = isEnd ? p.W : p.L, thick = p.T;
    const br = isEnd ? { f: x => x, L: along, breaks: [] } : D.breaker(p, p.W);
    const k = Math.min((W - 2 * M) / (br.L || 1), (H - 2 * M) / (thick || 1));
    const ox = M + ((W - 2 * M) - br.L * k) / 2, oy = H - M - ((H - 2 * M) - thick * k) / 2;
    const S = (a, z) => [ox + br.f(a) * k, oy - z * k];
    let body = `<path d="${pathOf([S(0, 0), S(along, 0), S(along, thick), S(0, thick)])}" fill="#f4e2c4" stroke="${D.INK}" stroke-width="1.3"/>`;
    const num = opt.numbers || (() => null); let nb = '';
    const near = isEnd ? [edge] : (edge === 'D' ? ['D'] : ['B']), far = isEnd ? [] : (edge === 'D' ? ['B'] : ['D']);
    p.ops.forEach(o => {
      const n = num(o);
      if (o.t === 'hole' && (near.includes(o.face) || far.includes(o.face))) {
        const [x, y] = S(isEnd ? o.y : o.x, o.z); const r = Math.max(2, o.d / 2 * k);
        body += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="#fff" stroke="${D.INK}"${near.includes(o.face) ? '' : ' stroke-dasharray="2 2"'}/>`;
        if (n) nb += D.bubble(x + r + 7, y - r - 7, n, { r: 6.5 });
      }
      if (o.t === 'hole' && (o.face === 'A' || o.face === 'C') && !isEnd) {
        const z0 = o.face === 'A' ? p.T : 0, z1 = o.depth ? (o.face === 'A' ? p.T - o.depth : o.depth) : (o.face === 'A' ? 0 : p.T);
        const [xa, ya] = S(o.x - o.d / 2, z0), [xb, yb2] = S(o.x + o.d / 2, z1);
        body += `<rect x="${r1(Math.min(xa, xb))}" y="${r1(Math.min(ya, yb2))}" width="${r1(Math.max(1.5, Math.abs(xb - xa)))}" height="${r1(Math.abs(yb2 - ya))}" fill="none" stroke="#555" stroke-dasharray="2 2" stroke-width="0.7"/>`;
      }
      if (o.t === 'mortise' && !isEnd && (near.includes(o.face) || far.includes(o.face))) {
        const pts = [S(o.x0, o.v0), S(o.x1, o.v0), S(o.x1, o.v1), S(o.x0, o.v1)];
        body += `<path d="${pathOf(pts)}" fill="${near.includes(o.face) ? 'url(#hatch)' : 'none'}" stroke="#b0281a"${near.includes(o.face) ? '' : ' stroke-dasharray="4 3"'}/>`;
        if (n) nb += D.bubble(pts[1][0] + 10, pts[2][1] - 6, n, { r: 6.5 });
      }
      if (o.t === 'tenon') {
        if (isEnd && o.end === edge) {
          const s0 = o.sh.side, pts = [S(o.sh.bottom, s0), S(p.W - o.sh.top, s0), S(p.W - o.sh.top, s0 + o.th), S(o.sh.bottom, s0 + o.th)];
          body += `<path d="${pathOf([S(0, 0), S(along, 0), S(along, thick), S(0, thick)])}" fill="url(#hatch)"/><path d="${pathOf(pts)}" fill="#f4e2c4" stroke="${D.INK}" stroke-width="1.2"/>`;
          body += D.dim(pts[0][0], pts[2][1], pts[0][0], pts[0][1], -14, f1(o.th), { size: 8.5 });
        } else if (!isEnd) {
          const xa = o.end === 'L' ? 0 : p.L - o.len, xb = o.end === 'L' ? o.len : p.L;
          [[0, o.sh.side], [o.sh.side + o.th, p.T]].forEach(([z0, z1]) => body += `<path d="${pathOf([S(xa, z0), S(xb, z0), S(xb, z1), S(xa, z1)])}" fill="url(#hatch)" stroke="#b0281a" stroke-width="0.8"/>`);
        }
      }
    });
    br.breaks.forEach(([a, b]) => { const xa = ox + a * k, xb = ox + b * k, yT = oy - thick * k - 6, yB = oy + 6; body += `<rect x="${r1(xa + 3)}" y="${r1(yT)}" width="${r1(xb - xa - 6)}" height="${r1(yB - yT)}" fill="#fff"/><path d="${zig(xa + 3, yT, yB)}" fill="none" stroke="${D.INK}" stroke-width="0.8"/><path d="${zig(xb - 3, yT, yB)}" fill="none" stroke="${D.INK}" stroke-width="0.8"/>`; });
    const dims = D.dim(ox, oy, ox + br.L * k, oy, -22, f1(along) + (br.breaks.length ? ' (przerwany)' : '')) + D.dim(ox, oy, ox, oy - thick * k, 22, f1(thick));
    const title = D.text(12, 15, opt.title || (isEnd ? 'Czoło ' + edge : 'Krawędź ' + edge), { size: 10.5, bold: true, anchor: 'start' });
    return D.wrap(W, H, title + body + dims + nb);
  };

  /* miniatura części osobno (aksonometria) */
  D.partIso = (p, opt = {}) => {
    const q = Object.assign({}, p, { o: [0, 0, 0], M: [[1, 0, 0], [0, 0, -1], [0, 1, 0]], _faces: null, _facesKey: null, layer: p.layer === 'siatka' ? 'konstrukcja' : p.layer });
    return D.project([q], D.isoDir(-30, 32), { w: opt.w || 220, h: opt.h || 130, margin: 8, noScale: true, style: () => ({ fill: opt.fill || D.COL[p.mat] || D.COL.drewno }) }).svg;
  };
  /* miniatura projektu z podświetleniem (położenie części na modelu) */
  D.locator = (parts, uids, opt = {}) => {
    const set = new Set(uids);
    return D.project(parts, opt.dir || D.isoDir(), { w: opt.w || 240, h: opt.h || 170, margin: 8, noScale: true, style: p => set.has(p.uid) ? { fill: D.HI, stroke: '#7a2e00', sw: 0.9, op: 1 } : (p.layer === 'pokrycie' || p.layer === 'siatka' ? false : { fill: '#ececec', stroke: '#b9b9b9', sw: 0.3 }) }).svg;
  };
  /* krok montażu: wcześniejsze części szare, nowe podświetlone, strzałki kierunku wstawiania, ta sama perspektywa */
  D.stepView = (r, step, opt = {}) => {
    const before = new Set(); r.B.steps.filter(s => s.n < step.n).forEach(s => s.add.forEach(p => before.add(p.uid)));
    const now = new Set(step.add.map(p => p.uid));
    const parts = r.B.parts.filter(p => before.has(p.uid) || now.has(p.uid));
    const arrows = [];
    const ins = new Map(); r.B.joints.forEach(j => { if (!j.insert) return; [].concat(j.a || []).forEach(a => { if (a && a.uid && !ins.has(a.uid)) ins.set(a.uid, j.insert); }); });
    const seen = new Set();
    step.add.forEach(p => {
      const d = ins.get(p.uid); if (!d || seen.has(p.fam)) return; seen.add(p.fam);
      const bb = MD.partAABB(p), c = V.mul(V.add(bb.min, bb.max), 0.5), sz = Math.max(...V.sub(bb.max, bb.min));
      arrows.push({ from: V.sub(c, V.mul(d, Math.min(450, sz * 0.5 + 150))), to: V.sub(c, V.mul(d, sz * 0.15)) });
    });
    const style = p => now.has(p.uid) ? { fill: D.HI, stroke: '#6b2a00', sw: 0.9, op: p.layer === 'siatka' ? 0.6 : 1 } : (p.layer === 'pokrycie' ? { fill: D.OLD, stroke: '#aaa', sw: 0.3, op: 0.35 } : { fill: D.OLD, stroke: '#a8a8a8', sw: 0.35 });
    return D.project(parts, opt.dir || D.isoDir(), Object.assign({ w: 760, h: 440, labels: 'fam', labelOnly: now }, opt, { style, arrows }));
  };

  /* ---------- plany cięcia ---------- */
  D.palette = i => ['#f2c57c', '#9ccfd8', '#c6dea6', '#f4a7a3', '#c8b6e2', '#f7d794', '#a7d7c5', '#f3b0d0', '#d6c19b', '#b5c7f2'][((i % 10) + 10) % 10];
  D.bar = (bar, opt = {}) => {
    const W = opt.w || 760, h = 34, M = 12, k = (W - 2 * M - 92) / bar.len;
    let body = `<rect x="${M}" y="16" width="${r1(bar.len * k)}" height="${h}" fill="url(#hatchG)" stroke="${D.INK}" stroke-width="0.8"/>`;
    const fams = opt.fams || U.uniq(bar.pieces.map(p => p.fam));
    let low = '';
    bar.pieces.forEach(pc => {
      const x = M + pc.x * k, w = pc.len * k;
      body += `<rect x="${r1(x)}" y="16" width="${r1(Math.max(1, w))}" height="${h}" fill="${D.palette(fams.indexOf(pc.fam))}" stroke="${D.INK}" stroke-width="0.8"/>`;
      if (w > 46) body += D.text(x + w / 2, 30, pc.id, { size: 9.5, bold: true }) + D.text(x + w / 2, 43, f1(pc.len), { size: 9 });
      else low += D.text(x + w / 2, 62, `${pc.id} ${f1(pc.len)}`, { size: 8, anchor: 'start', rot: 35 });
      body += D.bubble(x + 7, 9, pc.order, { r: 6, size: 7.5 });
    });
    body += D.text(M + bar.len * k + 6, 31, `${f1(bar.len)} mm`, { size: 10, bold: true, anchor: 'start' }) + D.text(M + bar.len * k + 6, 44, `reszta ${f1(bar.rest)}`, { size: 9, anchor: 'start' });
    return D.wrap(W, low ? 96 : 60, body + low);
  };
  D.sheetPlan = (sh, stock, opt = {}) => {
    const W = opt.w || 620, M = 16, k = (W - 2 * M) / sh.L, H = sh.W * k + 2 * M + 18;
    let body = `<rect x="${M}" y="${M}" width="${r1(sh.L * k)}" height="${r1(sh.W * k)}" fill="url(#hatchG)" stroke="${D.INK}"/>`;
    const fams = opt.fams || U.uniq(sh.rects.map(r => r.fam));
    sh.rects.forEach(r => {
      const x = M + r.x * k, y = M + r.y * k, w = r.w * k, h = r.h * k;
      body += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${D.palette(fams.indexOf(r.fam))}" stroke="${D.INK}" stroke-width="0.8"/>`;
      if (w > 44 && h > 24) body += D.text(x + w / 2, y + h / 2 - 1, r.id, { size: 10, bold: true }) + D.text(x + w / 2, y + h / 2 + 11, `${f1(r.w)}×${f1(r.h)}${r.rot ? ' (obr.)' : ''}`, { size: 8.5 });
      else if (w > 20 && h > 10) body += D.text(x + w / 2, y + h / 2 + 3, r.id, { size: 7.5 });
      if (r.order && w > 24 && h > 24) body += D.bubble(x + 9, y + 9, r.order, { r: 6.5, size: 7.5 });
    });
    if (stock && stock.grain) body += `<line x1="${M + 10}" y1="${H - 9}" x2="${M + 70}" y2="${H - 9}" stroke="#555" marker-end="url(#ar)"/>` + D.text(M + 76, H - 6, 'kierunek słojów', { size: 9, anchor: 'start' });
    body += D.text(W - M, H - 5, `arkusz ${f1(sh.L)} × ${f1(sh.W)} mm · wykorzystanie ${Math.round(sh.util * 100)}%`, { size: 9, anchor: 'end' });
    return D.wrap(W, H, body);
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
