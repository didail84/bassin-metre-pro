/* Vue 3D du bassin (three.js r128) : berges, paliers, fond, eau, sol, lés de bâche */
(function () {
  'use strict';
  const B = window.BMP;
  function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '#888'; }

  function create(container, opts = {}) {
    if (!window.THREE) { container.innerHTML = '<div class="empty">La bibliothèque 3D n\'a pas pu être chargée.</div>'; return null; }
    const T = window.THREE;
    let renderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: true });
      renderer.setClearColor(0x000000, 0);
    } catch (e) {
      container.innerHTML = '<div class="empty">La 3D n\'est pas disponible sur cet ordinateur (carte graphique).<br>Dans Réglages, cochez « Désactiver l\'accélération graphique » puis relancez l\'application.</div>';
      return null;
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    container.appendChild(renderer.domElement);
    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(42, 1, 0.05, 2000);
    scene.add(new T.HemisphereLight(0xffffff, 0x445544, 0.75));
    const sun = new T.DirectionalLight(0xffffff, 0.75); sun.position.set(8, 14, 6); scene.add(sun);
    const group = new T.Group(); scene.add(group);
    const st = { theta: -0.75, phi: 0.95, r: 20, target: new T.Vector3(0, -0.5, 0), show: { eau: true, les: true, sol: true }, drag: null };

    function place() {
      const { theta, phi, r, target } = st;
      camera.position.set(target.x + r * Math.sin(phi) * Math.cos(theta), target.y + r * Math.cos(phi), target.z + r * Math.sin(phi) * Math.sin(theta));
      camera.lookAt(target);
      renderer.render(scene, camera);
    }
    function resize() {
      const w = container.clientWidth || 600, h = container.clientHeight || 400;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); place();
    }
    const cv = renderer.domElement;
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); st.drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }; cv.style.cursor = 'grabbing'; });
    cv.addEventListener('pointerup', () => { st.drag = null; cv.style.cursor = 'grab'; });
    cv.addEventListener('pointermove', (e) => {
      if (!st.drag) return;
      const dx = e.clientX - st.drag.x, dy = e.clientY - st.drag.y; st.drag.x = e.clientX; st.drag.y = e.clientY;
      if (st.drag.pan) {
        const k = st.r / 600;
        const right = new T.Vector3().subVectors(camera.position, st.target).cross(camera.up).normalize();
        st.target.addScaledVector(right, dx * k);
        st.target.y += dy * k;
      } else {
        st.theta += dx * 0.008; st.phi = Math.min(Math.PI - 0.05, Math.max(0.05, st.phi - dy * 0.008));
      }
      place();
    });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); st.r = Math.min(400, Math.max(1.5, st.r * (e.deltaY > 0 ? 1.1 : 0.9))); place(); }, { passive: false });
    const ro = new ResizeObserver(resize); ro.observe(container);

    function tri(pts2) { // triangulation d'un polygone 2D
      const v = pts2.map(([x, y]) => new T.Vector2(x, y));
      return T.ShapeUtils.triangulateShape(v, []);
    }
    function stripeTexture(cal) {
      const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
      const g = c.getContext('2d');
      const base = opts.materiau === 'PVC' ? ['#2f5f78', '#3a7290'] : opts.materiau === 'PEHD' ? ['#1b1d1e', '#2a2d2f'] : ['#2b3033', '#3a4044'];
      g.fillStyle = base[0]; g.fillRect(0, 0, 1024, 1024);
      if (cal) {
        const bb = cal.frame.bb;
        cal.les.forEach((l, i) => {
          const y0 = (l.y0 - bb.y0) / bb.h * 1024, y1 = (l.y1 - bb.y0) / bb.h * 1024;
          g.fillStyle = base[i % 2]; g.fillRect(0, 1024 - y1, 1024, y1 - y0);
          g.fillStyle = '#d9783a'; g.fillRect(0, 1024 - y1 - 2, 1024, 4);
        });
      }
      const tx = new T.CanvasTexture(c); tx.anisotropy = 4; return tx;
    }

    function build(project, res) {
      while (group.children.length) { const o = group.children.pop(); o.geometry && o.geometry.dispose(); o.material && (o.material.map && o.material.map.dispose(), o.material.dispose()); }
      const m = res && res.m;
      if (!m || !m.ok) { place(); return; }
      const rings = m.rings;
      const c = B.centroid(rings[0].pts);
      const X = (p) => p[0] - c[0], Z = (p) => -(p[1] - c[1]);
      const cal = res.cal && res.cal.cal;
      // coordonnées « développées » (bâche dépliée) pour poser les lés
      let S = 0; const devOff = [];
      const oBottom = rings[rings.length - 1].off;
      const slant = [0];
      for (let k = 1; k < rings.length; k++) {
        const r = rings[k];
        S += r.dz > 0 ? Math.hypot(r.run, r.dz) : r.run; slant.push(S);
      }
      for (let k = 0; k < rings.length; k++) devOff.push(oBottom - (S - slant[k]));
      const anc = +project.bache.ancrage || 0;
      const uvOf = (ring, off) => {
        const pts = B.offsetPolygon(rings[0].pts, off).pts;
        if (!cal) return pts.map(() => [0, 0]);
        const q = B.rotate(pts, -cal.angle * Math.PI / 180, cal.frame.c), bb = cal.frame.bb;
        return q.map(([x, y]) => [(x - bb.x0) / bb.w, (y - bb.y0) / bb.h]);
      };
      const ringsUV = rings.map((r, k) => uvOf(r, devOff[k]));
      const pos = [], uv = [], idx = [];
      const pushV = (p, y, t) => { pos.push(X(p), y, Z(p)); uv.push(t[0], t[1]); return pos.length / 3 - 1; };
      // bande d'ancrage autour du bord
      const anchorRing = B.offsetPolygon(rings[0].pts, -anc).pts;
      const anchorUV = uvOf(null, devOff[0] - anc);
      const all = [{ pts: anchorRing, z: 0, uv: anchorUV }].concat(rings.map((r, k) => ({ pts: r.pts, z: r.z, uv: ringsUV[k] })));
      const n = rings[0].pts.length;
      for (let k = 0; k < all.length - 1; k++) {
        const a = all[k], b = all[k + 1];
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const v0 = pushV(a.pts[i], -a.z, a.uv[i]), v1 = pushV(a.pts[j], -a.z, a.uv[j]);
          const v2 = pushV(b.pts[j], -b.z, b.uv[j]), v3 = pushV(b.pts[i], -b.z, b.uv[i]);
          idx.push(v0, v2, v1, v0, v3, v2);
        }
      }
      const last = rings[rings.length - 1], lastUV = ringsUV[ringsUV.length - 1];
      const fondPts = B.dedupe(last.pts);
      const map = last.pts.map((p) => fondPts.findIndex((q) => B.dist(p, q) < 1e-6));
      const base = pos.length / 3;
      fondPts.forEach((p, i) => pushV(p, -last.z, lastUV[map.indexOf(i)] || [0, 0]));
      const faces = tri(fondPts);
      const ccwSign = B.signedArea(fondPts) > 0;
      faces.forEach((f) => ccwSign ? idx.push(base + f[0], base + f[2], base + f[1]) : idx.push(base + f[0], base + f[1], base + f[2]));
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeVertexNormals();
      const mat = new T.MeshStandardMaterial({ map: st.show.les ? stripeTexture(cal) : null, color: st.show.les ? 0xffffff : (opts.materiau === 'PVC' ? 0x2f5f78 : 0x2b3033), roughness: 0.85, metalness: 0, side: T.DoubleSide });
      group.add(new T.Mesh(geo, mat));
      // eau
      if (st.show.eau) {
        const wr = B.offsetPolygon(rings[0].pts, m.revanche * m.fruit).pts;
        const wp = B.dedupe(wr);
        const wpos = []; wp.forEach((p) => wpos.push(X(p), -m.revanche, Z(p)));
        const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wpos, 3));
        const wf = []; tri(wp).forEach((f) => wf.push(f[0], f[1], f[2])); wg.setIndex(wf); wg.computeVertexNormals();
        group.add(new T.Mesh(wg, new T.MeshStandardMaterial({ color: 0x3a9db0, transparent: true, opacity: 0.45, side: T.DoubleSide, roughness: 0.1, depthWrite: false })));
      }
      // sol
      if (st.show.sol) {
        const bb = B.bbox(anchorRing); const pad = Math.max(bb.w, bb.h) * 0.35 + 1.5;
        const sh = new T.Shape([
          new T.Vector2(bb.x0 - pad - c[0], bb.y0 - pad - c[1]), new T.Vector2(bb.x1 + pad - c[0], bb.y0 - pad - c[1]),
          new T.Vector2(bb.x1 + pad - c[0], bb.y1 + pad - c[1]), new T.Vector2(bb.x0 - pad - c[0], bb.y1 + pad - c[1])
        ]);
        sh.holes.push(new T.Path(B.dedupe(anchorRing).map((p) => new T.Vector2(p[0] - c[0], p[1] - c[1]))));
        const sg = new T.ShapeGeometry(sh); sg.rotateX(-Math.PI / 2);
        const ground = new T.Mesh(sg, new T.MeshStandardMaterial({ color: 0x7d9a5c, roughness: 1, side: T.DoubleSide }));
        ground.position.y = 0.002; group.add(ground);
      }
      // contour du bord
      const lp = []; rings[0].pts.forEach((p) => lp.push(new T.Vector3(X(p), 0.01, Z(p))));
      const lg = new T.BufferGeometry().setFromPoints(lp.concat([lp[0]]));
      group.add(new T.Line(lg, new T.LineBasicMaterial({ color: 0xd9783a })));
      const bbx = B.bbox(rings[0].pts);
      if (!st.cadre) { st.r = Math.max(bbx.w, bbx.h) * 1.7 + m.dmax * 3; st.target.set(0, -m.dmax / 2, 0); st.cadre = true; }
      place();
    }
    resize();
    return {
      build, place, resize,
      set(k, v) { st.show[k] = v; },
      vue(nom) {
        if (nom === 'dessus') { st.phi = 0.06; st.theta = -Math.PI / 2; }
        else if (nom === 'coupe') { st.phi = Math.PI / 2 - 0.02; st.theta = -Math.PI / 2; }
        else { st.phi = 0.95; st.theta = -0.75; }
        place();
      },
      recadrer() { st.cadre = false; },
      image() { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); },
      detruire() { ro.disconnect(); renderer.dispose(); container.innerHTML = ''; }
    };
  }
  window.Vue3D = { create };
})();
