/* Asystent Stolarski 2.0 – powłoka aplikacji: stan, transakcje zmian, okna dialogowe, zapis/odczyt, nagłówek,
   zakładki Projekt (opis + zdjęcia + analiza) i Parametry (tabela z blokadami, więzy, pytania, decyzje).
   Pozostałe zakładki: js/ui/tabs.js. Rysunki: js/ui/draw.js, 3D: js/ui/view3d.js, PDF: js/ui/pdf.js.
   Zasada: każda zmiana = jedna transakcja AS.project.apply → przeliczenie AS.project.rebuild → render z jednej rewizji. */
(function (g) {
  'use strict';
  const AS = g.AS; const U = AS.util, PJ = AS.project, PR = AS.params, AN = AS.analyze;
  const A = AS.app = {};
  const esc = U.esc, f1 = x => U.fmt(x);
  const S = A.S = { p: null, r: null, tab: 'projekt', sel: null, diff: {}, conflict: null, analysis: null, v3: null, v3fail: null, cmp: false, q: '', catQ: '', busy: null };
  const KEY = 'asystent-stolarski-2.projekt';
  A.TABS = [['projekt', 'Projekt'], ['parametry', 'Parametry'], ['rysunki', 'Rysunki'], ['elementy', 'Elementy'], ['obrobka', 'Obróbka'], ['montaz', 'Montaż'], ['zakupy', 'Zakupy i koszty'], ['kontrola', 'Kontrola']];
  A.H = {}; A.T = {}; // akcje (data-act) i rendery zakładek

  /* ---------- drzewo kategorii (kategoria jest opcjonalna; opis jest nadrzędny) ---------- */
  A.CATS = [
    { id: 'meble', name: 'Meble', sub: [['szafy', 'Szafy'], ['regaly', 'Regały', 'regal'], ['stoly-m', 'Stoły'], ['lozka', 'Łóżka'], ['szuflady', 'Szuflady']] },
    { id: 'warsztat', name: 'Warsztat', sub: [['stoly', 'Stoły warsztatowe', 'stol'], ['stanowiska', 'Stanowiska robocze', 'stol'], ['przyrzady', 'Przyrządy']] },
    { id: 'ogrod', name: 'Ogród', sub: [['donice', 'Donice i grządki', 'donica'], ['drewutnie', 'Drewutnie', 'budynek:szopa'], ['kompostowniki', 'Kompostowniki']] },
    { id: 'budynki', name: 'Budynki małe', sub: [['kurniki', 'Kurniki z wybiegiem', 'budynek:kurnik'], ['szopy', 'Szopy i domki narzędziowe', 'budynek:szopa'], ['altany', 'Altany']] },
    { id: 'schody', name: 'Schody i konstrukcje', sub: [['schody', 'Schody'], ['pergole', 'Pergole i wiaty'], ['tarasy', 'Tarasy']] },
    { id: 'inne', name: 'Inne / własny', sub: [['wlasny', 'Projekt własny (lista części)', 'wlasny']] },
  ];
  A.catList = () => A.CATS.flatMap(c => c.sub.map(([id, name, model]) => ({ id, name, group: c.name, model: model || 'wlasny', noModel: !model })))
    .concat((S.p && S.p.customCats || []).map(c => ({ id: c.id, name: c.name, group: 'Dodane przez Ciebie', model: 'wlasny', noModel: true, custom: true })));

  /* ---------- ikony (SVG) ---------- */
  const ico = {
    lock: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="currentColor"/><path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>',
    open: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5 7V5a3 3 0 0 1 5.6-1.5" fill="none" stroke="currentColor" stroke-width="1.4"/></svg>',
  };
  A.ico = ico;

  /* ---------- drobne elementy UI ---------- */
  A.toast = (msg, kind) => {
    const box = document.getElementById('toasts'); if (!box) return;
    const d = document.createElement('div'); d.className = 'toast ' + (kind || ''); d.setAttribute('role', kind === 'err' ? 'alert' : 'status'); d.textContent = msg;
    box.appendChild(d); setTimeout(() => d.remove(), kind === 'err' ? 9000 : 4500);
  };
  /* własne okno dialogowe (alert/confirm/prompt są zablokowane w ramce) */
  A.modal = ({ title, body, buttons, wide, onOpen }) => new Promise(res => {
    buttons = buttons || [{ label: 'OK', v: true, primary: true }];
    const prev = document.activeElement;
    const d = document.createElement('div'); d.className = 'modal-bg';
    d.innerHTML = `<div class="modal${wide ? ' wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-t"><h2 id="modal-t">${esc(title)}</h2><div class="mbody">${body || ''}</div><div class="mbtn">${buttons.map((b, i) => `<button type="button" data-mi="${i}" class="${b.primary ? 'pri' : ''}${b.danger ? ' danger' : ''}">${esc(b.label)}</button>`).join('')}</div></div>`;
    document.body.appendChild(d);
    const close = v => { d.remove(); res(v); if (prev && prev.focus) prev.focus(); };
    d.addEventListener('click', e => { const b = e.target.closest('[data-mi]'); if (b) { const bt = buttons[+b.dataset.mi]; close(bt.get ? bt.get(d) : bt.v); } else if (e.target === d) close(null); });
    d.addEventListener('keydown', e => { if (e.key === 'Escape') close(null); if (e.key === 'Enter' && e.target.tagName === 'INPUT') { const b = buttons.findIndex(x => x.primary); if (b >= 0) d.querySelector(`[data-mi="${b}"]`).click(); } });
    if (onOpen) onOpen(d);
    (d.querySelector('input,textarea,select') || d.querySelector('button.pri') || d.querySelector('button')).focus();
  });
  A.confirm = (title, body, yes = 'Tak', no = 'Anuluj') => A.modal({ title, body: `<p>${body}</p>`, buttons: [{ label: no, v: false }, { label: yes, v: true, primary: true }] });
  A.chip = (txt, cls) => `<span class="chip ${cls || ''}">${esc(txt)}</span>`;
  A.srcChip = src => A.chip(PR.SRC[src] || src, 'src-' + src);
  A.statusCls = s => ({ SZKIC: 'st-szkic', 'GEOMETRIA SPRAWDZONA': 'st-geo', 'DO WERYFIKACJI': 'st-wer', 'GOTOWE DO WARSZTATU': 'st-ok' })[s] || '';

  /* ---------- pobieranie plików (capability „downloads”; poza Claude: zwykłe pobranie) ---------- */
  A.download = async (filename, data) => {
    try {
      const dl = g.claude && g.claude.use ? await g.claude.use('downloads') : null;
      if (dl) { await dl.save({ filename, data }); A.toast('Zapisano plik ' + filename); return true; }
    } catch (e) {
      if (e && e.code === 'declined') { A.toast('Zapis anulowany.'); return false; }
      if (e && e.code === 'rate_limited') { A.toast('Okno zapisu jest już otwarte – spróbuj za chwilę.', 'err'); return false; }
      if (e && e.code === 'host_unavailable') { A.toast('Ta aplikacja Claude nie zapisuje plików – otwórz stronę w przeglądarce na komputerze.', 'err'); return false; }
      if (e && e.code && e.code !== 'unavailable' && e.code !== 'not_granted') { A.toast('Nie udało się zapisać: ' + (e.message || e.code), 'err'); return false; }
    }
    if (g.claude && g.claude.use) { A.toast('Pobieranie plików jest niedostępne w tym widoku.', 'err'); return false; }
    const blob = data instanceof Blob ? data : new Blob([data]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); return true;
  };
  A.fileName = ext => `${(S.p.name || 'projekt').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'projekt'}${S.p.rev ? '-R' + U.pad(S.p.rev) : ''}.${ext}`;

  /* ---------- trwałość: localStorage (wygoda) + claude.hot (przeładowanie wersji) + plik JSON (właściwy zapis) ---------- */
  A.persist = () => {
    try { g.localStorage.setItem(KEY, PJ.serialize(S.p, false)); S.storageWarn = false; } catch (e) { S.storageWarn = true; }
  };
  const hot = g.claude && g.claude.hot;
  if (hot && hot.snapshot) try { hot.snapshot(() => ({ p: S.p ? PJ.serialize(S.p, false) : null, tab: S.tab })); } catch (e) { /* brak */ }

  /* ---------- przeliczenie i render ---------- */
  A.recalc = (opt = {}) => {
    try { S.r = S.p.model ? PJ.rebuild(S.p) : null; S.err = null; }
    catch (e) { S.err = e; S.r = null; console.error(e); }
    if (S.r && S.sel && !S.r.fin.families.find(f => f.id === S.sel)) S.sel = null;
    A.persist();
    if (!opt.noRender) A.render();
  };
  A.fam = id => S.r && S.r.fin.families.find(f => f.id === id);
  A.partById = id => S.r && S.r.B.parts.find(p => p.id === id);

  /* jedna transakcja */
  A.change = async (change, label) => {
    if (!S.p.model) return;
    const res = PJ.apply(S.p, change);
    if (res.needsChoice) return A.driverDialog(res);
    if (!res.ok) {
      S.conflict = Object.assign({ label: label || '' }, res);
      A.render(); A.toast(res.msg || 'Zmiana odrzucona.', 'err'); return res;
    }
    S.conflict = null; S.diff = {}; res.diff.forEach(d => { S.diff[d.id] = d; });
    A.recalc();
    const C = PJ.compile(S.p);
    const ch = res.diff.filter(d => C.map[d.id]).slice(0, 4).map(d => `${C.map[d.id].label}: ${PR.show(C.map[d.id], d.from)} → ${PR.show(C.map[d.id], d.to)}`);
    if (ch.length) A.toast('Przeliczono. ' + ch.join('; ') + (res.diff.length > 4 ? ` (+${res.diff.length - 4})` : ''));
    return res;
  };

  /* edycja wartości wyliczonej: wybór wartości sterującej albo utworzenie więzu */
  A.driverDialog = async res => {
    const C = PJ.compile(S.p), d = C.map[res.id];
    const opts = res.options;
    const body = `<p><b>${esc(d.label)}</b> jest wyliczana: <code>${esc(d.expl || '')}</code>. Aby uzyskać <b>${esc(PR.show(d, res.value))}</b>, wybierz, co ma się zmienić:</p>
      <div class="radios">${opts.map((o, i) => `<label class="${o.invalid || o.locked ? 'dis' : ''}"><input type="radio" name="drv" value="${i}" ${o.invalid || o.locked ? 'disabled' : ''}> <b>${esc(o.label)}</b>: ${esc(f1(o.from))} → ${esc(U.isNum(o.to) ? f1(o.to) : '?')} ${o.locked ? A.chip('zablokowany', 'warn') : ''} ${o.invalid ? A.chip(o.invalid, 'err') : ''}</label>`).join('')}
      <label><input type="radio" name="drv" value="c"> <b>Utwórz więz</b>: zablokuj „${esc(d.label)}” = ${esc(PR.show(d, res.value))}; system dopasuje pierwszą możliwą wartość sterującą przy każdej kolejnej zmianie.</label></div>`;
    const v = await A.modal({ title: 'Zmiana wartości wyliczonej', body, buttons: [{ label: 'Anuluj', v: null }, { label: 'Zastosuj', primary: true, get: el => { const r = el.querySelector('input[name=drv]:checked'); return r ? r.value : null; } }] });
    if (v == null) return;
    if (v === 'c') return A.change({ set: { id: res.id, value: res.value, asConstraint: true } }, d.label);
    return A.change({ set: { id: res.id, value: res.value, via: opts[+v].driver } }, d.label);
  };

  A.go = (tab, o = {}) => {
    S.tab = tab; if (o.sel !== undefined) S.sel = o.sel;
    try { if (location.hash !== '#' + tab) history.replaceState(null, '', '#' + tab); } catch (e) { /* ramka */ }
    A.render();
    if (o.anchor) setTimeout(() => { const el = document.getElementById(o.anchor); if (el) { el.scrollIntoView({ block: 'start' }); el.classList.add('flash'); } }, 30);
    else window.scrollTo(0, 0);
  };
  /* wybór części – synchronizacja: 3D, BOM, karta, kroki */
  A.select = (famId, o = {}) => {
    S.sel = famId || null; S.selUid = o.uid || null;
    if (S.v3 && S.v3.ok && S.r) S.v3.select(famId ? S.r.B.parts.filter(p => p.fam === famId).map(p => p.uid) : []);
    if (!o.noRender) A.render();
  };

  /* ---------- render główny ---------- */
  A.render = () => {
    const act = document.activeElement, actId = act && act.id, selS = act && act.selectionStart;
    document.getElementById('top').innerHTML = A.header();
    document.getElementById('tabs').innerHTML = A.TABS.map(([id, n]) => `<button type="button" role="tab" aria-selected="${S.tab === id}" data-act="tab" data-v="${id}" id="tab-${id}">${n}${A.tabBadge(id)}</button>`).join('');
    const wrap = document.getElementById('v3wrap');
    wrap.hidden = S.tab !== 'rysunki' || !S.r;
    const view = document.getElementById('view');
    let html;
    try { html = A.banners() + (A.T[S.tab] ? A.T[S.tab]() : ''); }
    catch (e) { console.error(e); html = `<div class="box err"><b>Błąd widoku:</b> ${esc(e.message)}</div>`; }
    view.innerHTML = html;
    if (S.tab === 'rysunki' && S.r && A.T.rysunkiAfter) A.T.rysunkiAfter();
    if (actId) { const el = document.getElementById(actId); if (el && el !== document.activeElement) { el.focus(); try { if (selS != null && el.setSelectionRange) el.setSelectionRange(selS, selS); } catch (e) { /* */ } } }
  };
  A.tabBadge = id => {
    const r = S.r; if (!r) return '';
    if (id === 'parametry' && (r.openQ.filter(q => q.required).length || r.sol.conflicts.length)) return ' <span class="dot" aria-label="wymaga uwagi">!</span>';
    if (id === 'kontrola' && r.errorsCount) return ` <span class="dot" aria-label="${r.errorsCount} błędów">${r.errorsCount}</span>`;
    return '';
  };
  A.header = () => {
    const p = S.p, r = S.r;
    const st = r ? r.status : 'SZKIC';
    const m = AS.models[p.model];
    return `<div class="brand"><b>Asystent Stolarski 2.0</b><span class="sub">${m ? esc(m.name) : 'typ projektu nie wybrany'}</span></div>
      <label class="pname"><span class="vh">Nazwa projektu</span><input id="pname" data-chg="name" value="${esc(p.name)}" aria-label="Nazwa projektu"></label>
      <button type="button" class="status ${A.statusCls(st)}" data-act="tab" data-v="kontrola" title="${esc(PJ.STATUS[st] || '')}">${esc(st)}${r && r.approved ? ' · ' + esc(r.approved.rev) : (p.rev ? ' · ost. R' + U.pad(p.rev) : '')}</button>
      <div class="tools">
        <button type="button" data-act="undo" ${p.history.undo.length ? '' : 'disabled'} title="Cofnij (Ctrl+Z)">Cofnij</button>
        <button type="button" data-act="redo" ${p.history.redo.length ? '' : 'disabled'} title="Ponów (Ctrl+Y)">Ponów</button>
        <button type="button" data-act="new">Nowy</button>
        <button type="button" data-act="open">Otwórz</button>
        <button type="button" data-act="savejson">Zapisz JSON</button>
        <button type="button" class="pri" data-act="export">Eksport PDF / CSV</button>
      </div>`;
  };
  A.banners = () => {
    const r = S.r; let h = '';
    if (S.err) h += `<div class="box err" role="alert"><b>Model nie dał się zbudować:</b> ${esc(S.err.message)}. Ostatnia zmiana mogła być niespójna – użyj „Cofnij”.</div>`;
    if (S.storageWarn) h += `<div class="box warn">Przeglądarka nie pozwala zapisać projektu lokalnie (pamięć zablokowana lub pełna – np. dużo zdjęć). Zapisuj projekt przyciskiem „Zapisz JSON”.</div>`;
    if (r && r.stale && r.stale.any) h += `<div class="box warn"><b>Zmieniono po zatwierdzeniu ${esc(r.stale.rev)}.</b> Karty ${esc(r.stale.changed.concat(r.stale.added).join(', ') || '—')} oraz plan cięcia z ${esc(r.stale.rev)} są <b>NIEAKTUALNE</b>${r.stale.removed.length ? '; usunięte: ' + esc(r.stale.removed.join(', ')) : ''}. Zatwierdź nową rewizję w zakładce Kontrola.</div>`;
    return h;
  };

  /* ---------- zakładka PROJEKT ---------- */
  A.T.projekt = () => {
    const p = S.p, cats = A.catList(), q = S.catQ.trim().toLowerCase();
    const curCat = cats.find(c => c.id === p.category);
    const det = AN.detectModel(p.desc || '');
    const photos = p.photos || [];
    const tree = A.CATS.map(c => {
      const subs = c.sub.filter(s => !q || (c.name + ' ' + s[1]).toLowerCase().includes(q));
      if (!subs.length) return '';
      return `<li><b>${esc(c.name)}</b><ul>${subs.map(([id, n, model]) => `<li><button type="button" class="link${p.category === id ? ' on' : ''}" data-act="cat" data-v="${id}">${esc(n)}</button>${model ? '' : ' <small class="muted">bez szablonu → lista części</small>'}</li>`).join('')}</ul></li>`;
    }).join('') + ((p.customCats || []).length ? `<li><b>Dodane przez Ciebie</b><ul>${p.customCats.filter(c => !q || c.name.toLowerCase().includes(q)).map(c => `<li><button type="button" class="link${p.category === c.id ? ' on' : ''}" data-act="cat" data-v="${esc(c.id)}">${esc(c.name)}</button> <small class="muted">lista części</small></li>`).join('')}</ul></li>` : '');
    return `<section class="grid2">
      <div class="card">
        <h2>Opis projektu <small class="muted">– najważniejszy; zdjęcia tylko inspirują</small></h2>
        <label for="desc" class="vh">Opis projektu</label>
        <textarea id="desc" data-chg="desc" rows="9" placeholder="Opisz, co budujesz: wymiary (np. 1200 × 400 × 1800 mm), materiał, przeznaczenie, miejsce, ograniczenia. Np.: kurnik z wybiegiem 4 m, domek nocny 2 × 3 m, wysokość w kalenicy 2,3 m, 10–15 kur, Karczew 05-480.">${esc(p.desc || '')}</textarea>
        <div class="row">
          <button type="button" class="pri" data-act="analyze">Analizuj opis</button>
          <button type="button" data-act="analyzeAI" title="Opis i zdjęcia przeczyta Claude – za Twoją zgodą">Analizuj opis i zdjęcia z AI</button>
          <span class="muted">${det.length ? 'Rozpoznany typ: ' + esc((AS.models[det[0].id] || {}).name || det[0].id) : 'Typ nie rozpoznany – zostanie projekt własny lub wybierz kategorię.'}</span>
        </div>
        ${S.analysis ? A.analysisView() : ''}
        <h3>Zdjęcia <small class="muted">(${photos.length}; dowolnie wiele – miniatury, kolejność, podgląd, usuwanie)</small></h3>
        <input type="file" id="photoIn" class="vh" accept="image/*,.heic,.heif,.jpg,.jpeg,.png,.webp" multiple>
        <label class="drop" id="drop" for="photoIn">Dodaj zdjęcia – <u>kliknij, aby wybrać</u> (z telefonu: galeria lub aparat) albo upuść pliki tutaj</label>
        <ol class="thumbs">${photos.map((ph, i) => `<li${p.photoBase === ph.id ? ' class="base"' : ''}><button type="button" class="th" data-act="photoView" data-v="${i}" aria-label="Podgląd zdjęcia ${i + 1}"><img src="${ph.url}" alt="Zdjęcie ${i + 1}: ${esc(ph.name)}"></button>
          <div class="thb"><span>${i + 1}</span><button type="button" data-act="photoMove" data-v="${i}" data-d="-1" ${i ? '' : 'disabled'} aria-label="Przesuń w lewo">◀</button><button type="button" data-act="photoMove" data-v="${i}" data-d="1" ${i < photos.length - 1 ? '' : 'disabled'} aria-label="Przesuń w prawo">▶</button><button type="button" data-act="photoDel" data-v="${i}" aria-label="Usuń zdjęcie">✕</button></div>
          <input id="pv-${ph.id}" data-chg="photoVar" data-v="${i}" value="${esc(ph.variant || '')}" placeholder="wariant (A/B…)" aria-label="Wariant zdjęcia ${i + 1}"></li>`).join('')}</ol>
        ${photos.length ? `<p class="muted">Bazowy wariant: ${p.photoBase ? 'zdjęcie ' + (photos.findIndex(x => x.id === p.photoBase) + 1) : 'nie wskazano'} · <button type="button" class="link" data-act="photoBaseDlg">wskaż bazę</button>. Wymiarów ze zdjęć bez skali nie odczytujemy.</p>` : ''}
      </div>
      <div class="card">
        <h2>Kategoria <small class="muted">– opcjonalna</small></h2>
        <p class="muted">Zmiana kategorii nie kasuje opisu ani zdjęć. Bieżąca: <b>${esc(curCat ? curCat.group + ' → ' + curCat.name : (p.category || 'brak'))}</b>${p.model ? ' · szablon: ' + esc(AS.models[p.model].name) + ' (' + esc(AS.models[p.model].status) + ')' : ''}</p>
        <input id="catQ" data-in="catQ" value="${esc(S.catQ)}" placeholder="Szukaj typu (np. donica, kurnik)" aria-label="Szukaj typu projektu">
        <ul class="tree">${tree || '<li class="muted">Nic nie znaleziono.</li>'}</ul>
        <button type="button" data-act="addCat">+ Dodaj własny typ</button>
        <h3>Dane miejsca i transportu</h3>
        <div class="form">
          ${A.field('site-loc', 'Lokalizacja (kod, miejscowość)', p.site && p.site.loc, 'siteLoc')}
          ${A.field('site-ground', 'Podłoże / dostęp', p.site && p.site.ground, 'siteGround')}
          ${A.field('set-doorW', 'Drzwi garażu/warsztatu – szerokość [mm]', p.settings.doorW, 'set', 'doorW')}
          ${A.field('set-doorH', 'Drzwi – wysokość [mm]', p.settings.doorH, 'set', 'doorH')}
          ${A.field('set-carL', 'Przestrzeń ładunkowa – długość [mm]', p.settings.carL, 'set', 'carL')}
          ${A.field('set-carW', 'Przestrzeń ładunkowa – szerokość [mm]', p.settings.carW, 'set', 'carW')}
          ${A.field('set-carH', 'Przestrzeń ładunkowa – wysokość [mm]', p.settings.carH, 'set', 'carH')}
        </div>
        <p class="muted">Z wymiarów drzwi i pojazdu wynika, które podzespoły złożysz w garażu, a które dopiero na miejscu.</p>
      </div></section>`;
  };
  A.field = (id, label, v, chg, key) => `<label for="${id}">${esc(label)}</label><input id="${id}" data-chg="${chg}"${key ? ` data-k="${key}"` : ''} value="${esc(v == null ? '' : v)}">`;

  A.analysisView = () => {
    const a = S.analysis, C = PJ.compile(Object.assign({}, S.p, { model: a.modelId }));
    const ST = { opis: ['Wymaganie z opisu', 'src-opis'], foto: ['Wniosek ze zdjęcia', 'src-foto'], prop: ['Propozycja', 'src-prop'] };
    const rows = a.proposals.map((pp, i) => {
      const d = C && C.map[pp.id]; const st = ST[pp.src] || ST.prop;
      const inp = d && d.kind === 'choice' ? `<select id="ap-${i}" data-chg="apVal" data-v="${i}">${d.options.map(o => `<option value="${esc(o.v)}"${o.v === pp.value ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>` : `<input id="ap-${i}" data-chg="apVal" data-v="${i}" value="${esc(d && PR.isNumKind(d) ? f1(pp.value) : pp.value)}" size="8">`;
      return `<tr class="${pp.err ? 'bad' : ''}"><td><input type="checkbox" id="apx-${i}" data-chg="apOn" data-v="${i}" ${pp.apply ? 'checked' : ''} aria-label="Zastosuj"></td><td>${esc(pp.label || pp.id)}</td><td>${inp} ${esc(pp.unit || '')}</td>
        <td>${A.chip(st[0], st[1])}${pp.conf ? ' <small>pewność: ' + esc(pp.conf) + '</small>' : ''}</td><td class="quote">${esc(pp.quote || '')}</td>
        <td><input type="checkbox" id="apl-${i}" data-chg="apLock" data-v="${i}" ${pp.lock ? 'checked' : ''} aria-label="Zablokuj"></td><td>${pp.err ? A.chip(pp.err, 'err') : ''}</td></tr>`;
    }).join('');
    const unk = (a.unknown || []).slice(0, 8);
    return `<div class="box an" id="analysis"><h3>Wynik analizy <small class="muted">(${esc(a.source)})</small></h3>
      <p>Typ: <b>${esc((AS.models[a.modelId] || {}).name || a.modelId)}</b>${a.modelId !== S.p.model && S.p.model ? ' ' + A.chip('inny niż bieżący – zmiana typu zachowa opis i zdjęcia', 'warn') : ''}${a.summary ? '<br>' + esc(a.summary) : ''}</p>
      ${rows ? `<div class="scroll"><table class="t"><thead><tr><th>Użyj</th><th>Parametr</th><th>Wartość</th><th>Źródło / status</th><th>Cytat / uzasadnienie</th><th>Blokada</th><th>Uwaga</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p>Nie znaleziono liczb w opisie.</p>'}
      ${a.conflicts && a.conflicts.length ? `<h4>Konflikty opis ↔ zdjęcia (nie rozstrzygam sam)</h4><ul>${a.conflicts.map(c => `<li><b>${esc(c.param)}</b>: opis „${esc(c.opis)}”, zdjęcie „${esc(c.foto)}”. ${esc(c.note)}</li>`).join('')}</ul>` : ''}
      ${a.variants && a.variants.length > 1 ? `<h4>Zdjęcia pokazują różne warianty – który jest bazą?</h4><div class="radios">${a.variants.map((v, i) => `<label><input type="radio" name="var" data-chg="anVar" data-v="${i}" ${a.variantPick === i ? 'checked' : ''}> zdjęcia ${esc(v.photos.join(', '))}: ${esc(v.desc)}</label>`).join('')}</div>` : ''}
      ${a.observations && a.observations.length ? `<details><summary>Obserwacje ze zdjęć (inspiracja, nie wymiary)</summary><ul>${a.observations.map(o => `<li>Zdjęcie ${esc(o.photo)}: ${esc(o.layout)}; materiały: ${esc(o.materials)}; połączenia: ${esc(o.joints)}</li>`).join('')}</ul></details>` : ''}
      ${a.questions && a.questions.length ? `<h4>Pytania (najważniejsze ${Math.min(3, a.questions.length)})</h4><ol>${a.questions.slice(0, 3).map(q => `<li>${esc(q.q)} <small class="muted">${esc(q.why || '')}</small>${q.options && q.options.length ? '<br>' + q.options.map(o => `<button type="button" class="small" data-act="anAns" data-q="${esc(q.id)}" data-v="${esc(o.label)}">${esc(o.label)}</button>`).join(' ') : ''}</li>`).join('')}</ol>` : ''}
      ${unk.length ? `<h4>Niewiadome – opis o nich milczy (zostaną wartości domyślne jako propozycje)</h4><p>${unk.map(u => esc(u)).join(' · ')}</p>` : ''}
      ${a.notes.length ? `<ul class="muted">${a.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      ${a.parts && a.parts.length ? `<p>AI zaproponowało ${a.parts.length} części do projektu własnego – zostaną wpisane do listy części po zastosowaniu.</p>` : ''}
      <div class="row"><button type="button" class="pri" data-act="anApply">Zastosuj zaznaczone</button><button type="button" data-act="anClose">Zamknij</button></div></div>`;
  };

  /* lokalna analiza (deterministyczna) */
  A.H.analyze = () => {
    const res = AN.fromText(S.p, S.p.desc || '');
    S.analysis = Object.assign({ source: 'opis – parser lokalny', conflicts: [], variants: [], observations: [], parts: [] }, res);
    S.analysis.unknown = A.unknowns(res.modelId, res.proposals);
    A.render(); const el = document.getElementById('analysis'); if (el) el.scrollIntoView({ block: 'nearest' });
  };
  A.unknowns = (modelId, props) => {
    const C = PJ.compile(Object.assign({}, S.p, { model: modelId })); if (!C) return [];
    const got = new Set(props.map(p => p.id));
    return C.defs.filter(d => !d.f && (d.group === 'gabaryty' || d.group === 'material' || d.group === 'dach') && !got.has(d.id)).map(d => `${d.label} (przyjęto ${PR.show(d, d.def)})`);
  };
  const dataUrlBlob = url => { const [h, b] = url.split(','); const bin = atob(b); const a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: (h.match(/data:([^;]+)/) || [])[1] || 'image/jpeg' }); };
  A.H.analyzeAI = async () => {
    const n = (S.p.photos || []).length;
    const ok = await A.confirm('Analiza z AI', `Opis${n ? ' i ' + n + ' zdjęć' : ''} zostanie przekazany do Claude w ramach claude.ai, żeby odczytać wymagania. Nic nie trafia do innych serwisów. AI tylko interpretuje – wymiary i geometrię liczy silnik aplikacji, a każdą propozycję zatwierdzasz sam. Kontynuować?`, 'Tak, analizuj');
    if (!ok) return;
    const sample = g.claude && g.claude.use ? await g.claude.use('sample') : null;
    if (!sample) { A.toast('AI jest niedostępne w tym widoku. Użyj „Analizuj opis” (parser lokalny).', 'err'); return; }
    S.busy = 'AI czyta opis' + (n ? ' i zdjęcia' : '') + '…'; A.toast(S.busy);
    try {
      let images = [];
      if (n) { const lim = await sample.limits().catch(() => ({})); if (lim && lim.images) images = S.p.photos.slice(0, 20).map(ph => dataUrlBlob(ph.url)); else A.toast('Ten widok nie przyjmuje zdjęć dla AI – analizuję sam opis.'); }
      const ai = await sample.json(AN.prompt(S.p, images.length), { images: images.length ? images : undefined, modelTier: 'default' });
      const res = AN.fromAI(S.p, ai);
      const loc = AN.fromText(Object.assign({}, S.p, { model: S.p.model || res.modelId }), S.p.desc || '');
      /* parser lokalny i AI: zgodne → jedno; różne → konflikt pokazany, wybór zostaje użytkownikowi */
      loc.proposals.forEach(lp => {
        const ap = res.proposals.find(x => x.id === lp.id);
        if (!ap) res.proposals.push(lp);
        else if (String(ap.value) !== String(lp.value)) { res.conflicts.push({ param: lp.label, opis: `${lp.value} (parser: „${lp.quote}”)`, foto: `${ap.value} (AI: „${ap.quote}”)`, note: 'Zaznaczono wartość parsera; zmień, jeśli AI ma rację.' }); ap.apply = false; res.proposals.push(lp); }
      });
      S.analysis = Object.assign(res, { source: 'opis' + (images.length ? ' + ' + images.length + ' zdjęć' : '') + ' – Claude (AI) + parser lokalny' });
      S.analysis.unknown = A.unknowns(res.modelId, res.proposals);
    } catch (e) {
      A.toast(e && e.code === 'not_granted' ? 'Brak zgody na użycie AI.' : e && e.code === 'rate_limited' ? 'Limit zapytań AI – spróbuj za chwilę.' : 'Analiza AI nie powiodła się: ' + ((e && e.message) || e), 'err');
    }
    S.busy = null; A.render();
  };
  A.H.anClose = () => { S.analysis = null; A.render(); };
  A.H.anAns = el => { S.p.notes = (S.p.notes ? S.p.notes + '\n' : '') + `Odpowiedź: ${el.dataset.v}`; A.toast('Zapisano odpowiedź w notatkach projektu.'); A.persist(); };
  A.H.anApply = async () => {
    const a = S.analysis; const sel = a.proposals.filter(x => x.apply);
    if (a.modelId !== S.p.model) {
      if (S.p.model) { const ok = await A.confirm('Zmiana typu projektu', `Typ zmieni się na „${esc(AS.models[a.modelId].name)}”. Parametry poprzedniego typu zostaną zastąpione; opis i zdjęcia zostają. Kontynuować?`); if (!ok) return; }
      PJ.setModel(S.p, a.modelId);
    }
    const C = PJ.compile(S.p);
    const bulk = sel.filter(x => C.map[x.id]).map(x => ({ id: x.id, value: x.value, src: x.src === 'foto' ? 'foto' : 'opis', lock: !!x.lock }));
    let res = { ok: true };
    if (a.modelId === 'wlasny' && a.parts && a.parts.length) {
      const sects = S.p.stock.filter(s => !s.garage);
      const best = c => { const m = sects.find(s => s.sect === c.mat) || sects.filter(s => s.kind === 'lin').sort((x, y) => Math.abs(x.T - c.T) + Math.abs(x.W - c.W) - Math.abs(y.T - c.T) - Math.abs(y.W - c.W))[0]; return m.sect; };
      res = PJ.apply(S.p, { custom: { parts: a.parts.map((c, i) => ({ key: 'c' + (i + 1), name: c.name, sect: best(c), L: c.L, W: c.W || null, qty: c.qty, angL: 90, angP: 90, step: 1, holes: [] })), steps: [{ title: 'Złożenie', text: 'Uzupełnij opis montażu.' }] } });
    }
    if (bulk.length) res = PJ.apply(S.p, { bulk });
    if (!res.ok) { S.conflict = res; A.toast(res.msg || 'Nie da się zastosować wszystkich wartości – zobacz konflikt w Parametrach.', 'err'); }
    if (a.modelId === 'budynek' && !S.p.category) S.p.category = bulk.some(b => b.id === 'typ' && b.value === 'szopa') ? 'szopy' : 'kurniki';
    S.analysis = null; S.diff = {}; bulk.forEach(b => { S.diff[b.id] = { id: b.id, from: null, to: b.value }; });
    A.recalc({ noRender: true }); A.go('parametry');
    A.toast(`Zastosowano ${bulk.length} wartości z analizy. Odpowiedz na pytania i sprawdź tabelę.`);
  };

  /* zdjęcia: zmniejszenie do 1280 px (JPEG), przechowywane w projekcie */
  /* zdjęcia: typ z MIME albo z rozszerzenia (Android potrafi podać pusty typ); każdy pominięty plik jest zgłoszony, nic nie znika po cichu */
  const IMG_EXT = /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i;
  A.addPhotos = async files => {
    const all = Array.from(files || []), list = all.filter(f => /^image\//.test(f.type) || IMG_EXT.test(f.name || ''));
    const skipped = all.filter(f => !list.includes(f)).map(f => f.name);
    const failed = [];
    let added = 0;
    for (const f of list) {
      try {
        const url = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(f); });
        /* dekodowanie: najpierw createImageBitmap (szybkie, obsługuje więcej formatów), potem <img> */
        let img = null;
        if (g.createImageBitmap) try { img = await g.createImageBitmap(f); } catch (e) { img = null; }
        if (!img) img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
        const k = Math.min(1, 1280 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        S.p.photos.push({ id: 'F' + Date.now().toString(36) + Math.floor(Math.random() * 1e4), name: f.name, url: c.toDataURL('image/jpeg', 0.8), w: c.width, h: c.height, variant: '' });
        added++;
      } catch (e) { failed.push(f.name); }
    }
    A.persist(); A.render();
    if (added) A.toast(`Dodano zdjęć: ${added}.` + (S.storageWarn ? ' Uwaga: pamięć przeglądarki pełna – zapisz projekt do pliku JSON, żeby nie stracić zdjęć.' : ''));
    if (failed.length) A.toast(`Nie udało się odczytać: ${failed.join(', ')}. Jeśli to zdjęcia HEIC z iPhone'a, wybierz „Najbardziej zgodne” (JPG) w ustawieniach aparatu lub wyślij jako JPG.`, 'err');
    if (skipped.length) A.toast(`Pominięto pliki, które nie są zdjęciami: ${skipped.join(', ')}.`, 'err');
    if (!all.length) A.toast('Nie wybrano żadnego pliku.', 'err');
  };
  A.H.photoMove = el => { const i = +el.dataset.v, d = +el.dataset.d, ph = S.p.photos; const j = i + d; if (j < 0 || j >= ph.length) return; [ph[i], ph[j]] = [ph[j], ph[i]]; A.persist(); A.render(); };
  A.H.photoDel = async el => { const i = +el.dataset.v; if (!(await A.confirm('Usuń zdjęcie', `Usunąć zdjęcie ${i + 1}?`, 'Usuń'))) return; const [x] = S.p.photos.splice(i, 1); if (S.p.photoBase === x.id) S.p.photoBase = null; A.persist(); A.render(); };
  A.H.photoView = el => { const i = +el.dataset.v, ph = S.p.photos[i]; A.modal({ title: `Zdjęcie ${i + 1} z ${S.p.photos.length}`, wide: true, body: `<img class="big" src="${ph.url}" alt="${esc(ph.name)}"><p class="muted">${esc(ph.name)} · ${ph.w}×${ph.h} px${ph.variant ? ' · wariant ' + esc(ph.variant) : ''}</p>`, buttons: [{ label: 'Ustaw jako bazę', v: 'base' }, { label: 'Zamknij', v: null, primary: true }] }).then(v => { if (v === 'base') { S.p.photoBase = ph.id; A.persist(); A.render(); } }); };
  A.H.photoBaseDlg = async () => {
    const v = await A.modal({ title: 'Które zdjęcie jest bazą projektu?', body: `<div class="radios">${S.p.photos.map((ph, i) => `<label><input type="radio" name="pb" value="${ph.id}" ${S.p.photoBase === ph.id ? 'checked' : ''}> <img src="${ph.url}" alt="" class="mini"> zdjęcie ${i + 1}${ph.variant ? ' (wariant ' + esc(ph.variant) + ')' : ''}</label>`).join('')}</div>`, buttons: [{ label: 'Anuluj', v: null }, { label: 'Ustaw', primary: true, get: d => (d.querySelector('input[name=pb]:checked') || {}).value }] });
    if (v) { S.p.photoBase = v; A.persist(); A.render(); }
  };
  A.H.cat = async el => {
    const c = A.catList().find(x => x.id === el.dataset.v); if (!c) return;
    const [mid, typ] = c.model.split(':');
    if (S.p.model && S.p.model !== mid) { const ok = await A.confirm('Zmiana kategorii', `Kategoria „${esc(c.name)}” używa szablonu „${esc(AS.models[mid].name)}”. Parametry obecnego typu zostaną zastąpione wartościami domyślnymi nowego typu; opis i zdjęcia zostają. Kontynuować?`); if (!ok) return; }
    S.p.category = c.id;
    if (S.p.model !== mid) PJ.setModel(S.p, mid);
    if (typ) PJ.apply(S.p, { bulk: [{ id: 'typ', value: typ, src: 'user' }] });
    if (c.noModel) A.toast(`„${c.name}”: nie ma jeszcze modelu parametrycznego – projekt własny (lista części). Opisz części w Parametrach lub użyj analizy AI.`);
    A.recalc();
  };
  A.H.addCat = async () => {
    const v = await A.modal({ title: 'Dodaj własny typ projektu', body: '<label for="ncat">Nazwa typu (np. „Budka dla ptaków”)</label><input id="ncat">', buttons: [{ label: 'Anuluj', v: null }, { label: 'Dodaj', primary: true, get: d => d.querySelector('#ncat').value.trim() }] });
    if (!v) return;
    S.p.customCats = (S.p.customCats || []).concat([{ id: 'u-' + Date.now().toString(36), name: v }]);
    A.H.cat({ dataset: { v: S.p.customCats[S.p.customCats.length - 1].id } });
  };

  /* ---------- zakładka PARAMETRY ---------- */
  A.T.parametry = () => {
    const r = S.r, p = S.p;
    if (!p.model) return `<div class="card"><h2>Brak typu projektu</h2><p>Opisz projekt i kliknij „Analizuj” albo wybierz kategorię w zakładce Projekt.</p><button type="button" data-act="tab" data-v="projekt">Przejdź do opisu</button></div>`;
    if (!r) return '<div class="box err">Model nie jest zbudowany.</div>';
    const C = r.C, P = r.P, st = p.params;
    const last = p.revisions[p.revisions.length - 1];
    const Pa = last && S.cmp ? PR.evaluate(C, last.params.v) : null;
    const groups = Object.keys(PR.GROUPS).filter(gk => C.defs.some(d => d.group === gk));
    const rowOf = d => {
      if (d.show && !d.show(P)) return '';
      const id = d.id, v = P[id], lk = !!st.lock[id], src = d.f && !lk ? 'calc' : (st.src[id] || 'def');
      const dif = S.diff[id];
      const err = PR.rangeError(d, v, P);
      let inp;
      if (d.kind === 'choice') inp = `<select id="pi-${id}" data-chg="param" data-v="${id}" ${lk ? 'disabled' : ''}>${d.options.map(o => `<option value="${esc(o.v)}"${o.v === v ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
      else if (d.kind === 'bool') inp = `<input type="checkbox" id="pi-${id}" data-chg="param" data-v="${id}" ${v ? 'checked' : ''} ${lk ? 'disabled' : ''}>`;
      else if (d.kind === 'text') inp = `<input id="pi-${id}" data-chg="param" data-v="${id}" value="${esc(v || '')}" ${lk ? 'readonly' : ''}>`;
      else inp = `<input id="pi-${id}" class="num" inputmode="decimal" data-chg="param" data-deb="1" data-v="${id}" value="${esc(U.isNum(v) ? U.fmt(v) : '')}" ${lk ? 'readonly' : ''} aria-describedby="ph-${id}">`;
      const mi = PR.min(d, P), ma = PR.max(d, P);
      const range = PR.isNumKind(d) && (U.isNum(mi) || U.isNum(ma)) ? `${U.isNum(mi) ? f1(mi) : '…'}–${U.isNum(ma) ? f1(ma) : '…'}` : '';
      const deps = d.f ? (d.deps || []).map(x => C.map[x] ? C.map[x].label : x).join(', ') : '';
      const appr = Pa ? (JSON.stringify(Pa[id]) !== JSON.stringify(v) ? `<td class="cmpd">${esc(PR.show(d, Pa[id]))}</td>` : `<td class="muted">=</td>`) : '';
      return `<tr id="row-${id}" class="${dif ? 'chg' : ''} ${err ? 'bad' : ''} ${d.f ? 'der' : ''}">
        <th scope="row"><label for="pi-${id}">${esc(d.label)}</label>${d.help ? `<small id="ph-${id}" class="muted">${esc(d.help)}</small>` : `<small id="ph-${id}"></small>`}${d.f ? `<small class="formula">= ${esc(d.expl || 'wzór')}${deps ? ' · zależy od: ' + esc(deps) : ''}</small>` : ''}</th>
        <td>${inp} <span class="unit">${esc(d.unit || '')}</span>${dif && dif.from != null ? `<small class="was">było ${esc(PR.show(d, dif.from))}</small>` : ''}${err ? `<small class="errt">${esc(err)}</small>` : ''}</td>
        <td class="muted">${esc(range)}</td>
        <td><button type="button" class="lock${lk ? ' on' : ''}" data-act="lock" data-v="${id}" aria-pressed="${lk}" title="${lk ? 'Zablokowana – system jej nie zmieni' : 'Zablokuj wartość'}">${lk ? ico.lock + ' tak' : ico.open + ' nie'}</button></td>
        <td>${A.srcChip(src)}</td>${appr}</tr>`;
    };
    const table = groups.map(gk => `<tbody><tr class="grp"><th colspan="${Pa ? 6 : 5}">${esc(PR.GROUPS[gk])}</th></tr>${C.defs.filter(d => d.group === gk).map(rowOf).join('')}</tbody>`).join('');
    return A.gapList() + A.questionsBox() + A.conflictBox() + A.decisionsBox() + `
      <div class="card"><div class="row"><h2>Parametry projektu <small class="muted">– wszystko w mm; Enter / wyjście z pola / chwila przerwy = przeliczenie</small></h2>
        <span class="sp"></span>
        ${last ? `<label class="tog"><input type="checkbox" data-chg="cmp" ${S.cmp ? 'checked' : ''}> porównaj z ${esc(last.rev)}</label><button type="button" data-act="resetAppr">Przywróć ${esc(last.rev)}</button>` : ''}</div>
        <div class="scroll"><table class="t params"><thead><tr><th>Parametr</th><th>Wartość</th><th>Zakres</th><th>Blokada</th><th>Źródło / status</th>${Pa ? `<th>${esc(last.rev)}</th>` : ''}</tr></thead>${table}</table></div>
        <p class="muted">Zablokowanej wartości system nigdy nie zmienia. Zablokowana wartość wyliczona działa jak więz: przy zmianie innych pól system dopasuje wartość sterującą albo zgłosi konflikt i zostawi ostatni poprawny stan. Okucia, przekroje, luzy, rzaz i otwory nie są skalowane – model jest przeliczany od nowa.</p>
      </div>` + A.extraParams() + (p.model === 'wlasny' ? A.customEditor() : '');
  };

  A.gapList = () => {
    const r = S.r; if (!r || r.status !== 'SZKIC') return '';
    const errs = r.B.issues.filter(i => i.level === 'error').concat(r.sol.errors.map(e => ({ where: 'parametry', msg: e.msg })), r.sol.conflicts.map(c => ({ where: 'więz', msg: c.msg })));
    const qs = r.openQ.filter(q => q.required);
    return `<div class="box err" id="gaps"><b>Projekt niegotowy (SZKIC)</b> – nie do cięcia. Braki:<ul>${qs.map(q => `<li>Pytanie bez odpowiedzi: ${esc(q.q)}</li>`).join('')}${errs.slice(0, 8).map(e => `<li><b>${esc(e.where || '')}</b>: ${esc(e.msg)}</li>`).join('')}${errs.length > 8 ? `<li>…i ${errs.length - 8} więcej w zakładce Kontrola</li>` : ''}</ul></div>`;
  };
  A.questionsBox = () => {
    const r = S.r; const qs = r.questions; if (!qs.length) return '';
    const open = r.openQ.slice().sort((a, b) => (b.required ? 1 : 0) - (a.required ? 1 : 0));
    const show = open.slice(0, 3), answered = qs.filter(q => S.p.answers[q.id] !== undefined);
    return `<div class="card qbox" id="questions"><h2>Pytania <small class="muted">(${open.length} otwartych${open.length > 3 ? ', pokazuję 3 najważniejsze' : ''})</small></h2>
      ${show.map(q => `<div class="q${q.required ? ' req' : ''}"><p><b>${esc(q.q)}</b> ${q.required ? A.chip('wymagane', 'err') : A.chip('opcjonalne')}</p><p class="muted">${esc(q.why || '')}</p><div class="opts">${q.options.map(o => `<button type="button" data-act="answer" data-q="${esc(q.id)}" data-v="${esc(o.v)}">${esc(o.label)}</button>`).join('')}</div></div>`).join('')}
      ${answered.length ? `<details><summary>Odpowiedziane (${answered.length})</summary><ul>${answered.map(q => { const o = q.options.find(x => x.v === S.p.answers[q.id]); return `<li>${esc(q.q)} → <b>${esc(o ? o.label : S.p.answers[q.id])}</b> <select aria-label="Zmień odpowiedź" data-chg="reanswer" data-q="${esc(q.id)}"><option value="">zmień…</option>${q.options.map(x => `<option value="${esc(x.v)}">${esc(x.label)}</option>`).join('')}</select></li>`; }).join('')}</ul></details>` : ''}</div>`;
  };
  A.conflictBox = () => {
    const c = S.conflict; if (!c) return '';
    const C = PJ.compile(S.p);
    return `<div class="box err" role="alert" id="conflict"><b>${esc(c.msg || 'Zmiana odrzucona')}</b> Zachowano ostatni poprawny stan modelu.
      <ul>${(c.conflicts || []).map(k => `<li>${esc(k.msg)}${k.tried && k.tried.length ? ' Próbowano: ' + k.tried.map(t => `${esc((C.map[t.id] || {}).label || t.id)} (${esc(t.why)})`).join(', ') + '.' : ''}<br>${k.options.map(o => `<button type="button" data-act="unlock" data-v="${esc(o.id)}">${esc(o.label)}</button>`).join(' ')}</li>`).join('')}
      ${(c.errors || []).map(e => `<li>${esc(e.msg)}</li>`).join('')}</ul><button type="button" data-act="dismissConflict">Rozumiem</button></div>`;
  };
  A.decisionsBox = () => {
    const r = S.r; const ds = r.B.issues.filter(i => i.decision);
    const done = Object.entries(S.p.decisions || {}).filter(([k, v]) => v === 'tak');
    if (!ds.length && !done.length) return '';
    return `<div class="card" id="decisions"><h2>Decyzje do zatwierdzenia</h2>
      ${ds.map(i => `<div class="q req"><p><b>${esc(i.where)}</b>: ${esc(i.msg)}</p><p class="muted">${esc(i.why)} ${esc(i.fix || '')}</p><button type="button" class="pri" data-act="decide" data-v="${esc(i.decision.key)}">${esc(i.decision.label)}</button></div>`).join('')}
      ${done.length ? `<p>Zatwierdzone: ${done.map(([k]) => `${esc(k.replace(/^split:/, 'podział: '))} <button type="button" class="small" data-act="undecide" data-v="${esc(k)}">cofnij</button>`).join(', ')}</p>` : ''}</div>`;
  };
  A.extraParams = () => {
    const xs = S.p.extra || [];
    return `<div class="card"><h2>Dodatkowe parametry <small class="muted">– informacyjne, nie zmieniają geometrii (trafiają do dokumentacji)</small></h2>
      <table class="t"><thead><tr><th>Nazwa</th><th>Wartość</th><th>Jednostka</th><th></th></tr></thead><tbody>${xs.map((x, i) => `<tr><td><input id="ex-n-${i}" data-chg="extra" data-v="${i}" data-k="name" value="${esc(x.name)}" aria-label="Nazwa"></td><td><input id="ex-v-${i}" data-chg="extra" data-v="${i}" data-k="value" value="${esc(x.value)}" aria-label="Wartość"></td><td><input id="ex-u-${i}" data-chg="extra" data-v="${i}" data-k="unit" value="${esc(x.unit)}" size="5" aria-label="Jednostka"></td><td><button type="button" data-act="extraDel" data-v="${i}" aria-label="Usuń wiersz">Usuń</button></td></tr>`).join('')}</tbody></table>
      <button type="button" data-act="extraAdd">+ Dodaj wiersz</button></div>`;
  };
  A.customEditor = () => {
    const c = S.p.custom || AS.models.wlasny.defaults();
    const lin = S.p.stock.filter(s => !s.garage && (s.kind === 'lin' || s.kind === 'sheet'));
    return `<div class="card" id="custom"><h2>Lista części projektu własnego</h2><p class="muted">Wymiary gotowe w mm. Kąt końca 90° = cięcie proste. Silnik policzy ID, BOM, rozkrój, zakupy, koszty, karty i kroki; położenia części w złożeniu nie zna – geometrię złożenia potwierdzasz sam.</p>
      <div class="scroll"><table class="t"><thead><tr><th>Nazwa</th><th>Surowiec</th><th>Dł.</th><th>Szer. (płyty)</th><th>Ilość</th><th>Kąt L</th><th>Kąt P</th><th>Krok</th><th></th></tr></thead><tbody>${c.parts.map((x, i) => `<tr>
        <td><input id="cu-${i}-name" data-chg="cust" data-v="${i}" data-k="name" value="${esc(x.name)}" aria-label="Nazwa"></td>
        <td><select id="cu-${i}-sect" data-chg="cust" data-v="${i}" data-k="sect" aria-label="Surowiec">${lin.map(s => `<option value="${esc(s.sect)}"${s.sect === x.sect ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></td>
        ${['L', 'W', 'qty', 'angL', 'angP', 'step'].map(k => `<td><input id="cu-${i}-${k}" class="num" inputmode="decimal" size="5" data-chg="cust" data-v="${i}" data-k="${k}" value="${esc(x[k] == null ? '' : U.fmt(x[k]))}" aria-label="${k}"></td>`).join('')}
        <td><button type="button" data-act="custDel" data-v="${i}">Usuń</button></td></tr>`).join('')}</tbody></table></div>
      <button type="button" data-act="custAdd">+ Dodaj część</button>
      <h3>Kroki montażu</h3><ol>${(c.steps || []).map((s, i) => `<li><input id="cs-${i}-t" data-chg="custStep" data-v="${i}" data-k="title" value="${esc(s.title)}" aria-label="Tytuł kroku ${i + 1}"> <input id="cs-${i}-x" data-chg="custStep" data-v="${i}" data-k="text" value="${esc(s.text || '')}" size="50" aria-label="Opis kroku ${i + 1}"> <select data-chg="custStep" data-v="${i}" data-k="stage" aria-label="Etap"><option value="warsztat"${s.stage !== 'miejsce' ? ' selected' : ''}>warsztat</option><option value="miejsce"${s.stage === 'miejsce' ? ' selected' : ''}>miejsce</option></select></li>`).join('')}</ol>
      <button type="button" data-act="custStepAdd">+ Dodaj krok</button></div>`;
  };
  const custClone = () => U.clone(S.p.custom || AS.models.wlasny.defaults());

  /* ---------- akcje wspólne ---------- */
  Object.assign(A.H, {
    tab: el => A.go(el.dataset.v),
    undo: () => { if (PJ.undo(S.p)) { S.diff = {}; S.conflict = null; A.recalc(); A.toast('Cofnięto.'); } },
    redo: () => { if (PJ.redo(S.p)) { S.diff = {}; A.recalc(); A.toast('Ponowiono.'); } },
    lock: el => { const id = el.dataset.v; A.change({ lock: { id, on: !S.p.params.lock[id] } }); },
    unlock: el => { const id = el.dataset.v; S.conflict = null; A.change({ lock: { id, on: false } }).then(() => A.toast('Odblokowano – możesz teraz ponowić zmianę.')); },
    dismissConflict: () => { S.conflict = null; A.render(); },
    answer: el => A.change({ answer: { qid: el.dataset.q, opt: el.dataset.v } }),
    decide: el => A.change({ decision: { key: el.dataset.v, value: 'tak' } }),
    undecide: el => A.change({ decision: { key: el.dataset.v, value: 'nie' } }),
    resetAppr: async () => { if (await A.confirm('Przywróć zatwierdzoną rewizję', 'Parametry, odpowiedzi i decyzje wrócą do ostatniej zatwierdzonej rewizji. Można to cofnąć.')) { PJ.resetToApproved(S.p); S.diff = {}; A.recalc(); } },
    extraAdd: () => { S.p.extra = (S.p.extra || []).concat([{ name: '', value: '', unit: '' }]); A.persist(); A.render(); },
    extraDel: el => { S.p.extra.splice(+el.dataset.v, 1); A.persist(); A.render(); },
    custAdd: () => { const c = custClone(); c.parts.push({ key: 'c' + Date.now().toString(36), name: 'Element ' + (c.parts.length + 1), sect: 'k45x95', L: 1000, qty: 1, angL: 90, angP: 90, step: 1, holes: [] }); A.change({ custom: c }); },
    custDel: el => { const c = custClone(); c.parts.splice(+el.dataset.v, 1); if (!c.parts.length) return A.toast('Projekt musi mieć choć jedną część.', 'err'); A.change({ custom: c }); },
    custStepAdd: () => { const c = custClone(); c.steps = (c.steps || []).concat([{ title: 'Krok ' + ((c.steps || []).length + 1), text: '', stage: 'warsztat' }]); A.change({ custom: c }); },
    new: async () => {
      const v = await A.modal({ title: 'Nowy projekt', body: `<p>Obecny projekt zostanie zastąpiony (zapisz go wcześniej jako JSON, jeśli chcesz go zachować).</p><div class="radios">${A.SAMPLES.map((s, i) => `<label><input type="radio" name="ns" value="${i}" ${i ? '' : 'checked'}> ${esc(s.label)}</label>`).join('')}</div>`, buttons: [{ label: 'Anuluj', v: null }, { label: 'Utwórz', primary: true, get: d => (d.querySelector('input[name=ns]:checked') || {}).value }] });
      if (v == null) return;
      S.p = A.SAMPLES[+v].make(); S.analysis = null; S.conflict = null; S.diff = {}; S.sel = null; A.recalc({ noRender: true }); A.go('projekt');
    },
    open: () => document.getElementById('openIn').click(),
    savejson: () => A.download(A.fileName('json'), PJ.serialize(S.p, false)),
    export: () => AS.pdf ? AS.pdf.dialog() : A.toast('Moduł PDF nie załadował się.', 'err'),
  });
  A.openFile = async file => {
    try { const txt = await file.text(); const p = PJ.load(txt); S.p = p; S.analysis = null; S.conflict = null; S.diff = {}; S.sel = null; A.recalc({ noRender: true }); A.go('parametry'); A.toast('Wczytano projekt „' + p.name + '”.'); }
    catch (e) { A.toast('Nie można otworzyć pliku: ' + e.message, 'err'); }
  };

  /* zmiany pól (change / blur / Enter / debounce) */
  const CHG = {
    name: el => { S.p.name = el.value.trim() || 'Projekt'; A.persist(); },
    desc: el => { S.p.desc = el.value; A.persist(); },
    siteLoc: el => { S.p.site = Object.assign({}, S.p.site, { loc: el.value }); A.persist(); },
    siteGround: el => { S.p.site = Object.assign({}, S.p.site, { ground: el.value }); A.persist(); },
    set: el => { const v = U.parseNum(el.value); if (!U.isNum(v) || v <= 0) return A.toast('Podaj liczbę w mm.', 'err'); S.p.settings[el.dataset.k] = v; A.recalc(); },
    photoVar: el => { S.p.photos[+el.dataset.v].variant = el.value.trim(); A.persist(); },
    apVal: el => { const pp = S.analysis.proposals[+el.dataset.v]; const C = PJ.compile(Object.assign({}, S.p, { model: S.analysis.modelId })); const d = C.map[pp.id]; pp.value = d && PR.isNumKind(d) ? U.parseNum(el.value) : el.value; pp.src = pp.src === 'opis' ? 'opis' : 'prop'; },
    apOn: el => { S.analysis.proposals[+el.dataset.v].apply = el.checked; },
    apLock: el => { S.analysis.proposals[+el.dataset.v].lock = el.checked; },
    anVar: el => { S.analysis.variantPick = +el.dataset.v; const v = S.analysis.variants[+el.dataset.v]; const ph = S.p.photos[(v.photos[0] || 1) - 1]; if (ph) S.p.photoBase = ph.id; A.persist(); },
    cmp: el => { S.cmp = el.checked; A.render(); },
    reanswer: el => { if (el.value) A.change({ answer: { qid: el.dataset.q, opt: el.value } }); },
    extra: el => { S.p.extra[+el.dataset.v][el.dataset.k] = el.value; A.persist(); },
    cust: el => {
      const c = custClone(), x = c.parts[+el.dataset.v], k = el.dataset.k;
      if (k === 'name' || k === 'sect') x[k] = el.value; else { const v = U.parseNum(el.value); if (el.value.trim() === '' && k === 'W') x.W = null; else if (!U.isNum(v)) return A.toast('Podaj liczbę.', 'err'); else x[k] = (k === 'qty' || k === 'step') ? Math.max(1, Math.round(v)) : v; }
      A.change({ custom: c });
    },
    custStep: el => { const c = custClone(); c.steps[+el.dataset.v][el.dataset.k] = el.value; A.change({ custom: c }); },
    param: el => {
      const id = el.dataset.v, C = PJ.compile(S.p), d = C.map[id]; if (!d) return;
      let v;
      if (d.kind === 'bool') v = el.checked; else if (d.kind === 'choice' || d.kind === 'text') v = el.value;
      else { v = U.parseNum(el.value); if (!U.isNum(v)) { A.toast(`${d.label}: wpisz liczbę.`, 'err'); el.value = U.fmt(S.r.P[id]); return; } }
      const cur = S.r.P[id];
      if (U.isNum(v) && U.isNum(cur) ? U.near(v, cur, 1e-9) : v === cur) return;
      A.change({ set: { id, value: v } }, d.label);
    },
  };
  A.CHG = CHG;
  let debT = null;

  /* ---------- przykłady ---------- */
  A.SAMPLES = [
    { label: 'Pusty projekt – zacznij od opisu', make: () => PJ.create(null, { name: 'Nowy projekt' }) },
    { label: 'Regał 1200 × 400 × 1800, płyta 18, 3 półki (przykład z testów)', make: () => {
      const p = PJ.create('regal', { name: 'Regał 1200×400×1800', category: 'regaly', desc: 'Regał na książki 1200 × 400 × 1800 mm z płyty laminowanej 18 mm, 3 półki stałe, plecy HDF we wpuście.' });
      PJ.apply(p, { bulk: [{ id: 'W', value: 1200, src: 'opis', lock: true }, { id: 'D', value: 400, src: 'opis', lock: true }, { id: 't', value: 18, src: 'opis', lock: true }, { id: 'H', value: 1800, src: 'opis' }, { id: 'n', value: 3, src: 'opis' }] });
      p.history = { undo: [], redo: [] }; return p; } },
    { label: 'Kurnik z wybiegiem – Karczew (projekt kontrolny)', make: () => {
      const p = PJ.create('budynek', { name: 'Kurnik z wybiegiem', category: 'kurniki', desc: 'Kurnik z wybiegiem: wybieg 4 m, domek nocny 2 × 3 m, wysokość w kalenicy 2,3 m, dla 10–15 kur, z gniazdami i grzędami. Dach tak, żeby nie kapało na kury (bez skraplania). Karczew 05-480.' });
      const res = AN.fromText(p, p.desc); PJ.apply(p, { bulk: res.proposals.filter(x => x.apply).map(x => ({ id: x.id, value: x.value, src: 'opis', lock: !!x.lock })) });
      p.site = { loc: 'Karczew 05-480', ground: '' }; p.history = { undo: [], redo: [] }; return p; } },
    { label: 'Stół warsztatowy 1800 × 700 × 900 (czop i gniazdo)', make: () => PJ.create('stol', { name: 'Stół warsztatowy', category: 'stoly', desc: 'Stół warsztatowy 1800 × 700 × 900 mm, nogi 70×70 łączone na czop i gniazdo, półka dolna.' }) },
    { label: 'Donica z desek 1200 × 400', make: () => PJ.create('donica', { name: 'Donica z desek', category: 'donice', desc: 'Donica z desek 28×145, długość 1200, szerokość 400, na nóżkach, z folią.' }) },
    { label: 'Projekt własny – lista części (spoza szablonów)', make: () => { const p = PJ.create('wlasny', { name: 'Ławka – projekt własny', category: 'wlasny', desc: 'Prosta ławka ogrodowa spoza szablonów.' });
      PJ.apply(p, { custom: { parts: [{ key: 'siedz', name: 'Deska siedziska', sect: 'd28x145', L: 1500, qty: 3, angL: 90, angP: 90, step: 2, holes: [] }, { key: 'noga', name: 'Noga ukośna', sect: 'k45x95', L: 450, qty: 4, angL: 80, angP: 80, step: 1, holes: [] }, { key: 'trawers', name: 'Trawers pod siedzisko', sect: 'k45x95', L: 400, qty: 2, angL: 90, angP: 90, step: 1, holes: [] }],
        steps: [{ title: 'Zbij dwie ramy boczne (noga + trawers + noga)', text: 'Nogi skośnym końcem do podłoża, trawers na górze; po 2 wkręty 5×70 na styk.' }, { title: 'Przykręć deski siedziska', text: 'Odstęp między deskami 8 mm, po 2 wkręty na trawers.' }] } });
      p.history = { undo: [], redo: [] }; return p; } },
  ];

  /* ---------- zdarzenia ---------- */
  A.bind = () => {
    document.addEventListener('click', e => {
      const el = e.target.closest('[data-act]'); if (!el || el.disabled) return;
      const f = A.H[el.dataset.act]; if (!f) return;
      e.preventDefault(); Promise.resolve(f(el, e)).catch(err => { console.error(err); A.toast('Błąd: ' + err.message, 'err'); });
    });
    const run = el => { const f = CHG[el.dataset.chg]; if (!f) return; if (el.tagName === 'INPUT' && el.type !== 'checkbox' && el.type !== 'radio' && el.type !== 'range') { if (el._sent === el.value) return; el._sent = el.value; } try { f(el); } catch (err) { console.error(err); A.toast('Błąd: ' + err.message, 'err'); } };
    document.addEventListener('change', e => { const el = e.target.closest('[data-chg]'); if (!el) return; clearTimeout(debT); if (el.dataset.chg !== 'desc') run(el); });
    document.addEventListener('focusout', e => { const el = e.target.closest('[data-chg="desc"]'); if (el) run(el); });
    document.addEventListener('keydown', e => {
      const el = e.target.closest && e.target.closest('[data-chg]');
      if (el && e.key === 'Enter' && el.tagName === 'INPUT') { e.preventDefault(); clearTimeout(debT); run(el); return; }
      if ((e.ctrlKey || e.metaKey) && !e.target.closest('input,textarea') && (e.key === 'z' || e.key === 'y')) { e.preventDefault(); A.H[e.key === 'z' ? 'undo' : 'redo'](); }
      if (e.target.id === 'drop' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.target.click(); }
    });
    document.addEventListener('input', e => {
      const el = e.target;
      if (el.dataset && el.dataset.in) { S[el.dataset.in] = el.value; A.render(); return; }
      if (el.dataset && el.dataset.chg === 'desc') { S.p.desc = el.value; clearTimeout(debT); debT = setTimeout(() => A.persist(), 600); return; }
      if (el.dataset && el.dataset.deb) { clearTimeout(debT); debT = setTimeout(() => { if (document.activeElement === el) run(el); }, 1100); }
    });
    document.addEventListener('change', e => {
      if (e.target.id === 'photoIn') { A.addPhotos(e.target.files); e.target.value = ''; }
      if (e.target.id === 'openIn') { const f = e.target.files[0]; if (f) A.openFile(f); e.target.value = ''; }
    });
    document.addEventListener('dragover', e => { if (e.target.closest && e.target.closest('#drop')) { e.preventDefault(); e.target.closest('#drop').classList.add('over'); } });
    document.addEventListener('dragleave', e => { const d = e.target.closest && e.target.closest('#drop'); if (d) d.classList.remove('over'); });
    document.addEventListener('drop', e => { const d = e.target.closest && e.target.closest('#drop'); if (d) { e.preventDefault(); d.classList.remove('over'); A.addPhotos(e.dataTransfer.files); } });
    g.addEventListener('hashchange', () => { const t = location.hash.slice(1); if (A.TABS.some(x => x[0] === t) && t !== S.tab) A.go(t); });
  };

  A.start = data => {
    let p = null;
    if (data && data.p) try { p = PJ.load(data.p); } catch (e) { /* */ }
    if (!p) try { const s = g.localStorage.getItem(KEY); if (s) p = PJ.load(s); } catch (e) { /* */ }
    if (!p) p = A.SAMPLES[1].make();
    p.photos = p.photos || []; p.history = p.history || { undo: [], redo: [] };
    S.p = p;
    const h = (location.hash || '').slice(1);
    S.tab = A.TABS.some(t => t[0] === h) ? h : (data && data.tab) || 'projekt';
    A.bind(); A.recalc();
  };
  A.boot = () => {
    const hh = g.claude && g.claude.hot;
    if (hh && hh.ready) hh.ready(A.start); else A.start((hh && hh.data) || {});
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
