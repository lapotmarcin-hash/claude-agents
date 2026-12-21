/* Asystent Stolarski 2.0 – interaktywny model 3D (Three.js r128 + OrbitControls).
   Wywołuje: js/ui/app.js (zakładka Rysunki i podgląd w Elementach). Geometria = te same bryły (solids) co rysunki 2D.
   Obrót, przesuw, zoom, reset, widoki prostokątne i aksonometria, siatka, wymiary gabarytowe, wybór kliknięciem
   (zsynchronizowany z BOM / kartą / krokami przez callback), ukryj / izoluj / przezroczystość / rozstrzelenie.
   Jeśli WebGL nie działa – zwraca {ok:false}; aplikacja pokazuje wtedy rzuty SVG i oznacza to w eksporcie. */
(function (g) {
  'use strict';
  const AS = g.AS; const U = AS.util, MD = AS.model;
  const V3 = AS.view3d = {};
  const COL = { drewno: 0xe2c193, plyta: 0xefe3c8, beton: 0xbdbdbd, siatka: 0x8a8a8a, blacha: 0x9aabba, papa: 0x5d5d5d, pc: 0xbfe6fa };

  V3.supported = () => { try { const c = document.createElement('canvas'); return !!(g.THREE && (c.getContext('webgl2') || c.getContext('webgl'))); } catch (e) { return false; } };

  V3.create = (host, opt = {}) => {
    if (!V3.supported()) return { ok: false, reason: 'Brak WebGL w tej przeglądarce – pokazuję rzuty 2D.' };
    const T = g.THREE;
    let renderer;
    try { renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); } catch (e) { return { ok: false, reason: 'Nie udało się uruchomić WebGL: ' + e.message }; }
    renderer.setPixelRatio(Math.min(2, g.devicePixelRatio || 1));
    renderer.setClearColor(0xffffff, 1);
    host.innerHTML = ''; host.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block'; renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    renderer.domElement.setAttribute('aria-label', 'Model 3D projektu – przeciągnij, aby obrócić; kółko – zoom; prawy przycisk – przesuw');
    const scene = new T.Scene();
    const persp = new T.PerspectiveCamera(35, 1, 10, 200000);
    const ortho = new T.OrthographicCamera(-1, 1, 1, -1, -200000, 200000);
    let cam = persp;
    scene.add(new T.HemisphereLight(0xffffff, 0x8a7a66, 0.85));
    const sun = new T.DirectionalLight(0xffffff, 0.55); sun.position.set(-1, 2, 1.5); scene.add(sun);
    const controls = new T.OrbitControls(cam, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.12; controls.screenSpacePanning = true;
    const root = new T.Group(); scene.add(root);
    const helpers = new T.Group(); scene.add(helpers);
    const st = { parts: [], meshes: new Map(), sel: new Set(), hidden: new Set(), iso: null, xray: false, explode: 0, grid: true, dims: true, bbox: null, onPick: opt.onPick || (() => {}) };

    const geomFor = p => {
      const geos = p.solids.map(s => {
        const shape = new T.Shape(s.pts.map(q => new T.Vector2(q[0], q[1])));
        const geo = new T.ExtrudeGeometry(shape, { depth: Math.max(0.5, s.z1 - s.z0), bevelEnabled: false });
        geo.translate(0, 0, s.z0); return geo;
      });
      return geos;
    };
    const matFor = p => {
      const c = COL[p.mat] != null ? COL[p.mat] : COL.drewno;
      const m = new T.MeshLambertMaterial({ color: c, transparent: p.layer === 'siatka' || p.layer === 'pokrycie' || p.mat === 'pc', opacity: p.layer === 'siatka' ? 0.28 : p.mat === 'pc' ? 0.5 : 1, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
      return m;
    };
    const basis = p => { const m = new T.Matrix4(); const [x, y, z] = p.M; m.set(x[0], y[0], z[0], p.o[0], x[1], y[1], z[1], p.o[1], x[2], y[2], z[2], p.o[2], 0, 0, 0, 1); return m; };

    const setParts = parts => {
      root.clear(); st.meshes.clear(); st.parts = parts;
      parts.forEach(p => {
        const grp = new T.Group(); grp.matrixAutoUpdate = false; grp.matrix.copy(basis(p)); grp.userData.p = p;
        const mat = matFor(p);
        geomFor(p).forEach(geo => {
          const mesh = new T.Mesh(geo, mat); mesh.userData.p = p; grp.add(mesh);
          if (p.layer !== 'siatka') { const e = new T.LineSegments(new T.EdgesGeometry(geo, 25), new T.LineBasicMaterial({ color: 0x3a2a1a, transparent: true, opacity: 0.55 })); e.userData.edge = true; grp.add(e); }
        });
        root.add(grp); st.meshes.set(p.uid, grp);
      });
      const bb = MD.bbox(parts.filter(p => p.layer !== 'siatka').length ? parts.filter(p => p.layer !== 'siatka') : parts);
      st.bbox = bb; buildHelpers(); applyLook(); if (!st.viewSet) view('iso'); else frame();
    };
    const buildHelpers = () => {
      helpers.clear(); const bb = st.bbox; if (!bb) return;
      const size = Math.max(bb.size[0], bb.size[2]) * 1.4, step = size > 4000 ? 500 : size > 1500 ? 100 : 50;
      if (st.grid) { const gr = new T.GridHelper(Math.ceil(size / step) * step, Math.ceil(size / step), 0xbbbbbb, 0xe4e4e4); gr.position.set((bb.min[0] + bb.max[0]) / 2, Math.min(0, bb.min[1]) - 0.5, (bb.min[2] + bb.max[2]) / 2); helpers.add(gr); }
      if (st.dims) {
        const m = new T.LineBasicMaterial({ color: 0x1f6feb });
        const L = (a, b) => { const g2 = new T.BufferGeometry().setFromPoints([new T.Vector3(...a), new T.Vector3(...b)]); helpers.add(new T.Line(g2, m)); };
        const y0 = Math.min(0, bb.min[1]), o = 80;
        L([bb.min[0], y0, bb.max[2] + o], [bb.max[0], y0, bb.max[2] + o]);
        L([bb.max[0] + o, y0, bb.min[2]], [bb.max[0] + o, y0, bb.max[2]]);
        L([bb.min[0] - o, bb.min[1], bb.max[2] + o], [bb.min[0] - o, bb.max[1], bb.max[2] + o]);
        st.dimText = [`${U.fmt(bb.size[0])}`, `${U.fmt(bb.size[2])}`, `${U.fmt(bb.size[1])}`];
      }
    };
    const applyLook = () => {
      const c = st.bbox ? [(st.bbox.min[0] + st.bbox.max[0]) / 2, (st.bbox.min[1] + st.bbox.max[1]) / 2, (st.bbox.min[2] + st.bbox.max[2]) / 2] : [0, 0, 0];
      const isoOn = st.sel.size && st.iso;
      st.meshes.forEach((grp, uid) => {
        const p = grp.userData.p;
        grp.visible = !st.hidden.has(uid) && (!isoOn || st.sel.has(uid));
        const sel = st.sel.has(uid);
        grp.children.forEach(ch => {
          if (ch.userData.edge) { ch.material.opacity = sel ? 1 : 0.55; ch.material.color.set(sel ? 0x0b3d91 : 0x3a2a1a); return; }
          const base = COL[p.mat] != null ? COL[p.mat] : COL.drewno;
          ch.material.color.set(sel ? 0x2f7cf6 : base);
          ch.material.transparent = st.xray || p.layer === 'siatka' || p.mat === 'pc' || (st.sel.size && !sel && st.dim);
          ch.material.opacity = p.layer === 'siatka' ? 0.28 : (st.xray && !sel ? 0.25 : (st.sel.size && !sel && st.dim ? 0.35 : 1));
          ch.material.depthWrite = !ch.material.transparent || sel;
        });
        /* rozstrzelenie: przesunięcie od środka projektu */
        const bb = MD.partAABB(p), pc = [(bb.min[0] + bb.max[0]) / 2, (bb.min[1] + bb.max[1]) / 2, (bb.min[2] + bb.max[2]) / 2];
        const d = [pc[0] - c[0], (pc[1] - c[1]) * 1.2, pc[2] - c[2]].map(v => v * st.explode);
        const m = basis(p); m.elements[12] += d[0]; m.elements[13] += d[1]; m.elements[14] += d[2]; grp.matrix.copy(m);
      });
      render();
    };
    const size = () => { const w = host.clientWidth || 800, h = host.clientHeight || 500; renderer.setSize(w, h, false); persp.aspect = w / h; persp.updateProjectionMatrix(); const a = w / h; const s = ortho.userData.s || 2000; ortho.left = -s * a; ortho.right = s * a; ortho.top = s; ortho.bottom = -s; ortho.updateProjectionMatrix(); render(); };
    const frame = () => {
      const bb = st.bbox; if (!bb) return;
      const c = new T.Vector3((bb.min[0] + bb.max[0]) / 2, (bb.min[1] + bb.max[1]) / 2, (bb.min[2] + bb.max[2]) / 2);
      const r = Math.hypot(...bb.size) / 2 || 500;
      const dir = cam.position.clone().sub(controls.target).normalize();
      controls.target.copy(c);
      if (cam === persp) cam.position.copy(c.clone().add(dir.multiplyScalar(r / Math.sin(persp.fov * Math.PI / 360) * 1.05)));
      else { cam.position.copy(c.clone().add(dir.multiplyScalar(r * 4))); ortho.userData.s = r * 1.1; size(); }
      cam.near = 1; cam.far = r * 50; cam.updateProjectionMatrix(); controls.update(); render();
    };
    const VIEWS = { front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0], top: [0, 1, 0.0001], iso: [-0.55, 0.45, 0.7] };
    const view = name => {
      st.viewSet = true;
      const d = VIEWS[name] || VIEWS.iso;
      const next = name === 'iso' || name === 'persp' ? persp : ortho;
      if (next !== cam) { cam = next; controls.object = cam; }
      cam.up.set(0, 1, 0); if (name === 'top') cam.up.set(0, 0, -1);
      cam.position.copy(controls.target.clone().add(new T.Vector3(...d).multiplyScalar(1000)));
      frame(); st.currentView = name;
    };
    let raf = null;
    const render = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = null; controls.update(); renderer.render(scene, cam); }); };
    controls.addEventListener('change', render);
    const tick = () => { if (controls.enableDamping) controls.update(); };
    renderer.domElement.addEventListener('pointerup', () => { tick(); render(); });
    /* wybór kliknięciem (bez przeciągania) */
    let down = null;
    renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    renderer.domElement.addEventListener('click', e => {
      if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const m = new T.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
      const rc = new T.Raycaster(); rc.setFromCamera(m, cam);
      const hits = rc.intersectObjects(root.children.filter(c => c.visible), true).filter(h => h.object.isMesh && h.object.userData.p && h.object.userData.p.layer !== 'siatka' && !(st.xray && !st.sel.has(h.object.userData.p.uid) && false));
      const p = hits.length ? hits[0].object.userData.p : null;
      st.onPick(p, e);
    });
    const ro = g.ResizeObserver ? new ResizeObserver(() => size()) : null; if (ro) ro.observe(host); else g.addEventListener('resize', size);
    size();

    const api = {
      ok: true,
      setParts,
      select: (uids, o = {}) => { st.sel = new Set(uids || []); st.dim = !!o.dim; applyLook(); },
      hide: uids => { (uids || []).forEach(u => st.hidden.add(u)); applyLook(); },
      showAll: () => { st.hidden.clear(); st.iso = false; applyLook(); },
      isolate: on => { st.iso = on; applyLook(); },
      xray: on => { st.xray = on; applyLook(); },
      explode: v => { st.explode = v; applyLook(); },
      grid: on => { st.grid = on; buildHelpers(); render(); },
      dims: on => { st.dims = on; buildHelpers(); render(); },
      view, reset: () => { st.explode = 0; st.xray = false; st.iso = false; st.hidden.clear(); applyLook(); view('iso'); },
      dimText: () => st.dimText,
      /* zrzut PNG + kontrola, czy obraz nie jest pusty (białe tło) */
      snapshot: () => {
        renderer.render(scene, cam);
        const url = renderer.domElement.toDataURL('image/png');
        const gl = renderer.getContext(); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        const px = new Uint8Array(4 * 64); let nonWhite = 0;
        for (let i = 0; i < 64; i++) { const x = Math.floor((i % 8 + 0.5) / 8 * w), y = Math.floor((Math.floor(i / 8) + 0.5) / 8 * h); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px.subarray(i * 4, i * 4 + 4)); if (px[i * 4] < 245 || px[i * 4 + 1] < 245 || px[i * 4 + 2] < 245) nonWhite++; }
        return { url, empty: nonWhite === 0, w, h };
      },
      orbit: (dAz) => { const off = cam.position.clone().sub(controls.target); off.applyAxisAngle(new T.Vector3(0, 1, 0), dAz); cam.position.copy(controls.target.clone().add(off)); controls.update(); render(); },
      /* punkt na ekranie (px w oknie) środka widocznej powierzchni części – do testów i podpowiedzi */
      screenOf: uid => {
        const grp = st.meshes.get(uid); if (!grp) return null;
        const box = new T.Box3().setFromObject(grp); const c = box.getCenter(new T.Vector3());
        const rect = renderer.domElement.getBoundingClientRect();
        /* próbkuj punkty bryły, wybierz ten, który raycast trafia jako pierwszy */
        const cand = [c].concat([0.25, 0.5, 0.75].flatMap(a => [0.25, 0.5, 0.75].map(b => new T.Vector3(box.min.x + (box.max.x - box.min.x) * a, box.min.y + (box.max.y - box.min.y) * b, box.max.z))));
        for (const q of cand) {
          const v = q.clone().project(cam); const m = new T.Vector2(v.x, v.y);
          const rc = new T.Raycaster(); rc.setFromCamera(m, cam);
          const hit = rc.intersectObjects(root.children.filter(x => x.visible), true).find(h => h.object.isMesh && h.object.userData.p);
          if (hit && hit.object.userData.p.uid === uid) return { x: rect.left + (v.x + 1) / 2 * rect.width, y: rect.top + (1 - v.y) / 2 * rect.height };
        }
        return null;
      },
      cameraState: () => ({ pos: cam.position.toArray().map(v => Math.round(v)), target: controls.target.toArray().map(v => Math.round(v)), view: st.currentView }),
      dispose: () => { if (ro) ro.disconnect(); controls.dispose(); renderer.dispose(); host.innerHTML = ''; },
    };
    return api;
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
