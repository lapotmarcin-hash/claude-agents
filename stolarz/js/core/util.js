/* Asystent Stolarski 2.0 – narzędzia wspólne (bez DOM). Jednostka geometrii: mm. */
(function (g) {
  'use strict';
  const AS = g.AS || (g.AS = {});
  const U = AS.util = {};

  U.EPS = 1e-6;
  U.TOL = 0.05; // tolerancja porównań wymiarów [mm]

  U.clone = o => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
  U.sum = (a, f) => a.reduce((s, x) => s + (f ? f(x) : x), 0);
  U.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  U.range = n => Array.from({ length: n }, (_, i) => i);
  U.uniq = a => [...new Set(a)];
  U.groupBy = (a, f) => a.reduce((m, x) => { const k = f(x); (m[k] = m[k] || []).push(x); return m; }, {});
  U.pad = (n, w = 2) => String(n).padStart(w, '0');
  U.isNum = v => typeof v === 'number' && isFinite(v);
  U.near = (a, b, t = U.TOL) => Math.abs(a - b) <= t;

  /* Prezentacja: pełna precyzja w obliczeniach, zaokrąglenie tylko przy wyświetlaniu */
  U.r1 = v => Math.round(v * 10) / 10;
  U.fmt = (v, dec) => {
    if (!U.isNum(v)) return '—';
    const d = dec === undefined ? (Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1) : dec;
    return v.toLocaleString('pl-PL', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/[\u00a0\u202f]/g, ' ');
  };
  U.mm = v => U.fmt(v) + ' mm';
  U.deg = v => U.fmt(v, Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1) + '°';
  U.zl = v => (U.isNum(v) ? v.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/[\u00a0\u202f]/g, ' ') + ' zł' : 'nie wyceniono');
  U.parseNum = s => {
    if (typeof s === 'number') return s;
    if (s == null) return NaN;
    const t = String(s).trim().replace(/\s/g, '').replace(',', '.');
    if (!/^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(t)) return NaN;
    return parseFloat(t);
  };
  U.esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.today = () => { const d = new Date(); return d.getFullYear() + '-' + U.pad(d.getMonth() + 1) + '-' + U.pad(d.getDate()); };

  /* stabilny skrót tekstu (FNV-1a) */
  U.hash = s => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(36); };

  /* ---------- wektory 3D ---------- */
  const V = U.v = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: a => Math.hypot(a[0], a[1], a[2]),
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  };
  /* płaszczyzna 2D */
  U.p2 = {
    area: pts => { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; },
    bbox: pts => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of pts) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; } return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 }; },
    hull: pts => { // monotone chain
      const p = pts.map(q => [q[0], q[1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      if (p.length < 3) return p;
      const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      const lo = [], up = [];
      for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 1e-9) lo.pop(); lo.push(q); }
      for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 1e-9) up.pop(); up.push(q); }
      up.pop(); lo.pop(); return lo.concat(up);
    },
    rect: (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]],
  };

  /* macierz bazowa z osi lokalnych (kolumny = osie x,y,z lokalne w świecie) */
  U.basis = (xa, ya) => {
    const x = V.norm(xa); let y = V.sub(ya, V.mul(x, V.dot(ya, x))); y = V.norm(y);
    return [x, y, V.cross(x, y)];
  };
  U.toWorld = (part, p) => {
    const [x, y, z] = part.M, o = part.o;
    return [o[0] + x[0] * p[0] + y[0] * p[1] + z[0] * p[2], o[1] + x[1] * p[0] + y[1] * p[1] + z[1] * p[2], o[2] + x[2] * p[0] + y[2] * p[1] + z[2] * p[2]];
  };
  U.toLocal = (part, w) => { const d = V.sub(w, part.o); return [V.dot(d, part.M[0]), V.dot(d, part.M[1]), V.dot(d, part.M[2])]; };

  U.ceilTo = (v, step) => Math.ceil(v / step - 1e-9) * step;
})(typeof globalThis !== 'undefined' ? globalThis : window);
