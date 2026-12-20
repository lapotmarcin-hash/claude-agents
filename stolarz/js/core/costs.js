/* Asystent Stolarski 2.0 – kalkulator kosztów zakupowych.
   AUTO: wartość = ilość × cena jednostkowa (nieedytowalna). RĘCZNY: wartość wpisana bez ilości i ceny.
   Brak ceny = „nie wyceniono” (nie 0). Ceny i pozycje ręczne trwają po zmianie projektu (klucz = trwały ID źródła). */
(function (g) {
  'use strict';
  const AS = g.AS || (g.AS = {});
  const U = AS.util;
  const K = AS.costs = {};
  K.VAT = 0.23;
  K.CATS = { drewno: 'Drewno i płyty', okucia: 'Okucia i łączniki', wykonczenie: 'Wykończenie', pozostale: 'Pozostałe' };

  K.state = project => {
    const c = project.costs || (project.costs = {});
    c.prices = c.prices || {}; c.manual = c.manual || []; c.over = c.over || {}; c.last = c.last || {}; c.removed = c.removed || [];
    c.priceMode = c.priceMode || 'brutto';
    return c;
  };

  /* automatyczne pozycje z listy zakupów surowca i łączników */
  K.autoLines = (project, purchases, hardware) => {
    const out = [];
    purchases.forEach(p => {
      const st = project.stock.find(s => s.id === p.stockId) || {};
      let unitPrice = null;
      if (U.isNum(st.price)) {
        if (st.priceUnit === 'mb' && p.len) unitPrice = st.price * p.len / 1000;
        else unitPrice = st.price;
      }
      out.push({ src: p.src, name: p.name, unit: p.unit, qty: p.qty, defPrice: p.garage ? 0 : unitPrice, est: !p.garage && !!st.est, cat: p.cat || 'drewno', garage: !!p.garage, mode: 'auto' });
    });
    hardware.forEach(h => {
      const d = h.def || {}; const packs = d.pack ? Math.ceil(h.qty / d.pack - 1e-9) : Math.ceil(h.qty - 1e-9);
      out.push({ src: 'H:' + h.key, name: `${h.id} ${d.name}` + (d.pack ? ` (op. ${d.pack}${d.packUnit || ' szt.'}; potrzeba ${U.fmt(h.qty)})` : ''), unit: d.pack ? 'op.' : (d.unit || 'szt'), qty: packs, defPrice: U.isNum(d.price) ? d.price : null, est: true, cat: d.cat || 'okucia', mode: 'auto' });
    });
    return out;
  };

  /* złożenie pozycji: ceny użytkownika, tryby, ręczne wiersze, różnice względem poprzedniego przeliczenia */
  K.compose = (project, auto) => {
    const c = K.state(project);
    const lines = auto.map(a => {
      const price = Object.prototype.hasOwnProperty.call(c.prices, a.src) ? c.prices[a.src] : a.defPrice;
      const userPrice = Object.prototype.hasOwnProperty.call(c.prices, a.src);
      const ov = c.over[a.src];
      const l = Object.assign({}, a, { price, userPrice, est: a.est && !userPrice });
      if (ov && ov.mode === 'manual') { l.mode = 'manual'; l.value = ov.value; }
      const prev = c.last[a.src];
      if (prev != null && prev !== a.qty) l.changed = { from: prev, to: a.qty };
      if (prev == null && Object.keys(c.last).length) l.isNew = true;
      return l;
    });
    c.manual.forEach(m => lines.push(Object.assign({ mode: 'manual', manualRow: true, src: m.id }, m)));
    const liveSrc = new Set(auto.map(a => a.src));
    const removed = Object.keys(c.last).filter(s => !liveSrc.has(s)).map(s => ({ src: s, qty: c.last[s], name: (c.lastNames || {})[s] || s, hadPrice: Object.prototype.hasOwnProperty.call(c.prices, s) }));
    return { lines, removed };
  };

  K.value = l => {
    if (l.mode === 'manual') return U.isNum(l.value) ? l.value : null;
    if (!U.isNum(l.qty) || !U.isNum(l.price)) return null;
    return Math.round(l.qty * l.price * 100) / 100;
  };

  K.totals = (lines, priceMode = 'brutto') => {
    let total = 0, missing = 0; const byCat = {};
    lines.forEach(l => {
      const v = K.value(l);
      l.val = v;
      if (v == null) { missing++; return; }
      total += v; byCat[l.cat || 'pozostale'] = (byCat[l.cat || 'pozostale'] || 0) + v;
    });
    total = Math.round(total * 100) / 100;
    const netto = priceMode === 'brutto' ? total / (1 + K.VAT) : total;
    const brutto = priceMode === 'brutto' ? total : total * (1 + K.VAT);
    return { total, missing, byCat, netto: Math.round(netto * 100) / 100, brutto: Math.round(brutto * 100) / 100, complete: missing === 0 };
  };

  /* zapamiętanie stanu ilości (po wyświetleniu różnic) */
  K.remember = (project, auto) => {
    const c = K.state(project);
    c.last = {}; c.lastNames = {};
    auto.forEach(a => { c.last[a.src] = a.qty; c.lastNames[a.src] = a.name; });
  };

  K.setPrice = (project, src, price) => { const c = K.state(project); if (price === null || price === '') delete c.prices[src]; else c.prices[src] = price; };
  K.setMode = (project, src, mode, value) => {
    const c = K.state(project);
    if (mode === 'manual') c.over[src] = { mode: 'manual', value: U.isNum(value) ? value : null };
    else delete c.over[src];
  };
  K.addManual = (project, row) => { const c = K.state(project); const id = 'R' + Date.now().toString(36) + Math.floor(Math.random() * 1e4); c.manual.push(Object.assign({ id, name: '', unit: '', value: null, cat: 'pozostale' }, row || {}, { id })); return id; };
  K.removeManual = (project, id) => { const c = K.state(project); c.manual = c.manual.filter(m => m.id !== id); };
})(typeof globalThis !== 'undefined' ? globalThis : window);
