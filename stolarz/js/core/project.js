/* Asystent Stolarski 2.0 – projekt, transakcje zmian, historia, rewizje, status i potok przeliczenia.
   Potok: parametry + więzy → model części i połączeń → (2D/3D, BOM, rozkrój, montaż, koszty). Wszystko z jednej rewizji. */
(function (g) {
  'use strict';
  const AS = g.AS || (g.AS = {});
  const U = AS.util, PR = AS.params, M = AS.model;
  AS.models = AS.models || {};
  const PJ = AS.project = {};
  PJ.SCHEMA = 2;
  PJ.STATUS = {
    SZKIC: 'Braki danych lub błędy – koncepcja, nie do cięcia.',
    'GEOMETRIA SPRAWDZONA': 'Spójne wymiary i model; konstrukcja nie musi być potwierdzona.',
    'DO WERYFIKACJI': 'Brak danych krytycznych lub potwierdzenia – nie wydawać jako produkcyjny.',
    'GOTOWE DO WARSZTATU': 'Uzgodnione dane, sprawdzony rozkrój i montaż, wymagane kontrole potwierdzone.',
  };

  PJ.create = (modelId, o = {}) => {
    const p = {
      schema: PJ.SCHEMA, id: 'PRJ-' + Date.now().toString(36).toUpperCase(), name: o.name || 'Nowy projekt', desc: o.desc || '', photos: [],
      category: o.category || '', model: modelId || null, rev: 0, revisions: [], params: null, answers: {}, decisions: {}, verifyDone: {},
      stock: AS.catalog.stockDefaults(), cut: { kerf: 4, trim: 5, allow: 0, minRest: 300 },
      settings: { doorW: 900, doorH: 2000, carL: 1800, carW: 1100, carH: 1000 }, tools: AS.catalog.defaultTools.slice(),
      ids: null, costs: null, history: { undo: [], redo: [] }, created: U.today(), updated: U.today(), notes: '',
    };
    if (modelId) PJ.setModel(p, modelId, o.values);
    return p;
  };

  const compiled = {};
  PJ.defs = project => {
    const m = AS.models[project.model]; if (!m) return null;
    const defs = typeof m.params === 'function' ? m.params(project) : m.params;
    return defs;
  };
  PJ.compile = project => {
    const defs = PJ.defs(project); if (!defs) return null;
    const key = project.model + '|' + U.hash(JSON.stringify(defs.map(d => [d.id, d.options && d.options.map(o => o.v)])));
    return compiled[key] || (compiled[key] = PR.compile(defs));
  };

  PJ.setModel = (project, modelId, values) => {
    project.model = modelId;
    const C = PJ.compile(project);
    project.params = PR.initial(C, values);
    project.answers = {}; project.decisions = {};
  };

  const snap = p => U.clone({ params: p.params, answers: p.answers, decisions: p.decisions, model: p.model, custom: p.custom || null });
  const restore = (p, s) => { Object.assign(p, U.clone(s)); };

  /* Jedna transakcja zmian. change:
     {set:{id,value,via?,asConstraint?}} | {lock:{id,on}} | {bulk:[{id,value,src,lock}]} | {answer:{qid,opt}} | {decision:{key,value}} | {custom:{parts,steps}} */
  PJ.apply = (project, change) => {
    const C = PJ.compile(project); if (!C) return { ok: false, msg: 'Brak modelu' };
    const before = PR.evaluate(C, project.params.v);
    const st = U.clone(project.params);
    const pin = [];
    let answers = project.answers, decisions = project.decisions, custom = project.custom || null;
    if (change.custom) custom = U.clone(change.custom);
    const setSrc = (id, s) => { st.src[id] = s; };
    if (change.set) {
      const { id, value, via, asConstraint } = change.set; const d = C.map[id];
      if (!d) return { ok: false, msg: 'Nieznany parametr ' + id };
      if (d.f) {
        if (asConstraint) { st.v[id] = value; st.lock[id] = true; setSrc(id, 'user'); }
        else if (via) {
          const opt = PR.driverOptions(C, project.params, id, value).find(o => o.driver === via);
          if (!opt || opt.invalid) return { ok: false, rejected: true, msg: 'Nie można osiągnąć tej wartości przez „' + (C.map[via] || {}).label + '”: ' + (opt ? opt.invalid : '') };
          st.v[via] = opt.to; setSrc(via, 'fit'); pin.push(via);
        } else return { ok: false, needsChoice: true, options: PR.driverOptions(C, project.params, id, value), id, value };
      } else { st.v[id] = value; setSrc(id, change.src || 'user'); pin.push(id); }
    }
    if (change.lock) {
      const { id, on } = change.lock; st.lock[id] = !!on;
      if (on && C.map[id].f) st.v[id] = before[id];
      if (!on && C.map[id].f) delete st.v[id];
    }
    if (change.bulk) {
      change.bulk.forEach(b => {
        const d = C.map[b.id]; if (!d) return;
        if (d.f) { st.v[b.id] = b.value; st.lock[b.id] = true; }
        else { st.v[b.id] = b.value; if (b.lock !== undefined) st.lock[b.id] = !!b.lock; }
        setSrc(b.id, b.src || 'user');
      });
    }
    if (change.answer) {
      const m = AS.models[project.model];
      const qs = m.questions ? m.questions(PR.evaluate(C, st.v), project) : [];
      const q = qs.find(x => x.id === change.answer.qid); const o = q && q.options.find(x => x.v === change.answer.opt);
      if (!q || !o) return { ok: false, msg: 'Nieznana odpowiedź' };
      answers = Object.assign({}, answers, { [q.id]: o.v });
      Object.entries(o.set || {}).forEach(([k, v]) => {
        const d = C.map[k]; if (!d) return;
        st.v[k] = v; st.src[k] = 'conf';
        if (d.f) st.lock[k] = true; else { if (o.lock) st.lock[k] = true; pin.push(k); }
      });
    }
    if (change.decision) decisions = Object.assign({}, decisions, { [change.decision.key]: change.decision.value });
    const sol = PR.solve(C, st, { pin });
    if (!sol.ok) return { ok: false, rejected: true, conflicts: sol.conflicts, errors: sol.errors, msg: 'Zmiana odrzucona – zostaje ostatni poprawny stan.' };
    sol.adjusted.forEach(a => { st.src[a.id] = 'fit'; });
    st.v = sol.v;
    /* próbna budowa modelu – wyjątek = odrzucenie (ostatni poprawny model zostaje) */
    const trial = Object.assign({}, project, { params: st, answers, decisions, custom, ids: U.clone(project.ids) });
    try { PJ.rebuild(trial, { light: true }); } catch (e) { return { ok: false, rejected: true, msg: 'Model nie dał się zbudować: ' + e.message }; }
    project.history.undo.push(snap(project)); if (project.history.undo.length > 100) project.history.undo.shift();
    project.history.redo = [];
    project.params = st; project.answers = answers; project.decisions = decisions; project.custom = custom; project.updated = U.today();
    const after = sol.P;
    return { ok: true, diff: PR.diff(C, before, after), adjusted: sol.adjusted };
  };

  PJ.undo = p => { const s = p.history.undo.pop(); if (!s) return false; p.history.redo.push(snap(p)); restore(p, s); return true; };
  PJ.redo = p => { const s = p.history.redo.pop(); if (!s) return false; p.history.undo.push(snap(p)); restore(p, s); return true; };

  /* ---------- potok przeliczenia ---------- */
  PJ.rebuild = (project, opt = {}) => {
    const m = AS.models[project.model]; const C = PJ.compile(project);
    if (!m || !C) return null;
    const sol = PR.solve(C, project.params);
    const P = sol.P;
    const B = M.ctx(P, project);
    m.build(P, B);
    const fin = M.finalize(project, B);
    if (m.checks) m.checks(P, B, project);
    const plan = AS.cutting.plan(project, B);
    plan.errors.forEach(e => B.issue('error', 'rozkrój', e, 'Element nie mieści się w surowcu.', 'Zmień format w katalogu lub geometrię.'));
    const r = { P, C, sol, B, fin, plan };
    if (opt.light) return r;
    r.purchases = AS.cutting.purchases(plan);
    r.costAuto = AS.costs.autoLines(project, r.purchases, fin.hardware);
    const comp = AS.costs.compose(project, r.costAuto);
    r.costLines = comp.lines; r.costRemoved = comp.removed;
    r.costTotals = AS.costs.totals(r.costLines, AS.costs.state(project).priceMode);
    r.questions = m.questions ? m.questions(P, project) : [];
    r.openQ = r.questions.filter(q => project.answers[q.id] === undefined);
    r.verify = PJ.verifyList(project, B);
    r.packages = PJ.packages(project, B, fin);
    /* podzespół za duży na drzwi / pojazd → jego kroki przechodzą na miejsce docelowe */
    B.steps.forEach(s => {
      const k = r.packages.find(x => x.mod.key === s.mod);
      s.stageEff = s.stage;
      if (s.stage === 'warsztat' && k && !k.prefabOk) {
        s.stageEff = 'miejsce';
        s.stageWhy = `Złożony podzespół ${k.id} (${k.dims.map(d => U.fmt(d)).join(' × ')} mm) nie przejdzie przez drzwi (${U.fmt(project.settings.doorW)} mm) lub nie zmieści się w pojeździe – części przygotuj w garażu, złóż na miejscu.`;
      }
    });
    PJ.status(project, r);
    r.stale = PJ.stale(project, fin);
    return r;
  };

  PJ.verifyList = (project, B) => {
    const items = [{ key: 'material', text: 'Zmierzono rzeczywiste grubości i przekroje użytych surowców i wpisano je w katalogu (zakładka Zakupy → Katalog).', why: 'Aplikacja nie zakłada, że wymiar nominalny jest rzeczywisty.' },
      { key: 'probny', text: 'Wykonano jeden komplet próbny połączeń z rzeczywistego materiału i sprawdzono pasowanie.', why: 'Dopiero potem zatwierdza się serię.' }].concat(B.verify);
    return items.map(i => Object.assign({}, i, { done: !!(project.verifyDone || {})[i.key], note: ((project.verifyDone || {})[i.key] || {}).note || '' }));
  };

  PJ.status = (project, r) => {
    const errs = r.B.issues.filter(i => i.level === 'error').length + r.sol.errors.length + r.sol.conflicts.length;
    const reqQ = r.openQ.filter(q => q.required).length;
    r.errorsCount = errs; r.requiredOpen = reqQ;
    const verOpen = r.verify.filter(v => !v.done).length;
    const last = project.revisions[project.revisions.length - 1];
    const sameAsApproved = last && last.paramsHash === PJ.paramsHash(project) && last.famHash === PJ.famHash(r.fin);
    let s;
    if (errs || reqQ) s = 'SZKIC';
    else if (verOpen) s = 'DO WERYFIKACJI';
    else if (sameAsApproved) s = 'GOTOWE DO WARSZTATU';
    else s = 'GEOMETRIA SPRAWDZONA';
    r.status = s; r.approved = sameAsApproved ? last : null;
    return s;
  };
  PJ.paramsHash = p => U.hash(JSON.stringify([p.model, p.params.v, p.params.lock, p.decisions, p.custom || null, p.stock.map(s => [s.id, s.T, s.W, s.lengths, s.L]), p.cut]));
  PJ.famHash = fin => U.hash(fin.families.map(f => f.id + ':' + f.sig + ':' + f.qty).join('|'));

  PJ.approve = (project, r, note) => {
    if (r.status !== 'GEOMETRIA SPRAWDZONA') return { ok: false, msg: 'Zatwierdzić można tylko projekt bez błędów i z potwierdzonymi kontrolami (status: ' + r.status + ').' };
    const n = project.revisions.length + 1;
    const rev = { rev: 'R' + U.pad(n), date: U.today(), note: note || '', params: U.clone(project.params), answers: U.clone(project.answers), decisions: U.clone(project.decisions),
      paramsHash: PJ.paramsHash(project), famHash: PJ.famHash(r.fin), fams: Object.fromEntries(r.fin.families.map(f => [f.id, f.sig + ':' + f.qty])) };
    project.revisions.push(rev); project.rev = n;
    return { ok: true, rev };
  };
  PJ.resetToApproved = project => {
    const last = project.revisions[project.revisions.length - 1]; if (!last) return false;
    project.history.undo.push(snap(project)); project.history.redo = [];
    project.params = U.clone(last.params); project.answers = U.clone(last.answers); project.decisions = U.clone(last.decisions);
    return true;
  };
  /* części zmienione względem ostatniej zatwierdzonej rewizji = karty i rozkrój nieaktualne */
  PJ.stale = (project, fin) => {
    const last = project.revisions[project.revisions.length - 1]; if (!last) return null;
    const changed = [], added = [];
    fin.families.forEach(f => { const o = last.fams[f.id]; if (!o) added.push(f.id); else if (o !== f.sig + ':' + f.qty) changed.push(f.id); });
    const removed = Object.keys(last.fams).filter(id => !fin.families.find(f => f.id === id));
    return { rev: last.rev, changed, added, removed, any: changed.length + added.length + removed.length > 0 };
  };

  /* ---------- pakiety i podzespoły (garaż → transport → miejsce) ---------- */
  PJ.mass = (project, p) => {
    const st = project.stock.find(s => s.sect === p.sect) || {};
    const area = Math.abs(U.p2.area(p.outline)) + U.sum(p.solids.slice(1), s => Math.abs(U.p2.area(s.pts)) * (s.z1 - s.z0) / p.T);
    return (st.density || 0) * area * p.T / 1e9;
  };
  PJ.packages = (project, B, fin) => {
    const S = project.settings;
    const out = [];
    B.mods.forEach(m => {
      const parts = B.parts.filter(p => p.mod === m.key); if (!parts.length) return;
      const bb = M.bbox(parts); const dims = bb.size.slice().sort((a, b) => b - a);
      const mass = U.sum(parts, p => PJ.mass(project, p));
      const door = dims[1] <= S.doorW - 20 && dims[2] <= S.doorH;
      const car = dims[0] <= S.carL && dims[1] <= S.carW && dims[2] <= S.carH;
      const prefab = m.prefab !== false && m.stage === 'warsztat';
      out.push({ mod: m, id: m.id, parts, dims, mass, fitsDoor: door, fitsCar: car, prefabOk: prefab && door && car, assembledIn: prefab && door && car ? 'warsztat' : 'miejsce' });
    });
    out.forEach((k, i) => { k.no = 'PK' + U.pad(i + 1); });
    return out;
  };

  /* ---------- zapis / odczyt (JSON z wersją schematu) ---------- */
  PJ.serialize = (project, withHistory) => {
    const o = U.clone(project); if (!withHistory) o.history = { undo: [], redo: [] };
    o.schema = PJ.SCHEMA; o.app = 'Asystent Stolarski 2.0';
    return JSON.stringify(o);
  };
  PJ.load = json => {
    const o = typeof json === 'string' ? JSON.parse(json) : json;
    if (!o || o.schema !== PJ.SCHEMA) throw new Error('To nie jest projekt Asystenta Stolarskiego 2.0 (schemat ' + (o && o.schema) + ').');
    if (o.model && !AS.models[o.model]) throw new Error('Nieznany typ projektu: ' + o.model);
    const base = PJ.create(null);
    const p = Object.assign(base, o);
    p.history = p.history || { undo: [], redo: [] };
    if (p.model) {
      const C = PJ.compile(p); const init = PR.initial(C);
      // nowe parametry dodane w nowszej wersji dostają wartości domyślne
      Object.keys(init.v).forEach(k => { if (p.params.v[k] === undefined) { p.params.v[k] = init.v[k]; p.params.src[k] = 'def'; } });
    }
    return p;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
