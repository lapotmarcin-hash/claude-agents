/* Asystent Stolarski 2.0 – analiza opisu i zdjęć.
   Zasady (s. 3): opis jest nadrzędny; zdjęcia to inspiracja (układ, materiały, połączenia);
   bez skali nie odczytujemy ze zdjęć rzeczywistych wymiarów; konflikt opis ↔ zdjęcie pokazujemy, nie zgadujemy.
   AI tylko proponuje – każda propozycja przechodzi walidację silnika i akceptację użytkownika. */
(function (g) {
  'use strict';
  const AS = g.AS || (g.AS = {});
  const U = AS.util;
  const AN = AS.analyze = {};

  const NUM = '(\\d+(?:[.,]\\d+)?)';
  const UNIT = '(mm|cm|m)(?![a-ząćęłńóśźż])';
  AN.toMM = (n, unit, hint) => {
    const v = U.parseNum(n);
    if (unit === 'mm') return { v, guess: false };
    if (unit === 'cm') return { v: v * 10, guess: false };
    if (unit === 'm') return { v: v * 1000, guess: false };
    // brak jednostki: zgadujemy po wielkości i zaznaczamy to jawnie
    if (hint === 'count') return { v, guess: false };
    if (v < 10) return { v: v * 1000, guess: true };
    if (v < 400) return { v: v * 10, guess: true };
    return { v, guess: true };
  };

  /* wykrycie typu projektu po słowach kluczowych */
  AN.detectModel = text => {
    const t = text.toLowerCase(); const scores = [];
    Object.values(AS.models).forEach(m => {
      if (!m.keywords) return;
      let s = 0; m.keywords.forEach(k => { const re = new RegExp(k, 'g'); s += (t.match(re) || []).length; });
      if (s) scores.push({ id: m.id, s });
    });
    scores.sort((a, b) => b.s - a.s);
    return scores;
  };

  /* zdania/klauzule (przecinek dziesiętny nie dzieli) */
  AN.clauses = text => text.replace(/\r/g, '').split(/(?:[.;!?](?=\s|$)|\n|,(?=\s*\D))/).map(s => s.trim()).filter(Boolean);

  /* ogólny parser: trójki wymiarów + liczby przy słowach kluczowych parametrów */
  AN.parseGeneric = (text, m) => {
    const out = [], notes = [];
    const low = text.toLowerCase();
    if (m.triple) {
      const re = new RegExp(NUM + '\\s*[x×*]\\s*' + NUM + '(?:\\s*[x×*]\\s*' + NUM + ')?\\s*' + UNIT + '?', 'i');
      const mt = low.match(re);
      if (mt) {
        const vals = [mt[1], mt[2], mt[3]].filter(Boolean);
        vals.forEach((n, i) => { const id = m.triple[i]; if (!id) return; const c = AN.toMM(n, mt[4]); out.push({ id, value: c.v, quote: mt[0], guess: c.guess }); });
      }
    }
    Object.entries(m.parse || {}).forEach(([id, stems]) => {
      if (out.some(o => o.id === id)) return;
      for (const cl of AN.clauses(low)) {
        const k = stems.map(s => cl.indexOf(s)).filter(i => i >= 0).sort((a, b) => a - b)[0];
        if (k === undefined) continue;
        const after = cl.slice(k), before = cl.slice(0, k);
        let mt = after.match(new RegExp(NUM + '\\s*' + UNIT + '?')); let quote;
        const isCount = /półk|polk|szt|kur|szuflad|przegr/.test(stems[0]);
        if (!mt) { const mb = before.match(new RegExp(NUM + '\\s*' + UNIT + '?\\s*$')); if (mb) mt = mb; }
        if (!mt) continue;
        quote = cl;
        const c = AN.toMM(mt[1], mt[2], isCount ? 'count' : null);
        out.push({ id, value: c.v, quote, guess: c.guess && !isCount });
        break;
      }
    });
    return { proposals: out, notes };
  };

  /* propozycje z opisu dla projektu (model już wybrany lub wykryty) */
  AN.fromText = (project, text) => {
    const det = AN.detectModel(text);
    const modelId = project.model || (det[0] && det[0].id) || 'wlasny';
    const m = AS.models[modelId];
    if (!m) return { modelId, proposals: [], notes: ['Nie rozpoznano typu projektu.'], detected: det };
    const res = m.parseText ? m.parseText(text, project) : AN.parseGeneric(text, m);
    const C = AS.project.compile(Object.assign({}, project, { model: modelId }));
    const props = [];
    res.proposals.forEach(pp => {
      const d = C && C.map[pp.id]; if (!d) return;
      const P = AS.params.evaluate(C, Object.assign({}, project.model === modelId ? project.params.v : {}, { [pp.id]: pp.value }));
      const err = d.f ? null : AS.params.rangeError(d, pp.value, P);
      props.push(Object.assign({ src: pp.src || 'opis', lock: pp.lock !== undefined ? pp.lock : (pp.src || 'opis') === 'opis', label: d.label, unit: d.unit, apply: !err, err }, pp));
    });
    return { modelId, proposals: props, notes: res.notes || [], questions: res.questions || [], detected: det };
  };

  /* ---------- AI (Claude przez capability „sample”) ---------- */
  AN.schemaText = (project, modelId) => {
    const lines = [];
    Object.values(AS.models).forEach(m => {
      if (m.hidden) return;
      const defs = (typeof m.params === 'function' ? m.params(project) : m.params) || [];
      lines.push(`- ${m.id}: ${m.name}. Parametry: ` + defs.map(d => `${d.id} (${d.label}${d.unit ? ', ' + d.unit : ''}${d.kind === 'choice' ? ', jedno z: ' + d.options.map(o => o.v).join('|') : ''}${d.f ? ', wyliczany – podaj tylko jeśli opis wprost go wymaga' : ''})`).join('; '));
    });
    return lines.join('\n');
  };
  AN.prompt = (project, nPhotos) => `Jesteś asystentem stolarskim. Interpretujesz opis projektu użytkownika${nPhotos ? ` i ${nPhotos} zdjęć (numerowanych od 1)` : ''}. NIE projektujesz wymiarów samodzielnie – silnik aplikacji liczy geometrię. Twoje zadanie: odczytać WYMAGANIA.
Zasady:
1. Opis jest nadrzędny. Liczby z opisu podawaj z "zrodlo":"opis" i cytatem.
2. Zdjęcia są inspiracją: układ, materiały, możliwe połączenia. Wymiarów ze zdjęć nie podawaj, chyba że na zdjęciu jest skala/miara – wtedy "zrodlo":"zdjecie" i opis skali.
3. Jeśli zdjęcia pokazują różne warianty, pogrupuj je i zapytaj, który jest bazą.
4. Jeśli opis i zdjęcie się wykluczają – wpisz to w "konflikty", nie wybieraj sam.
5. Niewiadome, które naprawdę zmieniają projekt, wpisz w "niewiadome" (maks. 3 najważniejsze, z opcjami).
6. Jednostki: zawsze mm. 2,3 m = 2300.
Dostępne typy projektów (id: nazwa, parametry):
${AN.schemaText(project)}
- wlasny: projekt spoza szablonów – wtedy podaj listę części w "czesci".
Odpowiedz WYŁĄCZNIE JSON:
{"typ":"<id>","kategoria":"<tekst>","parametry":[{"id":"<id parametru>","wartosc":<liczba lub tekst>,"zrodlo":"opis|zdjecie","cytat":"<fragment opisu lub opis skali>","pewnosc":"wysoka|srednia|niska"}],
"niewiadome":[{"pytanie":"...","opcje":["...","..."],"dlaczego":"..."}],"konflikty":[{"parametr":"...","opis":"...","zdjecie":"...","uwaga":"..."}],
"warianty_zdjec":[{"zdjecia":[1,2],"opis":"..."}],"obserwacje_zdjec":[{"zdjecie":1,"uklad":"...","materialy":"...","polaczenia":"..."}],
"czesci":[{"nazwa":"...","ilosc":1,"dl":0,"szer":0,"grub":0,"material":"<sect z katalogu lub opis>"}],"podsumowanie":"<2–3 zdania prostym polskim>"}

OPIS UŻYTKOWNIKA:
"""${project.desc || ''}"""`;

  /* walidacja odpowiedzi AI przez silnik */
  AN.fromAI = (project, ai) => {
    const out = { modelId: null, proposals: [], notes: [], questions: [], conflicts: [], variants: [], observations: [], parts: [], summary: '' };
    if (!ai || typeof ai !== 'object') { out.notes.push('Pusta odpowiedź AI.'); return out; }
    const mid = AS.models[ai.typ] ? ai.typ : (project.model || 'wlasny');
    out.modelId = mid;
    const C = AS.project.compile(Object.assign({}, project, { model: mid }));
    (ai.parametry || []).forEach(p => {
      const d = C && C.map[p.id];
      if (!d) { out.notes.push(`Pominięto nieznany parametr „${p.id}”.`); return; }
      let v = p.wartosc;
      if (AS.params.isNumKind(d)) v = U.parseNum(v);
      if (d.kind === 'choice' && !d.options.some(o => o.v === v)) { out.notes.push(`${d.label}: „${v}” spoza listy – pominięto.`); return; }
      const src = p.zrodlo === 'zdjecie' ? 'foto' : 'opis';
      const err = d.f ? null : AS.params.rangeError(d, v, AS.params.evaluate(C, Object.assign({}, project.params ? project.params.v : {}, { [d.id]: v })));
      const photoDim = src === 'foto' && d.unit === 'mm';
      out.proposals.push({ id: d.id, label: d.label, unit: d.unit, value: v, src, quote: p.cytat || '', conf: p.pewnosc || '', lock: src === 'opis', apply: !err && !(photoDim && !/skal|miar|metr/i.test(p.cytat || '')), err: err || (photoDim ? 'wymiar ze zdjęcia – potwierdź skalę' : null) });
    });
    out.questions = (ai.niewiadome || []).slice(0, 3).map((q, i) => ({ id: 'ai' + i, q: String(q.pytanie || ''), why: String(q.dlaczego || ''), options: (q.opcje || []).map((o, k) => ({ v: 'o' + k, label: String(o) })), ai: true }));
    out.conflicts = (ai.konflikty || []).map(c => ({ param: String(c.parametr || ''), opis: String(c.opis || ''), foto: String(c.zdjecie || ''), note: String(c.uwaga || '') }));
    out.variants = (ai.warianty_zdjec || []).map(v => ({ photos: (v.zdjecia || []).map(Number).filter(U.isNum), desc: String(v.opis || '') }));
    out.observations = (ai.obserwacje_zdjec || []).map(o => ({ photo: Number(o.zdjecie), layout: String(o.uklad || ''), materials: String(o.materialy || ''), joints: String(o.polaczenia || '') }));
    out.parts = (ai.czesci || []).map(c => ({ name: String(c.nazwa || 'część'), qty: Math.max(1, Math.round(U.parseNum(c.ilosc) || 1)), L: U.parseNum(c.dl), W: U.parseNum(c.szer), T: U.parseNum(c.grub), mat: String(c.material || '') })).filter(c => U.isNum(c.L) && c.L > 0);
    out.summary = String(ai.podsumowanie || '');
    out.category = String(ai.kategoria || '');
    return out;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
