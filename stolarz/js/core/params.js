/* Asystent Stolarski 2.0 – silnik parametrów: wartości, blokady, źródła, zależności i więzy.
   Zasady (MASTERPROMPT 2.0, s. 4–5):
   - zablokowany parametr nigdy nie jest zmieniany przez system,
   - pochodne mają wzór i opis zależności, liczone w porządku topologicznym (bez cykli),
   - zablokowana pochodna to więz: system dopasowuje niezablokowaną wartość sterującą albo zgłasza konflikt,
   - przy konflikcie nic nie jest zmieniane (zostaje ostatni poprawny stan). */
(function (g) {
  'use strict';
  const AS = g.AS || (g.AS = {});
  const U = AS.util;
  const PR = AS.params = {};

  PR.SRC = {
    def: 'Wartość domyślna',
    prop: 'Propozycja',
    opis: 'Wymaganie z opisu',
    foto: 'Wniosek ze zdjęcia',
    user: 'Wpisane przez Ciebie',
    conf: 'Potwierdzone',
    calc: 'Wyliczone',
    fit: 'Dopasowane do więzu',
  };
  PR.GROUPS = { gabaryty: 'Gabaryty', uklad: 'Układ', material: 'Materiał', dach: 'Dach', otwory: 'Otwory i drzwi', okucia: 'Okucia i łączniki', miejsce: 'Miejsce i warunki', wlasne: 'Własne parametry' };

  const val = (x, P) => (typeof x === 'function' ? x(P) : x);
  PR.min = (d, P) => val(d.min, P);
  PR.max = (d, P) => val(d.max, P);
  PR.isNumKind = d => !d.kind || d.kind === 'num' || d.kind === 'int';

  /* przygotowanie definicji: mapa + porządek topologiczny; cykl = błąd programisty */
  PR.compile = defs => {
    const map = {}; defs.forEach(d => { if (map[d.id]) throw new Error('Powtórzony parametr ' + d.id); map[d.id] = d; });
    const order = [], mark = {};
    const visit = (id, path) => {
      if (mark[id] === 2) return;
      if (mark[id] === 1) throw new Error('Cykl zależności: ' + path.concat(id).join(' → '));
      mark[id] = 1;
      const d = map[id];
      if (d && d.f) (d.deps || []).forEach(x => { if (!map[x]) throw new Error('Nieznana zależność ' + x + ' w ' + id); visit(x, path.concat(id)); });
      mark[id] = 2; order.push(id);
    };
    defs.forEach(d => visit(d.id, []));
    return { defs, map, order, derived: order.filter(id => map[id].f) };
  };

  PR.initial = (C, overrides) => {
    const st = { v: {}, lock: {}, src: {} };
    C.defs.forEach(d => { if (!d.f) { st.v[d.id] = U.clone(d.def); st.src[d.id] = 'def'; } else st.src[d.id] = 'calc'; });
    if (overrides) Object.assign(st.v, overrides);
    return st;
  };

  /* obliczenie wszystkich wartości (wejścia + pochodne) */
  PR.evaluate = (C, v) => {
    const P = {};
    C.defs.forEach(d => { if (!d.f) P[d.id] = v[d.id] !== undefined ? v[d.id] : d.def; });
    C.derived.forEach(id => { const d = C.map[id]; let r; try { r = d.f(P); } catch (e) { r = NaN; } P[id] = r; });
    return P;
  };

  /* walidacja zakresów jednego parametru */
  PR.rangeError = (d, x, P) => {
    if (!PR.isNumKind(d)) {
      if (d.kind === 'choice' && d.options && !d.options.some(o => o.v === x)) return 'wartość spoza listy';
      return null;
    }
    if (!U.isNum(x)) return 'brak poprawnej liczby';
    if (d.kind === 'int' && Math.abs(x - Math.round(x)) > 1e-9) return 'musi być liczbą całkowitą';
    const mi = PR.min(d, P), ma = PR.max(d, P);
    if (U.isNum(mi) && x < mi - 1e-9) return 'mniej niż minimum ' + U.fmt(mi) + (d.unit ? ' ' + d.unit : '');
    if (U.isNum(ma) && x > ma + 1e-9) return 'więcej niż maksimum ' + U.fmt(ma) + (d.unit ? ' ' + d.unit : '');
    if (d.positive !== false && d.unit === 'mm' && x <= 0) return 'musi być dodatnia';
    return null;
  };

  /* rozwiązanie więzów.
     pin – parametry traktowane w tej transakcji jak zablokowane (świeża edycja użytkownika). */
  PR.solve = (C, st, opt = {}) => {
    const v = U.clone(st.v), lock = st.lock || {}, pin = new Set(opt.pin || []);
    const adjusted = [], conflicts = [];
    const isFixed = id => lock[id] || pin.has(id);
    let P = PR.evaluate(C, v);
    const targets = C.derived.filter(id => lock[id] && U.isNum(v[id]));
    for (let it = 0; it < 8; it++) {
      const viol = targets.filter(id => !U.near(P[id], v[id], 0.01));
      if (!viol.length) break;
      let progress = false;
      for (const id of viol) {
        const d = C.map[id], target = v[id];
        const tried = [];
        let solved = false;
        for (const k of Object.keys(d.inv || {})) {
          const kd = C.map[k];
          if (!kd || kd.f) continue;
          if (isFixed(k)) { tried.push({ id: k, why: 'zablokowany' }); continue; }
          let nv; try { nv = d.inv[k](target, P); } catch (e) { nv = NaN; }
          if (kd.kind === 'int' && U.isNum(nv)) { if (Math.abs(nv - Math.round(nv)) > 1e-6) { tried.push({ id: k, why: 'wynik niecałkowity (' + U.fmt(nv, 2) + ')' }); continue; } nv = Math.round(nv); }
          const P2 = PR.evaluate(C, Object.assign({}, v, { [k]: nv }));
          const re = PR.rangeError(kd, nv, P2);
          if (re) { tried.push({ id: k, why: re, value: nv }); continue; }
          adjusted.push({ id: k, from: v[k], to: nv, because: id });
          v[k] = nv; P = P2; solved = true; progress = true; break;
        }
        if (!solved && !conflicts.some(c => c.id === id)) {
          const actual = P[id];
          conflicts.push({
            id, target, actual, diff: target - actual, tried,
            msg: `${d.label}: zablokowano ${U.fmt(target)} ${d.unit || ''}, a z obecnych wartości wynika ${U.fmt(actual)} ${d.unit || ''} (${d.expl || 'wzór'}). Różnica ${U.fmt(Math.abs(target - actual))} ${d.unit || ''}.`,
            options: [{ act: 'unlock', id, label: 'Odblokuj „' + d.label + '”' }].concat(
              tried.filter(t => t.why === 'zablokowany').map(t => ({ act: 'unlock', id: t.id, label: 'Odblokuj „' + C.map[t.id].label + '” i dopasuj' }))),
          });
        }
      }
      if (!progress) break;
    }
    /* zakresy */
    const errors = [];
    C.defs.forEach(d => {
      if (d.show && !d.show(P)) return;
      const re = PR.rangeError(d, P[d.id], P);
      if (re) errors.push({ id: d.id, msg: `${d.label}: ${re}`, value: P[d.id] });
    });
    return { ok: !conflicts.length && !errors.length, P, v, adjusted, conflicts, errors };
  };

  /* Edycja wartości pochodnej: lista możliwych wartości sterujących + opcja więzu */
  PR.driverOptions = (C, st, id, value) => {
    const d = C.map[id]; if (!d || !d.f) return [];
    const P = PR.evaluate(C, st.v), out = [];
    Object.keys(d.inv || {}).forEach(k => {
      const kd = C.map[k]; if (!kd || kd.f) return;
      let nv; try { nv = d.inv[k](value, P); } catch (e) { nv = NaN; }
      const P2 = PR.evaluate(C, Object.assign({}, st.v, { [k]: nv }));
      const re = PR.rangeError(kd, nv, P2) || (kd.kind === 'int' && Math.abs(nv - Math.round(nv)) > 1e-6 ? 'niecałkowite' : null);
      out.push({ driver: k, label: kd.label, from: P[k], to: nv, locked: !!st.lock[k], invalid: re });
    });
    return out;
  };

  /* różnica dwóch stanów (przed → po) do podświetlenia */
  PR.diff = (C, Pa, Pb) => C.defs.filter(d => {
    const a = Pa[d.id], b = Pb[d.id];
    if (U.isNum(a) && U.isNum(b)) return !U.near(a, b, 0.005);
    return JSON.stringify(a) !== JSON.stringify(b);
  }).map(d => ({ id: d.id, from: Pa[d.id], to: Pb[d.id] }));

  PR.show = (d, x) => {
    if (d.kind === 'choice') { const o = (d.options || []).find(o => o.v === x); return o ? o.label : String(x); }
    if (d.kind === 'bool') return x ? 'tak' : 'nie';
    if (d.kind === 'text') return String(x || '');
    return U.fmt(x) + (d.unit ? ' ' + d.unit : '');
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
