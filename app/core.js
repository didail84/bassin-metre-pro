/* Bassin Métré Pro — moteur de calcul (aucune dépendance, utilisable dans l'appli, la page Claude et les tests Node) */
(function (root) {
  'use strict';
  const EPS = 1e-9;
  const r2 = (v) => Math.round(v * 100) / 100;

  /* ---------- Géométrie de base ---------- */
  function signedArea(p) {
    let s = 0;
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      s += a[0] * b[1] - b[0] * a[1];
    }
    return s / 2;
  }
  const area = (p) => (p.length < 3 ? 0 : Math.abs(signedArea(p)));
  function perimeter(p) {
    let s = 0;
    for (let i = 0; i < p.length; i++) s += dist(p[i], p[(i + 1) % p.length]);
    return s;
  }
  function dist(a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1]); }
  function ccw(p) { return signedArea(p) < 0 ? p.slice().reverse() : p.slice(); }
  function centroid(p) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0; i < p.length; i++) {
      const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length];
      const f = x0 * y1 - x1 * y0; a += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f;
    }
    if (Math.abs(a) < EPS) return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
    return [cx / (3 * a), cy / (3 * a)];
  }
  function bbox(p) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of p) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
  }
  function rotate(p, ang, c = [0, 0]) {
    const cs = Math.cos(ang), sn = Math.sin(ang);
    return p.map(([x, y]) => [c[0] + (x - c[0]) * cs - (y - c[1]) * sn, c[1] + (x - c[0]) * sn + (y - c[1]) * cs]);
  }
  function segInter(a, b, c, d) {
    const d1 = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
    if (Math.abs(d1) < EPS) return false;
    const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / d1;
    const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / d1;
    return t > 1e-7 && t < 1 - 1e-7 && u > 1e-7 && u < 1 - 1e-7;
  }
  function isSimple(p) {
    const n = p.length;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (Math.abs(i - j) <= 1 || (i === 0 && j === n - 1)) continue;
      if (segInter(p[i], p[(i + 1) % n], p[j], p[(j + 1) % n])) return false;
    }
    return true;
  }
  function validateContour(p) {
    const errs = [];
    if (!Array.isArray(p) || p.length < 3) errs.push('Il faut au moins 3 points pour former un bassin.');
    else {
      if (area(p) < 0.05) errs.push('Le contour a une surface quasi nulle.');
      if (!isSimple(p)) errs.push('Le contour se croise lui-même : déplacez les points pour qu\'il ne se recoupe pas.');
    }
    return errs;
  }

  /* ---------- Décalage du contour (vrai offset, même largeur partout) ----------
     d > 0 : vers l'intérieur ; d < 0 : vers l'extérieur. Le nombre de sommets est conservé
     (les arêtes qui disparaissent sont fusionnées), ce qui permet de construire la 3D. */
  function offsetOnce(p, d) {
    const n = p.length, out = new Array(n);
    const nrm = [];
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n];
      const L = dist(a, b);
      nrm.push(L < EPS ? null : [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]);
    }
    for (let i = 0; i < n; i++) {
      // arête précédente valide et suivante valide
      let ip = (i - 1 + n) % n, k = 0; while (!nrm[ip] && k++ < n) ip = (ip - 1 + n) % n;
      let inx = i; k = 0; while (!nrm[inx] && k++ < n) inx = (inx + 1) % n;
      const n1 = nrm[ip], n2 = nrm[inx];
      if (!n1 || !n2) { out[i] = p[i].slice(); continue; }
      const bx = n1[0] + n2[0], by = n1[1] + n2[1];
      const dot = n1[0] * n2[0] + n1[1] * n2[1];
      const denom = 1 + dot;
      if (denom < 0.1) { // pointe très aiguë : limite du biseau
        out[i] = [p[i][0] + n2[0] * d, p[i][1] + n2[1] * d];
      } else {
        out[i] = [p[i][0] + bx / denom * d, p[i][1] + by / denom * d];
      }
    }
    return out;
  }
  function offsetPolygon(pts, d) {
    let p = ccw(pts).map((q) => q.slice());
    if (Math.abs(d) < EPS) return { pts: p, ok: true };
    const steps = Math.max(1, Math.ceil(Math.abs(d) / 0.05));
    const s = d / steps;
    let split = false;
    for (let k = 0; k < steps; k++) {
      const q = offsetOnce(p, s);
      // fusion des arêtes retournées ou devenues nulles
      const n = q.length;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ox = p[j][0] - p[i][0], oy = p[j][1] - p[i][1];
        const nx = q[j][0] - q[i][0], ny = q[j][1] - q[i][1];
        if (Math.hypot(ox, oy) < EPS) { q[j] = q[i].slice(); continue; }
        if (ox * nx + oy * ny <= 0) { const m = [(q[i][0] + q[j][0]) / 2, (q[i][1] + q[j][1]) / 2]; q[i] = m; q[j] = m.slice(); }
      }
      p = q;
      if (unloop(p)) split = true;
      if (signedArea(p) <= 0.0005) return { pts: p, ok: false };
    }
    const uniq = dedupe(p);
    return { pts: p, ok: uniq.length >= 3 && signedArea(uniq) > 0.0005 && isSimple(uniq), split };
  }
  function interPoint(a, b, c, d) {
    const d1 = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
    const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / d1;
    return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
  }
  /* Supprime les boucles d'un contour décalé (en place, nombre de sommets conservé).
     Renvoie true si une partie importante a été retirée (fond séparé en deux). */
  function unloop(p) {
    const n = p.length; let big = false;
    for (let guard = 0; guard < 40; guard++) {
      let found = null;
      outer: for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const a = p[i], b = p[(i + 1) % n], c = p[j], d = p[(j + 1) % n];
        if (dist(a, b) < 1e-9 || dist(c, d) < 1e-9) continue;
        if (segInter(a, b, c, d)) { found = [i, j]; break outer; }
      }
      if (!found) break;
      const [i, j] = found;
      const X = interPoint(p[i], p[(i + 1) % n], p[j], p[(j + 1) % n]);
      const loopA = [X]; for (let k = i + 1; k <= j; k++) loopA.push(p[k]);
      const loopB = [X]; for (let k = j + 1; k < n + i + 1; k++) loopB.push(p[k % n]);
      const sa = signedArea(loopA), sb = signedArea(loopB);
      // on garde la boucle orientée correctement et la plus grande
      const keepA = (sa > 0 ? sa : -Infinity) >= (sb > 0 ? sb : -Infinity);
      const dropped = keepA ? Math.abs(sb) : Math.abs(sa);
      if (dropped > 0.05 * Math.max(Math.abs(sa), Math.abs(sb))) big = true;
      if (keepA) { for (let k = j + 1; k < n + i + 1; k++) p[k % n] = X.slice(); }
      else { for (let k = i + 1; k <= j; k++) p[k] = X.slice(); }
    }
    return big;
  }
  function dedupe(p) {
    const out = [];
    for (const q of p) if (!out.length || dist(out[out.length - 1], q) > 1e-6) out.push(q);
    if (out.length > 1 && dist(out[0], out[out.length - 1]) < 1e-6) out.pop();
    return out;
  }

  /* ---------- Formes toutes prêtes ---------- */
  function shape(type, L = 6, l = 4, n = 48) {
    const pts = [];
    switch (type) {
      case 'rectangle': return [[0, 0], [L, 0], [L, l], [0, l]];
      case 'carre': return [[0, 0], [L, 0], [L, L], [0, L]];
      case 'L': return [[0, 0], [L, 0], [L, l * 0.5], [L * 0.5, l * 0.5], [L * 0.5, l], [0, l]];
      case 'ovale': case 'cercle': {
        const b = type === 'cercle' ? L / 2 : l / 2, a = L / 2;
        for (let i = 0; i < n; i++) { const t = (2 * Math.PI * i) / n; pts.push([a + a * Math.cos(t), b + b * Math.sin(t)]); }
        return pts.map(rnd);
      }
      case 'haricot': {
        for (let i = 0; i < n; i++) {
          const t = (2 * Math.PI * i) / n;
          // haricot : ellipse dont le haut est creusé au centre
          const dent = Math.sin(t) > 0 ? 0.6 * Math.sin(t) * Math.exp(-Math.pow(Math.cos(t) / 0.45, 2)) : 0;
          pts.push([L / 2 + (L / 2) * Math.cos(t), l / 2 + (l / 2) * (Math.sin(t) - dent)]);
        }
        return pts.map(rnd);
      }
      case 'rein': {
        for (let i = 0; i < n; i++) {
          const t = (2 * Math.PI * i) / n;
          const rr = 1 + 0.18 * Math.cos(2 * t) - 0.12 * Math.cos(3 * t);
          pts.push([L / 2 + (L / 2) * rr * Math.cos(t) / 1.2, l / 2 + (l / 2) * rr * Math.sin(t) / 1.2]);
        }
        return pts.map(rnd);
      }
      case 'libre': {
        for (let i = 0; i < 10; i++) {
          const t = (2 * Math.PI * i) / 10;
          const rr = 1 + 0.15 * Math.sin(3 * t + 1) + 0.08 * Math.cos(5 * t);
          pts.push([L / 2 + (L / 2) * rr * Math.cos(t) / 1.2, l / 2 + (l / 2) * rr * Math.sin(t) / 1.2]);
        }
        return pts.map(rnd);
      }
    }
    return [[0, 0], [L, 0], [L, l], [0, l]];
  }
  function rnd(q) { return [Math.round(q[0] * 1000) / 1000, Math.round(q[1] * 1000) / 1000]; }

  /* ---------- Profil : anneaux successifs (berge, paliers, fond) ---------- */
  function profileRings(project) {
    const pr = project.profil;
    const fruit = Math.max(0, +pr.fruit || 0);
    const dmax = Math.max(0.05, +pr.profondeurMax || 1);
    const paliers = (pr.paliers || []).filter((x) => x.profondeur > 0 && x.profondeur < dmax && x.largeur > 0)
      .slice().sort((a, b) => a.profondeur - b.profondeur);
    const rings = [];
    const errors = [], warns = [];
    let cur = ccw(project.contour), z = 0, off = 0;
    rings.push({ pts: cur, z: 0, off: 0, kind: 'bord', label: 'Bord' });
    const steps = [];
    for (const p of paliers) steps.push({ z: p.profondeur, shelf: p.largeur, nom: p.nom || 'Palier' });
    steps.push({ z: dmax, shelf: 0, nom: 'Fond' });
    for (const st of steps) {
      const dz = st.z - z, run = dz * fruit;
      const r = offsetPolygon(cur, run);
      if (!r.ok) { errors.push(`La berge jusqu'à ${st.nom.toLowerCase()} (${st.z.toFixed(2)} m) referme le bassin : réduisez la pente, la largeur des paliers ou la profondeur.`); return { rings, errors, ok: false }; }
      if (r.split) warns.push(`À ${st.z.toFixed(2)} m, le fond se sépare en deux cuvettes : seule la plus grande est comptée.`);
      cur = r.pts; z = st.z; off += run;
      rings.push({ pts: cur, z, off, kind: st.shelf ? 'palier-bord' : 'fond', label: st.nom, run, dz });
      if (st.shelf) {
        const r2_ = offsetPolygon(cur, st.shelf);
        if (!r2_.ok) { errors.push(`Le palier « ${st.nom} » (${st.shelf.toFixed(2)} m) est trop large pour ce bassin.`); return { rings, errors, ok: false }; }
        cur = r2_.pts; off += st.shelf;
        rings.push({ pts: cur, z, off, kind: 'palier', label: st.nom, run: st.shelf, dz: 0 });
      }
    }
    return { rings, errors, ok: true, fruit, dmax, warns };
  }

  /* Surface en plan à la profondeur z (dans la zone de berge) */
  function areaAtDepth(rings, fruit, z) {
    for (let k = 0; k < rings.length - 1; k++) {
      const a = rings[k], b = rings[k + 1];
      if (b.dz > 0 && z >= a.z - EPS && z <= b.z + EPS) {
        const r = offsetPolygon(a.pts, (z - a.z) * fruit);
        return area(r.pts);
      }
    }
    return area(rings[rings.length - 1].pts);
  }
  function volumeBelow(rings, fruit, z0) {
    let V = 0;
    for (let k = 0; k < rings.length - 1; k++) {
      const a = rings[k], b = rings[k + 1];
      if (!(b.dz > 0)) continue;
      const za = Math.max(a.z, z0), zb = b.z;
      if (zb <= za + EPS) continue;
      const zm = (za + zb) / 2;
      const A = (z) => area(offsetPolygon(a.pts, (z - a.z) * fruit).pts);
      V += (zb - za) / 6 * (A(za) + 4 * A(zm) + A(zb));
    }
    return V;
  }

  /* ---------- Métré complet ---------- */
  function metre(project) {
    const errs = validateContour(project.contour);
    if (errs.length) return { ok: false, errors: errs };
    const prof = profileRings(project);
    if (!prof.ok) return { ok: false, errors: prof.errors, rings: prof.rings };
    const { rings, fruit, dmax } = prof;
    const b = project.bache;
    const top = area(rings[0].pts), per = perimeter(rings[0].pts);
    let talus = 0, paliers = 0, extra = 0, runTot = 0;
    const zones = [];
    for (let k = 0; k < rings.length - 1; k++) {
      const a = rings[k], c = rings[k + 1];
      const Ah = Math.max(0, area(a.pts) - area(c.pts));
      if (c.dz > 0) {
        const run = c.run;
        const slant = run > 1e-6 ? Math.hypot(run, c.dz) : c.dz;
        const S = run > 1e-6 ? Ah * slant / run : c.dz * (perimeter(a.pts) + perimeter(c.pts)) / 2;
        talus += S; extra += slant - run; runTot += run;
        zones.push({ type: 'Berge', de: a.z, a: c.z, plan: Ah, surface: S, pente: run > 1e-6 ? Math.atan(c.dz / run) * 180 / Math.PI : 90 });
      } else {
        paliers += Ah; runTot += c.run;
        zones.push({ type: 'Palier « ' + c.label + ' »', de: c.z, a: c.z, plan: Ah, surface: Ah, pente: 0 });
      }
    }
    const fond = area(rings[rings.length - 1].pts);
    zones.push({ type: 'Fond', de: dmax, a: dmax, plan: fond, surface: fond, pente: 0 });
    const ancrage = per * (+b.ancrage || 0);
    const mouillee = fond + talus + paliers;
    const plis = mouillee * (+b.plisPct || 0) / 100;
    const developpee = mouillee + ancrage + plis;
    const aPrevoir = developpee * (1 + (+b.margePct || 0) / 100);
    const revanche = Math.min(Math.max(0, +project.profil.revanche || 0), dmax);
    const vol = volumeBelow(rings, fruit, 0);
    const volEau = volumeBelow(rings, fruit, revanche);
    const surfEau = areaAtDepth(rings, fruit, revanche);
    // Rectangle englobant minimal
    const mr = minRect(rings[0].pts);
    const ext = b.methode === 'developpee' ? extra : dmax; // débord de chaque côté
    const e = ext + (+b.ancrage || 0);
    const Lb = (mr.L + 2 * e) * (1 + (+b.plisPct || 0) / 100);
    const Wb = (mr.W + 2 * e) * (1 + (+b.plisPct || 0) / 100);
    const warnings = (prof.warns || []).slice();
    const pente = fruit > 0 ? Math.atan(1 / fruit) * 180 / Math.PI : 90;
    if (pente > 63.5) warnings.push('Berges très raides (plus de 63°) : la terre risque de s\'ébouler et la bâche glisse. Prévoir un fruit d\'au moins 0,5.');
    if (paliers === 0) warnings.push('Aucun palier : sans banquette, les plantes de berge seront difficiles à installer.');
    if (dmax < 0.6) warnings.push('Profondeur faible (moins de 0,60 m) : l\'eau chauffera vite en été (algues).');
    if (dmax > 2.5) warnings.push('Profondeur importante (plus de 2,50 m) : prévoir une sécurité et vérifier la stabilité des parois.');
    return {
      ok: true, errors: [], warnings, rings, fruit, dmax, pente,
      surfacePlan: top, perimetre: per, fond, talus, paliers, ancrage, plis, mouillee, developpee, aPrevoir,
      volume: vol, volumeEau: volEau, surfaceEau: surfEau, revanche, zones,
      debordCote: e, extraDeveloppe: extra, minRect: mr, bacheUnique: { L: Lb, W: Wb, surface: Lb * Wb },
      formuleMetier: { L: mr.L + 2 * dmax + 2 * (+b.ancrage || 0), W: mr.W + 2 * dmax + 2 * (+b.ancrage || 0) }
    };
  }

  function minRect(p) {
    let best = null;
    const c = centroid(p);
    for (let deg = 0; deg < 180; deg += 1) {
      const q = rotate(p, -deg * Math.PI / 180, c);
      const bb = bbox(q);
      const A = bb.w * bb.h;
      if (!best || A < best.A - 1e-9) best = { A, deg, L: Math.max(bb.w, bb.h), W: Math.min(bb.w, bb.h), longX: bb.w >= bb.h };
    }
    // angle de l'axe long
    best.angleLong = best.longX ? best.deg : (best.deg + 90) % 180;
    return best;
  }

  /* ---------- Calepinage des lés ---------- */
  function chordX(p, y0, y1) {
    let xmin = Infinity, xmax = -Infinity;
    const n = p.length;
    for (let i = 0; i < n; i++) {
      let a = p[i], b = p[(i + 1) % n];
      if (a[1] > b[1]) { const t = a; a = b; b = t; }
      if (b[1] < y0 || a[1] > y1) continue;
      const pts = [];
      if (a[1] >= y0 && a[1] <= y1) pts.push(a[0]);
      if (b[1] >= y0 && b[1] <= y1) pts.push(b[0]);
      const dy = b[1] - a[1];
      if (dy > EPS) {
        for (const yy of [y0, y1]) if (yy > a[1] && yy < b[1]) pts.push(a[0] + (b[0] - a[0]) * (yy - a[1]) / dy);
      }
      for (const x of pts) { if (x < xmin) xmin = x; if (x > xmax) xmax = x; }
    }
    return xmin === Infinity ? null : { x0: xmin, x1: xmax };
  }

  function calepinerAngle(footprint, angleDeg, roll, opt) {
    const c = centroid(footprint);
    const q = rotate(footprint, -angleDeg * Math.PI / 180, c);
    const bb = bbox(q);
    const W = roll.largeur, ov = Math.min(opt.recouvrement, W * 0.5);
    const step = W - ov;
    const n = Math.max(1, Math.ceil((bb.h - ov) / step - 1e-9));
    const trim = opt.coupe || 0;
    const les = [];
    // centrage des lés sur la largeur
    const totalW = n * step + ov;
    const start = bb.y0 - (totalW - bb.h) / 2;
    for (let i = 0; i < n; i++) {
      const y0 = start + i * step, y1 = y0 + W;
      const ch = chordX(q, Math.max(y0, bb.y0), Math.min(y1, bb.y1));
      const x0 = ch ? ch.x0 : bb.x0, x1 = ch ? ch.x1 : bb.x1;
      const len = Math.ceil(((x1 - x0) + 2 * trim) * 100) / 100;
      les.push({ i: i + 1, y0, y1, x0: x0 - trim, x1: x1 + trim, longueur: len });
    }
    // jonctions longitudinales
    let jonction = 0;
    for (let i = 0; i < les.length - 1; i++) {
      const a = les[i], b = les[i + 1];
      jonction += Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0));
    }
    // découpe dans les rouleaux
    let transversales = 0, rouleaux = [], achatML = 0;
    const pieces = [];
    for (const l of les) {
      if (!opt.venteCoupe && roll.longueur > 0 && l.longueur > roll.longueur) {
        // lé plus long qu'un rouleau : raccord transversal
        let rest = l.longueur; const k = Math.ceil(l.longueur / (roll.longueur - ov));
        transversales += (k - 1);
        for (let j = 0; j < k; j++) { const len = Math.min(roll.longueur, rest + (j < k - 1 ? ov : 0)); pieces.push({ lé: l.i, longueur: len }); rest -= (len - ov); }
      } else pieces.push({ lé: l.i, longueur: l.longueur });
    }
    if (opt.venteCoupe) {
      achatML = pieces.reduce((s, p) => s + Math.ceil(p.longueur * 10) / 10, 0);
    } else {
      const sorted = pieces.slice().sort((a, b) => b.longueur - a.longueur);
      for (const p of sorted) {
        let r = rouleaux.find((r) => r.reste + 1e-9 >= p.longueur);
        if (!r) { r = { n: rouleaux.length + 1, reste: roll.longueur, coupes: [] }; rouleaux.push(r); }
        r.reste -= p.longueur; r.coupes.push(p);
      }
      achatML = rouleaux.length * roll.longueur;
    }
    const surfAchat = achatML * W;
    const chutes = opt.venteCoupe ? [] : rouleaux.filter((r) => r.reste >= (opt.chuteMin || 1)).map((r) => ({ rouleau: r.n, longueur: r2(r.reste), surface: r2(r.reste * W) }));
    const footArea = area(footprint);
    return {
      angle: angleDeg, n, les, pieces, rouleaux, nbRouleaux: rouleaux.length, achatML, surfaceAchat: surfAchat,
      jonction: jonction + transversales * W, transversales, chutes, rendement: surfAchat > 0 ? footArea / surfAchat : 0,
      frame: { c, bb }
    };
  }

  function calepinage(project, m, roll, opts = {}) {
    if (!m || !m.ok) return null;
    const e = m.debordCote * (1 + (+project.bache.plisPct || 0) / 200);
    const fp = offsetPolygon(m.rings[0].pts, -e).pts;
    const footprint = dedupe(fp);
    const opt = {
      recouvrement: +opts.recouvrement || 0, coupe: +opts.coupe || 0, venteCoupe: !!opts.venteCoupe, chuteMin: +opts.chuteMin || 1
    };
    let res;
    if (opts.orientation === 'auto' || opts.orientation == null || opts.orientation === '') {
      let best = null;
      const base = m.minRect.angleLong;
      const cand = new Set();
      for (let a = 0; a < 180; a += 5) cand.add(a);
      cand.add(Math.round(base) % 180); cand.add(Math.round(base + 90) % 180);
      for (const a of cand) {
        const r = calepinerAngle(footprint, a, roll, opt);
        if (!best || r.surfaceAchat < best.surfaceAchat - 0.01 || (Math.abs(r.surfaceAchat - best.surfaceAchat) <= 0.01 && r.jonction < best.jonction)) best = r;
      }
      res = best;
    } else res = calepinerAngle(footprint, (+opts.orientation || 0) % 180, roll, opt);
    res.footprint = footprint; res.footprintArea = area(footprint); res.roll = roll;
    res.pieceUnique = roll.largeur + 1e-9 >= res.frame.bb.h;
    return res;
  }

  /* Meilleure largeur dans une gamme de produits (même matériau) */
  function meilleurProduit(project, m, produits, opts) {
    let best = null;
    for (const p of produits) {
      const roll = { largeur: +p.largeur, longueur: +p.longueur || 0 };
      if (!(roll.largeur > 0)) continue;
      const c = calepinage(project, m, roll, opts);
      const cout = c.surfaceAchat * (+p.prix || 0) + c.jonction * (+opts.prixJonction || 0);
      const score = (+p.prix || 0) > 0 ? cout : c.surfaceAchat;
      if (!best || score < best.score - 0.01) best = { produit: p, cal: c, score, cout };
    }
    return best;
  }

  /* ---------- Terrassement ---------- */
  function terrassement(project, m) {
    const t = project.terrassement;
    const horiz = m.fond + m.paliers;
    const trou = m.volume;
    const sable = horiz * (+t.sable || 0);
    const tranchee = m.perimetre * (+t.trancheeLargeur || 0) * (+t.trancheeProfondeur || 0);
    const enPlace = trou + sable + tranchee;
    const foisonne = enPlace * (1 + (+t.foisonnement || 0) / 100);
    const remblaiTranchee = tranchee; // remis en place sur l'ancrage
    const aEvacuer = Math.max(0, foisonne - remblaiTranchee * (1 + (+t.foisonnement || 0) / 100) * (t.reutiliser ? 1 : 0) - (+t.regalageSurPlace || 0));
    const rotations = (+t.camion || 0) > 0 ? Math.ceil(aEvacuer / t.camion) : 0;
    const heuresPelle = (+t.rendementPelle || 0) > 0 ? enPlace / t.rendementPelle : 0;
    return {
      trou, sable, sableT: sable * 1.5, tranchee, enPlace, foisonne, aEvacuer, rotations, heuresPelle,
      joursPelle: heuresPelle / 7
    };
  }

  /* ---------- Équipement (règles indicatives) ---------- */
  const USAGES = {
    naturel: { nom: 'Bassin naturel (plantes, sans poissons)', renouv: 3, uvWm3: 0, filtreFact: 0.7 },
    ornement: { nom: 'Bassin d\'ornement (quelques poissons rouges)', renouv: 2, uvWm3: 2, filtreFact: 1 },
    poissons: { nom: 'Bassin à poissons (forte population)', renouv: 1.5, uvWm3: 3, filtreFact: 1.5 },
    koi: { nom: 'Bassin à koïs', renouv: 1, uvWm3: 4, filtreFact: 2 },
    baignade: { nom: 'Baignade naturelle', renouv: 4, uvWm3: 0, filtreFact: 1 }
  };
  function debitReel(pompe, hmt) {
    const q = +pompe.debit || 0, h = +pompe.hmax || 0;
    if (h <= 0) return q;
    return Math.max(0, q * (1 - hmt / h));
  }
  function equipement(project, m, catalogue) {
    const eq = project.equipement;
    const u = USAGES[eq.usage] || USAGES.ornement;
    const V = m.volumeEau;
    const renouv = +eq.renouvellement || u.renouv;
    const debitRequis = V / renouv;
    const hmt = +eq.hmt || 0;
    const pompes = catalogue.filter((p) => p.cat === 'pompe' && (!eq.solaire || p.solaire || true));
    const candidates = pompes.filter((p) => (eq.solaire ? !!p.solaire : !p.solaire));
    const pool = candidates.length ? candidates : pompes;
    const pompe = pool.map((p) => ({ p, q: debitReel(p, hmt) })).filter((x) => x.q >= debitRequis).sort((a, b) => (a.p.watts || 0) - (b.p.watts || 0) || a.q - b.q)[0] || null;
    const capaFiltre = V * u.filtreFact;
    const filtre = catalogue.filter((p) => p.cat === 'filtre' && (+p.capacite || 0) >= capaFiltre && (!pompe || !(+p.debitMax) || +p.debitMax >= (pompe ? pompe.q : 0))).sort((a, b) => a.capacite - b.capacite)[0] || null;
    const uvW = eq.uv === false ? 0 : V * (u.uvWm3 || 0);
    const uv = uvW > 0 ? catalogue.filter((p) => p.cat === 'uv' && (+p.watts || 0) >= uvW).sort((a, b) => a.watts - b.watts)[0] || null : null;
    const nbSkimmer = eq.skimmer === false ? 0 : Math.max(1, Math.ceil(m.surfaceEau / 40));
    const traversees = nbSkimmer + 1 + (eq.vidange ? 1 : 0);
    const panneauW = eq.solaire && pompe ? Math.ceil((pompe.p.watts || 0) * 1.5 / 10) * 10 : 0;
    // plantes
    const d = eq.densites || {};
    const surfPaliers = m.paliers;
    const plantesPalier = Math.ceil(surfPaliers * (+d.palier || 0));
    const profondOk = m.dmax >= 0.5;
    const nenuphars = profondOk ? Math.ceil(m.fond / Math.max(0.5, +d.nenupharM2 || 3)) : 0;
    const oxygenantes = Math.ceil(m.surfaceEau * (+d.oxygenantes || 0));
    const berge = Math.ceil(m.perimetre * (+d.bergeMl || 0));
    // minéraux
    const surfGalets = m.paliers + m.talus * (+eq.couvrirBergesPct || 0) / 100 + (eq.couvrirFond ? m.fond : 0);
    const galetsT = surfGalets * (+eq.galetsEpaisseur || 0) * 1.6;
    return {
      usage: u, renouv, debitRequis, hmt, pompe, filtre, capaFiltre, uvW, uv, nbSkimmer, traversees, panneauW,
      plantesPalier, nenuphars, oxygenantes, berge, surfGalets, galetsT
    };
  }

  /* ---------- Chiffrage / devis ---------- */
  function findCat(catalogue, id) { return catalogue.find((p) => p.id === id) || null; }
  function lignesAuto(project, m, cal, geo, terr, eq, catalogue) {
    const L = [];
    const add = (cat, designation, qte, unite, pu, ref) => { if (qte > 0.0001) L.push({ id: 'a_' + (ref || L.length), auto: true, cat, designation, qte: Math.round(qte * 100) / 100, unite, pu: +pu || 0, ref: ref || '' }); };
    const prix = (id) => (findCat(catalogue, id) || {}).prix || 0;
    add('Terrassement', 'Terrassement en déblai (volume en place)', terr.enPlace, 'm³', prix('mo-terrassement'), 'mo-terrassement');
    add('Terrassement', `Évacuation des déblais (${terr.rotations} rotation${terr.rotations > 1 ? 's' : ''})`, terr.rotations, 'u', prix('mo-evacuation'), 'mo-evacuation');
    add('Terrassement', 'Sable de fond / paliers', terr.sableT, 't', prix('sable'), 'sable');
    if (geo) add('Étanchéité', `Géotextile de protection ${geo.produit.nom}`, geo.cal.surfaceAchat * (project.bache.geotextileDessus ? 2 : 1), 'm²', geo.produit.prix, geo.produit.id);
    if (cal) {
      add('Étanchéité', `Bâche ${cal.produit.nom} — ${cal.cal.n} lé${cal.cal.n > 1 ? 's' : ''} de ${cal.produit.largeur} m`, cal.cal.surfaceAchat, 'm²', cal.produit.prix, cal.produit.id);
      if (cal.cal.jonction > 0) {
        const jid = cal.produit.materiau === 'EPDM' ? 'jonction-epdm' : cal.produit.materiau === 'PVC' ? 'soudure-pvc' : 'soudure-pehd';
        const j = findCat(catalogue, jid);
        add('Étanchéité', j ? j.nom : 'Jonction des lés', cal.cal.jonction, 'ml', j ? j.prix : 0, jid);
      }
      const mo = findCat(catalogue, 'mo-pose-bache');
      if (mo) add('Main-d\'œuvre', 'Pose de la bâche et du géotextile', m.developpee / Math.max(1, +mo.rendement || 15), 'h', mo.prix, 'mo-pose-bache');
    }
    if (eq.pompe) add('Équipement', eq.pompe.p.nom, 1, 'u', eq.pompe.p.prix, eq.pompe.p.id);
    if (eq.filtre) add('Équipement', eq.filtre.nom, 1, 'u', eq.filtre.prix, eq.filtre.id);
    if (eq.uv) add('Équipement', eq.uv.nom, 1, 'u', eq.uv.prix, eq.uv.id);
    add('Équipement', 'Skimmer', eq.nbSkimmer, 'u', prix('skimmer'), 'skimmer');
    add('Équipement', 'Traversée de paroi', eq.traversees, 'u', prix('traversee'), 'traversee');
    if (eq.panneauW) add('Équipement', `Panneau solaire ${eq.panneauW} W`, eq.panneauW, 'W', prix('panneau-solaire-w'), 'panneau-solaire-w');
    add('Plantes', 'Plantes de palier (godet 9 cm)', eq.plantesPalier, 'u', prix('plante-palier'), 'plante-palier');
    add('Plantes', 'Nénuphars', eq.nenuphars, 'u', prix('nenuphar'), 'nenuphar');
    add('Plantes', 'Plantes oxygénantes (botte)', eq.oxygenantes, 'u', prix('oxygenante'), 'oxygenante');
    add('Plantes', 'Plantes de berge', eq.berge, 'u', prix('plante-berge'), 'plante-berge');
    add('Finitions', 'Galets roulés de couverture', eq.galetsT, 't', prix('galets'), 'galets');
    const moe = findCat(catalogue, 'mo-equipement');
    if (moe && (eq.pompe || eq.filtre)) add('Main-d\'œuvre', 'Installation filtration et raccordements', +moe.rendement || 4, 'h', moe.prix, 'mo-equipement');
    const mop = findCat(catalogue, 'mo-plantation');
    const nbPl = eq.plantesPalier + eq.nenuphars + eq.oxygenantes + eq.berge;
    if (mop && nbPl) add('Main-d\'œuvre', 'Plantation', nbPl / Math.max(1, +mop.rendement || 20), 'h', mop.prix, 'mo-plantation');
    return L;
  }
  function totaux(devis) {
    const coef = 1 + (+devis.margePct || 0) / 100;
    let ht = 0;
    const lignes = (devis.lignes || []).map((l) => {
      const puv = (+l.pu || 0) * (l.sansMarge ? 1 : coef);
      const tot = puv * (+l.qte || 0);
      ht += tot;
      return Object.assign({}, l, { puVente: puv, total: tot });
    });
    const remise = ht * (+devis.remisePct || 0) / 100;
    const htNet = ht - remise;
    const tva = htNet * (+devis.tvaPct || 0) / 100;
    const achat = (devis.lignes || []).reduce((s, l) => s + (+l.pu || 0) * (+l.qte || 0), 0);
    return { lignes, ht, remise, htNet, tva, ttc: htNet + tva, achat, margeEur: htNet - achat };
  }

  /* ---------- Tout calculer ---------- */
  function calculerTout(project, catalogue) {
    const m = metre(project);
    if (!m.ok) return { m };
    const c = project.calepinage;
    const mat = project.bache.materiau;
    const opts = { orientation: c.orientation, recouvrement: c.recouvrement, coupe: c.coupe, venteCoupe: c.venteCoupe, chuteMin: c.chuteMin };
    let cal = null;
    const produits = catalogue.filter((p) => p.cat === 'bache' && p.materiau === mat);
    if (c.produitId && c.produitId !== 'auto') {
      const p = catalogue.find((x) => x.id === c.produitId);
      if (p) cal = { produit: p, cal: calepinage(project, m, { largeur: +p.largeur, longueur: +p.longueur || 0 }, opts) };
    }
    if (!cal && produits.length) {
      const pj = catalogue.find((x) => x.id === (mat === 'EPDM' ? 'jonction-epdm' : mat === 'PVC' ? 'soudure-pvc' : 'soudure-pehd'));
      cal = meilleurProduit(project, m, produits, Object.assign({ prixJonction: pj ? pj.prix : 0 }, opts));
    }
    let geo = null;
    const geos = catalogue.filter((p) => p.cat === 'geotextile');
    if (geos.length && project.bache.geotextile !== false) geo = meilleurProduit(project, m, geos, Object.assign({}, opts, { recouvrement: +project.bache.geotextileRecouvrement || 0.2, venteCoupe: false, orientation: 'auto' }));
    const terr = terrassement(project, m);
    const eq = equipement(project, m, catalogue);
    const auto = lignesAuto(project, m, cal, geo, terr, eq, catalogue);
    return { m, cal, geo, terr, eq, auto };
  }

  /* ---------- Projet par défaut ---------- */
  function nouveauProjet(nom) {
    return {
      id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      nom: nom || 'Nouveau bassin', client: '', lieu: '', date: new Date().toISOString().slice(0, 10), notes: '', statut: 'Étude',
      photos: [], fondPlan: null,
      contour: shape('haricot', 8, 5),
      profil: { fruit: 0.6, profondeurMax: 1.2, revanche: 0.05, paliers: [{ nom: 'Palier plantes', profondeur: 0.25, largeur: 0.35 }, { nom: 'Palier nénuphars', profondeur: 0.6, largeur: 0.3 }] },
      bache: { materiau: 'EPDM', ancrage: 0.5, plisPct: 5, margePct: 5, methode: 'metier', geotextile: true, geotextileDessus: false, geotextileRecouvrement: 0.2 },
      calepinage: { produitId: 'auto', orientation: 'auto', recouvrement: 0.1, coupe: 0.1, venteCoupe: true, chuteMin: 1 },
      terrassement: { foisonnement: 25, camion: 8, sable: 0.05, trancheeLargeur: 0.3, trancheeProfondeur: 0.3, reutiliser: true, regalageSurPlace: 0, rendementPelle: 6 },
      equipement: { usage: 'ornement', renouvellement: 0, hmt: 1.5, skimmer: true, uv: true, vidange: false, solaire: false, couvrirBergesPct: 30, couvrirFond: false, galetsEpaisseur: 0.05, densites: { palier: 5, nenupharM2: 3, oxygenantes: 0.3, bergeMl: 1 } },
      devis: { numero: '', objet: 'Création d\'un bassin d\'agrément', margePct: 30, remisePct: 0, tvaPct: 20, lignes: [], manuelles: [], validite: 30, conditions: 'Acompte de 30 % à la commande, solde à la réception des travaux.' },
      modifie: new Date().toISOString()
    };
  }

  function catalogueDefaut() {
    const L = [];
    const ep = (id, nom, larg, long, prix) => L.push({ id, cat: 'bache', materiau: 'EPDM', nom, largeur: larg, longueur: long, epaisseur: 1.0, unite: 'm²', prix, fournisseur: 'À renseigner', recouvrementConseille: 0.075 });
    [3.05, 4.57, 6.10, 7.62, 9.15, 12.20, 15.25].forEach((w) => ep('epdm-' + w, `EPDM 1,0 mm largeur ${String(w).replace('.', ',')} m`, w, 30.5, 9.9));
    [2, 4, 6, 8, 10].forEach((w) => L.push({ id: 'pvc-' + w, cat: 'bache', materiau: 'PVC', nom: `PVC 1,0 mm largeur ${w} m`, largeur: w, longueur: 25, epaisseur: 1.0, unite: 'm²', prix: 6.5, fournisseur: 'À renseigner', recouvrementConseille: 0.05 }));
    [5, 7].forEach((w) => L.push({ id: 'pehd-' + w, cat: 'bache', materiau: 'PEHD', nom: `PEHD 1,0 mm largeur ${w} m`, largeur: w, longueur: 100, epaisseur: 1.0, unite: 'm²', prix: 5.2, fournisseur: 'À renseigner', recouvrementConseille: 0.1 }));
    [2, 4, 5.25].forEach((w) => L.push({ id: 'geo-' + w, cat: 'geotextile', nom: `Géotextile 300 g/m² largeur ${String(w).replace('.', ',')} m`, largeur: w, longueur: 50, unite: 'm²', prix: 1.4, fournisseur: 'À renseigner' }));
    L.push({ id: 'jonction-epdm', cat: 'accessoire', nom: 'Bande de jonction EPDM 7,5 cm + primaire', unite: 'ml', prix: 7.5, fournisseur: 'À renseigner' });
    L.push({ id: 'soudure-pvc', cat: 'accessoire', nom: 'Soudure PVC (colle / soudure à chaud)', unite: 'ml', prix: 3, fournisseur: 'À renseigner' });
    L.push({ id: 'soudure-pehd', cat: 'accessoire', nom: 'Soudure PEHD double à chaud', unite: 'ml', prix: 5, fournisseur: 'À renseigner' });
    const pompe = (id, nom, debit, hmax, watts, prix, solaire) => L.push({ id, cat: 'pompe', nom, debit, hmax, watts, prix, solaire: !!solaire, unite: 'u', fournisseur: 'À renseigner' });
    pompe('pompe-3500', 'Pompe de bassin 3 500 L/h', 3.5, 2.5, 30, 95);
    pompe('pompe-6000', 'Pompe de bassin 6 000 L/h', 6, 3.2, 50, 140);
    pompe('pompe-10000', 'Pompe de bassin 10 000 L/h', 10, 4, 80, 210);
    pompe('pompe-16000', 'Pompe de bassin 16 000 L/h', 16, 4.5, 140, 320);
    pompe('pompe-25000', 'Pompe de bassin 25 000 L/h', 25, 5, 230, 480);
    pompe('pompe-sol-1500', 'Pompe solaire 1 500 L/h (12 V)', 1.5, 1.8, 20, 160, true);
    pompe('pompe-sol-3000', 'Pompe solaire 3 000 L/h (24 V)', 3, 2.5, 40, 290, true);
    pompe('pompe-sol-6000', 'Pompe solaire 6 000 L/h (24 V)', 6, 3, 75, 520, true);
    const filtre = (id, nom, capacite, debitMax, prix) => L.push({ id, cat: 'filtre', nom, capacite, debitMax, prix, unite: 'u', fournisseur: 'À renseigner' });
    filtre('filtre-6', 'Filtre pression jusqu\'à 6 m³', 6, 4, 150);
    filtre('filtre-12', 'Filtre pression jusqu\'à 12 m³', 12, 7, 260);
    filtre('filtre-25', 'Filtre gravitaire jusqu\'à 25 m³', 25, 12, 480);
    filtre('filtre-50', 'Filtre gravitaire multichambre 50 m³', 50, 20, 950);
    filtre('filtre-100', 'Filtre à tambour 100 m³', 100, 35, 2400);
    [9, 18, 36, 55, 75].forEach((w, i) => L.push({ id: 'uv-' + w, cat: 'uv', nom: `Stérilisateur UV-C ${w} W`, watts: w, prix: [60, 95, 160, 240, 320][i], unite: 'u', fournisseur: 'À renseigner' }));
    L.push({ id: 'skimmer', cat: 'accessoire', nom: 'Skimmer de bassin', unite: 'u', prix: 85, fournisseur: 'À renseigner' });
    L.push({ id: 'traversee', cat: 'accessoire', nom: 'Traversée de paroi', unite: 'u', prix: 28, fournisseur: 'À renseigner' });
    L.push({ id: 'panneau-solaire-w', cat: 'accessoire', nom: 'Panneau solaire (prix au watt)', unite: 'W', prix: 1.1, fournisseur: 'À renseigner' });
    L.push({ id: 'plante-palier', cat: 'plante', nom: 'Plante de palier (godet 9 cm)', unite: 'u', prix: 4.5, fournisseur: 'À renseigner' });
    L.push({ id: 'nenuphar', cat: 'plante', nom: 'Nénuphar rustique', unite: 'u', prix: 18, fournisseur: 'À renseigner' });
    L.push({ id: 'oxygenante', cat: 'plante', nom: 'Plantes oxygénantes (botte)', unite: 'u', prix: 3.5, fournisseur: 'À renseigner' });
    L.push({ id: 'plante-berge', cat: 'plante', nom: 'Plante de berge (godet 1 L)', unite: 'u', prix: 6, fournisseur: 'À renseigner' });
    L.push({ id: 'sable', cat: 'materiau', nom: 'Sable 0/4', unite: 't', prix: 32, fournisseur: 'À renseigner' });
    L.push({ id: 'galets', cat: 'materiau', nom: 'Galets roulés 20/40', unite: 't', prix: 85, fournisseur: 'À renseigner' });
    L.push({ id: 'mo-terrassement', cat: 'main-oeuvre', nom: 'Terrassement mini-pelle + chauffeur', unite: 'm³', prix: 18, fournisseur: 'Interne' });
    L.push({ id: 'mo-evacuation', cat: 'main-oeuvre', nom: 'Rotation camion d\'évacuation', unite: 'u', prix: 120, fournisseur: 'Interne' });
    L.push({ id: 'mo-pose-bache', cat: 'main-oeuvre', nom: 'Pose bâche (taux horaire)', unite: 'h', prix: 42, rendement: 15, fournisseur: 'Interne' });
    L.push({ id: 'mo-equipement', cat: 'main-oeuvre', nom: 'Installation filtration (taux horaire)', unite: 'h', prix: 42, rendement: 4, fournisseur: 'Interne' });
    L.push({ id: 'mo-plantation', cat: 'main-oeuvre', nom: 'Plantation (taux horaire)', unite: 'h', prix: 38, rendement: 25, fournisseur: 'Interne' });
    return L;
  }

  /* Remet à niveau un projet ancien (prototype 0.2) ou incomplet */
  function normaliserProjet(p) {
    const d = nouveauProjet();
    if (p && p.depth_m != null && !p.profil) { // format Bassin Métré Pro 0.2 (Python)
      const fruit = p.depth_m > 0 ? Math.max(0, (p.bottom_inset_m || 0) / p.depth_m) : 0.6;
      return Object.assign(d, {
        nom: p.name || d.nom, contour: p.contour || d.contour,
        profil: { fruit: Math.round(fruit * 100) / 100, profondeurMax: p.depth_m, revanche: 0.05, paliers: [] },
        bache: Object.assign(d.bache, { ancrage: p.anchorage_extra_m != null ? p.anchorage_extra_m : 0.5, margePct: p.margin_percent != null ? p.margin_percent : 5, plisPct: 0 }),
        calepinage: Object.assign(d.calepinage, { recouvrement: p.overlap_m != null ? p.overlap_m : 0.1, orientation: p.orientation === 'Y' ? 90 : 0, coupe: p.end_trim_m || 0.1 })
      });
    }
    const out = Object.assign({}, d, p || {});
    for (const k of ['profil', 'bache', 'calepinage', 'terrassement', 'equipement', 'devis']) out[k] = Object.assign({}, d[k], (p || {})[k] || {});
    out.equipement.densites = Object.assign({}, d.equipement.densites, ((p || {}).equipement || {}).densites || {});
    if (!Array.isArray(out.photos)) out.photos = [];
    if (!Array.isArray(out.devis.manuelles)) out.devis.manuelles = [];
    return out;
  }

  const api = {
    VERSION: '1.1.0', signedArea, area, perimeter, dist, ccw, centroid, bbox, rotate, isSimple, validateContour,
    offsetPolygon, dedupe, shape, profileRings, areaAtDepth, volumeBelow, metre, minRect, chordX, calepinerAngle, calepinage,
    meilleurProduit, terrassement, equipement, debitReel, USAGES, lignesAuto, totaux, calculerTout, nouveauProjet, catalogueDefaut, normaliserProjet
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.BMP = api;
})(typeof window !== 'undefined' ? window : globalThis);
