/* Asystent Stolarski 2.0 – zakładki: Rysunki (3D + rzuty 2D), Elementy (BOM), Obróbka (karty części i połączeń, etykiety),
   Montaż (kroki jak LEGO, pakiety, transport), Zakupy i koszty (rozkrój, katalog, kalkulator), Kontrola (bramki, statusy, rewizje).
   Wywołuje: js/ui/app.js (A.T.* i A.H.*). Treść kart: js/ui/docs.js, rysunki: js/ui/draw.js. */
(function (g) {
  'use strict';
  const AS = g.AS; const U = AS.util, PJ = AS.project, D = AS.draw, DOC = AS.docs, K = AS.costs, CAT = AS.catalog, MD = AS.model;
  const A = AS.app, S = A.S, esc = U.esc, f1 = x => U.fmt(x);
  const none = () => `<div class="card"><h2>Brak modelu</h2><p>Najpierw opisz projekt i wybierz typ (zakładka Projekt).</p><button type="button" data-act="tab" data-v="projekt">Przejdź do opisu</button></div>`;
  const svgBox = (svg, cls) => `<div class="svg ${cls || ''}">${svg}</div>`;
  const toolName = id => (CAT.tools.find(t => t[0] === id) || [id, id])[1];

  /* widok rozstrzelony: podzespoły odsunięte od środka (dla rysunków i PDF) */
  A.exploded = (parts, k = 0.45) => {
    const bb = MD.bbox(parts), c = bb.min.map((v, i) => (v + bb.max[i]) / 2);
    const byMod = U.groupBy(parts, p => p.mod);
    const out = [];
    Object.values(byMod).forEach(ps => {
      const mb = MD.bbox(ps), mc = mb.min.map((v, i) => (v + mb.max[i]) / 2);
      const dv = mc.map((v, i) => (v - c[i]) * k + (i === 1 ? (mc[1] - bb.min[1]) * k * 0.6 : 0));
      ps.forEach(p => out.push(Object.assign({}, p, { o: U.v.add(p.o, dv), _faces: null, _facesKey: null })));
    });
    return out;
  };
  A.visParts = r => r.B.parts.filter(p => !(S.hidden && S.hidden.has(p.uid)));

  /* ---------- RYSUNKI ---------- */
  A.T.rysunki = () => {
    const r = S.r; if (!r) return none();
    const parts = r.B.parts, dims = r.B.dims.filter(d => d.kind === 'overall'), adims = r.B.dims.filter(d => d.kind === 'assembly');
    const sel = S.sel ? new Set(parts.filter(p => p.fam === S.sel).map(p => p.uid)) : null;
    const style = sel ? (p => sel.has(p.uid) ? { fill: D.HI, stroke: '#6b2a00', sw: 0.9 } : null) : null;
    const views = [['front', 'Widok z przodu'], ['back', 'Widok z tyłu'], ['left', 'Widok z lewej'], ['right', 'Widok z prawej'], ['top', 'Widok z góry']];
    const v2 = views.map(([k, n]) => `<figure class="card"><figcaption>${n} – wymiary całkowite</figcaption>${svgBox(D.project(parts, D.DIRS[k], { w: 760, h: 440, dims, style, title: '' }).svg)}</figure>`).join('');
    const asm = `<figure class="card"><figcaption>Widok z przodu – wymiary montażowe (${esc(adims.map(d => d.label).join(', ') || 'brak')})</figcaption>${svgBox(D.project(parts, D.DIRS.front, { w: 760, h: 440, dims: adims, style }).svg)}</figure>`;
    const secs = r.B.sections.map(sc => `<figure class="card"><figcaption>Przekrój ${esc(sc.name)} (${sc.axis} = ${f1(sc.at)} mm)</figcaption>${svgBox(D.section(parts, sc, { w: 760, h: 440, dims }).svg)}</figure>`).join('');
    const exp = `<figure class="card"><figcaption>Widok rozstrzelony (podzespoły)</figcaption>${svgBox(D.project(A.exploded(parts), D.isoDir(), { w: 760, h: 480, labels: 'fam', noScale: true, style }).svg)}</figure>`;
    const iso = S.v3fail ? `<figure class="card"><figcaption>Aksonometria (rysunek wektorowy)</figcaption>${svgBox(D.project(parts, D.isoDir(), { w: 760, h: 480, labels: 'fam', noScale: true, style }).svg)}</figure>` : '';
    return `${iso}<div class="card legend"><b>Legenda:</b> ${[['drewno', 'drewno'], ['plyta', 'płyta'], ['beton', 'beton'], ['blacha', 'blacha / pokrycie'], ['pc', 'poliwęglan']].map(([k, n]) => `<span><i style="background:${D.COL[k]}"></i>${n}</span>`).join('')}<span><i class="hi"></i>zaznaczona część</span><span><i class="hatch"></i>materiał usuwany (karty)</span><span>linia przerywana = otwór / gniazdo od drugiej strony</span><span>Wymiary w mm, na zewnątrz obrysu; „nie w skali” gdy rysunek dopasowany do ekranu.</span></div>
      ${r.B.meta && r.B.meta.custom ? '<div class="box warn">Projekt własny: części pokazane obok siebie, nie w położeniu złożenia.</div>' : ''}
      <div class="views">${v2}${asm}${secs}${exp}</div>`;
  };
  A.T.rysunkiAfter = () => {
    const r = S.r, host = document.getElementById('v3host');
    if (!S.v3 && !S.v3fail) {
      const v = AS.view3d.create(host, { onPick: p => A.select(p ? p.fam : null, { uid: p && p.uid }) });
      if (v.ok) S.v3 = v; else { S.v3fail = v.reason; return A.render(); }
    }
    if (S.v3 && S.v3r !== r) { S.v3.setParts(r.B.parts); S.v3r = r; S.v3.view(S.v3view || 'iso'); if (S.sel) S.v3.select(r.B.parts.filter(p => p.fam === S.sel).map(p => p.uid)); }
    if (S.v3fail) host.innerHTML = `<div class="box warn">${esc(S.v3fail)} Poniżej aksonometria wektorowa i rzuty. Eksport PDF używa rysunków wektorowych, więc nie zawiera pustego kadru.</div>`;
    document.getElementById('v3bar').innerHTML = S.v3 ? `
      <div class="row wrap" role="toolbar" aria-label="Sterowanie modelem 3D">
        ${[['iso', 'Izo'], ['front', 'Przód'], ['back', 'Tył'], ['left', 'Lewy'], ['right', 'Prawy'], ['top', 'Góra']].map(([k, n]) => `<button type="button" data-act="v3view" data-v="${k}" aria-pressed="${(S.v3view || 'iso') === k}">${n}</button>`).join('')}
        <button type="button" data-act="v3reset">Reset</button>
        <label class="tog"><input type="checkbox" data-chg="v3grid" ${S.v3grid !== false ? 'checked' : ''}> siatka</label>
        <label class="tog"><input type="checkbox" data-chg="v3dims" ${S.v3dims !== false ? 'checked' : ''}> wymiary</label>
        <label class="tog"><input type="checkbox" data-chg="v3xray" ${S.v3xray ? 'checked' : ''}> przezroczystość</label>
        <label class="tog">rozstrzelenie <input type="range" min="0" max="100" value="${S.v3exp || 0}" data-chg="v3exp" aria-label="Rozstrzelenie"></label>
        <button type="button" data-act="v3hide" ${S.sel ? '' : 'disabled'}>Ukryj zazn.</button>
        <button type="button" data-act="v3iso" ${S.sel ? '' : 'disabled'}>Izoluj zazn.</button>
        <button type="button" data-act="v3all">Pokaż wszystko</button>
        <label class="tog"><span class="vh">Szukaj ID</span><input id="v3q" placeholder="ID, np. P05" size="9" data-chg="v3find" aria-label="Szukaj części po ID"></label>
      </div><p class="muted small">Przeciągnij – obrót · kółko – zoom · prawy przycisk / Shift – przesuw · klik – wybór części. Gabaryt: ${esc((S.v3.dimText() || []).join(' × '))} mm (dł. × gł. × wys.).</p>` : '';
    const f = S.sel && A.fam(S.sel);
    document.getElementById('v3info').innerHTML = f ? A.selInfo(f) : '<p class="muted">Kliknij część w modelu lub w tabeli Elementy.</p>';
  };
  A.selInfo = f => {
    const ops = DOC.ops(S.p, f).filter(o => o.t !== 'mark');
    const steps = U.uniq(f.parts.flatMap(p => p.steps)).sort((a, b) => a - b);
    return `<h3>${esc(f.id)} · ${esc(f.name)}</h3><p>${f.qty} szt.${f.hand ? ' · strona ' + esc(f.hand) : ''} · ${f1(f.L)} × ${f1(f.W)} × ${f1(f.T)} mm · ${esc(DOC.stockName(S.p, f.sect))}</p>
      <p><b>Operacje:</b> ${ops.map(o => esc(o.name)).join(', ') || '—'}</p>
      <p><b>Kroki montażu:</b> ${steps.map(n => `<button type="button" class="small" data-act="goStep" data-v="${n}">K${U.pad(n)}</button>`).join(' ') || '—'}</p>
      <div class="row"><button type="button" class="pri" data-act="card" data-v="${esc(f.id)}">Karta części</button><button type="button" data-act="selNone">Odznacz</button></div>`;
  };
  Object.assign(A.H, {
    v3view: el => { S.v3view = el.dataset.v; S.v3.view(el.dataset.v); A.T.rysunkiAfter(); },
    v3reset: () => { S.v3exp = 0; S.v3xray = false; S.v3view = 'iso'; S.v3.reset(); A.T.rysunkiAfter(); },
    v3hide: () => { const u = S.r.B.parts.filter(p => p.fam === S.sel).map(p => p.uid); S.v3.hide(u); },
    v3iso: () => S.v3.isolate(true),
    v3all: () => S.v3.showAll(),
    card: el => A.go('obrobka', { sel: el.dataset.v, anchor: 'card' }),
    selNone: () => A.select(null),
    selFam: el => A.select(el.dataset.v),
    goStep: el => A.go('montaz', { anchor: 'step-' + el.dataset.v }),
    to3d: el => { S.sel = el.dataset.v; A.go('rysunki'); if (S.v3 && S.v3.ok) S.v3.select(S.r.B.parts.filter(p => p.fam === S.sel).map(p => p.uid)); },
  });
  Object.assign(A.CHG, {
    v3grid: el => { S.v3grid = el.checked; S.v3.grid(el.checked); },
    v3dims: el => { S.v3dims = el.checked; S.v3.dims(el.checked); },
    v3xray: el => { S.v3xray = el.checked; S.v3.xray(el.checked); },
    v3exp: el => { S.v3exp = +el.value; S.v3.explode(+el.value / 100); },
    v3find: el => {
      const q = el.value.trim().toUpperCase(); if (!q) return;
      const p = S.r.B.parts.find(x => x.id === q) || S.r.B.parts.find(x => x.fam === q);
      if (!p) return A.toast('Nie ma części ' + q, 'err');
      A.select(p.fam, { uid: p.uid });
    },
  });

  /* ---------- ELEMENTY (BOM) ---------- */
  A.T.elementy = () => {
    const r = S.r; if (!r) return none();
    const q = (S.q || '').trim().toLowerCase();
    const rows = DOC.bom(S.p, r).filter(b => !q || (b.id + ' ' + b.name + ' ' + b.mat + ' ' + b.group).toLowerCase().includes(q));
    const retired = (S.p.ids && S.p.ids.retired) || [];
    return `<div class="card"><div class="row"><h2>Elementy (BOM) <small class="muted">– ${r.fin.families.length} pozycji, ${r.B.parts.length} szt.; razem tylko części identyczne</small></h2><span class="sp"></span>
      <input id="bomQ" data-in="q" value="${esc(S.q || '')}" placeholder="Szukaj: ID, nazwa, materiał" aria-label="Szukaj w BOM"></div>
      <div class="scroll"><table class="t bom stack"><thead><tr><th>Widok</th><th>ID</th><th>Nazwa</th><th>Grupa</th><th>Materiał</th><th>Wymiar gotowy [mm]</th><th>Ilość</th><th>Strona</th><th>Baza</th><th>Op.</th><th>Krok</th><th></th></tr></thead><tbody>
      ${rows.map(b => `<tr class="${S.sel === b.id ? 'sel' : ''}" data-act="selFam" data-v="${esc(b.id)}" tabindex="0">
        <td class="th">${D.partIso(b.fam.p0, { w: 96, h: 56, fill: S.sel === b.id ? D.HI : null })}</td><td><b>${esc(b.id)}</b></td><td>${esc(b.name)}</td><td>${esc(b.group)}</td><td>${esc(b.mat)}</td>
        <td>${f1(b.L)} × ${f1(b.W)} × ${f1(b.T)}</td><td>${b.qty}</td><td>${esc(b.hand || '—')}</td><td class="small">${esc(b.base)}</td><td>${b.ops}</td>
        <td>${b.stepIds.map((s, i) => `<button type="button" class="small" data-act="goStep" data-v="${b.steps[i]}">${s}</button>`).join(' ')}</td>
        <td><button type="button" class="small" data-act="card" data-v="${esc(b.id)}">Karta</button> <button type="button" class="small" data-act="to3d" data-v="${esc(b.id)}">3D</button></td></tr>`).join('')}
      </tbody></table></div>
      ${retired.length ? `<p class="muted">Wycofane ID (nie są używane ponownie): ${esc(retired.join(', '))}</p>` : ''}</div>
      <div class="card"><h2>Łączniki i okucia</h2><div class="scroll"><table class="t stack"><thead><tr><th>ID</th><th>Nazwa</th><th>Ilość</th><th>Gdzie</th></tr></thead><tbody>
      ${r.fin.hardware.map(h => `<tr><td><b>${esc(h.id)}</b></td><td>${esc(h.def.name)}</td><td>${f1(h.qty)} ${esc(h.def.unit || 'szt')}</td><td class="small">${esc(U.uniq(h.uses).join('; '))}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><h2>Podzespoły</h2><ul>${r.B.mods.map(m => `<li><b>${esc(m.id)}</b> ${esc(m.name)} – ${r.B.parts.filter(p => p.mod === m.key).length} części, etap: ${esc(m.stage)}</li>`).join('')}</ul></div>`;
  };

  /* ---------- OBRÓBKA (karty) ---------- */
  A.cardHtml = (f, o = {}) => {
    const r = S.r, p = f.p0, ops = DOC.ops(S.p, f), holes = DOC.holeTable(p), joints = DOC.joints(r, f);
    const faces = new Set(p.ops.map(x => x.face).filter(Boolean)), ends = new Set(p.ops.map(x => x.end).filter(Boolean));
    const steps = U.uniq(f.parts.flatMap(q => q.steps)).sort((a, b) => a - b);
    const views = [`<figure><figcaption>Strona A (widok z góry), baza ▲: koniec L + krawędź D</figcaption>${svgBox(D.faceView(p, { face: 'A' }))}</figure>`];
    if (faces.has('C')) views.push(`<figure><figcaption>Strona C</figcaption>${svgBox(D.faceView(p, { face: 'C' }))}</figure>`);
    ['D', 'B'].forEach(e => { if (faces.has(e) || p.ops.some(x => x.t === 'tenon' || x.t === 'notch' || x.t === 'rip')) views.push(`<figure><figcaption>Krawędź ${e}</figcaption>${svgBox(D.edgeView(p, e))}</figure>`); });
    ['L', 'P'].forEach(e => { if (faces.has(e) || ends.has(e) && p.ops.some(x => x.t === 'tenon' && x.end === e)) views.push(`<figure class="end"><figcaption>Czoło ${e}</figcaption>${svgBox(D.edgeView(p, e, { w: 300, h: 220 }))}</figure>`); });
    return `<article class="pcard" id="${o.id || 'card'}">
      <header class="row"><h2>${esc(f.id)} · ${esc(f.name)}</h2><span class="sp"></span>${A.chip(f.qty + ' szt.')}${f.hand ? A.chip('strona ' + f.hand, 'warn') : ''}${S.r.stale && S.r.stale.changed.includes(f.id) ? A.chip('NIEAKTUALNA względem ' + S.r.stale.rev, 'err') : ''}</header>
      <div class="cardhead"><table class="t kv"><tbody>
        <tr><th>Materiał</th><td>${esc(DOC.stockName(S.p, f.sect))}</td></tr>
        <tr><th>Wymiar gotowy</th><td>${f1(f.L)} × ${f1(f.W)} × ${f1(f.T)} mm${p.sides && p.sides.long && Math.abs(p.sides.long - p.sides.short) > 0.5 ? ` (bok dłuższy ${f1(p.sides.long)}, krótszy ${f1(p.sides.short)})` : ''}</td></tr>
        <tr><th>Wymiar surowy</th><td>${esc(DOC.rawDims(S.p, f))}</td></tr>
        <tr><th>Sztuki</th><td>${esc(f.parts.map(q => q.id).join(', '))}</td></tr>
        <tr><th>Podzespół / kroki</th><td>${esc(DOC.modName(r, f.mod))} · ${steps.map(n => 'K' + U.pad(n)).join(', ')}</td></tr>
        <tr><th>Baza i strony</th><td>${esc(p.faceNote || 'Baza: koniec L i krawędź D. Strona A – górna/zewnętrzna, C – przeciwna.')}</td></tr>
      </tbody></table>
      <figure><figcaption>Położenie w projekcie</figcaption>${svgBox(D.locator(r.B.parts, f.parts.map(q => q.uid)))}</figure>
      <figure><figcaption>Część</figcaption>${svgBox(D.partIso(p, { w: 240, h: 150 }))}</figure></div>
      <div class="cviews">${views.join('')}</div>
      <h3>Operacje (kolejno)</h3><div class="scroll"><table class="t ops stack"><thead><tr><th>#</th><th>Operacja</th><th>Co</th><th>Gdzie (od bazy)</th><th>Narzędzie</th><th>Wskazówka</th><th>Kontrola</th></tr></thead><tbody>
        ${ops.map(x => `<tr><td>${x.n}</td><td>${esc(x.name)}</td><td>${esc(x.what)}</td><td>${esc(x.where)}</td><td>${esc(x.tools.pref.join(', ') || '—')}${x.tools.alt.length ? `<small class="muted"> lub: ${esc(x.tools.alt.join(', '))}</small>` : ''}${x.tools.missing ? ' ' + A.chip('nie masz w profilu', 'warn') : ''}</td><td class="small">${esc(x.hint)}</td><td class="small">${esc(x.check)}</td></tr>`).join('')}
      </tbody></table></div>
      ${holes.length ? `<h3>Otwory – współrzędne od bazy</h3><div class="scroll"><table class="t stack"><thead><tr><th>#</th><th>Strona</th><th>od końca L [mm]</th><th>w poprzek [mm]</th><th>Ø</th><th>Głębokość</th><th>Cel</th></tr></thead><tbody>${holes.map(h => `<tr><td>${h.n}</td><td>${esc(MD.FACE[h.face])}</td><td>${f1(h.u)}</td><td>${f1(h.v)}</td><td>${f1(h.d)}</td><td>${h.thru ? 'przelotowy' : f1(h.depth)}</td><td class="small">${esc(h.why)}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${joints.length ? `<h3>Połączenia</h3>${joints.map(j => `<div class="joint"><p><b>${esc(j.id)}</b> ${esc(j.name)} (${esc(j.type)}) · części A: ${esc(j.a)} · B: ${esc(j.b)} · wstawianie: ${esc(j.insert)} · tolerancja: ${esc(j.tol)}</p>${j.desc ? `<p class="small">${esc(j.desc)}</p>` : ''}${j.hw.length ? `<p class="small">Łączniki: ${esc(j.hw.join('; '))}</p>` : ''}</div>`).join('')}
        <div class="box warn"><b>KONTROLA WARSZTATOWA:</b> najpierw wykonaj jeden komplet próbny z rzeczywistego materiału i sprawdź pasowanie. Wymiar nominalny ≠ rzeczywisty – zmierz grubość suwmiarką i wpisz w katalogu.</div>` : ''}
    </article>`;
  };
  A.T.obrobka = () => {
    const r = S.r; if (!r) return none();
    const f = (S.sel && A.fam(S.sel)) || r.fin.families[0];
    const queue = DOC.queue(S.p, r);
    return `<div class="split"><nav class="card side" aria-label="Kolejka warsztatowa"><h2>Kolejka wg surowca</h2><p class="muted small">Najpierw cięcie (plan rozkroju), potem karty w tej kolejności.</p>
      ${queue.map(qq => `<h3 class="small">${esc(qq.stock)}</h3><ul class="plain">${qq.fams.map(x => `<li><button type="button" class="link${f && f.id === x.id ? ' on' : ''}" data-act="card" data-v="${esc(x.id)}">${esc(x.id)} ${esc(x.name)} ×${x.qty}</button>${x.ops.length ? `<small class="muted"> ${esc(U.uniq(x.ops).join(', '))}</small>` : ''}</li>`).join('')}</ul>`).join('')}
      <details><summary>Moje narzędzia (preferencja)</summary><p class="muted small">Wskazuje, którą metodę podać jako pierwszą; inne zostają jako alternatywy.</p>${CAT.tools.map(([id, n]) => `<label class="tog"><input type="checkbox" data-chg="tool" data-v="${id}" ${(S.p.tools || []).includes(id) ? 'checked' : ''}> ${esc(n)}</label>`).join('')}</details>
      <button type="button" data-act="tab" data-v="zakupy">Plan cięcia →</button> <button type="button" data-act="labels">Etykiety</button></nav>
      <div class="main">${f ? A.cardHtml(f) : '<p>Brak części.</p>'}${S.showLabels ? A.labelsHtml() : ''}</div></div>`;
  };
  A.labelsHtml = () => `<div class="card" id="labels"><h2>Etykiety do naklejenia (${S.r.B.parts.length})</h2><div class="labels">${DOC.labels(S.p, S.r).map(l => `<div class="lab"><b>${esc(l.id)}</b> ${esc(l.hand !== '—' ? l.hand : '')}<br>${esc(l.name)}<br><small>${esc(l.project)} · ${esc(l.rev)} · ${esc(l.dims)}<br>${esc(l.group)} · pakiet ${esc(l.pkg)} · ${esc(l.steps)}<br>▲ baza: koniec L + kr. D · „Z” = strona zewn.</small></div>`).join('')}</div><p class="muted">Pełny arkusz etykiet jest w eksporcie PDF „Warsztat”.</p></div>`;
  A.H.labels = () => { S.showLabels = !S.showLabels; A.render(); if (S.showLabels) setTimeout(() => { const e = document.getElementById('labels'); if (e) e.scrollIntoView(); }, 20); };
  A.CHG.tool = el => { const t = new Set(S.p.tools || []); if (el.checked) t.add(el.dataset.v); else t.delete(el.dataset.v); S.p.tools = [...t]; A.persist(); A.render(); };

  /* ---------- MONTAŻ ---------- */
  A.stepParts = st => Object.values(U.groupBy(st.add, p => p.fam)).map(ps => `${ps[0].fam} ${ps[0].name}${ps.length > 1 ? ' × ' + ps.length : ''}`);
  A.stepHw = st => (st.hw || []).map(([k, q]) => { const h = S.r.fin.hardware.find(x => x.key === k); return `${h ? h.id + ' ' : ''}${(CAT.hw[k] || { name: k }).name} × ${f1(q)}`; });
  A.closeUp = (r, st) => {
    const now = new Set(st.add.map(p => p.uid)), partner = new Set();
    r.B.joints.forEach(j => { const a = [].concat(j.a || []), b = [].concat(j.b || []); if (a.some(x => x && now.has(x.uid))) b.forEach(x => x && partner.add(x.uid)); if (b.some(x => x && now.has(x.uid))) a.forEach(x => x && partner.add(x.uid)); });
    const before = new Set(); r.B.steps.filter(s => s.n < st.n).forEach(s => s.add.forEach(p => before.add(p.uid)));
    const ps = r.B.parts.filter(p => now.has(p.uid) || (partner.has(p.uid) && before.has(p.uid)));
    const one = ps.filter(p => now.has(p.uid)).slice(0, 1).map(p => p.uid)[0];
    if (!one) return '';
    const pick = r.B.parts.find(p => p.uid === one), bb = MD.partAABB(pick), pad = 350;
    const near = ps.filter(p => { const b = MD.partAABB(p); return b.max.every((v, i) => v >= bb.min[i] - pad) && b.min.every((v, i) => v <= bb.max[i] + pad); });
    return D.project(near, D.isoDir(-35, 25), { w: 340, h: 240, noScale: true, labels: 'fam', style: p => now.has(p.uid) ? { fill: D.HI, stroke: '#6b2a00', sw: 0.9 } : { fill: D.OLD, stroke: '#999', sw: 0.4 } }).svg;
  };
  A.stepHtml = (r, st) => `<article class="step card" id="step-${st.n}">
      <header class="row"><h3>${esc(st.id)} · ${esc(st.title)}</h3><span class="sp"></span>${A.chip(DOC.modName(r, st.mod))}${A.chip(st.stageEff === 'warsztat' ? 'garaż / warsztat' : 'miejsce docelowe', st.stageEff === 'warsztat' ? 'ok' : 'warn')}</header>
      ${st.stageWhy ? `<p class="small muted">${esc(st.stageWhy)}</p>` : ''}
      <div class="stepg"><figure><figcaption>Wstaw (pomarańczowe – nowe, szare – już zamontowane; strzałka – kierunek)</figcaption>${svgBox(D.stepView(r, st, { w: 760, h: 420 }).svg)}</figure>
      <div><figure><figcaption>Zbliżenie połączenia</figcaption>${svgBox(A.closeUp(r, st))}</figure>
        <p><b>Części:</b></p><ul class="plain">${A.stepParts(st).map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        ${st.hw && st.hw.length ? `<p><b>Łączniki:</b></p><ul class="plain">${A.stepHw(st).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${st.tools && st.tools.length ? `<p><b>Narzędzia:</b> ${esc(st.tools.map(toolName).join(', '))}</p>` : ''}</div></div>
      <ol>${st.text.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
      ${st.check ? `<p class="check"><b>Sprawdź:</b> ${esc(st.check)}</p>` : ''}</article>`;
  A.T.montaz = () => {
    const r = S.r; if (!r) return none();
    const ws = r.B.steps.filter(s => s.stageEff === 'warsztat'), ms = r.B.steps.filter(s => s.stageEff !== 'warsztat');
    const dep = DOC.departure(S.p, r), chk = S.p.checks || {};
    return `<div class="card"><h2>Montaż – ${r.B.steps.length} kroków</h2><p>Etapy: <a href="#stage-w">1. garaż / warsztat (${ws.length})</a> → <a href="#stage-t">2. transport</a> → <a href="#stage-m">3. miejsce docelowe (${ms.length})</a>. Każdy krok: te same widoki, nowe części pomarańczowe, kontrola na końcu.</p></div>
      <h2 id="stage-w" class="stage">1. Garaż / warsztat</h2>${ws.map(s => A.stepHtml(r, s)).join('') || '<p class="muted">Brak kroków w warsztacie – wszystko składa się na miejscu.</p>'}
      <h2 id="stage-t" class="stage">2. Pakowanie i transport</h2>
      <div class="card"><div class="scroll"><table class="t stack"><thead><tr><th>Pakiet</th><th>Podzespół</th><th>Części</th><th>Gabaryt [mm]</th><th>Masa</th><th>Drzwi</th><th>Pojazd</th><th>Złożenie</th></tr></thead><tbody>
      ${r.packages.map(k => `<tr><td><b>${esc(k.no)}</b></td><td>${esc(k.id)} ${esc(k.mod.name)}</td><td>${k.parts.length}</td><td>${k.dims.map(f1).join(' × ')}</td><td>≈ ${U.fmt(k.mass, 0)} kg</td><td>${k.fitsDoor ? 'mieści się' : A.chip('nie', 'warn')}</td><td>${k.fitsCar ? 'mieści się' : A.chip('nie', 'warn')}</td><td>${k.prefabOk ? 'w garażu' : 'na miejscu (części luzem)'}</td></tr>`).join('')}</tbody></table></div>
      <h3>Lista przed wyjazdem</h3><ul class="plain">${dep.map(d => `<li><label class="tog"><input type="checkbox" data-chg="chk" data-v="${esc(d.key)}" ${chk[d.key] ? 'checked' : ''}> ${esc(d.text)}</label></li>`).join('')}</ul></div>
      <h2 id="stage-m" class="stage">3. Miejsce docelowe</h2>${ms.map(s => A.stepHtml(r, s)).join('') || '<p class="muted">Brak kroków na miejscu.</p>'}`;
  };
  A.CHG.chk = el => { S.p.checks = Object.assign({}, S.p.checks, { [el.dataset.v]: el.checked }); A.persist(); };

  /* ---------- ZAKUPY I KOSZTY ---------- */
  A.T.zakupy = () => {
    const r = S.r; if (!r) return none();
    const p = S.p, plan = r.plan, cs = K.state(p), t = r.costTotals;
    let famIx = r.fin.families.map(f => f.id);
    const lin = plan.lin.map(x => { const w = DOC.waste(x.bars); return `<div class="card"><h3>${esc(x.stock.id)} ${esc(x.stock.name)} – ${x.bars.length} szt. <small class="muted">odpad ${f1(w.rest)} mm (${U.fmt(w.pct, 1)}%)</small></h3>${x.bars.map((b, i) => `<div class="bar"><b>#${i + 1}</b>${b.garage ? ' ' + A.chip('z garażu') : ''} ${svgBox(D.bar(b, { fams: famIx }))}</div>`).join('')}${x.unplaced.length ? `<p class="errt">Nie zmieszczono: ${esc(U.uniq(x.unplaced.map(u => u.fam || u.id)).join(', '))}</p>` : ''}</div>`; }).join('');
    const sh = plan.sheets.map(x => `<div class="card"><h3>${esc(x.stock.id)} ${esc(x.stock.name)} – ${x.sheets.length} ark.</h3>${x.sheets.map(s => `<p><b>Arkusz ${s.no}</b></p>${svgBox(D.sheetPlan(s, x.stock, { fams: famIx }))}`).join('')}</div>`).join('');
    const lines = r.costLines;
    const catSum = Object.entries(K.CATS).map(([k, n]) => `<li>${esc(n)}: <b>${U.zl ? U.zl(t.byCat[k] || 0) : f1(t.byCat[k] || 0) + ' zł'}</b></li>`).join('');
    const zl = v => U.isNum(v) ? v.toFixed(2).replace('.', ',') + ' zł' : '<span class="np">nie wyceniono</span>';
    return `<div class="card"><h2>Lista zakupów surowca</h2><p class="muted">To nie jest BOM: tu są całe deski i arkusze do kupienia (zaokrąglone do sztuk i opakowań), bez liczenia części i surowca podwójnie.</p>
      <div class="scroll"><table class="t stack"><thead><tr><th>Surowiec</th><th>Ilość</th><th>Jedn.</th><th>Razem</th><th>Uwagi</th></tr></thead><tbody>${r.purchases.map(x => `<tr><td>${esc(x.name)}</td><td>${f1(x.qty)}</td><td>${esc(x.unit)}</td><td>${x.mb ? U.fmt(x.mb, 2) + ' mb' : x.m2 ? U.fmt(x.m2, 2) + ' m²' : ''}</td><td>${x.garage ? A.chip('z zapasów garażu') : ''}</td></tr>`).join('')}</tbody></table></div></div>
      <div class="card"><h2>Plan cięcia <small class="muted">– heurystyka (najdłuższe najpierw, pierwsze pasujące); dobry, ale nie gwarantuje optimum</small></h2>
        <div class="form inl">${[['kerf', 'Rzaz piły'], ['trim', 'Docięcie czoła'], ['allow', 'Naddatek na długość'], ['minRest', 'Min. użyteczna reszta']].map(([k, n]) => `<label for="cut-${k}">${n} [mm]</label><input id="cut-${k}" class="num" inputmode="decimal" data-chg="cut" data-v="${k}" value="${f1(p.cut[k])}">`).join('')}</div>
        <p class="muted small">Numery w kółkach = kolejność cięcia. Kolory = pozycje BOM. Szary kreskowany = odpad.</p></div>
      ${lin}${sh}
      <div class="card" id="costs"><div class="row"><h2>Kalkulator kosztów</h2><span class="sp"></span><label class="tog">ceny wpisuję <select data-chg="pmode"><option value="brutto"${cs.priceMode === 'brutto' ? ' selected' : ''}>brutto</option><option value="netto"${cs.priceMode === 'netto' ? ' selected' : ''}>netto</option></select></label></div>
        <p class="muted">AUTO: wartość = ilość × cena (nie edytujesz wartości). RĘCZNY: wpisujesz samą wartość. Brak ceny = „nie wyceniono” (nie 0). Ceny katalogowe są szacunkowe – wpisz swoje.</p>
        <div class="scroll"><table class="t costs stack"><thead><tr><th>Nazwa</th><th>Jedn.</th><th>Ilość</th><th>Cena jedn. [zł]</th><th>Wartość</th><th>Tryb</th><th></th></tr></thead><tbody>
        ${lines.map((l, i) => `<tr class="${l.changed ? 'chg' : ''}${l.isNew ? ' new' : ''}">
          <td>${l.manualRow ? `<input id="mn-${l.src}" data-chg="manName" data-v="${esc(l.src)}" value="${esc(l.name)}" aria-label="Nazwa pozycji">` : esc(l.name)}${l.est ? ' ' + A.chip('szac.') : ''}${l.garage ? ' ' + A.chip('z garażu') : ''}${l.changed ? `<small class="was">ilość było ${f1(l.changed.from)}</small>` : ''}${l.isNew ? ' ' + A.chip('nowa') : ''}</td>
          <td>${l.manualRow ? `<input id="mu-${l.src}" size="4" data-chg="manUnit" data-v="${esc(l.src)}" value="${esc(l.unit || '')}" aria-label="Jednostka">` : esc(l.unit)}</td>
          <td>${l.mode === 'manual' ? '—' : f1(l.qty)}</td>
          <td>${l.mode === 'manual' ? '—' : `<input id="pr-${i}" class="num" inputmode="decimal" size="7" data-chg="price" data-v="${esc(l.src)}" value="${U.isNum(l.price) ? l.price.toFixed(2).replace('.', ',') : ''}" placeholder="brak" aria-label="Cena jednostkowa">`}</td>
          <td>${l.mode === 'manual' ? `<input id="mv-${i}" class="num" inputmode="decimal" size="8" data-chg="manVal" data-v="${esc(l.src)}" data-row="${l.manualRow ? 1 : ''}" value="${U.isNum(l.value) ? l.value.toFixed(2).replace('.', ',') : ''}" placeholder="nie wyceniono" aria-label="Wartość ręczna">` : zl(l.val)}</td>
          <td>${l.manualRow ? 'RĘCZNY' : `<button type="button" class="small" data-act="mode" data-v="${esc(l.src)}" data-i="${i}">${l.mode === 'manual' ? 'RĘCZNY' : 'AUTO'}</button>`}</td>
          <td>${l.manualRow ? `<button type="button" class="small" data-act="manDel" data-v="${esc(l.src)}" aria-label="Usuń pozycję">Usuń</button>` : ''}</td></tr>`).join('')}
        </tbody><tfoot><tr><th colspan="4">Razem${t.complete ? '' : ' – NIEPEŁNE'}</th><th>${zl(t.total)}</th><th colspan="2">netto ${t.netto.toFixed(2).replace('.', ',')} / brutto ${t.brutto.toFixed(2).replace('.', ',')} zł</th></tr></tfoot></table></div>
        <button type="button" data-act="manAdd">+ Dodaj pozycję</button>
        ${t.complete ? '' : `<div class="box warn">Koszt niepełny: ${t.missing} pozycji bez ceny („nie wyceniono”). Suma nie zawiera tych pozycji.</div>`}
        <ul class="sums">${catSum}</ul>
        ${r.costRemoved.length ? `<div class="box warn"><b>Pozycje usunięte po zmianie projektu:</b> ${esc(r.costRemoved.map(x => x.name + (x.hadPrice ? ' (miała Twoją cenę – zachowana, gdyby wróciła)' : '')).join('; '))} <button type="button" class="small" data-act="costSeen">Przejrzane</button></div>` : ''}
        ${lines.some(l => l.changed || l.isNew) ? `<p><button type="button" class="small" data-act="costSeen">Oznacz zmiany ilości jako przejrzane</button></p>` : ''}</div>
      ${A.catalogHtml()}`;
  };
  A.catalogHtml = () => {
    const st = S.p.stock;
    return `<div class="card" id="catalog"><h2>Katalog surowca <small class="muted">– wymiary RZECZYWISTE, długości handlowe, ceny, zapasy z garażu</small></h2>
      <div class="scroll"><table class="t stack"><thead><tr><th>ID</th><th>Nazwa</th><th>Grub. T</th><th>Szer. W</th><th>Długości / format</th><th>Cena</th><th>Jedn.</th><th>Garaż (szt.)</th></tr></thead><tbody>
      ${st.map((s, i) => `<tr${s.garage ? ' class="gar"' : ''}><td>${esc(s.id)}</td><td>${esc(s.name)}</td>
        <td>${s.T != null ? `<input id="st-${i}-T" class="num" size="4" data-chg="stock" data-v="${i}" data-k="T" value="${f1(s.T)}" aria-label="Grubość">` : ''}</td>
        <td>${s.kind === 'lin' ? `<input id="st-${i}-W" class="num" size="4" data-chg="stock" data-v="${i}" data-k="W" value="${f1(s.W)}" aria-label="Szerokość">` : ''}</td>
        <td>${s.kind === 'lin' || s.kind === 'roll' ? `<input id="st-${i}-len" size="16" data-chg="stock" data-v="${i}" data-k="lengths" value="${esc((s.lengths || []).join(', '))}" aria-label="Długości">` : s.kind === 'sheet' ? `<input id="st-${i}-L" class="num" size="5" data-chg="stock" data-v="${i}" data-k="L" value="${f1(s.L)}" aria-label="Długość arkusza"> × <input id="st-${i}-W2" class="num" size="5" data-chg="stock" data-v="${i}" data-k="W" value="${f1(s.W)}" aria-label="Szerokość arkusza">` : esc(s.kind)}</td>
        <td><input id="st-${i}-p" class="num" size="6" data-chg="stock" data-v="${i}" data-k="price" value="${U.isNum(s.price) ? String(s.price).replace('.', ',') : ''}" placeholder="brak" aria-label="Cena"> ${s.est && !s.garage ? A.chip('szac.') : ''}</td>
        <td>${esc(s.priceUnit === 'mb' ? 'zł/mb' : s.priceUnit === 'm2' ? 'zł/m²' : 'zł/szt')}</td>
        <td>${s.garage ? `<input id="st-${i}-q" class="num" size="3" data-chg="stock" data-v="${i}" data-k="qty" value="${s.qty || 0}" aria-label="Ilość w garażu"> <button type="button" class="small" data-act="garDel" data-v="${i}">Usuń</button>` : ''}</td></tr>`).join('')}</tbody></table></div>
      <button type="button" data-act="garAdd">+ Resztka / zapas z garażu</button> <p class="muted small">Zapasy z garażu są używane w rozkroju najpierw i nie są liczone w kosztach. Zmiana grubości lub szerokości przelicza model (np. płyta 18,3 zamiast 18).</p></div>`;
  };
  Object.assign(A.CHG, {
    cut: el => { const v = U.parseNum(el.value); if (!U.isNum(v) || v < 0) return A.toast('Podaj liczbę ≥ 0.', 'err'); S.p.cut[el.dataset.v] = v; A.recalc(); },
    pmode: el => { K.state(S.p).priceMode = el.value; A.recalc(); },
    price: el => { const v = el.value.trim() === '' ? null : U.parseNum(el.value); if (v !== null && (!U.isNum(v) || v < 0)) return A.toast('Cena musi być liczbą ≥ 0.', 'err'); K.setPrice(S.p, el.dataset.v, v); A.recalc(); },
    manVal: el => {
      const v = el.value.trim() === '' ? null : U.parseNum(el.value); if (v !== null && !U.isNum(v)) return A.toast('Wartość musi być liczbą.', 'err');
      const c = K.state(S.p);
      if (el.dataset.row) { const m = c.manual.find(x => x.id === el.dataset.v); if (m) m.value = v; } else K.setMode(S.p, el.dataset.v, 'manual', v);
      A.recalc();
    },
    manName: el => { const m = K.state(S.p).manual.find(x => x.id === el.dataset.v); if (m) { m.name = el.value; A.persist(); } },
    manUnit: el => { const m = K.state(S.p).manual.find(x => x.id === el.dataset.v); if (m) { m.unit = el.value; A.persist(); } },
    stock: el => {
      const s = S.p.stock[+el.dataset.v], k = el.dataset.k;
      if (k === 'lengths') { const ls = el.value.split(/[;,\s]+/).map(U.parseNum).filter(x => U.isNum(x) && x > 0); if (!ls.length) return A.toast('Podaj długości w mm, np. 3000, 4000.', 'err'); s.lengths = ls.sort((a, b) => a - b); }
      else if (k === 'price') { s.price = el.value.trim() === '' ? null : U.parseNum(el.value); s.est = false; }
      else { const v = U.parseNum(el.value); if (!U.isNum(v) || v < 0) return A.toast('Podaj liczbę.', 'err'); s[k] = v; }
      A.recalc();
    },
  });
  Object.assign(A.H, {
    mode: async el => {
      const src = el.dataset.v, l = S.r.costLines[+el.dataset.i];
      if (l.mode === 'manual') {
        if (!(await A.confirm('Przełącz na AUTO', `Wartość ręczna ${U.isNum(l.value) ? l.value.toFixed(2) + ' zł' : '(pusta)'} zostanie zastąpiona wyliczeniem ilość × cena. Zmienić?`, 'Przełącz na AUTO'))) return;
        K.setMode(S.p, src, 'auto');
      } else K.setMode(S.p, src, 'manual', l.val); // RĘCZNY startuje od bieżącej wartości – nic nie ginie
      A.recalc();
    },
    manAdd: () => { K.addManual(S.p, { name: 'Pozycja ręczna', unit: 'kpl' }); A.recalc(); },
    manDel: async el => { if (await A.confirm('Usuń pozycję', 'Usunąć tę pozycję ręczną?', 'Usuń')) { K.removeManual(S.p, el.dataset.v); A.recalc(); } },
    costSeen: () => { K.remember(S.p, S.r.costAuto); A.recalc(); },
    garAdd: async () => {
      const lin = S.p.stock.filter(s => s.kind === 'lin' && !s.garage);
      const v = await A.modal({ title: 'Zapas z garażu', body: `<label for="gs">Przekrój</label><select id="gs">${lin.map(s => `<option value="${esc(s.sect)}">${esc(s.name)}</option>`).join('')}</select><label for="gl">Długość [mm]</label><input id="gl" inputmode="decimal" value="2000"><label for="gq">Ilość [szt.]</label><input id="gq" inputmode="decimal" value="1">`,
        buttons: [{ label: 'Anuluj', v: null }, { label: 'Dodaj', primary: true, get: d => ({ sect: d.querySelector('#gs').value, len: U.parseNum(d.querySelector('#gl').value), qty: U.parseNum(d.querySelector('#gq').value) }) }] });
      if (!v || !(v.len > 0) || !(v.qty > 0)) return;
      const base = S.p.stock.find(s => s.sect === v.sect && !s.garage);
      const n = S.p.stock.filter(s => s.garage).length + 1;
      S.p.stock.push(Object.assign({}, base, { id: 'G' + U.pad(n), name: base.name + ' – zapas z garażu', garage: true, qty: Math.round(v.qty), lengths: [v.len], price: 0, est: false }));
      A.recalc();
    },
    garDel: el => { S.p.stock.splice(+el.dataset.v, 1); A.recalc(); },
  });

  /* ---------- KONTROLA ---------- */
  A.T.kontrola = () => {
    const r = S.r; if (!r) return none();
    const gates = DOC.gates(S.p, r);
    const issues = r.B.issues.slice().sort((a, b) => (a.level === 'error' ? 0 : a.level === 'warn' ? 1 : 2) - (b.level === 'error' ? 0 : b.level === 'warn' ? 1 : 2));
    const ai = S.aiLookup || {};
    return `<div class="card"><div class="row"><h2>Status: <span class="status ${A.statusCls(r.status)}">${esc(r.status)}</span></h2></div><p>${esc(PJ.STATUS[r.status])}</p>
      <ol class="statusline">${Object.keys(PJ.STATUS).map(s => `<li class="${s === r.status ? 'on' : ''}">${esc(s)}</li>`).join('')}</ol>
      ${r.status === 'GEOMETRIA SPRAWDZONA' ? `<div class="row"><label for="apnote">Uwaga do rewizji</label><input id="apnote" size="30"><button type="button" class="pri" data-act="approve">Zatwierdź jako „gotowe do warsztatu” R${U.pad(S.p.revisions.length + 1)}</button></div>` : `<p class="muted">Zatwierdzenie rewizji jest możliwe, gdy status to GEOMETRIA SPRAWDZONA (brak błędów, odpowiedzi na pytania, potwierdzone kontrole).</p>`}</div>
      <div class="card"><h2>Bramki jakości</h2><ul class="gates">${gates.map(gt => `<li class="${gt.ok ? (gt.warn ? 'warn' : 'ok') : 'bad'}"><b>${gt.ok ? (gt.warn ? '△' : '✓') : '✕'} ${esc(gt.name)}</b> – ${esc(gt.detail)}</li>`).join('')}</ul></div>
      <div class="card"><h2>Błędy i ostrzeżenia (${issues.length})</h2>${issues.length ? `<div class="scroll"><table class="t stack"><thead><tr><th>Poziom</th><th>Miejsce</th><th>Problem</th><th>Skutek</th><th>Jak naprawić</th></tr></thead><tbody>${issues.map(i => `<tr class="${i.level === 'error' ? 'bad' : ''}"><td>${A.chip(i.level === 'error' ? 'błąd' : i.level === 'warn' ? 'uwaga' : 'info', i.level === 'error' ? 'err' : i.level === 'warn' ? 'warn' : '')}</td><td>${esc(i.where || '')}</td><td>${esc(i.msg)}</td><td>${esc(i.why || '')}</td><td>${esc(i.fix || '')}${i.decision ? ` <button type="button" class="small pri" data-act="decide" data-v="${esc(i.decision.key)}">${esc(i.decision.label)}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p>Brak.</p>'}</div>
      <div class="card"><h2>Do potwierdzenia przed warsztatem</h2><p class="muted">Aplikacja nie zgaduje danych lokalnych ani nośności. Zaznacz po sprawdzeniu i zapisz, skąd masz dane.</p><ul class="plain verify">${r.verify.map(v => `<li><label class="tog"><input type="checkbox" data-chg="ver" data-v="${esc(v.key)}" ${v.done ? 'checked' : ''}> <b>${esc(v.text)}</b></label><small class="muted"> ${esc(v.why || '')}</small>
        <input id="vn-${esc(v.key)}" data-chg="verNote" data-v="${esc(v.key)}" value="${esc(v.note)}" placeholder="źródło / wynik pomiaru" aria-label="Notatka">
        ${/snieg|wiatr|grunt/.test(v.key) ? `<button type="button" class="small" data-act="aiLocal" data-v="${esc(v.key)}">Poszukaj danych (AI + źródła)</button>` : ''}
        ${ai[v.key] ? `<div class="box">${esc(ai[v.key].text)}${ai[v.key].sources.length ? '<br>Źródła: ' + ai[v.key].sources.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title || s.url)}</a>`).join(', ') : ''}<br><small>To wynik wyszukiwania – sprawdź w źródle (norma PN-EN 1991, mapa stref) i dopiero wtedy zaznacz.</small></div>` : ''}</li>`).join('')}</ul></div>
      <div class="card"><h2>Rewizje</h2>${S.p.revisions.length ? `<ul>${S.p.revisions.map(v => `<li><b>${esc(v.rev)}</b> ${esc(v.date)} ${esc(v.note || '')}</li>`).join('')}</ul>` : '<p class="muted">Brak zatwierdzonych rewizji.</p>'}
      ${r.stale && r.stale.any ? `<p class="errt">Od ${esc(r.stale.rev)} zmieniono: ${esc(r.stale.changed.concat(r.stale.added).join(', '))} – karty i rozkrój ${esc(r.stale.rev)} nieaktualne.</p>` : ''}</div>
      ${S.p.notes ? `<div class="card"><h2>Notatki</h2><pre>${esc(S.p.notes)}</pre></div>` : ''}`;
  };
  Object.assign(A.CHG, {
    ver: el => { const vd = S.p.verifyDone || (S.p.verifyDone = {}); if (el.checked) vd[el.dataset.v] = { note: (vd[el.dataset.v] || {}).note || (S.p.verifyNotes || {})[el.dataset.v] || '', at: U.today() }; else delete vd[el.dataset.v]; A.recalc(); },
    verNote: el => { const vd = S.p.verifyDone || (S.p.verifyDone = {}); if (vd[el.dataset.v]) vd[el.dataset.v].note = el.value; else S.p.verifyNotes = Object.assign({}, S.p.verifyNotes, { [el.dataset.v]: el.value }); A.persist(); },
  });
  Object.assign(A.H, {
    approve: async () => {
      const note = (document.getElementById('apnote') || {}).value || '';
      const res = PJ.approve(S.p, S.r, note);
      if (!res.ok) return A.toast(res.msg, 'err');
      K.remember(S.p, S.r.costAuto); A.recalc(); A.toast(`Zatwierdzono ${res.rev.rev} (${res.rev.date}) – gotowe do warsztatu.`);
    },
    aiLocal: async el => {
      const key = el.dataset.v, loc = (S.r.P.miejsce || (S.p.site || {}).loc || '').trim();
      if (!loc) return A.toast('Wpisz lokalizację (parametr „Lokalizacja” lub dane miejsca).', 'err');
      const sample = g.claude && g.claude.use ? await g.claude.use('sample') : null;
      if (!sample) return A.toast('Wyszukiwanie AI jest niedostępne w tym widoku.', 'err');
      const what = { snieg: 'strefę obciążenia śniegiem i charakterystyczne obciążenie śniegiem gruntu sk [kN/m²] wg PN-EN 1991-1-3 z załącznikiem krajowym', wiatr: 'strefę obciążenia wiatrem i bazową prędkość wiatru vb,0 [m/s] wg PN-EN 1991-1-4 z załącznikiem krajowym', grunt: 'typową głębokość przemarzania gruntu hz wg PN-81/B-03020 oraz ogólny charakter gruntów' }[key];
      A.toast('Szukam danych…');
      try {
        const lim = await sample.limits().catch(() => ({}));
        const res = await sample(`Podaj dla miejscowości: ${loc} (Polska) ${what}. Odpowiedz po polsku w 2–4 zdaniach, podaj wartości i strefę. Jeśli nie masz pewności, napisz to wprost.`, { webSearch: !!(lim && lim.webSearch), modelTier: 'default' });
        S.aiLookup = Object.assign({}, S.aiLookup, { [key]: { text: res.text || '', sources: (res.sources || []).filter(s => /^https:\/\//.test(s.url)).slice(0, 5) } });
        A.render();
      } catch (e) { A.toast('Nie udało się: ' + ((e && e.message) || e), 'err'); }
    },
  });
})(typeof globalThis !== 'undefined' ? globalThis : window);
