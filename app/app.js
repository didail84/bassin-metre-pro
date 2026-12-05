/* Bassin Métré Pro — interface */
(function () {
  'use strict';
  const B = window.BMP, PF = window.PF;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fr = (v, d = 2) => (isFinite(v) ? Number(v).toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—');
  const eur = (v) => (isFinite(v) ? Number(v).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' }) : '—');
  const inV = (v) => (v == null || v === '' ? '' : String(v).replace('.', ','));
  const num = (v) => { const x = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return isFinite(x) ? x : 0; };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const deg = (fruit) => (fruit > 0 ? Math.atan(1 / fruit) * 180 / Math.PI : 90);

  /* ---------- Icônes ---------- */
  const IC = {
    projets: '<path d="M3 7h6l2 2h10v10H3z"/>', plan: '<path d="M4 18c2-9 6-12 9-12s7 3 7 7-4 6-9 6-7 0-7-1z"/><circle cx="4" cy="18" r="1.4"/><circle cx="13" cy="6" r="1.4"/>',
    profil: '<path d="M2 6h4l3 6h6l3-6h4"/><path d="M2 18h20"/>', v3d: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>',
    metre: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>', calepinage: '<rect x="3" y="4" width="18" height="16"/><path d="M3 9h18M3 14h18"/>',
    terrassement: '<path d="M3 20h18M5 20l4-9h6l4 9"/><path d="M9 11l1-5h4l1 5"/>', equipement: '<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
    devis: '<path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7M9 8h3"/>', catalogue: '<path d="M4 5h16v4H4zM4 11h16v4H4zM4 17h16v3H4z"/>',
    ia: '<path d="M12 3l2.2 5.8L20 11l-5.8 2.2L12 19l-2.2-5.8L4 11l5.8-2.2z"/>', reglages: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', down: '<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>', up: '<path d="M12 20V8M6 14l6-6 6 6M4 4h16"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    copy: '<rect x="8" y="8" width="12" height="12"/><path d="M4 16V4h12"/>', refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4"/>'
  };
  const ico = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k] || ''}</svg>`;

  /* ---------- État ---------- */
  const reglagesDefaut = () => ({
    theme: 'auto', pente: 'fruit', verifierMaj: true, accelerationOff: false,
    gemini: { cle: '', modele: 'gemini-2.5-flash' },
    entreprise: PF.mode === 'app'
      ? { nom: 'La Compagnie des Forestiers', service: 'Secteur Ressource en eau', adresse: 'Lambesc (13)', tel: '', email: '', siret: '', logo: null, mentions: 'Métré estimatif établi d\'après les dimensions fournies ; quantités à confirmer sur site.' }
      : { nom: '', service: '', adresse: '', tel: '', email: '', siret: '', logo: null, mentions: 'Métré estimatif établi d\'après les dimensions fournies ; quantités à confirmer sur site.' }
  });
  let S = null;
  let R = null; // résultats du projet actif
  let vue = 'plan';
  let dirty = false, saveTimer = null, calcTimer = null, derniereSauvegarde = null;
  const hist = { pile: [], refaire: [] };

  function exemple() {
    const p = B.nouveauProjet('Exemple — bassin haricot 8 × 5 m');
    p.client = 'Exemple (à remplacer)'; p.lieu = 'Lambesc'; p.exemple = true;
    p.notes = 'Projet d\'exemple pour découvrir le logiciel. Vous pouvez le modifier ou le supprimer.';
    return p;
  }
  function etatNeuf() {
    const p = exemple();
    return { format: 'bassin-metre-pro', version: B.VERSION, projets: [p], actif: p.id, catalogue: B.catalogueDefaut(), reglages: reglagesDefaut() };
  }
  function normaliserEtat(e) {
    const d = etatNeuf();
    if (!e || typeof e !== 'object') return d;
    const out = { format: 'bassin-metre-pro', version: B.VERSION };
    out.projets = Array.isArray(e.projets) && e.projets.length ? e.projets.map(B.normaliserProjet) : d.projets;
    out.actif = out.projets.some((p) => p.id === e.actif) ? e.actif : out.projets[0].id;
    out.catalogue = Array.isArray(e.catalogue) && e.catalogue.length ? e.catalogue : d.catalogue;
    out.reglages = Object.assign(reglagesDefaut(), e.reglages || {});
    out.reglages.gemini = Object.assign(reglagesDefaut().gemini, (e.reglages || {}).gemini || {});
    out.reglages.entreprise = Object.assign(reglagesDefaut().entreprise, (e.reglages || {}).entreprise || {});
    return out;
  }
  const P = () => S.projets.find((p) => p.id === S.actif) || S.projets[0];
  /* Socle 3.0 : le Carrefour lit le projet ouvert pour l'envoyer vers Roseau Gestion */
  window.BassinMetre = { projet: () => P(), resultat: () => R };

  function touch(opts = {}) {
    const p = P(); if (p) p.modifie = new Date().toISOString();
    dirty = true; majSave();
    clearTimeout(saveTimer); saveTimer = setTimeout(sauver, 700);
    if (opts.calc !== false) planifierCalcul(opts.immediat);
  }
  async function sauver() {
    try {
      await PF.enregistrer(S); dirty = false; derniereSauvegarde = new Date(); majSave();
    } catch (e) { toast('Sauvegarde impossible : ' + e.message); }
  }
  function majSave() {
    const el = $('#save'); if (!el) return;
    el.classList.toggle('dirty', dirty);
    el.textContent = dirty ? 'Enregistrement…' : derniereSauvegarde ? 'Enregistré à ' + derniereSauvegarde.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : 'Enregistré';
  }
  function calculer() {
    try { R = B.calculerTout(P(), S.catalogue); if (R.auto && P().devis.lignes && P().devis.lignes.length) regenererDevis(false); }
    catch (e) { console.error(e); R = { m: { ok: false, errors: ['Erreur de calcul : ' + e.message] } }; }
    majKpis();
    return R;
  }
  function planifierCalcul(immediat) {
    clearTimeout(calcTimer);
    const go = () => { calculer(); const v = VUES[vue]; if (v && v.maj) v.maj(); };
    if (immediat) go(); else calcTimer = setTimeout(go, 160);
  }

  /* ---------- Utilitaires d'affichage ---------- */
  function toast(msg, ms = 3200) {
    let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => { t.hidden = true; }, ms);
  }
  function modal(html, onMount) {
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(bg);
    const close = () => bg.remove();
    bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
    bg.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    if (onMount) onMount(bg.firstElementChild, close);
    const f = bg.querySelector('input, select, textarea, button'); if (f) f.focus();
    return close;
  }
  function confirmer(titre, texte, libelle = 'Confirmer') {
    return new Promise((res) => {
      modal(`<h2>${esc(titre)}</h2><p>${esc(texte)}</p><div class="acts"><button class="btn" data-x="non">Annuler</button><button class="btn pri" data-x="oui">${esc(libelle)}</button></div>`, (m, close) => {
        m.addEventListener('click', (e) => { const b = e.target.closest('[data-x]'); if (!b) return; close(); res(b.dataset.x === 'oui'); });
      });
    });
  }
  function demander(titre, champ, valeur = '') {
    return new Promise((res) => {
      modal(`<h2>${esc(titre)}</h2><label class="field"><span>${esc(champ)}</span><input type="text" id="dlg-in" value="${esc(valeur)}"></label><div class="acts"><button class="btn" data-x="non">Annuler</button><button class="btn pri" data-x="oui">Valider</button></div>`, (m, close) => {
        const go = (ok) => { const v = $('#dlg-in', m).value; close(); res(ok ? v : null); };
        m.addEventListener('click', (e) => { const b = e.target.closest('[data-x]'); if (b) go(b.dataset.x === 'oui'); });
        $('#dlg-in', m).addEventListener('keydown', (e) => { if (e.key === 'Enter') go(true); });
      });
    });
  }
  function choisirFichier(accept, multiple) {
    return new Promise((res) => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept || ''; i.multiple = !!multiple;
      i.onchange = () => res(Array.from(i.files || [])); i.click();
    });
  }
  const lireTexte = (f) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsText(f); });
  const lireDataURL = (f) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(f); });
  function reduireImage(dataURL, max = 1400, q = 0.8) {
    return new Promise((ok) => {
      const im = new Image();
      im.onload = () => {
        const k = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        ok({ data: c.toDataURL('image/jpeg', q), w: c.width, h: c.height });
      };
      im.onerror = () => ok(null); im.src = dataURL;
    });
  }
  function dataURLBlob(d) { const [h, b64] = d.split(','); const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: (h.match(/data:([^;]+)/) || [])[1] || 'application/octet-stream' }); }
  function getPath(o, k) { return k.split('.').reduce((a, x) => (a == null ? a : a[x]), o); }
  function setPath(o, k, v) { const ks = k.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] == null) a[ks[i]] = {}; a = a[ks[i]]; } a[ks[ks.length - 1]] = v; }

  /* Champs liés au projet : data-k="profil.fruit" data-t="num|txt|bool" */
  function fNum(k, label, unit, opts = {}) {
    const v = getPath(opts.obj || P(), k);
    return `<label class="field"><span>${esc(label)}</span><div class="unit"><input type="text" inputmode="decimal" id="f-${k.replace(/\./g, '-')}" data-k="${k}" data-t="num"${opts.scope ? ` data-scope="${opts.scope}"` : ''} value="${esc(inV(v))}"><b>${esc(unit || '')}</b></div>${opts.aide ? `<em>${esc(opts.aide)}</em>` : ''}</label>`;
  }
  function fTxt(k, label, opts = {}) {
    const v = getPath(opts.obj || P(), k);
    const tag = opts.multi ? `<textarea id="f-${k.replace(/\./g, '-')}" data-k="${k}" data-t="txt"${opts.scope ? ` data-scope="${opts.scope}"` : ''}>${esc(v)}</textarea>` : `<input type="${opts.type || 'text'}" id="f-${k.replace(/\./g, '-')}" data-k="${k}" data-t="txt"${opts.scope ? ` data-scope="${opts.scope}"` : ''} value="${esc(v)}"${opts.ph ? ` placeholder="${esc(opts.ph)}"` : ''}>`;
    return `<label class="field"><span>${esc(label)}</span>${tag}${opts.aide ? `<em>${opts.aide}</em>` : ''}</label>`;
  }
  function fSel(k, label, options, opts = {}) {
    const v = getPath(opts.obj || P(), k);
    return `<label class="field"><span>${esc(label)}</span><select id="f-${k.replace(/\./g, '-')}" data-k="${k}" data-t="${opts.t || 'txt'}"${opts.scope ? ` data-scope="${opts.scope}"` : ''}>${options.map(([val, lib]) => `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(lib)}</option>`).join('')}</select>${opts.aide ? `<em>${esc(opts.aide)}</em>` : ''}</label>`;
  }
  function fChk(k, label, opts = {}) {
    const v = getPath(opts.obj || P(), k);
    return `<label class="chk"><input type="checkbox" id="f-${k.replace(/\./g, '-')}" data-k="${k}" data-t="bool"${opts.scope ? ` data-scope="${opts.scope}"` : ''}${v ? ' checked' : ''}> ${esc(label)}</label>`;
  }
  function scopeObj(el) { return el.dataset.scope === 'reglages' ? S.reglages : P(); }

  /* ---------- Dessins SVG réutilisables ---------- */
  function polyPath(pts, tf) { return pts.map((p, i) => (i ? 'L' : 'M') + tf(p).map((v) => v.toFixed(1)).join(' ')).join(' ') + 'Z'; }
  function miniPlan(project, w = 260, h = 120) {
    const pts = project.contour; if (!pts || pts.length < 3) return '';
    const bb = B.bbox(pts); const pad = 12;
    const s = Math.min((w - 2 * pad) / (bb.w || 1), (h - 2 * pad) / (bb.h || 1));
    const ox = (w - bb.w * s) / 2 - bb.x0 * s, oy = (h + bb.h * s) / 2 + bb.y0 * s;
    const tf = ([x, y]) => [ox + x * s, oy - y * s];
    return `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true"><path d="${polyPath(pts, tf)}" class="outline"/></svg>`;
  }
  /* Plan statique pour les rapports */
  function planStatique(project, res, w = 640, h = 420, couleurs = true) {
    const m = res && res.m; const pts = project.contour;
    const anc = B.offsetPolygon(pts, -(+project.bache.ancrage || 0)).pts;
    const bb = B.bbox(anc); const pad = 40;
    const s = Math.min((w - 2 * pad) / (bb.w || 1), (h - 2 * pad) / (bb.h || 1));
    const ox = (w - bb.w * s) / 2 - bb.x0 * s, oy = (h + bb.h * s) / 2 + bb.y0 * s;
    const tf = ([x, y]) => [ox + x * s, oy - y * s];
    const st = couleurs ? '' : '';
    let g = '';
    g += `<path d="${polyPath(anc, tf)}" fill="none" stroke="#a8571f" stroke-dasharray="2 3"/>`;
    g += `<path d="${polyPath(pts, tf)}" fill="#d9eef0" stroke="#0d6b7b" stroke-width="2"/>`;
    if (m && m.ok) m.rings.slice(1).forEach((r, i, a) => { g += `<path d="${polyPath(r.pts, tf)}" fill="${i === a.length - 1 ? '#b7dbe0' : 'none'}" stroke="${i === a.length - 1 ? '#262c2f' : '#0d6b7b'}" stroke-dasharray="${i === a.length - 1 ? '' : '5 4'}"/>`; });
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length]; const L = B.dist(a, b); if (pts.length > 16 || L < 0.4) return;
      const [x1, y1] = tf(a), [x2, y2] = tf(b);
      g += `<text x="${((x1 + x2) / 2).toFixed(1)}" y="${((y1 + y2) / 2 - 4).toFixed(1)}" font-size="10" font-family="monospace" fill="#4c5d63" text-anchor="middle">${fr(L)}</text>`;
    });
    const pb = B.bbox(pts);
    g += `<text x="${w / 2}" y="${h - 10}" font-size="12" text-anchor="middle" fill="#17242a">Encombrement ${fr(pb.w)} × ${fr(pb.h)} m — ancrage en pointillé ocre</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${st}${g}</svg>`;
  }

  /* Coupe-type */
  function coupeSVG(project, res, w = 760, h = 300, statique = false) {
    const m = res && res.m;
    if (!m || !m.ok) return '<div class="empty">Coupe indisponible : corrigez d\'abord le contour ou le profil.</div>';
    const pr = project.profil; const anc = +project.bache.ancrage || 0;
    const tp = +project.terrassement.trancheeProfondeur || 0;
    const W = Math.max(m.minRect.W, m.rings[m.rings.length - 1].off * 2 + 0.6);
    const ve = (() => { const r = W / (m.dmax * 3.2); return r > 2.5 ? 3 : r > 1.7 ? 2 : r > 1.25 ? 1.5 : 1; })();
    const X0 = -anc - 0.8, X1 = W + anc + 0.8, Z1 = (m.dmax + Math.max(0.35, tp + 0.1)) * ve;
    const padL = 18, padR = 18, padT = 64, padB = 34;
    const s = Math.min((w - padL - padR) / (X1 - X0), (h - padT - padB) / Z1);
    const tx = (x) => padL + (x - X0) * s, tz = (z) => padT + z * ve * s;
    // profil gauche
    const L = [[0, 0]];
    m.rings.slice(1).forEach((r) => L.push([r.off, r.z]));
    const Rr = L.slice().reverse().map(([x, z]) => [W - x, z]);
    const liner = [[-anc, tp], [-anc, 0]].concat(L, Rr, [[W + anc, 0], [W + anc, tp]]);
    const hole = L.concat(Rr);
    const holeD = hole.map(([x, z], i) => (i ? 'L' : 'M') + tx(x).toFixed(1) + ' ' + tz(z).toFixed(1)).join(' ') + 'Z';
    const linerD = liner.map(([x, z], i) => (i ? 'L' : 'M') + tx(x).toFixed(1) + ' ' + tz(z).toFixed(1)).join(' ');
    const rv = m.revanche, xr = rv * m.fruit;
    const water = [[xr, rv]].concat(L.filter(([x, z]) => z > rv + 1e-9), Rr.filter(([x, z]) => z > rv + 1e-9), [[W - xr, rv]]);
    const waterD = water.map(([x, z], i) => (i ? 'L' : 'M') + tx(x).toFixed(1) + ' ' + tz(z).toFixed(1)).join(' ') + 'Z';
    const C = statique ? { g: '#ead7c6', li: '#262c2f', wa: 'rgba(13,107,123,.28)', wl: '#0d6b7b', t: '#17242a', t2: '#4c5d63', air: '#ffffff', cl: '#a8571f' } : null;
    let g = '';
    g += statique ? `<rect x="${tx(X0)}" y="${tz(0)}" width="${(X1 - X0) * s}" height="${Z1 * s}" fill="${C.g}"/>` : `<rect class="sec-ground" x="${tx(X0)}" y="${tz(0)}" width="${(X1 - X0) * s}" height="${Z1 * s}"/>`;
    g += `<path d="${holeD}" ${statique ? `fill="${C.air}"` : 'fill="var(--surface)"'}/>`;
    g += statique ? `<path d="${waterD}" fill="${C.wa}" stroke="${C.wl}"/>` : `<path class="sec-water" d="${waterD}"/>`;
    // tranchées d'ancrage
    [[-anc - 0.15, -anc + 0.15], [W + anc - 0.15, W + anc + 0.15]].forEach(([a, b]) => { g += `<rect x="${tx(a)}" y="${tz(0)}" width="${(b - a) * s}" height="${tp * ve * s}" fill="none" stroke="${statique ? C.cl : 'var(--clay)'}" stroke-dasharray="3 2"/>`; });
    g += statique ? `<path d="${linerD}" fill="none" stroke="${C.li}" stroke-width="3" stroke-linejoin="round"/>` : `<path class="sec-liner" d="${linerD}"/>`;
    const tcls = statique ? `font-size="11" fill="${C.t2}" font-family="monospace"` : 'class="cote"';
    const tb = statique ? `font-size="12" fill="${C.t}" font-weight="600"` : 'class="lbl-b"';
    // cotes de profondeur
    m.rings.slice(1).forEach((r, i) => {
      if (r.dz === 0 && r.kind === 'palier') {
        const xa = r.off - r.run, xb = r.off;
        g += `<text ${tcls} x="${tx((xa + xb) / 2)}" y="${tz(r.z) - 5}" text-anchor="middle">${fr(r.run)} m</text>`;
        g += `<text ${tcls} x="${tx(xb) + 4}" y="${tz(r.z) + 13}">−${fr(r.z)}</text>`;
      }
    });
    g += `<text ${tcls} x="${tx(W / 2)}" y="${tz(m.dmax) - 6}" text-anchor="middle">fond −${fr(m.dmax)} m</text>`;
    g += `<text ${tcls} x="${tx(-anc / 2)}" y="${tz(0) - 6}" text-anchor="middle">ancrage ${fr(anc)}</text>`;
    g += `<text ${tcls} x="${tx(W - xr) + 6}" y="${tz(rv) + 12}">eau −${fr(rv)}</text>`;
    g += `<text ${tb} x="${padL}" y="18">COUPE-TYPE (petite largeur ${fr(m.minRect.W)} m)</text>`;
    g += `<text ${tcls} x="${padL}" y="34">Berges : fruit ${fr(m.fruit)} (${fr(deg(m.fruit), 0)}°)${ve > 1 ? ` · échelle verticale ×${String(ve).replace('.', ',')}` : ' · échelle réelle'}</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Coupe-type du bassin" style="max-width:${w}px">${g}</svg>`;
  }

  /* Calepinage dessiné */
  function calepinageSVG(project, res, w = 760, h = 460, statique = false) {
    const c = res && res.cal && res.cal.cal; const m = res && res.m;
    if (!c || !m || !m.ok) return '<div class="empty">Calepinage indisponible.</div>';
    const ang = -c.angle * Math.PI / 180;
    const rot = (pts) => B.rotate(pts, ang, c.frame.c);
    const fp = rot(c.footprint), ol = rot(m.rings[0].pts), bot = rot(m.rings[m.rings.length - 1].pts);
    const allx = c.les.flatMap((l) => [l.x0, l.x1]).concat(fp.map((p) => p[0]));
    const ally = c.les.flatMap((l) => [l.y0, l.y1]).concat(fp.map((p) => p[1]));
    const x0 = Math.min(...allx), x1 = Math.max(...allx), y0 = Math.min(...ally), y1 = Math.max(...ally);
    const pad = 34; const s = Math.min((w - 2 * pad) / (x1 - x0 || 1), (h - 2 * pad - 10) / (y1 - y0 || 1));
    const ox = (w - (x1 - x0) * s) / 2 - x0 * s, oy = (h + (y1 - y0) * s) / 2 + y0 * s;
    const tf = ([x, y]) => [ox + x * s, oy - y * s];
    const S_ = statique ? { strip: 'fill="#e4e8ea" stroke="#262c2f"', alt: 'fill="#cfd5d8" stroke="#262c2f"', foot: 'fill="none" stroke="#a8571f" stroke-width="1.6"', out: 'fill="rgba(13,107,123,.12)" stroke="#0d6b7b" stroke-width="2"', bot: 'fill="none" stroke="#262c2f"', seam: 'stroke="#b3261e" stroke-width="1.6" stroke-dasharray="6 3"', txt: 'font-size="12" font-weight="600" fill="#17242a"', t2: 'font-size="10" font-family="monospace" fill="#4c5d63"' }
      : { strip: 'class="strip"', alt: 'class="strip alt"', foot: 'class="foot"', out: 'class="outline"', bot: 'class="ring fond"', seam: 'class="seam"', txt: 'class="lbl-b"', t2: 'class="cote"' };
    let g = '';
    c.les.forEach((l, i) => {
      const [a, b] = [tf([l.x0, l.y1]), tf([l.x1, l.y0])];
      g += `<rect ${i % 2 ? S_.alt : S_.strip} x="${a[0].toFixed(1)}" y="${a[1].toFixed(1)}" width="${(b[0] - a[0]).toFixed(1)}" height="${(b[1] - a[1]).toFixed(1)}"/>`;
    });
    g += `<path ${S_.foot} d="${polyPath(fp, tf)}"/>`;
    g += `<path ${S_.out} d="${polyPath(ol, tf)}"/>`;
    g += `<path ${S_.bot} d="${polyPath(bot, tf)}"/>`;
    const ov = +project.calepinage.recouvrement || 0;
    c.les.slice(0, -1).forEach((l, i) => {
      const nx = c.les[i + 1]; const ya = l.y1 - ov / 2;
      const xa = Math.max(l.x0, nx.x0), xb = Math.min(l.x1, nx.x1);
      if (xb > xa) { const [p, q] = [tf([xa, ya]), tf([xb, ya])]; g += `<line ${S_.seam} x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}"/>`; }
    });
    c.les.forEach((l) => {
      const [p] = [tf([l.x0, (l.y0 + l.y1) / 2])];
      g += `<text ${S_.txt} x="${(p[0] + 6).toFixed(1)}" y="${(p[1] + 4).toFixed(1)}">Lé ${l.i}</text>`;
      const q = tf([l.x1, (l.y0 + l.y1) / 2]);
      g += `<text ${S_.t2} x="${(q[0] - 6).toFixed(1)}" y="${(q[1] + 4).toFixed(1)}" text-anchor="end">${fr(l.longueur)} m</text>`;
    });
    g += `<text ${S_.t2} x="${pad}" y="${h - 10}">Orientation ${c.angle}° · bâche dépliée (ocre) · bord (bleu) · fond (noir)${c.les.length > 1 ? ' · jonctions (rouge)' : ''}</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Plan de calepinage" style="max-width:${w}px">${g}</svg>`;
  }

  /* ---------- Vues ---------- */
  const VUES = {};
  const NAV = [
    ['g', 'Chantier'], ['projets', 'Projets'], ['plan', 'Plan 2D'], ['profil', 'Profil et paliers'], ['v3d', 'Vue 3D'],
    ['g', 'Métré'], ['metre', 'Métré bâche'], ['calepinage', 'Calepinage'], ['terrassement', 'Terrassement et eau'], ['equipement', 'Équipement'],
    ['g', 'Chiffrage'], ['devis', 'Devis'], ['catalogue', 'Catalogue'], ['ia', 'Assistant IA'], ['reglages', 'Réglages']
  ];

  function shell() {
    let root = document.getElementById('bmp-root');
    if (!root) { root = document.createElement('div'); root.id = 'bmp-root'; document.body.appendChild(root); }
    root.innerHTML = `
    <div class="app">
      <aside class="side">
        <div class="brand"><svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true"><path d="M3 12h28" stroke="#4fb6c6" stroke-width="2"/><path d="M5 12l5 10h14l5-10" fill="none" stroke="#dfe9ea" stroke-width="2.2" stroke-linejoin="round"/><path d="M9 16h16" stroke="#4fb6c6" stroke-width="1.6" stroke-dasharray="2 2"/><path d="M3 12v4M31 12v4" stroke="#e3935a" stroke-width="2"/></svg><div><b>BASSIN MÉTRÉ PRO</b><small>Version ${esc(PF.version)}</small></div></div>
        <nav class="nav" id="nav">${NAV.map(([k, l]) => k === 'g' ? `<div class="grp">${l}</div>` : `<button data-nav="${k}" id="nav-${k}">${ico(k)}<span>${l}</span><span class="tag" id="tag-${k}"></span></button>`).join('')}</nav>
        <div class="side-foot"><span>${esc(PF.nom)}</span><span id="ia-etat"></span></div>
      </aside>
      <main class="main">
        <div class="mobile-nav"><select id="mnav" aria-label="Rubrique">${NAV.filter(([k]) => k !== 'g').map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
        <div class="banner" id="banner" hidden></div>
        <header class="top">
          <div class="pname"><b id="pnom"></b><small id="pinfo"></small></div>
          <div class="kpis" id="kpis"></div>
          <span class="save" id="save">Enregistré</span>
        </header>
        <section class="view" id="view" tabindex="-1"></section>
      </main>
    </div>`;
    $('#nav').addEventListener('click', (e) => { const b = e.target.closest('[data-nav]'); if (b) aller(b.dataset.nav); });
    $('#mnav').addEventListener('change', (e) => aller(e.target.value));
    const view = $('#view');
    view.addEventListener('input', onInput);
    view.addEventListener('change', onChange);
    view.addEventListener('click', onClick);
    window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (VUES[h] && h !== vue) aller(h, true); });
    document.addEventListener('keydown', (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); e.shiftKey ? refaire() : annuler(); }
      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); sauver(); toast('Projet enregistré.'); }
    });
  }
  function appliquerTheme() {
    const t = S.reglages.theme;
    if (t === 'clair') document.documentElement.setAttribute('data-theme', 'light');
    else if (t === 'sombre') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
  }
  function majEntete() {
    const p = P();
    $('#pnom').textContent = p.nom || 'Sans nom';
    $('#pinfo').textContent = [p.client, p.lieu, p.statut].filter(Boolean).join(' · ') || 'Projet sans client';
    $('#tag-projets').textContent = S.projets.length;
  }
  function majKpis() {
    const el = $('#kpis'); if (!el || !R) return;
    const m = R.m;
    let ttc = null;
    const p = P();
    if (p.devis.lignes && p.devis.lignes.length) ttc = B.totaux(p.devis).ttc;
    else if (R.auto) ttc = B.totaux(Object.assign({}, p.devis, { lignes: R.auto })).ttc;
    el.innerHTML = m && m.ok ? [
      ['Surface', fr(m.surfacePlan, 1), 'm²'], ['Eau', fr(m.volumeEau, 1), 'm³'],
      ['Bâche', R.cal ? fr(R.cal.cal.surfaceAchat, 1) : '—', 'm²'], ['Devis TTC', ttc != null ? eur(ttc).replace(/,\d\d/, '') : '—', '']
    ].map(([a, b, c]) => `<div class="kpi"><small>${a}</small><span>${b}<i>${c}</i></span></div>`).join('') : `<div class="kpi"><small>Calcul</small><span class="pill bad">À corriger</span></div>`;
  }
  function aller(k, depuisHash) {
    if (!VUES[k]) k = 'plan';
    if (VUES[vue] && VUES[vue].quitter) VUES[vue].quitter();
    vue = k;
    $$('#nav [data-nav]').forEach((b) => b.classList.toggle('on', b.dataset.nav === k));
    const mn = $('#mnav'); if (mn) mn.value = k;
    if (!depuisHash) { try { history.replaceState(null, '', '#' + k); } catch (e) { /* hors navigateur */ } }
    rendre();
    try { localStorage.setItem('bmp-vue', k); } catch (e) { /* facultatif */ }
  }
  function rendre() {
    const v = VUES[vue]; const el = $('#view');
    majEntete();
    el.innerHTML = v.html();
    if (v.apres) v.apres(el);
  }
  function erreursHTML(m) {
    if (!m || m.ok) return '';
    return (m.errors || []).map((e) => `<div class="alert bad">${esc(e)}</div>`).join('');
  }
  function alertesHTML(m) {
    if (!m || !m.ok) return erreursHTML(m);
    return (m.warnings || []).map((w) => `<div class="alert warn">${esc(w)}</div>`).join('');
  }

  /* Événements génériques des champs */
  function onInput(e) {
    const el = e.target; if (!el.dataset.k) return;
    if (el.dataset.t === 'num') { setPath(scopeObj(el), el.dataset.k, num(el.value)); }
    else if (el.dataset.t === 'txt') { setPath(scopeObj(el), el.dataset.k, el.value); }
    else return;
    if (el.dataset.scope === 'reglages') { touch({ calc: false }); return; }
    if (/^(nom|client|lieu|statut)$/.test(el.dataset.k)) majEntete();
    touch();
  }
  function onChange(e) {
    const el = e.target;
    if (el.dataset.k && (el.dataset.t === 'bool' || el.tagName === 'SELECT')) {
      let v = el.dataset.t === 'bool' ? el.checked : el.value;
      if (el.dataset.t === 'num') v = num(v);
      setPath(scopeObj(el), el.dataset.k, v);
      if (el.dataset.scope === 'reglages') { touch({ calc: false }); if (el.dataset.k === 'theme') appliquerTheme(); rendre(); return; }
      touch({ immediat: true });
      if (el.dataset.k === 'bache.materiau') { const p = P(); const prod = S.catalogue.find((x) => x.cat === 'bache' && x.materiau === v); if (prod && prod.recouvrementConseille) p.calepinage.recouvrement = prod.recouvrementConseille; p.calepinage.produitId = 'auto'; calculer(); }
      rendre();
      return;
    }
    const v = VUES[vue]; if (v && v.change) v.change(e);
  }
  function onClick(e) {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const v = VUES[vue];
    const a = b.dataset.a;
    if (ACTIONS[a]) { e.preventDefault(); ACTIONS[a](b, e); return; }
    if (v && v.action) v.action(a, b, e);
  }

  /* ---------- Actions communes ---------- */
  const ACTIONS = {
    'aller': (b) => aller(b.dataset.v),
    'export-pdf': () => exporterRapport(),
    'export-xls': () => exporterExcel(),
    'export-csv': () => exporterCSV(),
    'devis-pdf': () => exporterDevis(),
    'sauvegarde-export': () => exporterSauvegarde(),
    'sauvegarde-import': () => importerSauvegarde()
  };

  /* ===== PROJETS ===== */
  VUES.projets = {
    html() {
      const p = P();
      const cards = S.projets.slice().sort((a, b) => String(b.modifie).localeCompare(String(a.modifie))).map((q) => {
        let vol = '';
        try { const m = q.id === p.id && R ? R.m : B.metre(q); if (m.ok) vol = `${fr(m.surfacePlan, 1)} m² · ${fr(m.volumeEau, 1)} m³`; } catch (e) { /* projet incomplet */ }
        return `<article class="card${q.id === p.id ? ' on' : ''}" data-a="ouvrir" data-id="${q.id}" tabindex="0">
          <div class="thumb">${miniPlan(q)}</div>
          <div class="body"><b>${esc(q.nom)}</b><small>${esc([q.client, q.lieu].filter(Boolean).join(' · ') || 'Sans client')}</small>
          <div class="row"><span class="pill${q.statut === 'Accepté' || q.statut === 'Terminé' ? ' ok' : q.statut === 'Devis envoyé' ? ' warn' : ''}">${esc(q.statut || 'Étude')}</span>${q.exemple ? '<span class="pill">Exemple</span>' : ''}<small class="mono">${vol}</small></div></div>
        </article>`;
      }).join('');
      const statuts = ['Étude', 'Devis envoyé', 'Accepté', 'En cours', 'Terminé', 'Abandonné'].map((x) => [x, x]);
      return `
      <div class="view-head"><div><h1>Projets</h1><p>Chaque bassin est un projet : client, plan, métré, devis et photos du chantier. Tout est enregistré automatiquement.</p></div>
        <div class="acts"><button class="btn pri" data-a="nouveau">${ico('plus')}Nouveau bassin</button><button class="btn" data-a="importer-projet">${ico('up')}Importer un projet</button></div></div>
      <div class="cards">${cards}</div>
      <div class="grid g2" style="margin-top:22px">
        <div class="panel"><h3>Fiche du projet ouvert</h3>
          <div class="fields">${fTxt('nom', 'Nom du projet')}${fTxt('client', 'Client')}${fTxt('lieu', 'Lieu du chantier')}${fTxt('date', 'Date', { type: 'date' })}${fSel('statut', 'Avancement', statuts)}</div>
          <div style="margin-top:12px">${fTxt('notes', 'Notes de chantier', { multi: true })}</div>
          <div class="row" style="margin-top:12px"><button class="btn" data-a="dupliquer">${ico('copy')}Dupliquer</button><button class="btn" data-a="exporter-projet">${ico('down')}Exporter ce projet</button><button class="btn danger" data-a="supprimer">${ico('trash')}Supprimer</button></div>
        </div>
        <div class="panel"><h3>Photos du chantier</h3>
          <div class="photos">${(p.photos || []).map((ph) => `<figure><img src="${ph.data}" alt="${esc(ph.legende || 'Photo du chantier')}"><figcaption><input type="text" data-photo="${ph.id}" value="${esc(ph.legende || '')}" placeholder="Légende" aria-label="Légende de la photo"></figcaption><button class="btn sm x" data-a="photo-suppr" data-id="${ph.id}" aria-label="Supprimer la photo">${ico('trash')}</button></figure>`).join('') || '<div class="note">Aucune photo. Ajoutez l\'état des lieux, l\'accès, les réseaux…</div>'}</div>
          <div class="row" style="margin-top:12px"><button class="btn" data-a="photo-ajout">${ico('plus')}Ajouter des photos</button></div>
        </div>
      </div>`;
    },
    apres(el) {
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.classList.contains('card')) e.target.click(); });
      $$('[data-photo]', el).forEach((i) => i.addEventListener('input', () => { const ph = P().photos.find((x) => x.id === i.dataset.photo); if (ph) { ph.legende = i.value; touch({ calc: false }); } }));
    },
    async action(a, b) {
      const p = P();
      if (a === 'ouvrir') { if (S.actif !== b.dataset.id) { S.actif = b.dataset.id; hist.pile = []; hist.refaire = []; calculer(); touch({ calc: false }); } aller('plan'); }
      if (a === 'nouveau') {
        const nom = await demander('Nouveau bassin', 'Nom du projet', 'Bassin ' + (S.projets.length + 1)); if (nom == null) return;
        const q = B.nouveauProjet(nom || 'Nouveau bassin'); S.projets.push(q); S.actif = q.id; calculer(); touch(); aller('plan');
      }
      if (a === 'dupliquer') { const q = JSON.parse(JSON.stringify(p)); q.id = 'p' + Date.now().toString(36); q.nom = p.nom + ' (copie)'; q.exemple = false; q.devis.numero = ''; S.projets.push(q); S.actif = q.id; calculer(); touch(); rendre(); toast('Projet dupliqué.'); }
      if (a === 'supprimer') {
        if (!(await confirmer('Supprimer ce projet ?', `« ${p.nom} » sera supprimé définitivement (pensez à exporter une sauvegarde si besoin).`, 'Supprimer'))) return;
        S.projets = S.projets.filter((x) => x.id !== p.id); if (!S.projets.length) S.projets.push(exemple()); S.actif = S.projets[0].id; calculer(); touch(); rendre();
      }
      if (a === 'exporter-projet') { await PF.fichier(nomFichier(p.nom) + '.bassin.json', JSON.stringify({ format: 'bassin-metre-pro-projet', version: B.VERSION, projet: p }, null, 2), 'application/json').catch((e) => toast(e.message)); }
      if (a === 'importer-projet') {
        const [f] = await choisirFichier('.json,application/json'); if (!f) return;
        try {
          const j = JSON.parse(await lireTexte(f));
          const brut = j.projet || (j.projets ? null : j);
          if (!brut) { toast('Ce fichier est une sauvegarde complète : utilisez Réglages › Importer une sauvegarde.'); return; }
          const q = B.normaliserProjet(brut); q.id = 'p' + Date.now().toString(36); S.projets.push(q); S.actif = q.id; calculer(); touch(); rendre();
          toast(brut.depth_m != null ? 'Projet du prototype 0.2 importé et converti.' : 'Projet importé.');
        } catch (e) { toast('Fichier illisible : ce n\'est pas un projet Bassin Métré Pro.'); }
      }
      if (a === 'photo-ajout') {
        const fs = await choisirFichier('image/*', true);
        for (const f of fs) { const d = await reduireImage(await lireDataURL(f), 1280, 0.75); if (d) p.photos.push({ id: uid(), data: d.data, legende: f.name.replace(/\.[^.]+$/, ''), date: new Date().toISOString() }); }
        touch({ calc: false }); rendre();
      }
      if (a === 'photo-suppr') { p.photos = p.photos.filter((x) => x.id !== b.dataset.id); touch({ calc: false }); rendre(); }
    }
  };
  const nomFichier = (s) => String(s || 'bassin').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'bassin';

  /* ===== PLAN 2D ===== */
  const PL = { s: 40, ox: 0, oy: 0, mode: 'deplacer', sel: -1, drag: null, aimant: true, pas: 0.1, rings: true, cotes: true, calib: [], fit: true };
  function snapshot() { hist.pile.push(JSON.stringify(P().contour)); if (hist.pile.length > 80) hist.pile.shift(); hist.refaire = []; }
  function annuler() { if (!hist.pile.length) return toast('Rien à annuler.'); hist.refaire.push(JSON.stringify(P().contour)); P().contour = JSON.parse(hist.pile.pop()); touch({ immediat: true }); if (vue === 'plan') rendre(); }
  function refaire() { if (!hist.refaire.length) return; hist.pile.push(JSON.stringify(P().contour)); P().contour = JSON.parse(hist.refaire.pop()); touch({ immediat: true }); if (vue === 'plan') rendre(); }
  VUES.plan = {
    html() {
      const p = P();
      const formes = [['haricot', 'Haricot'], ['ovale', 'Ovale'], ['cercle', 'Rond'], ['rein', 'Rein'], ['rectangle', 'Rectangle'], ['carre', 'Carré'], ['L', 'En L'], ['libre', 'Forme libre']];
      return `
      <div class="view-head"><div><h1>Plan 2D</h1><p>Dessinez le bord du bassin (le haut de la berge). Les paliers et le fond se calculent tout seuls à partir du profil.</p></div>
        <div class="acts"><button class="btn" data-a="annuler" title="Ctrl + Z">Annuler</button><button class="btn" data-a="refaire" title="Ctrl + Maj + Z">Refaire</button></div></div>
      <div class="grid g-side">
        <div class="stack">
          <div class="panel"><h3>Forme toute prête</h3>
            <div class="fields"><label class="field"><span>Forme</span><select id="forme-type">${formes.map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
            <label class="field"><span>Longueur</span><div class="unit"><input type="text" inputmode="decimal" id="forme-L" value="8"><b>m</b></div></label>
            <label class="field"><span>Largeur</span><div class="unit"><input type="text" inputmode="decimal" id="forme-l" value="5"><b>m</b></div></label></div>
            <div class="row" style="margin-top:10px"><button class="btn pri" data-a="forme">Remplacer le contour</button></div>
          </div>
          <div class="panel"><h3>Transformer</h3>
            <div class="row"><button class="btn sm" data-a="pivoter" data-v="15">Pivoter 15°</button><button class="btn sm" data-a="pivoter" data-v="90">Pivoter 90°</button><button class="btn sm" data-a="miroir">Miroir</button><button class="btn sm" data-a="lisser" title="Arrondit les angles en ajoutant des points">Arrondir</button><button class="btn sm" data-a="simplifier" title="Retire les points presque alignés">Simplifier</button><button class="btn sm" data-a="echelle">Mettre à l'échelle…</button></div>
            <div class="stack" style="margin-top:12px;gap:8px">
              <label class="chk"><input type="checkbox" id="pl-aimant"${PL.aimant ? ' checked' : ''}> Aimanter à la grille (10 cm)</label>
              <label class="chk"><input type="checkbox" id="pl-rings"${PL.rings ? ' checked' : ''}> Afficher paliers, fond et ancrage</label>
              <label class="chk"><input type="checkbox" id="pl-cotes"${PL.cotes ? ' checked' : ''}> Afficher les cotes</label>
            </div>
          </div>
          <div class="panel"><h3>Fond de plan</h3>
            <p class="note" style="margin:0 0 10px">Importez un plan, un relevé ou une vue aérienne, puis calibrez-le avec une distance connue.</p>
            <div class="row"><button class="btn sm" data-a="fond-import">${ico('up')}Importer une image</button>${p.fondPlan ? `<button class="btn sm" data-a="fond-calib">Calibrer</button><button class="btn sm" data-a="fond-suppr">Retirer</button>` : ''}</div>
            ${p.fondPlan ? `<label class="field" style="margin-top:10px"><span>Opacité</span><input type="range" id="fond-op" min="0.1" max="1" step="0.05" value="${p.fondPlan.opacite || 0.6}"></label><p class="note">Échelle : 1 pixel = ${fr(p.fondPlan.echelle * 100, 2)} cm. Mode « Fond » pour le déplacer.</p>` : ''}
          </div>
          <div class="panel"><h3>Points du contour <span class="pill" id="nb-pts">${p.contour.length}</span></h3>
            <div class="tbl-wrap" style="max-height:300px;overflow:auto"><table><thead><tr><th>N°</th><th class="n">X (m)</th><th class="n">Y (m)</th><th></th></tr></thead><tbody id="pts-body"></tbody></table></div>
          </div>
        </div>
        <div class="stack">
          <div class="plan-wrap" id="plan-wrap">
            <div class="plan-tools"><div class="seg" role="group" aria-label="Outil">${[['deplacer', 'Déplacer'], ['ajouter', 'Ajouter un point'], ['supprimer', 'Supprimer'], ['mesurer', 'Mesurer']].concat(p.fondPlan ? [['fond', 'Fond']] : []).map(([k, l]) => `<button data-a="mode" data-v="${k}" class="${PL.mode === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
            <div class="plan-zoom"><button class="btn" data-a="zoom" data-v="1.25" aria-label="Zoomer">+</button><button class="btn" data-a="zoom" data-v="0.8" aria-label="Dézoomer">−</button><button class="btn" data-a="ajuster" title="Tout voir">⤢</button></div>
            <svg id="plan-svg" aria-label="Plan du bassin"></svg>
            <div class="plan-hint" id="plan-hint"></div>
          </div>
          <div id="plan-alertes" class="stack"></div>
        </div>
      </div>`;
    },
    apres(el) {
      const svg = $('#plan-svg', el);
      PL.fit = true;
      dessinerPlan();
      tablePoints();
      majAlertesPlan();
      $('#pl-aimant', el).onchange = (e) => { PL.aimant = e.target.checked; };
      $('#pl-rings', el).onchange = (e) => { PL.rings = e.target.checked; dessinerPlan(); };
      $('#pl-cotes', el).onchange = (e) => { PL.cotes = e.target.checked; dessinerPlan(); };
      const op = $('#fond-op', el); if (op) op.oninput = () => { P().fondPlan.opacite = +op.value; dessinerPlan(); touch({ calc: false }); };
      svg.addEventListener('pointerdown', planDown);
      svg.addEventListener('pointermove', planMove);
      svg.addEventListener('pointerup', planUp);
      svg.addEventListener('pointercancel', planUp);
      svg.addEventListener('wheel', (e) => { e.preventDefault(); zoomPlan(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.offsetX, e.offsetY); }, { passive: false });
      svg.addEventListener('dblclick', (e) => { const i = hitVertex(e); if (i >= 0) supprimerPoint(i); });
      el.tabIndex = -1;
      el.onkeydown = (e) => { if ((e.key === 'Delete' || e.key === 'Backspace') && PL.sel >= 0 && !/input|textarea/i.test(document.activeElement.tagName)) { supprimerPoint(PL.sel); } };
      $('#pts-body', el).addEventListener('input', (e) => {
        const i = e.target.dataset.i; if (i == null) return;
        const pt = P().contour[+i]; pt[+e.target.dataset.c] = num(e.target.value); touch(); dessinerPlan();
      });
      $('#pts-body', el).addEventListener('focusin', () => snapshot(), { once: true });
      const ro = new ResizeObserver(() => { if (PL.fit) ajusterPlan(); dessinerPlan(); }); ro.observe($('#plan-wrap', el)); PL._ro = ro;
    },
    quitter() { if (PL._ro) PL._ro.disconnect(); },
    maj() { dessinerPlan(); majAlertesPlan(); },
    async action(a, b) {
      const p = P();
      if (a === 'annuler') annuler();
      if (a === 'refaire') refaire();
      if (a === 'mode') { PL.mode = b.dataset.v; PL.calib = []; $$('.plan-tools [data-a="mode"]').forEach((x) => x.classList.toggle('on', x === b)); dessinerPlan(); }
      if (a === 'zoom') { const r = $('#plan-svg').getBoundingClientRect(); zoomPlan(+b.dataset.v, r.width / 2, r.height / 2); }
      if (a === 'ajuster') { PL.fit = true; ajusterPlan(); dessinerPlan(); }
      if (a === 'forme') {
        const L = num($('#forme-L').value) || 8, l = num($('#forme-l').value) || 5;
        snapshot(); p.contour = B.shape($('#forme-type').value, L, l); PL.fit = true; touch({ immediat: true }); rendre();
      }
      if (a === 'pivoter') { snapshot(); const c = B.centroid(p.contour); p.contour = B.rotate(p.contour, (+b.dataset.v) * Math.PI / 180, c).map(r3); PL.fit = true; touch({ immediat: true }); rendre(); }
      if (a === 'miroir') { snapshot(); const bb = B.bbox(p.contour); p.contour = p.contour.map(([x, y]) => [r3(bb.x0 + bb.x1 - x), y]).reverse(); touch({ immediat: true }); rendre(); }
      if (a === 'lisser') {
        if (p.contour.length > 120) return toast('Le contour a déjà beaucoup de points.');
        snapshot(); const q = []; const c = p.contour;
        for (let i = 0; i < c.length; i++) { const a1 = c[i], b1 = c[(i + 1) % c.length]; q.push([a1[0] * 0.75 + b1[0] * 0.25, a1[1] * 0.75 + b1[1] * 0.25].map(r3x), [a1[0] * 0.25 + b1[0] * 0.75, a1[1] * 0.25 + b1[1] * 0.75].map(r3x)); }
        p.contour = q; touch({ immediat: true }); rendre();
      }
      if (a === 'simplifier') {
        snapshot(); let c = p.contour.slice(); let changed = true;
        while (changed && c.length > 4) {
          changed = false;
          for (let i = 0; i < c.length && c.length > 4; i++) {
            const a1 = c[(i - 1 + c.length) % c.length], m1 = c[i], b1 = c[(i + 1) % c.length];
            const area2 = Math.abs((b1[0] - a1[0]) * (m1[1] - a1[1]) - (m1[0] - a1[0]) * (b1[1] - a1[1]));
            const base = B.dist(a1, b1) || 1;
            if (area2 / base < 0.03) { c.splice(i, 1); changed = true; break; }
          }
        }
        const avant = p.contour.length; p.contour = c; touch({ immediat: true }); rendre(); toast(`${avant - c.length} point(s) retiré(s).`);
      }
      if (a === 'echelle') {
        const bb = B.bbox(p.contour);
        const v = await demander('Mettre à l\'échelle', `Nouvelle longueur hors tout (actuellement ${fr(bb.w)} m)`, inV(Math.round(bb.w * 100) / 100)); if (v == null) return;
        const k = num(v) / (bb.w || 1); if (!(k > 0)) return;
        snapshot(); p.contour = p.contour.map(([x, y]) => [r3(bb.x0 + (x - bb.x0) * k), r3(bb.y0 + (y - bb.y0) * k)]); PL.fit = true; touch({ immediat: true }); rendre();
      }
      if (a === 'fond-import') {
        const [f] = await choisirFichier('image/*'); if (!f) return;
        const d = await reduireImage(await lireDataURL(f), 2200, 0.82); if (!d) return toast('Image illisible.');
        const bb = B.bbox(p.contour); const ech = Math.max(bb.w, bb.h) * 2 / d.w;
        p.fondPlan = { data: d.data, w: d.w, h: d.h, echelle: ech, x0: bb.x0 - Math.max(bb.w, bb.h) / 2, y0: bb.y1 + (d.h * ech - bb.h) / 2, opacite: 0.6 };
        touch({ calc: false }); rendre(); toast('Image importée. Cliquez sur « Calibrer » pour la mettre à l\'échelle.');
      }
      if (a === 'fond-calib') { PL.mode = 'calib'; PL.calib = []; dessinerPlan(); }
      if (a === 'fond-suppr') { p.fondPlan = null; if (PL.mode === 'fond') PL.mode = 'deplacer'; touch({ calc: false }); rendre(); }
      if (a === 'pt-suppr') supprimerPoint(+b.dataset.i);
    }
  };
  const r3 = (v) => (Array.isArray(v) ? v.map(r3) : Math.round(v * 1000) / 1000);
  const r3x = (v) => Math.round(v * 1000) / 1000;
  function supprimerPoint(i) {
    const p = P(); if (p.contour.length <= 3) return toast('Un bassin garde au moins 3 points.');
    snapshot(); p.contour.splice(i, 1); PL.sel = -1; touch({ immediat: true }); dessinerPlan(); tablePoints();
  }
  function w2s([x, y]) { return [PL.ox + x * PL.s, PL.oy - y * PL.s]; }
  function s2w(sx, sy) { return [(sx - PL.ox) / PL.s, (PL.oy - sy) / PL.s]; }
  function ajusterPlan() {
    const svg = $('#plan-svg'); if (!svg) return; const r = svg.getBoundingClientRect(); if (!r.width) return;
    const p = P(); const anc = +p.bache.ancrage || 0;
    const bb = B.bbox(p.contour); const pad = 60 + anc * 10;
    PL.s = Math.max(4, Math.min((r.width - 2 * pad) / (bb.w + 2 * anc || 1), (r.height - 2 * pad) / (bb.h + 2 * anc || 1)));
    PL.ox = r.width / 2 - (bb.x0 + bb.w / 2) * PL.s; PL.oy = r.height / 2 + (bb.y0 + bb.h / 2) * PL.s;
  }
  function zoomPlan(k, sx, sy) { const [wx, wy] = s2w(sx, sy); PL.s = Math.max(2, Math.min(800, PL.s * k)); PL.ox = sx - wx * PL.s; PL.oy = sy + wy * PL.s; PL.fit = false; dessinerPlan(); }
  function dessinerPlan(rapide) {
    const svg = $('#plan-svg'); if (!svg) return;
    const r = svg.getBoundingClientRect(); const W = r.width || 800, H = r.height || 500;
    if (PL.fit) { ajusterPlan(); }
    const p = P(); const pts = p.contour;
    let g = '';
    // grille adaptative
    const step = PL.s > 60 ? 0.5 : PL.s > 20 ? 1 : PL.s > 8 ? 2 : 5;
    const major = step * (step === 0.5 ? 2 : 5);
    const [wx0, wy1] = s2w(0, 0), [wx1, wy0] = s2w(W, H);
    for (let x = Math.floor(wx0 / step) * step; x <= wx1; x += step) { const sx = w2s([x, 0])[0]; g += `<line class="${Math.abs(x / major - Math.round(x / major)) < 1e-6 ? 'g-major' : 'g-minor'}" x1="${sx.toFixed(1)}" y1="0" x2="${sx.toFixed(1)}" y2="${H}"/>`; }
    for (let y = Math.floor(wy0 / step) * step; y <= wy1; y += step) { const sy = w2s([0, y])[1]; g += `<line class="${Math.abs(y / major - Math.round(y / major)) < 1e-6 ? 'g-major' : 'g-minor'}" x1="0" y1="${sy.toFixed(1)}" x2="${W}" y2="${sy.toFixed(1)}"/>`; }
    // fond de plan
    const fp = p.fondPlan;
    if (fp) { const [ix, iy] = w2s([fp.x0, fp.y0]); g += `<image href="${fp.data}" x="${ix.toFixed(1)}" y="${iy.toFixed(1)}" width="${(fp.w * fp.echelle * PL.s).toFixed(1)}" height="${(fp.h * fp.echelle * PL.s).toFixed(1)}" opacity="${fp.opacite || 0.6}" preserveAspectRatio="none"/>`; }
    const tf = (q) => w2s(q);
    const m = R && R.m;
    if (PL.rings && m && m.ok && pts.length >= 3) {
      const anc = B.offsetPolygon(pts, -(+p.bache.ancrage || 0)).pts;
      g += `<path class="anchor" d="${polyPath(anc, tf)}"/>`;
    }
    if (pts.length >= 3) g += `<path class="outline" d="${polyPath(pts, tf)}"/>`;
    if (PL.rings && m && m.ok) m.rings.slice(1).forEach((rg, i, a) => { g += `<path class="ring${i === a.length - 1 ? ' fond' : ''}" d="${polyPath(rg.pts, tf)}"/>`; });
    // cotes
    if (PL.cotes && pts.length >= 2) {
      const per = B.perimeter(pts);
      pts.forEach((a, i) => {
        const b = pts[(i + 1) % pts.length]; const L = B.dist(a, b);
        if (L * PL.s < 46 || (pts.length > 16 && L < per / 40)) return;
        const [x1, y1] = tf(a), [x2, y2] = tf(b);
        const nx = -(y2 - y1) / (L * PL.s), ny = (x2 - x1) / (L * PL.s);
        const cs = B.signedArea(pts) > 0 ? 1 : -1;
        g += `<text class="cote" x="${((x1 + x2) / 2 + nx * 14 * cs).toFixed(1)}" y="${((y1 + y2) / 2 + ny * 14 * cs + 4).toFixed(1)}" text-anchor="middle">${fr(L)}</text>`;
      });
      const bb = B.bbox(pts); const [ax] = tf([bb.x0, bb.y0]), [bx, by] = tf([bb.x1, bb.y0]);
      g += `<text class="lbl" x="${((ax + bx) / 2).toFixed(1)}" y="${(by + 34).toFixed(1)}" text-anchor="middle">hors tout ${fr(bb.w)} × ${fr(bb.h)} m</text>`;
    }
    pts.forEach((q, i) => { const [x, y] = tf(q); g += `<circle class="vtx${i === PL.sel ? ' sel' : ''}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i === PL.sel ? 7 : 5.5}"/>`; if (pts.length <= 30 || i === PL.sel) g += `<text class="cote" x="${(x + 8).toFixed(1)}" y="${(y - 8).toFixed(1)}">${i + 1}</text>`; });
    // mesure / calibration
    if ((PL.mode === 'mesurer' || PL.mode === 'calib') && PL.calib.length) {
      const [a, b] = PL.calib; const [x1, y1] = tf(a);
      g += `<circle class="calib" cx="${x1}" cy="${y1}" r="4"/>`;
      if (b) { const [x2, y2] = tf(b); g += `<line class="calib" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><circle class="calib" cx="${x2}" cy="${y2}" r="4"/><text class="cote" x="${(x1 + x2) / 2 + 6}" y="${(y1 + y2) / 2 - 6}">${fr(B.dist(a, b))} m</text>`; }
    }
    svg.innerHTML = g;
    const hints = { deplacer: 'Glissez un point pour le déplacer · glissez le fond pour vous déplacer · molette pour zoomer · double-clic sur un point pour le supprimer', ajouter: 'Cliquez près du bord pour insérer un point à cet endroit', supprimer: 'Cliquez sur un point pour le supprimer', mesurer: 'Cliquez deux points pour mesurer une distance', calib: 'Calibration : cliquez les deux extrémités d\'une distance connue sur l\'image', fond: 'Glissez pour déplacer l\'image de fond' };
    const h = $('#plan-hint'); if (h) h.textContent = hints[PL.mode] || '';
    if (!rapide) { const n = $('#nb-pts'); if (n) n.textContent = pts.length; }
  }
  function tablePoints() {
    const tb = $('#pts-body'); if (!tb) return;
    tb.innerHTML = P().contour.map(([x, y], i) => `<tr${i === PL.sel ? ' style="background:var(--water-2)"' : ''}><td class="mono">${i + 1}</td><td><input type="text" inputmode="decimal" data-i="${i}" data-c="0" value="${inV(r3x(x))}" aria-label="X du point ${i + 1}"></td><td><input type="text" inputmode="decimal" data-i="${i}" data-c="1" value="${inV(r3x(y))}" aria-label="Y du point ${i + 1}"></td><td><button class="btn sm" data-a="pt-suppr" data-i="${i}" aria-label="Supprimer le point ${i + 1}">${ico('trash')}</button></td></tr>`).join('');
  }
  function majAlertesPlan() { const el = $('#plan-alertes'); if (el) el.innerHTML = alertesHTML(R && R.m); }
  function evtPos(e) { const r = $('#plan-svg').getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function hitVertex(e) {
    const [sx, sy] = evtPos(e); let best = -1, bd = 11;
    P().contour.forEach((q, i) => { const [x, y] = w2s(q); const d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  const snap = (v) => (PL.aimant ? Math.round(v / PL.pas) * PL.pas : v);
  function planDown(e) {
    const svg = $('#plan-svg'); svg.setPointerCapture(e.pointerId);
    const [sx, sy] = evtPos(e); const w = s2w(sx, sy); const p = P();
    const i = hitVertex(e);
    if (PL.mode === 'mesurer' || PL.mode === 'calib') {
      if (PL.calib.length >= 2) PL.calib = [];
      PL.calib.push(w);
      if (PL.calib.length === 2 && PL.mode === 'calib') { dessinerPlan(); calibrer(); }
      dessinerPlan(); return;
    }
    if (PL.mode === 'fond' && p.fondPlan) { PL.drag = { type: 'fond', sx, sy, x0: p.fondPlan.x0, y0: p.fondPlan.y0 }; return; }
    if (PL.mode === 'supprimer') { if (i >= 0) supprimerPoint(i); return; }
    if (PL.mode === 'ajouter') {
      const c = p.contour; let bi = 0, bc = Infinity;
      for (let k = 0; k < c.length; k++) { const a = c[k], b = c[(k + 1) % c.length]; const cost = B.dist(a, w) + B.dist(w, b) - B.dist(a, b); if (cost < bc) { bc = cost; bi = k; } }
      snapshot(); c.splice(bi + 1, 0, [r3x(snap(w[0])), r3x(snap(w[1]))]); PL.sel = bi + 1; touch({ immediat: true }); dessinerPlan(); tablePoints();
      PL.drag = { type: 'pt', i: bi + 1, moved: false, snap: false }; return;
    }
    if (i >= 0) { PL.sel = i; PL.drag = { type: 'pt', i, moved: false }; dessinerPlan(true); return; }
    PL.sel = -1; PL.drag = { type: 'pan', sx, sy, ox: PL.ox, oy: PL.oy }; dessinerPlan(true);
  }
  function planMove(e) {
    if (!PL.drag) return;
    const [sx, sy] = evtPos(e);
    if (PL.drag.type === 'pan') { PL.ox = PL.drag.ox + sx - PL.drag.sx; PL.oy = PL.drag.oy + sy - PL.drag.sy; PL.fit = false; dessinerPlan(true); return; }
    if (PL.drag.type === 'fond') { const f = P().fondPlan; f.x0 = PL.drag.x0 + (sx - PL.drag.sx) / PL.s; f.y0 = PL.drag.y0 - (sy - PL.drag.sy) / PL.s; dessinerPlan(true); return; }
    if (PL.drag.type === 'pt') {
      if (!PL.drag.moved) { if (PL.drag.snap !== false) snapshot(); PL.drag.moved = true; }
      const w = s2w(sx, sy); P().contour[PL.drag.i] = [r3x(snap(w[0])), r3x(snap(w[1]))];
      PL.fit = false;
      try { R.m = B.metre(P()); } catch (er) { /* calcul partiel */ }
      dessinerPlan(true);
    }
  }
  function planUp() {
    if (!PL.drag) return;
    const d = PL.drag; PL.drag = null;
    if (d.type === 'pt' && d.moved) { touch({ immediat: true }); tablePoints(); }
    if (d.type === 'fond') touch({ calc: false });
  }
  async function calibrer() {
    const [a, b] = PL.calib; const dw = B.dist(a, b); if (dw < 1e-6) return;
    const v = await demander('Calibrer le fond de plan', 'Distance réelle entre les deux points (m)', ''); PL.calib = []; PL.mode = 'deplacer';
    if (v == null || !(num(v) > 0)) { rendre(); return; }
    const k = num(v) / dw; const f = P().fondPlan;
    f.echelle *= k; f.x0 = a[0] + (f.x0 - a[0]) * k; f.y0 = a[1] + (f.y0 - a[1]) * k;
    PL.fit = false; touch({ calc: false }); rendre(); toast('Fond de plan calibré. Redessinez le contour par-dessus.');
  }

  /* ===== PROFIL ===== */
  const PRESETS = {
    ornement: { nom: 'Bassin d\'ornement', fruit: 0.6, profondeurMax: 1.2, paliers: [{ nom: 'Palier plantes', profondeur: 0.25, largeur: 0.35 }, { nom: 'Palier nénuphars', profondeur: 0.6, largeur: 0.3 }] },
    mare: { nom: 'Mare naturelle (pentes douces)', fruit: 2, profondeurMax: 0.9, paliers: [{ nom: 'Zone humide', profondeur: 0.1, largeur: 0.6 }, { nom: 'Palier plantes', profondeur: 0.35, largeur: 0.5 }] },
    koi: { nom: 'Bassin à koïs', fruit: 0.3, profondeurMax: 1.6, paliers: [{ nom: 'Palier plantes', profondeur: 0.25, largeur: 0.3 }] },
    baignade: { nom: 'Baignade naturelle', fruit: 1, profondeurMax: 2, paliers: [{ nom: 'Lagunage', profondeur: 0.3, largeur: 1.2 }, { nom: 'Palier marche', profondeur: 1, largeur: 0.5 }] }
  };
  VUES.profil = {
    html() {
      const p = P(); const pr = p.profil;
      return `
      <div class="view-head"><div><h1>Profil et paliers</h1><p>La pente des berges, la profondeur et les banquettes à plantes. Le fruit est le recul horizontal pour 1 m de profondeur (1 = 45°).</p></div>
        <div class="acts">${Object.entries(PRESETS).map(([k, v]) => `<button class="btn sm" data-a="preset" data-v="${k}">${esc(v.nom)}</button>`).join('')}</div></div>
      <div class="grid g-side">
        <div class="stack">
          <div class="panel"><h3>Berges et profondeur</h3>
            <div class="fields">${fNum('profil.fruit', 'Fruit des berges', 'H/V', { aide: `≈ ${fr(deg(pr.fruit), 0)}° par rapport à l'horizontale` })}${fNum('profil.profondeurMax', 'Profondeur du fond', 'm')}${fNum('profil.revanche', 'Revanche (bord → eau)', 'm', { aide: 'Hauteur entre le bord et le niveau d\'eau' })}</div>
          </div>
          <div class="panel"><h3>Paliers</h3>
            <div class="tbl-wrap"><table><thead><tr><th>Nom</th><th class="n">Prof. (m)</th><th class="n">Largeur (m)</th><th></th></tr></thead><tbody>
            ${(pr.paliers || []).map((pa, i) => `<tr><td><input type="text" data-pal="${i}" data-c="nom" value="${esc(pa.nom)}" aria-label="Nom du palier"></td><td><input type="text" inputmode="decimal" data-pal="${i}" data-c="profondeur" value="${inV(pa.profondeur)}" aria-label="Profondeur"></td><td><input type="text" inputmode="decimal" data-pal="${i}" data-c="largeur" value="${inV(pa.largeur)}" aria-label="Largeur"></td><td><button class="btn sm" data-a="pal-suppr" data-i="${i}" aria-label="Supprimer le palier">${ico('trash')}</button></td></tr>`).join('') || '<tr><td colspan="4" class="note">Aucun palier.</td></tr>'}
            </tbody></table></div>
            <div class="row" style="margin-top:10px"><button class="btn sm" data-a="pal-ajout">${ico('plus')}Ajouter un palier</button></div>
          </div>
        </div>
        <div class="stack">
          <div class="panel" id="coupe"></div>
          <div class="big" id="profil-big"></div>
          <div id="profil-alertes" class="stack"></div>
        </div>
      </div>`;
    },
    apres(el) {
      el.querySelector('tbody').addEventListener('input', (e) => {
        const t = e.target; if (t.dataset.pal == null) return;
        const pa = P().profil.paliers[+t.dataset.pal]; pa[t.dataset.c] = t.dataset.c === 'nom' ? t.value : num(t.value); touch();
      });
      this.maj();
    },
    maj() {
      const p = P(); const m = R && R.m;
      const c = $('#coupe'); if (c) c.innerHTML = coupeSVG(p, R);
      const b = $('#profil-big');
      if (b) b.innerHTML = m && m.ok ? `<div><small>Pente</small><b>${fr(m.pente, 0)}<i>°</i></b><em>fruit ${fr(m.fruit)}</em></div><div><small>Fond</small><b>${fr(m.fond, 1)}<i>m²</i></b></div><div><small>Paliers</small><b>${fr(m.paliers, 1)}<i>m²</i></b></div><div><small>Berges</small><b>${fr(m.talus, 1)}<i>m²</i></b></div><div><small>Volume d'eau</small><b>${fr(m.volumeEau, 2)}<i>m³</i></b><em>${fr(m.volumeEau * 1000, 0)} litres</em></div>` : '';
      const a = $('#profil-alertes'); if (a) a.innerHTML = alertesHTML(m);
      const aide = $('#f-profil-fruit'); if (aide) { const em = aide.closest('.field').querySelector('em'); if (em) em.textContent = `≈ ${fr(deg(p.profil.fruit), 0)}° par rapport à l'horizontale`; }
    },
    action(a, b) {
      const pr = P().profil;
      if (a === 'pal-ajout') { const last = pr.paliers[pr.paliers.length - 1]; pr.paliers.push({ nom: 'Palier ' + (pr.paliers.length + 1), profondeur: Math.min(pr.profondeurMax - 0.1, (last ? last.profondeur : 0) + 0.3), largeur: 0.3 }); touch({ immediat: true }); rendre(); }
      if (a === 'pal-suppr') { pr.paliers.splice(+b.dataset.i, 1); touch({ immediat: true }); rendre(); }
      if (a === 'preset') { const v = PRESETS[b.dataset.v]; Object.assign(pr, { fruit: v.fruit, profondeurMax: v.profondeurMax, paliers: JSON.parse(JSON.stringify(v.paliers)) }); const u = { ornement: 'ornement', mare: 'naturel', koi: 'koi', baignade: 'baignade' }[b.dataset.v]; P().equipement.usage = u; touch({ immediat: true }); rendre(); toast('Profil « ' + v.nom + ' » appliqué.'); }
    }
  };

  /* ===== VUE 3D ===== */
  let V3 = null;
  VUES.v3d = {
    html() {
      return `
      <div class="view-head"><div><h1>Vue 3D</h1><p>Glissez pour tourner, clic droit ou Maj + glisser pour déplacer, molette pour zoomer. Les lés de bâche sont posés d'après le calepinage.</p></div>
        <div class="acts"><button class="btn" data-a="img3d">${ico('down')}Exporter l'image</button></div></div>
      <div class="v3d" id="v3d">
        <div class="tools3d"><div class="seg"><button data-a="vue3" data-v="34">3/4</button><button data-a="vue3" data-v="dessus">Dessus</button><button data-a="vue3" data-v="coupe">Face</button></div>
        <div class="seg"><button data-a="tog3" data-v="eau" class="on">Eau</button><button data-a="tog3" data-v="les" class="on">Lés</button><button data-a="tog3" data-v="sol" class="on">Sol</button></div></div>
        <div class="legend3d" id="leg3d"></div>
      </div>
      <div id="alertes3d" class="stack" style="margin-top:12px"></div>`;
    },
    apres() {
      const box = $('#v3d');
      V3 = window.Vue3D.create(box, { materiau: P().bache.materiau });
      this.maj();
    },
    maj() {
      if (!V3) return;
      V3.build(P(), R);
      const m = R && R.m; const c = R && R.cal;
      const l = $('#leg3d'); if (l) l.textContent = m && m.ok ? `${P().bache.materiau} · ${c ? c.cal.n + ' lé(s) de ' + String(c.produit.largeur).replace('.', ',') + ' m' : ''} · eau à −${fr(m.revanche)} m · profondeur ${fr(m.dmax)} m` : '';
      const a = $('#alertes3d'); if (a) a.innerHTML = erreursHTML(m);
    },
    quitter() { if (V3) { V3.detruire(); V3 = null; } },
    async action(a, b) {
      if (!V3) return;
      if (a === 'vue3') V3.vue(b.dataset.v);
      if (a === 'tog3') { const on = !b.classList.contains('on'); b.classList.toggle('on', on); V3.set(b.dataset.v, on); V3.build(P(), R); }
      if (a === 'img3d') { const d = V3.image(); const bin = atob(d.split(',')[1]); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); await PF.fichier(nomFichier(P().nom) + '-3d.png', u.buffer, 'image/png').catch((e) => toast(e.message)); }
    }
  };

  /* ===== MÉTRÉ ===== */
  VUES.metre = {
    html() {
      return `
      <div class="view-head"><div><h1>Métré bâche</h1><p>Surfaces réelles mesurées en 3D sur le profil, plus l'ancrage, la réserve pour les plis et la marge.</p></div>
        <div class="acts"><button class="btn" data-a="export-pdf">${ico('down')}${PF.peutPDF ? 'Rapport PDF' : 'Rapport'}</button><button class="btn" data-a="export-xls">${ico('down')}Excel</button><button class="btn" data-a="export-csv">${ico('down')}CSV</button></div></div>
      <div class="grid g-side">
        <div class="stack"><div class="panel"><h3>Hypothèses</h3><div class="fields">
          ${fSel('bache.materiau', 'Matériau', [['EPDM', 'EPDM (caoutchouc)'], ['PVC', 'PVC'], ['PEHD', 'PEHD']])}
          ${fNum('bache.ancrage', 'Ancrage par rive', 'm', { aide: 'Retour de bâche au-delà du bord' })}
          ${fNum('bache.plisPct', 'Réserve plis', '%', { aide: 'Courbes et angles' })}
          ${fNum('bache.margePct', 'Marge de sécurité', '%')}
          ${fSel('bache.methode', 'Débord de la bâche', [['metier', 'Formule métier (profondeur maxi)'], ['developpee', 'Développé réel des berges']], { aide: 'La formule métier est la plus prudente' })}
          </div>
          <div class="stack" style="margin-top:12px;gap:8px">${fChk('bache.geotextile', 'Géotextile de protection dessous')}${fChk('bache.geotextileDessus', 'Géotextile aussi dessus (galets, passage)')}</div>
        </div></div>
        <div class="stack" id="metre-res"></div>
      </div>`;
    },
    apres() { this.maj(); },
    maj() {
      const el = $('#metre-res'); if (!el) return; const m = R && R.m; const p = P();
      if (!m || !m.ok) { el.innerHTML = erreursHTML(m); return; }
      const fm = m.formuleMetier, anc = +p.bache.ancrage || 0;
      el.innerHTML = `
        <div class="big">
          <div><small>Surface en plan</small><b>${fr(m.surfacePlan)}<i>m²</i></b><em>périmètre ${fr(m.perimetre)} m</em></div>
          <div><small>Surface mouillée</small><b>${fr(m.mouillee)}<i>m²</i></b><em>fond + paliers + berges</em></div>
          <div><small>Développée</small><b>${fr(m.developpee)}<i>m²</i></b><em>avec ancrage et plis</em></div>
          <div><small>À prévoir</small><b>${fr(m.aPrevoir)}<i>m²</i></b><em>marge ${fr(p.bache.margePct, 0)} % incluse</em></div>
        </div>
        <div class="panel flush"><div class="tbl-wrap"><table>
          <thead><tr><th>Zone</th><th class="n">Profondeur</th><th class="n">Pente</th><th class="n">Surface en plan</th><th class="n">Surface réelle</th></tr></thead>
          <tbody>${m.zones.map((z) => `<tr><td>${esc(z.type)}</td><td class="n">${z.de === z.a ? fr(z.a) : fr(z.de) + ' → ' + fr(z.a)} m</td><td class="n">${z.pente ? fr(z.pente, 0) + '°' : '—'}</td><td class="n">${fr(z.plan)} m²</td><td class="n">${fr(z.surface)} m²</td></tr>`).join('')}
          <tr class="sub"><td>Ancrage (${fr(m.perimetre)} m × ${fr(anc)} m)</td><td></td><td></td><td></td><td class="n">${fr(m.ancrage)} m²</td></tr>
          <tr class="sub"><td>Réserve plis (${fr(p.bache.plisPct, 0)} %)</td><td></td><td></td><td></td><td class="n">${fr(m.plis)} m²</td></tr>
          <tr class="tot"><td>Surface développée</td><td></td><td></td><td></td><td class="n">${fr(m.developpee)} m²</td></tr>
          <tr class="sub"><td>Avec marge de ${fr(p.bache.margePct, 0)} %</td><td></td><td></td><td></td><td class="n">${fr(m.aPrevoir)} m²</td></tr></tbody></table></div></div>
        <div class="grid g2">
          <div class="panel"><h3>Formule métier (contrôle)</h3>
            <p class="mono" style="margin:0 0 6px">L = ${fr(m.minRect.L)} + 2 × ${fr(m.dmax)} + 2 × ${fr(anc)} = <b>${fr(fm.L)} m</b></p>
            <p class="mono" style="margin:0 0 6px">l = ${fr(m.minRect.W)} + 2 × ${fr(m.dmax)} + 2 × ${fr(anc)} = <b>${fr(fm.W)} m</b></p>
            <p class="note" style="margin:0">Bâche d'une pièce : ${fr(fm.L)} × ${fr(fm.W)} = <b>${fr(fm.L * fm.W)} m²</b>. Longueur et largeur prises dans le rectangle le plus serré autour du bassin (orienté à ${m.minRect.angleLong}°).</p>
          </div>
          <div class="panel"><h3>Bâche retenue</h3>${R.cal ? `<p style="margin:0 0 6px"><b>${esc(R.cal.produit.nom)}</b></p><p class="note" style="margin:0">${R.cal.cal.n} lé${R.cal.cal.n > 1 ? 's' : ''} · ${fr(R.cal.cal.surfaceAchat)} m² achetés · rendement ${fr(R.cal.cal.rendement * 100, 0)} %${R.cal.cal.jonction ? ` · ${fr(R.cal.cal.jonction)} ml de jonction` : ' · sans jonction'}</p><p style="margin:10px 0 0"><button class="btn sm" data-a="aller" data-v="calepinage">Voir le calepinage</button></p>` : '<p class="note">Aucun produit de ce matériau dans le catalogue.</p>'}
          ${R.geo ? `<p class="note" style="margin:10px 0 0">Géotextile : ${esc(R.geo.produit.nom)} · ${fr(R.geo.cal.surfaceAchat * (p.bache.geotextileDessus ? 2 : 1))} m²</p>` : ''}</div>
        </div>
        ${alertesHTML(m)}`;
    }
  };

  /* ===== CALEPINAGE ===== */
  VUES.calepinage = {
    html() {
      const p = P(); const mat = p.bache.materiau;
      const prods = S.catalogue.filter((x) => x.cat === 'bache' && x.materiau === mat);
      return `
      <div class="view-head"><div><h1>Calepinage</h1><p>Découpe de la bâche en lés, avec l'orientation la plus économique. Chaque lé couvre la berge jusqu'au bout de l'ancrage.</p></div>
        <div class="acts"><button class="btn" data-a="export-pdf">${ico('down')}${PF.peutPDF ? 'Rapport PDF' : 'Rapport'}</button></div></div>
      <div class="grid g-side">
        <div class="stack"><div class="panel"><h3>Options de découpe</h3><div class="fields">
          ${fSel('bache.materiau', 'Matériau', [['EPDM', 'EPDM'], ['PVC', 'PVC'], ['PEHD', 'PEHD']])}
          ${fSel('calepinage.produitId', 'Largeur de rouleau', [['auto', 'La plus économique']].concat(prods.map((x) => [x.id, x.nom])))}
          ${fSel('calepinage.orientation', 'Orientation des lés', [['auto', 'Automatique'], ['0', '0°'], ['15', '15°'], ['30', '30°'], ['45', '45°'], ['60', '60°'], ['75', '75°'], ['90', '90°'], ['105', '105°'], ['120', '120°'], ['135', '135°'], ['150', '150°'], ['165', '165°']])}
          ${fNum('calepinage.recouvrement', 'Recouvrement entre lés', 'm', { aide: 'EPDM 0,075 · PVC 0,05 · PEHD 0,10' })}
          ${fNum('calepinage.coupe', 'Surlongueur de coupe', 'm', { aide: 'À chaque bout de lé' })}
          ${fNum('calepinage.chuteMin', 'Chute réutilisable dès', 'm')}
          </div>
          <div class="stack" style="margin-top:12px;gap:8px">${fChk('calepinage.venteCoupe', 'Vente à la coupe (au mètre linéaire)')}</div>
          <p class="note" style="margin:8px 0 0">Décochez pour acheter des rouleaux entiers : le logiciel range les coupes dans les rouleaux et liste les chutes.</p>
        </div></div>
        <div class="stack" id="cal-res"></div>
      </div>`;
    },
    apres() { this.maj(); },
    maj() {
      const el = $('#cal-res'); if (!el) return; const m = R && R.m; const p = P();
      if (!m || !m.ok) { el.innerHTML = erreursHTML(m); return; }
      if (!R.cal) { el.innerHTML = '<div class="alert warn">Aucun rouleau de ce matériau dans le catalogue.</div>'; return; }
      const c = R.cal.cal, prod = R.cal.produit;
      // comparatif de toutes les largeurs
      const mat = p.bache.materiau; const opts = { orientation: p.calepinage.orientation, recouvrement: p.calepinage.recouvrement, coupe: p.calepinage.coupe, venteCoupe: p.calepinage.venteCoupe, chuteMin: p.calepinage.chuteMin };
      const pj = S.catalogue.find((x) => x.id === (mat === 'EPDM' ? 'jonction-epdm' : mat === 'PVC' ? 'soudure-pvc' : 'soudure-pehd'));
      const comp = S.catalogue.filter((x) => x.cat === 'bache' && x.materiau === mat).map((x) => {
        const k = B.calepinage(p, m, { largeur: +x.largeur, longueur: +x.longueur || 0 }, opts);
        return { x, k, cout: k.surfaceAchat * (+x.prix || 0) + k.jonction * (pj ? +pj.prix : 0) };
      });
      const best = comp.reduce((a, b) => (b.cout < a.cout ? b : a), comp[0]);
      el.innerHTML = `
        <div class="big">
          <div><small>Rouleau</small><b>${fr(prod.largeur)}<i>m</i></b><em>${esc(prod.nom)}</em></div>
          <div><small>Lés</small><b>${c.n}</b><em>orientation ${c.angle}°</em></div>
          <div><small>Achat</small><b>${fr(c.surfaceAchat, 1)}<i>m²</i></b><em>${p.calepinage.venteCoupe ? fr(c.achatML) + ' ml à la coupe' : c.nbRouleaux + ' rouleau(x) de ' + fr(prod.longueur) + ' m'}</em></div>
          <div><small>Rendement</small><b>${fr(c.rendement * 100, 0)}<i>%</i></b><em>surface utile / achetée</em></div>
          <div><small>Jonctions</small><b>${fr(c.jonction, 1)}<i>ml</i></b><em>${c.transversales ? c.transversales + ' raccord(s) en bout' : c.n > 1 ? 'longitudinales' : 'pièce unique'}</em></div>
        </div>
        <div class="panel">${calepinageSVG(p, R)}</div>
        <div class="grid g2">
          <div class="panel flush"><div class="tbl-wrap"><table><thead><tr><th>Lé</th><th class="n">Longueur</th><th class="n">Largeur</th><th class="n">Surface</th></tr></thead><tbody>
            ${c.les.map((l) => `<tr><td>Lé ${l.i}</td><td class="n">${fr(l.longueur)} m</td><td class="n">${fr(prod.largeur)} m</td><td class="n">${fr(l.longueur * prod.largeur)} m²</td></tr>`).join('')}
            <tr class="tot"><td>Total</td><td class="n">${fr(c.les.reduce((s, l) => s + l.longueur, 0))} m</td><td></td><td class="n">${fr(c.les.reduce((s, l) => s + l.longueur * prod.largeur, 0))} m²</td></tr></tbody></table></div></div>
          <div class="panel"><h3>${p.calepinage.venteCoupe ? 'Commande à la coupe' : 'Rouleaux et chutes'}</h3>${p.calepinage.venteCoupe ? `<p class="note" style="margin:0">Commander ${c.les.length} coupe(s) en ${fr(prod.largeur)} m : ${c.les.map((l) => fr(l.longueur) + ' m').join(' · ')}.</p>` : rouleauxSVG(c, prod) + (c.chutes.length ? `<p class="note">Chutes réutilisables : ${c.chutes.map((x) => `rouleau ${x.rouleau} : ${fr(x.longueur)} m (${fr(x.surface)} m²)`).join(' · ')}</p>` : '<p class="note">Pas de chute réutilisable.</p>')}</div>
        </div>
        <div class="panel flush"><div style="padding:14px 16px 0"><h3>Comparatif des largeurs de rouleau</h3></div><div class="tbl-wrap"><table><thead><tr><th>Rouleau</th><th class="n">Lés</th><th class="n">Achat</th><th class="n">Jonctions</th><th class="n">Rendement</th><th class="n">Coût estimé</th><th></th></tr></thead><tbody>
          ${comp.map(({ x, k, cout }) => `<tr${x.id === prod.id ? ' style="background:var(--water-2)"' : ''}><td>${esc(x.nom)}</td><td class="n">${k.n}</td><td class="n">${fr(k.surfaceAchat, 1)} m²</td><td class="n">${fr(k.jonction, 1)} ml</td><td class="n">${fr(k.rendement * 100, 0)} %</td><td class="n">${eur(cout)}</td><td>${x === best.x ? '<span class="pill ok">Le moins cher</span>' : ''}</td></tr>`).join('')}
        </tbody></table></div></div>
        ${R.geo ? `<div class="alert info">Géotextile : ${esc(R.geo.produit.nom)} — ${R.geo.cal.n} bande(s), ${fr(R.geo.cal.surfaceAchat * (p.bache.geotextileDessus ? 2 : 1), 1)} m² (recouvrement ${fr(p.bache.geotextileRecouvrement)} m).</div>` : ''}`;
    }
  };
  function rouleauxSVG(c, prod) {
    const L = +prod.longueur || 1; const w = 560, rh = 22, gap = 8, h = c.rouleaux.length * (rh + gap) + 10;
    let g = '';
    c.rouleaux.forEach((r, i) => {
      const y = 5 + i * (rh + gap); let x = 90; const s = (w - 100) / L;
      g += `<text class="cote" x="0" y="${y + 15}">Rouleau ${r.n}</text><rect class="roll-bg" x="90" y="${y}" width="${L * s}" height="${rh}"/>`;
      r.coupes.forEach((cp) => { g += `<rect class="roll-cut" x="${x}" y="${y}" width="${cp.longueur * s}" height="${rh}"/><text class="cote" x="${x + 4}" y="${y + 15}">Lé ${cp['lé']} · ${fr(cp.longueur, 1)}</text>`; x += cp.longueur * s; });
      if (r.reste > 0.05) g += `<rect class="roll-waste" x="${x}" y="${y}" width="${r.reste * s}" height="${rh}"/>`;
    });
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Découpe des rouleaux">${g}</svg>`;
  }

  /* ===== TERRASSEMENT ===== */
  VUES.terrassement = {
    html() {
      return `
      <div class="view-head"><div><h1>Terrassement et eau</h1><p>Volume à creuser, foisonnement, camions, sable de pose et remplissage.</p></div></div>
      <div class="grid g-side">
        <div class="stack"><div class="panel"><h3>Hypothèses</h3><div class="fields">
          ${fNum('terrassement.foisonnement', 'Foisonnement', '%', { aide: 'Terre végétale 15-25 %, argile 30-40 %' })}
          ${fNum('terrassement.camion', 'Capacité du camion', 'm³')}
          ${fNum('terrassement.sable', 'Sable sous bâche', 'm', { aide: 'Épaisseur sur fond et paliers' })}
          ${fNum('terrassement.trancheeLargeur', 'Tranchée d\'ancrage : largeur', 'm')}
          ${fNum('terrassement.trancheeProfondeur', 'Tranchée d\'ancrage : profondeur', 'm')}
          ${fNum('terrassement.rendementPelle', 'Rendement mini-pelle', 'm³/h')}
          ${fNum('terrassement.regalageSurPlace', 'Terre régalée sur place', 'm³', { aide: 'Ce qui reste sur le terrain (buttes, talus)' })}
          ${fNum('terrassement.debitRemplissage', 'Débit du tuyau', 'm³/h', { aide: 'Arrosage courant ≈ 1,2 m³/h' })}
          </div>
          <div class="stack" style="margin-top:12px;gap:8px">${fChk('terrassement.reutiliser', 'Réutiliser la terre pour remblayer la tranchée')}</div>
        </div></div>
        <div class="stack" id="terr-res"></div>
      </div>`;
    },
    apres() { if (P().terrassement.debitRemplissage == null) P().terrassement.debitRemplissage = 1.2; this.maj(); },
    maj() {
      const el = $('#terr-res'); if (!el) return; const m = R && R.m; const t = R && R.terr; const p = P();
      if (!m || !m.ok) { el.innerHTML = erreursHTML(m); return; }
      const deb = +p.terrassement.debitRemplissage || 1.2; const hRemp = m.volumeEau / deb;
      const evap = m.surfaceEau * 0.006;
      el.innerHTML = `
        <div class="big">
          <div><small>À creuser</small><b>${fr(t.enPlace, 1)}<i>m³</i></b><em>volume en place</em></div>
          <div><small>Foisonné</small><b>${fr(t.foisonne, 1)}<i>m³</i></b><em>+${fr(p.terrassement.foisonnement, 0)} %</em></div>
          <div><small>À évacuer</small><b>${fr(t.aEvacuer, 1)}<i>m³</i></b><em>${t.rotations} rotation${t.rotations > 1 ? 's' : ''} de ${fr(p.terrassement.camion, 0)} m³</em></div>
          <div><small>Mini-pelle</small><b>${fr(t.heuresPelle, 1)}<i>h</i></b><em>≈ ${fr(t.joursPelle, 1)} jour(s) de 7 h</em></div>
        </div>
        <div class="panel flush"><div class="tbl-wrap"><table><thead><tr><th>Poste</th><th class="n">Quantité</th></tr></thead><tbody>
          <tr><td>Fouille du bassin (berges, paliers, fond)</td><td class="n">${fr(t.trou)} m³</td></tr>
          <tr><td>Surprofondeur pour le sable (${fr(p.terrassement.sable * 100, 0)} cm)</td><td class="n">${fr(t.sable)} m³</td></tr>
          <tr><td>Tranchée d'ancrage (${fr(m.perimetre)} m × ${fr(p.terrassement.trancheeLargeur)} × ${fr(p.terrassement.trancheeProfondeur)})</td><td class="n">${fr(t.tranchee)} m³</td></tr>
          <tr class="tot"><td>Total en place</td><td class="n">${fr(t.enPlace)} m³</td></tr>
          <tr class="sub"><td>Sable 0/4 à commander (densité 1,5)</td><td class="n">${fr(t.sableT)} t</td></tr></tbody></table></div></div>
        <div class="panel"><h3>Eau</h3>
          <div class="big" style="border:0">
            <div><small>Volume d'eau</small><b>${fr(m.volumeEau, 2)}<i>m³</i></b><em>${fr(m.volumeEau * 1000, 0)} litres</em></div>
            <div><small>Surface d'eau</small><b>${fr(m.surfaceEau, 1)}<i>m²</i></b></div>
            <div><small>Remplissage</small><b>${fr(hRemp, 1)}<i>h</i></b><em>au débit de ${fr(deb, 1)} m³/h</em></div>
            <div><small>Évaporation d'été</small><b>${fr(evap * 1000, 0)}<i>L/j</i></b><em>≈ 6 mm par jour (estimation)</em></div>
          </div>
        </div>`;
    }
  };

  /* ===== ÉQUIPEMENT ===== */
  VUES.equipement = {
    html() {
      return `
      <div class="view-head"><div><h1>Équipement</h1><p>Pompe, filtration, UV, skimmer et plantes calculés d'après le volume d'eau. Ce sont des règles de dimensionnement indicatives, à valider avec la notice du fabricant.</p></div></div>
      <div class="grid g-side">
        <div class="stack">
          <div class="panel"><h3>Usage du bassin</h3><div class="fields">
            ${fSel('equipement.usage', 'Type de bassin', Object.entries(B.USAGES).map(([k, u]) => [k, u.nom]))}
            ${fNum('equipement.renouvellement', 'Renouvellement imposé', 'h', { aide: '0 = valeur conseillée pour l\'usage' })}
            ${fNum('equipement.hmt', 'Hauteur de refoulement', 'm', { aide: 'Dénivelé jusqu\'au filtre + pertes' })}
          </div>
          <div class="stack" style="margin-top:12px;gap:8px">${fChk('equipement.skimmer', 'Skimmer')}${fChk('equipement.uv', 'Stérilisateur UV')}${fChk('equipement.vidange', 'Vidange de fond')}${fChk('equipement.solaire', 'Pompe solaire')}</div></div>
          <div class="panel"><h3>Plantes et minéraux</h3><div class="fields">
            ${fNum('equipement.densites.palier', 'Plantes de palier', 'u/m²')}
            ${fNum('equipement.densites.nenupharM2', 'Un nénuphar pour', 'm²')}
            ${fNum('equipement.densites.oxygenantes', 'Oxygénantes', 'u/m²', { aide: 'Par m² de surface d\'eau' })}
            ${fNum('equipement.densites.bergeMl', 'Plantes de berge', 'u/ml')}
            ${fNum('equipement.couvrirBergesPct', 'Berges couvertes de galets', '%')}
            ${fNum('equipement.galetsEpaisseur', 'Épaisseur des galets', 'm')}
          </div><div class="stack" style="margin-top:12px;gap:8px">${fChk('equipement.couvrirFond', 'Galets aussi sur le fond')}</div></div>
        </div>
        <div class="stack" id="eq-res"></div>
      </div>`;
    },
    apres() { this.maj(); },
    maj() {
      const el = $('#eq-res'); if (!el) return; const m = R && R.m; const e = R && R.eq; const p = P();
      if (!m || !m.ok) { el.innerHTML = erreursHTML(m); return; }
      const pompes = S.catalogue.filter((x) => x.cat === 'pompe' && (!!x.solaire === !!p.equipement.solaire));
      el.innerHTML = `
        <div class="big">
          <div><small>Débit nécessaire</small><b>${fr(e.debitRequis, 2)}<i>m³/h</i></b><em>${fr(m.volumeEau, 1)} m³ renouvelés en ${fr(e.renouv, 1)} h</em></div>
          <div><small>Filtre</small><b>${fr(e.capaFiltre, 1)}<i>m³</i></b><em>capacité mini</em></div>
          <div><small>UV</small><b>${fr(e.uvW, 0)}<i>W</i></b><em>${e.uvW ? 'puissance mini' : 'pas nécessaire'}</em></div>
          <div><small>Skimmer</small><b>${e.nbSkimmer}</b><em>${e.traversees} traversée(s) de paroi</em></div>
        </div>
        <div class="panel flush"><div class="tbl-wrap"><table><thead><tr><th>Équipement conseillé</th><th>Pourquoi</th><th class="n">Prix catalogue</th></tr></thead><tbody>
          <tr><td>${e.pompe ? esc(e.pompe.p.nom) : '<span class="pill bad">Aucune pompe suffisante</span>'}</td><td class="note">${e.pompe ? `${fr(e.pompe.q, 1)} m³/h réels à ${fr(e.hmt, 1)} m de hauteur (${e.pompe.p.watts} W)` : 'Ajoutez une pompe plus puissante au catalogue'}</td><td class="n">${e.pompe ? eur(e.pompe.p.prix) : ''}</td></tr>
          <tr><td>${e.filtre ? esc(e.filtre.nom) : '<span class="pill warn">Aucun filtre adapté</span>'}</td><td class="note">Capacité ≥ ${fr(e.capaFiltre, 1)} m³${e.pompe ? `, accepte ${fr(e.pompe.q, 1)} m³/h` : ''}</td><td class="n">${e.filtre ? eur(e.filtre.prix) : ''}</td></tr>
          ${e.uvW ? `<tr><td>${e.uv ? esc(e.uv.nom) : '<span class="pill warn">Aucun UV assez puissant</span>'}</td><td class="note">${fr(B.USAGES[p.equipement.usage].uvWm3, 0)} W par m³ d'eau</td><td class="n">${e.uv ? eur(e.uv.prix) : ''}</td></tr>` : ''}
          ${e.panneauW ? `<tr><td>Panneau solaire ${e.panneauW} W</td><td class="note">1,5 × la puissance de la pompe (ensoleillement variable)</td><td class="n"></td></tr>` : ''}
        </tbody></table></div></div>
        <div class="panel flush"><div style="padding:14px 16px 0"><h3>Pompes du catalogue à ${fr(e.hmt, 1)} m de hauteur</h3></div><div class="tbl-wrap"><table><thead><tr><th>Pompe</th><th class="n">Débit annoncé</th><th class="n">Débit réel</th><th class="n">Conso.</th><th></th></tr></thead><tbody>
          ${pompes.map((x) => { const q = B.debitReel(x, e.hmt); return `<tr><td>${esc(x.nom)}</td><td class="n">${fr(x.debit, 1)} m³/h</td><td class="n">${fr(q, 1)} m³/h</td><td class="n">${x.watts} W</td><td>${q >= e.debitRequis ? (e.pompe && e.pompe.p.id === x.id ? '<span class="pill ok">Conseillée</span>' : '<span class="pill">Suffisante</span>') : '<span class="pill warn">Trop faible</span>'}</td></tr>`; }).join('')}
        </tbody></table></div></div>
        <div class="grid g2">
          <div class="panel"><h3>Plantes</h3><table><tbody>
            <tr><td>Plantes de palier (${fr(m.paliers, 1)} m²)</td><td class="n">${e.plantesPalier}</td></tr>
            <tr><td>Nénuphars${m.dmax < 0.5 ? ' (trop peu profond)' : ''}</td><td class="n">${e.nenuphars}</td></tr>
            <tr><td>Oxygénantes (bottes)</td><td class="n">${e.oxygenantes}</td></tr>
            <tr><td>Plantes de berge (${fr(m.perimetre, 1)} ml)</td><td class="n">${e.berge}</td></tr></tbody></table></div>
          <div class="panel"><h3>Galets de couverture</h3><p class="mono" style="margin:0">${fr(e.surfGalets, 1)} m² × ${fr(p.equipement.galetsEpaisseur)} m × 1,6 t/m³ = <b>${fr(e.galetsT, 2)} t</b></p><p class="note">Les galets protègent la bâche des UV et cachent les plis. Prévoir un géotextile dessus s'il y a beaucoup de galets.</p></div>
        </div>`;
    }
  };

  /* ===== DEVIS ===== */
  function regenererDevis(force) {
    const p = P(); if (!R || !R.auto) return;
    const lignes = p.devis.lignes || [];
    const manuelles = lignes.filter((l) => !l.auto);
    const verrous = new Map(force ? [] : lignes.filter((l) => l.auto && l.verrou).map((l) => [l.ref || l.id, l]));
    const vus = new Set();
    const auto = R.auto.map((l) => { const k = l.ref || l.id; vus.add(k); return verrous.get(k) || l; });
    verrous.forEach((l, k) => { if (!vus.has(k)) auto.push(l); });
    p.devis.lignes = auto.concat(manuelles);
  }
  VUES.devis = {
    html() {
      const p = P(); const d = p.devis;
      if (!d.numero) d.numero = 'DEV-' + new Date().getFullYear() + '-' + String(S.projets.indexOf(p) + 1).padStart(3, '0');
      if (!d.lignes || !d.lignes.length) regenererDevis(true);
      return `
      <div class="view-head"><div><h1>Devis</h1><p>Les quantités viennent du métré, les prix du catalogue (prix d'achat). La marge s'applique pour obtenir le prix de vente.</p></div>
        <div class="acts"><button class="btn" data-a="devis-maj" title="Les lignes automatiques suivent déjà le métré ; ce bouton remet aussi les lignes verrouillées">${ico('refresh')}Tout recalculer</button><button class="btn pri" data-a="devis-pdf">${ico('down')}${PF.peutPDF ? 'Devis PDF' : 'Devis (HTML)'}</button><button class="btn" data-a="export-xls">${ico('down')}Excel</button></div></div>
      <div class="panel"><div class="fields">
        ${fTxt('devis.numero', 'N° de devis')}${fTxt('devis.objet', 'Objet')}${fNum('devis.validite', 'Validité', 'jours')}
        ${fNum('devis.margePct', 'Marge sur achat', '%')}${fNum('devis.remisePct', 'Remise', '%')}
        ${fSel('devis.tvaPct', 'TVA', [['20', '20 %'], ['10', '10 %'], ['5.5', '5,5 %'], ['0', 'Sans TVA']], { t: 'num' })}
      </div><div style="margin-top:12px">${fTxt('devis.conditions', 'Conditions de paiement', { multi: true })}</div></div>
      <div class="panel flush" style="margin-top:16px"><div class="tbl-wrap"><table id="devis-tbl"><thead><tr><th>Poste</th><th>Désignation</th><th class="n">Qté</th><th>Unité</th><th class="n">PU achat</th><th class="n">PU vente</th><th class="n">Total HT</th><th></th></tr></thead><tbody id="devis-body"></tbody></table></div>
      <div class="row" style="padding:12px 16px"><button class="btn sm" data-a="ligne-ajout">${ico('plus')}Ajouter une ligne</button><span class="note">Les lignes « Auto » suivent le métré. Une ligne modifiée à la main est verrouillée et n'est plus recalculée.</span></div></div>
      <div class="grid g2" style="margin-top:16px"><div></div><div class="panel" id="devis-tot"></div></div>`;
    },
    apres(el) {
      this.lignes();
      $('#devis-body', el).addEventListener('input', (e) => {
        const t = e.target; const id = t.dataset.l; if (!id) return;
        const l = P().devis.lignes.find((x) => x.id === id); if (!l) return;
        l[t.dataset.c] = t.dataset.c === 'designation' || t.dataset.c === 'unite' || t.dataset.c === 'cat' ? t.value : num(t.value);
        l.verrou = true; touch({ calc: false }); this.totaux(); const tr = t.closest('tr'); const tt = B.totaux(P().devis).lignes.find((x) => x.id === id);
        if (tr && tt) { tr.querySelector('.pv').textContent = eur(tt.puVente); tr.querySelector('.tt').textContent = eur(tt.total); const lk = tr.querySelector('.lk'); if (lk) lk.innerHTML = '<span class="pill warn">Verrouillée</span>'; }
        majKpis();
      });
    },
    lignes() {
      const tb = $('#devis-body'); if (!tb) return;
      const t = B.totaux(P().devis);
      tb.innerHTML = t.lignes.map((l) => `<tr>
        <td><input type="text" data-l="${l.id}" data-c="cat" value="${esc(l.cat || '')}" aria-label="Poste" style="width:120px"></td>
        <td><input type="text" data-l="${l.id}" data-c="designation" value="${esc(l.designation)}" aria-label="Désignation" style="min-width:240px"></td>
        <td><input type="text" inputmode="decimal" data-l="${l.id}" data-c="qte" value="${inV(l.qte)}" aria-label="Quantité" style="width:80px;text-align:right"></td>
        <td><input type="text" data-l="${l.id}" data-c="unite" value="${esc(l.unite)}" aria-label="Unité" style="width:56px"></td>
        <td><input type="text" inputmode="decimal" data-l="${l.id}" data-c="pu" value="${inV(l.pu)}" aria-label="Prix unitaire d'achat" style="width:90px;text-align:right"></td>
        <td class="n pv">${eur(l.puVente)}</td><td class="n tt">${eur(l.total)}</td>
        <td class="row lk" style="flex-wrap:nowrap">${l.verrou ? `<button class="btn sm" data-a="ligne-deverrou" data-id="${l.id}" title="Revenir au calcul automatique">Verrouillée</button>` : l.auto ? '<span class="pill">Auto</span>' : '<span class="pill">Manuelle</span>'}<button class="btn sm" data-a="ligne-suppr" data-id="${l.id}" aria-label="Supprimer la ligne">${ico('trash')}</button></td></tr>`).join('') || '<tr><td colspan="8" class="empty">Aucune ligne.</td></tr>';
      this.totaux();
    },
    totaux() {
      const el = $('#devis-tot'); if (!el) return; const d = P().devis; const t = B.totaux(d);
      el.innerHTML = `<table><tbody>
        <tr><td>Total HT</td><td class="n">${eur(t.ht)}</td></tr>
        ${t.remise ? `<tr><td>Remise ${fr(d.remisePct, 1)} %</td><td class="n">− ${eur(t.remise)}</td></tr><tr><td>Total HT net</td><td class="n">${eur(t.htNet)}</td></tr>` : ''}
        <tr><td>TVA ${fr(d.tvaPct, 1)} %</td><td class="n">${eur(t.tva)}</td></tr>
        <tr class="tot"><td>Total TTC</td><td class="n">${eur(t.ttc)}</td></tr>
        <tr class="sub"><td>Coût d'achat</td><td class="n">${eur(t.achat)}</td></tr>
        <tr class="sub"><td>Marge dégagée</td><td class="n">${eur(t.margeEur)} (${t.htNet ? fr(t.margeEur / t.htNet * 100, 1) : '0'} %)</td></tr></tbody></table>`;
    },
    maj() { this.lignes(); },
    change(e) { if (e.target.dataset.k && e.target.dataset.k.startsWith('devis.')) { this.lignes(); majKpis(); } },
    async action(a, b) {
      const d = P().devis;
      if (a === 'devis-maj') {
        if (!(await confirmer('Tout recalculer ?', 'Les lignes automatiques modifiées à la main reprendront les valeurs du métré. Vos lignes ajoutées sont conservées.', 'Recalculer'))) return;
        calculer(); regenererDevis(true); touch({ calc: false }); this.lignes(); majKpis(); toast('Devis recalculé depuis le métré.');
      }
      if (a === 'ligne-ajout') { d.lignes.push({ id: 'm' + uid(), auto: false, cat: 'Divers', designation: 'Nouvelle ligne', qte: 1, unite: 'u', pu: 0 }); touch({ calc: false }); this.lignes(); }
      if (a === 'ligne-suppr') { d.lignes = d.lignes.filter((l) => l.id !== b.dataset.id); touch({ calc: false }); this.lignes(); majKpis(); }
      if (a === 'ligne-deverrou') { const l = d.lignes.find((x) => x.id === b.dataset.id); if (l) { l.verrou = false; if (l.auto) { calculer(); regenererDevis(false); } } touch({ calc: false }); this.lignes(); }
    }
  };

  /* ===== CATALOGUE ===== */
  const CATS = [['bache', 'Bâches'], ['geotextile', 'Géotextiles'], ['accessoire', 'Accessoires'], ['pompe', 'Pompes'], ['filtre', 'Filtres'], ['uv', 'UV'], ['plante', 'Plantes'], ['materiau', 'Matériaux'], ['main-oeuvre', 'Main-d\'œuvre']];
  const CHAMPS = {
    bache: [['materiau', 'Matériau', 't'], ['largeur', 'Largeur m', 'n'], ['longueur', 'Long. rouleau m', 'n'], ['epaisseur', 'Ép. mm', 'n'], ['recouvrementConseille', 'Recouvr. m', 'n']],
    geotextile: [['largeur', 'Largeur m', 'n'], ['longueur', 'Long. rouleau m', 'n']],
    pompe: [['debit', 'Débit m³/h', 'n'], ['hmax', 'H maxi m', 'n'], ['watts', 'W', 'n']],
    filtre: [['capacite', 'Bassin m³', 'n'], ['debitMax', 'Débit maxi m³/h', 'n']],
    uv: [['watts', 'W', 'n']],
    'main-oeuvre': [['rendement', 'Rendement', 'n']]
  };
  let catFiltre = 'bache', catRecherche = '';
  VUES.catalogue = {
    html() {
      return `
      <div class="view-head"><div><h1>Catalogue</h1><p>Vos produits, fournisseurs et prix d'achat HT. Ils alimentent le calepinage, l'équipement et le devis. Les prix fournis sont indicatifs : remplacez-les par vos prix.</p></div>
        <div class="acts"><button class="btn" data-a="cat-ajout">${ico('plus')}Ajouter</button><button class="btn" data-a="cat-csv-export">${ico('down')}Exporter CSV</button><button class="btn" data-a="cat-csv-import">${ico('up')}Importer CSV</button>${PF.peutInternet ? `<button class="btn" data-a="cat-ia-prix">${ico('ia')}Estimer les prix (Gemini)</button>` : ''}<button class="btn danger" data-a="cat-reset">Réinitialiser</button></div></div>
      <div class="row" style="margin-bottom:12px"><div class="seg" role="group" aria-label="Catégorie">${CATS.map(([k, l]) => `<button data-a="cat-f" data-v="${k}" class="${k === catFiltre ? 'on' : ''}">${l}</button>`).join('')}</div>
        <input type="text" id="cat-q" placeholder="Rechercher…" value="${esc(catRecherche)}" style="max-width:220px" aria-label="Rechercher dans le catalogue"></div>
      <div class="panel flush"><div class="tbl-wrap"><table><thead id="cat-head"></thead><tbody id="cat-body"></tbody></table></div></div>
      ${PF.peutInternet ? '' : '<p class="note" style="margin-top:12px">Dans la page Claude, les prix ne peuvent pas être recherchés sur Internet : utilisez l\'application installée pour l\'estimation des prix.</p>'}`;
    },
    apres(el) {
      this.table();
      $('#cat-q', el).addEventListener('input', (e) => { catRecherche = e.target.value; this.table(); });
      $('#cat-body', el).addEventListener('input', (e) => {
        const t = e.target; const it = S.catalogue.find((x) => x.id === t.dataset.ci); if (!it) return;
        it[t.dataset.c] = t.dataset.ty === 'n' ? num(t.value) : t.value; touch();
      });
      $('#cat-body', el).addEventListener('change', (e) => { const t = e.target; if (t.type === 'checkbox') { const it = S.catalogue.find((x) => x.id === t.dataset.ci); if (it) { it[t.dataset.c] = t.checked; touch(); } } });
    },
    table() {
      const extra = CHAMPS[catFiltre] || [];
      const q = catRecherche.toLowerCase();
      const items = S.catalogue.filter((x) => x.cat === catFiltre && (!q || (x.nom + ' ' + (x.fournisseur || '')).toLowerCase().includes(q)));
      $('#cat-head').innerHTML = `<tr><th>Désignation</th>${extra.map(([, l]) => `<th class="n">${l}</th>`).join('')}${catFiltre === 'pompe' ? '<th>Solaire</th>' : ''}<th>Unité</th><th class="n">Prix HT</th><th>Fournisseur</th><th>Prix</th><th></th></tr>`;
      $('#cat-body').innerHTML = items.map((x) => `<tr>
        <td><input type="text" data-ci="${x.id}" data-c="nom" value="${esc(x.nom)}" style="min-width:220px" aria-label="Désignation"></td>
        ${extra.map(([k, , ty]) => `<td><input type="text"${ty === 'n' ? ' inputmode="decimal"' : ''} data-ci="${x.id}" data-c="${k}" data-ty="${ty}" value="${esc(ty === 'n' ? inV(x[k]) : x[k] || '')}" style="width:84px;text-align:right" aria-label="${k}"></td>`).join('')}
        ${catFiltre === 'pompe' ? `<td><input type="checkbox" data-ci="${x.id}" data-c="solaire"${x.solaire ? ' checked' : ''} aria-label="Pompe solaire"></td>` : ''}
        <td><input type="text" data-ci="${x.id}" data-c="unite" value="${esc(x.unite || '')}" style="width:56px" aria-label="Unité"></td>
        <td><input type="text" inputmode="decimal" data-ci="${x.id}" data-c="prix" data-ty="n" value="${inV(x.prix)}" style="width:90px;text-align:right" aria-label="Prix HT"></td>
        <td><input type="text" data-ci="${x.id}" data-c="fournisseur" value="${esc(x.fournisseur || '')}" style="width:140px" aria-label="Fournisseur"></td>
        <td>${x.prixIA ? `<span class="pill ia" title="${esc(x.prixIA.source || '')}">Estimation IA ${esc(x.prixIA.date || '')}</span>` : x.prixVerifie ? '<span class="pill ok">Vérifié</span>' : '<span class="pill">Indicatif</span>'}</td>
        <td><button class="btn sm" data-a="cat-suppr" data-id="${x.id}" aria-label="Supprimer">${ico('trash')}</button></td></tr>`).join('') || `<tr><td colspan="9" class="empty">Aucun produit dans cette catégorie.</td></tr>`;
    },
    async action(a, b) {
      if (a === 'cat-f') { catFiltre = b.dataset.v; $$('[data-a="cat-f"]').forEach((x) => x.classList.toggle('on', x === b)); this.table(); }
      if (a === 'cat-ajout') { const it = { id: catFiltre + '-' + uid(), cat: catFiltre, nom: 'Nouveau produit', unite: catFiltre === 'bache' || catFiltre === 'geotextile' ? 'm²' : 'u', prix: 0, fournisseur: '' }; if (catFiltre === 'bache') Object.assign(it, { materiau: P().bache.materiau, largeur: 4, longueur: 25, epaisseur: 1 }); if (catFiltre === 'geotextile') Object.assign(it, { largeur: 2, longueur: 50 }); S.catalogue.push(it); touch(); this.table(); }
      if (a === 'cat-suppr') { S.catalogue = S.catalogue.filter((x) => x.id !== b.dataset.id); touch(); this.table(); }
      if (a === 'cat-reset') { if (await confirmer('Réinitialiser le catalogue ?', 'Tous vos produits et prix seront remplacés par le catalogue d\'origine.', 'Réinitialiser')) { S.catalogue = B.catalogueDefaut(); touch(); rendre(); } }
      if (a === 'cat-csv-export') {
        const cols = ['id', 'cat', 'nom', 'materiau', 'largeur', 'longueur', 'epaisseur', 'debit', 'hmax', 'watts', 'capacite', 'debitMax', 'rendement', 'unite', 'prix', 'fournisseur'];
        const csv = '﻿' + cols.join(';') + '\n' + S.catalogue.map((x) => cols.map((c) => { const v = x[c] == null ? '' : x[c]; return typeof v === 'number' ? String(v).replace('.', ',') : '"' + String(v).replace(/"/g, '""') + '"'; }).join(';')).join('\n');
        await PF.fichier('catalogue-bassin-metre-pro.csv', csv, 'text/csv').catch((e) => toast(e.message));
      }
      if (a === 'cat-csv-import') {
        const [f] = await choisirFichier('.csv,text/csv'); if (!f) return;
        const txt = (await lireTexte(f)).replace(/^﻿/, '');
        const lines = txt.split(/\r?\n/).filter((l) => l.trim()); const sep = lines[0].includes(';') ? ';' : ',';
        const parse = (l) => { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"' && l[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === sep) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
        const head = parse(lines[0]).map((h) => h.trim());
        if (!head.includes('nom') || !head.includes('prix')) return toast('Le fichier doit avoir au moins les colonnes « nom » et « prix ».');
        let n = 0, maj = 0;
        lines.slice(1).forEach((l) => {
          const v = parse(l); const o = {}; head.forEach((h, i) => { if (v[i] !== undefined && v[i] !== '') o[h] = v[i]; });
          ['largeur', 'longueur', 'epaisseur', 'debit', 'hmax', 'watts', 'capacite', 'debitMax', 'rendement', 'prix', 'recouvrementConseille'].forEach((k) => { if (o[k] != null) o[k] = num(o[k]); });
          if (!o.nom) return;
          const ex = o.id ? S.catalogue.find((x) => x.id === o.id) : null;
          if (ex) { Object.assign(ex, o); delete ex.prixIA; maj++; } else { o.id = o.id || (o.cat || 'divers') + '-' + uid(); o.cat = o.cat || 'accessoire'; S.catalogue.push(o); n++; }
        });
        touch(); rendre(); toast(`${maj} produit(s) mis à jour, ${n} ajouté(s).`);
      }
      if (a === 'cat-ia-prix') estimerPrixIA();
    }
  };
  async function estimerPrixIA() {
    if (!(await PF.iaDispo(S.reglages))) { toast('Collez d\'abord votre clé Gemini dans Réglages.'); return aller('reglages'); }
    const items = S.catalogue.filter((x) => x.cat === catFiltre && x.cat !== 'main-oeuvre');
    if (!items.length) return toast('Rien à estimer dans cette catégorie.');
    const close = modal('<h2>Recherche des prix…</h2><p class="note">Gemini cherche les prix publics actuels en France. Cela prend 10 à 40 secondes.</p>');
    try {
      const prompt = `Tu es acheteur pour une entreprise française de création de bassins. Pour chaque article ci-dessous, cherche le prix public HT actuel en France (en euros, dans l'unité indiquée) chez des fournisseurs professionnels ou grand public.\nRéponds UNIQUEMENT par un tableau JSON : [{"id": "...", "prix": nombre, "fournisseur": "nom du site", "remarque": "courte"}]. Si tu ne trouves pas, mets "prix": null.\n\nArticles :\n${items.map((x) => `- id=${x.id} | ${x.nom} | unité : ${x.unite}`).join('\n')}`;
      const txt = await PF.ia(prompt, { reglages: S.reglages, recherche: true });
      close();
      const m = txt.match(/\[[\s\S]*\]/); const arr = m ? JSON.parse(m[0]) : [];
      const prop = arr.filter((r) => r && r.id && typeof r.prix === 'number' && r.prix > 0 && S.catalogue.some((x) => x.id === r.id));
      if (!prop.length) return toast('Gemini n\'a trouvé aucun prix exploitable.');
      modal(`<h2>Prix trouvés par Gemini</h2><p class="note">Ce sont des estimations à vérifier. Cochez ceux à reprendre.</p>
        <div class="tbl-wrap"><table><thead><tr><th></th><th>Article</th><th class="n">Actuel</th><th class="n">Proposé</th><th>Source</th></tr></thead><tbody>
        ${prop.map((r, i) => { const x = S.catalogue.find((y) => y.id === r.id); return `<tr><td><input type="checkbox" id="pp-${i}" checked></td><td>${esc(x.nom)}</td><td class="n">${eur(x.prix)}</td><td class="n">${eur(r.prix)}</td><td class="note">${esc(r.fournisseur || '')} ${esc(r.remarque || '')}</td></tr>`; }).join('')}</tbody></table></div>
        <div class="acts"><button class="btn" data-x="non">Annuler</button><button class="btn pri" data-x="oui">Appliquer la sélection</button></div>`, (mm, cl) => {
        mm.addEventListener('click', (e) => {
          const bt = e.target.closest('[data-x]'); if (!bt) return;
          if (bt.dataset.x === 'oui') {
            let n = 0; prop.forEach((r, i) => { if ($('#pp-' + i, mm).checked) { const x = S.catalogue.find((y) => y.id === r.id); x.prix = Math.round(r.prix * 100) / 100; x.prixIA = { date: new Date().toLocaleDateString('fr-FR'), source: r.fournisseur || '' }; if (r.fournisseur && (!x.fournisseur || x.fournisseur === 'À renseigner')) x.fournisseur = r.fournisseur; n++; } });
            touch(); rendre(); toast(n + ' prix mis à jour (marqués « Estimation IA »).');
          }
          cl();
        });
      });
    } catch (e) { close(); toast(e.message, 5000); }
  }

  /* ===== ASSISTANT IA ===== */
  const CHAT = [];
  function resumeProjet() {
    const p = P(); const m = R && R.m;
    if (!m || !m.ok) return `Projet « ${p.nom} » : calcul impossible (${(m && m.errors || []).join(' ')}).`;
    const e = R.eq, t = R.terr, c = R.cal;
    return [
      `Projet : ${p.nom} — client ${p.client || 'non renseigné'}, lieu ${p.lieu || 'non renseigné'}. Usage : ${B.USAGES[p.equipement.usage].nom}.`,
      `Contour : ${p.contour.length} points, encombrement ${fr(m.minRect.L)} × ${fr(m.minRect.W)} m, surface en plan ${fr(m.surfacePlan)} m², périmètre ${fr(m.perimetre)} m.`,
      `Profil : fruit ${fr(m.fruit)} (${fr(m.pente, 0)}°), profondeur ${fr(m.dmax)} m, revanche ${fr(m.revanche)} m, paliers : ${(p.profil.paliers || []).map((x) => `${x.nom} à ${x.profondeur} m sur ${x.largeur} m`).join(' ; ') || 'aucun'}.`,
      `Surfaces : fond ${fr(m.fond)} m², paliers ${fr(m.paliers)} m², berges ${fr(m.talus)} m², ancrage ${fr(m.ancrage)} m², développée ${fr(m.developpee)} m². Volume d'eau ${fr(m.volumeEau)} m³.`,
      c ? `Bâche : ${c.produit.nom}, ${c.cal.n} lé(s), ${fr(c.cal.surfaceAchat)} m² achetés, jonctions ${fr(c.cal.jonction)} ml.` : 'Bâche : aucun produit.',
      `Terrassement : ${fr(t.enPlace)} m³ en place, ${t.rotations} rotation(s) de camion.`,
      `Équipement : débit requis ${fr(e.debitRequis)} m³/h à HMT ${fr(e.hmt)} m ; pompe ${e.pompe ? e.pompe.p.nom : 'aucune'} ; filtre ${e.filtre ? e.filtre.nom : 'aucun'} ; UV ${e.uv ? e.uv.nom : 'aucun'} ; ${e.nbSkimmer} skimmer(s).`,
      `Alertes du logiciel : ${(m.warnings || []).join(' ') || 'aucune'}.`
    ].join('\n');
  }
  VUES.ia = {
    html() {
      const nom = PF.iaNom();
      return `
      <div class="view-head"><div><h1>Assistant IA</h1><p>${nom === 'Gemini' ? 'Gemini' : nom === 'Claude' ? 'Claude' : 'L\'IA'} relit votre projet, répond à vos questions et estime une forme à partir d'une photo. Ses réponses sont des estimations : les calculs du logiciel restent la référence.</p></div></div>
      <div id="ia-dispo"></div>
      <div class="grid g2">
        <div class="panel"><h3>Vérifier mon projet</h3><p class="note">Relecture technique : pentes, paliers, filtration, points oubliés.</p><button class="btn pri" data-a="ia-verif">${ico('ia')}Lancer la vérification</button></div>
        <div class="panel"><h3>Forme d'après une photo</h3><p class="note">Photo prise de haut (drone, étage, vue aérienne) avec une dimension connue si possible.</p>
          <div class="fields"><label class="field"><span>Dimension connue (facultatif)</span><input type="text" id="ia-dim" placeholder="ex. le bord le plus long fait 7 m"></label></div>
          <div class="row" style="margin-top:10px"><button class="btn" data-a="ia-photo">${ico('up')}Choisir la photo</button></div></div>
      </div>
      <div class="panel" style="margin-top:16px"><h3>Questions</h3>
        <div class="chat" id="chat">${CHAT.map((m) => `<div class="msg ${m.role === 'user' ? 'me' : 'ai'}">${esc(m.content)}</div>`).join('') || '<div class="note">Exemples : « Quelle épaisseur d\'EPDM conseiller ici ? », « Combien de temps pour la pose ? », « Que mettre sur le palier à 25 cm ? »</div>'}</div>
        <div class="row" style="margin-top:10px;flex-wrap:nowrap"><textarea id="ia-q" rows="2" placeholder="Votre question sur ce bassin…" style="min-height:44px"></textarea><button class="btn pri" data-a="ia-envoyer">Envoyer</button><button class="btn" data-a="ia-stop" hidden id="ia-stop">Arrêter</button></div>
      </div>`;
    },
    async apres(el) {
      const ok = await PF.iaDispo(S.reglages);
      const d = $('#ia-dispo', el);
      if (d) d.innerHTML = ok ? '' : PF.mode === 'app' ? '<div class="alert warn" style="margin-bottom:16px">Pour utiliser Gemini, collez votre clé gratuite dans <a href="#reglages" data-a="aller" data-v="reglages">Réglages</a>.</div>' : '<div class="alert warn" style="margin-bottom:16px">L\'assistant n\'est pas disponible dans cette vue.</div>';
      $('#ia-q', el).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); this.action('ia-envoyer'); } });
    },
    async action(a) {
      if (a === 'ia-stop') { if (this.ctl) this.ctl.abort(); return; }
      if (a === 'ia-verif') {
        await this.demander(`Tu es un chef de chantier expert en création de bassins d'agrément et de mares (bâche EPDM/PVC, terrassement, filtration, plantes aquatiques). Relis ce projet calculé par le logiciel Bassin Métré Pro et donne en français, en 8 points maximum, ce qui te paraît juste, risqué ou oublié (pente des berges, largeur et profondeur des paliers, protection de la bâche, ancrage, filtration, sécurité, plantes, accès engins). Sois concret et chiffré quand c'est utile. Termine par la liste des vérifications à faire sur place.\n\n${resumeProjet()}`, 'Vérifie mon projet');
      }
      if (a === 'ia-envoyer') {
        const q = $('#ia-q').value.trim(); if (!q) return; $('#ia-q').value = '';
        const hist = CHAT.slice(-6).map((m) => `${m.role === 'user' ? 'Question' : 'Réponse'} : ${m.content}`).join('\n\n');
        await this.demander(`Tu assistes un chef de chantier français qui crée des bassins. Réponds en français, court et concret. Signale ce qui est une estimation.\n\nDonnées du projet :\n${resumeProjet()}\n\n${hist ? 'Échanges précédents :\n' + hist + '\n\n' : ''}Question : ${q}`, q, true);
      }
      if (a === 'ia-photo') {
        const [f] = await choisirFichier('image/*'); if (!f) return;
        const red = await reduireImage(await lireDataURL(f), 1400, 0.85); if (!red) return toast('Image illisible.');
        const blob = dataURLBlob(red.data);
        const dim = $('#ia-dim').value.trim();
        const prompt = `Voici une photo d'un terrain ou d'un bassin existant, vue de dessus ou en perspective. Estime la forme du bassin (ou de la zone à creuser) en plan, en mètres. ${dim ? 'Indication : ' + dim + '.' : 'Sans dimension connue, prends un ordre de grandeur réaliste et dis-le.'}\nRéponds UNIQUEMENT en JSON : {"forme": "ovale|haricot|rein|rectangle|L|libre", "longueur": nombre, "largeur": nombre, "points": [[x,y],...] (8 à 24 points du contour en mètres, sens antihoraire, ou [] si tu préfères la forme simple), "confiance": "faible|moyenne|bonne", "remarques": "texte court"}`;
        await this.demander(prompt, 'Estimation de forme d\'après la photo « ' + f.name + ' »', false, [{ blob, type: 'image/jpeg', base64: red.data.split(',')[1] }], true);
      }
    },
    async demander(prompt, affiche, chat, images, json) {
      if (!(await PF.iaDispo(S.reglages))) { toast(PF.mode === 'app' ? 'Collez d\'abord votre clé Gemini dans Réglages.' : 'Assistant indisponible.'); return; }
      CHAT.push({ role: 'user', content: affiche });
      const box = $('#chat'); const me = document.createElement('div'); me.className = 'msg me'; me.textContent = affiche;
      if (box.querySelector('.note')) box.innerHTML = ''; box.appendChild(me);
      const ai = document.createElement('div'); ai.className = 'msg ai'; ai.textContent = 'Réflexion…'; box.appendChild(ai); box.scrollTop = box.scrollHeight;
      this.ctl = new AbortController(); $('#ia-stop').hidden = false;
      try {
        const txt = await PF.ia(prompt, { reglages: S.reglages, images, json, chat, signal: this.ctl.signal, onText: (t) => { ai.textContent = t; box.scrollTop = box.scrollHeight; } });
        if (json) {
          const mm = txt.match(/\{[\s\S]*\}/); let o = null; try { o = mm ? JSON.parse(mm[0]) : null; } catch (e) { o = null; }
          if (!o) { ai.textContent = txt; CHAT.push({ role: 'assistant', content: txt }); return; }
          const resume = `Forme : ${o.forme} · ${fr(+o.longueur || 0)} × ${fr(+o.largeur || 0)} m · confiance ${o.confiance || '?'}\n${o.remarques || ''}`;
          ai.textContent = resume; CHAT.push({ role: 'assistant', content: resume });
          const bt = document.createElement('button'); bt.className = 'btn sm pri'; bt.style.marginTop = '8px'; bt.textContent = 'Appliquer cette forme au plan';
          bt.onclick = () => {
            let pts = Array.isArray(o.points) && o.points.length >= 3 ? o.points.map((q) => [r3x(+q[0] || 0), r3x(+q[1] || 0)]) : null;
            if (pts && B.validateContour(pts).length) pts = null;
            if (!pts) { const typ = ['ovale', 'haricot', 'rein', 'rectangle', 'L', 'libre'].includes(o.forme) ? o.forme : 'ovale'; pts = B.shape(typ, +o.longueur || 6, +o.largeur || 4); }
            snapshot(); P().contour = pts; PL.fit = true; touch({ immediat: true }); aller('plan'); toast('Forme estimée par l\'IA appliquée : vérifiez les cotes.');
          };
          ai.appendChild(document.createElement('br')); ai.appendChild(bt);
        } else { ai.textContent = txt; CHAT.push({ role: 'assistant', content: txt }); }
      } catch (e) { ai.textContent = e.message; ai.classList.add('err'); CHAT.pop(); }
      finally { const s = $('#ia-stop'); if (s) s.hidden = true; }
    }
  };

  /* ===== RÉGLAGES ===== */
  VUES.reglages = {
    html() {
      const r = S.reglages; const sc = { scope: 'reglages', obj: r };
      return `
      <div class="view-head"><div><h1>Réglages</h1><p>Apparence, intelligence artificielle, en-tête des devis, sauvegardes et mises à jour.</p></div></div>
      <div class="grid g2">
        <div class="stack">
          <div class="panel"><h3>Apparence</h3><div class="fields">${fSel('theme', 'Thème', [['auto', 'Comme l\'ordinateur'], ['clair', 'Clair'], ['sombre', 'Sombre']], sc)}</div>
            ${PF.mode === 'app' ? `<div class="stack" style="margin-top:12px;gap:6px"><label class="chk"><input type="checkbox" id="acc-off"${r.accelerationOff ? ' checked' : ''}> Désactiver l'accélération graphique (si la 3D s'affiche mal)</label><span class="note">Prend effet au prochain démarrage.</span></div>` : ''}</div>
          <div class="panel"><h3>Intelligence artificielle</h3>
            ${PF.mode === 'app' ? `<div class="fields">${fTxt('gemini.cle', 'Clé Gemini', Object.assign({ type: 'password', ph: 'Collez votre clé ici', aide: 'Gratuite : <a href="https://aistudio.google.com/app/apikey" data-lien="https://aistudio.google.com/app/apikey">aistudio.google.com/app/apikey</a> → « Create API key »' }, sc))}${fSel('gemini.modele', 'Modèle', [['gemini-2.5-flash', 'Gemini 2.5 Flash (conseillé, gratuit)'], ['gemini-2.5-flash-lite', 'Gemini 2.5 Flash-Lite (plus rapide)'], ['gemini-2.5-pro', 'Gemini 2.5 Pro (plus précis, quota réduit)']], sc)}</div>
            <div class="row" style="margin-top:10px"><button class="btn" data-a="test-ia">Tester la clé</button><span class="note" id="test-ia-res"></span></div>`
            : `<p class="note" style="margin:0">Dans la page Claude, l'assistant passe par Claude : aucune clé n'est nécessaire. La recherche de prix sur Internet n'est disponible que dans l'application installée.</p>`}
          </div>
          <div class="panel"><h3>Mises à jour</h3>
            <p style="margin:0 0 8px">Version installée : <b class="mono">${esc(PF.version)}</b></p>
            ${PF.mode === 'app' ? `<label class="chk"><input type="checkbox" data-k="verifierMaj" data-t="bool" data-scope="reglages"${r.verifierMaj ? ' checked' : ''}> Vérifier au démarrage</label>
            <div class="row" style="margin-top:10px"><button class="btn" data-a="maj">Vérifier maintenant</button><span class="note" id="maj-res"></span></div>
            <p class="note">Les versions sont publiées sur GitHub (didail84/bassin-metre-pro). Compatible avec Relais.</p>` : '<p class="note" style="margin:0">La page Claude est mise à jour en même temps que l\'application.</p>'}
          </div>
        </div>
        <div class="stack">
          <div class="panel"><h3>En-tête des devis et rapports</h3><div class="fields">
            ${fTxt('entreprise.nom', 'Entreprise', sc)}${fTxt('entreprise.service', 'Service / secteur', sc)}${fTxt('entreprise.adresse', 'Adresse', sc)}${fTxt('entreprise.tel', 'Téléphone', sc)}${fTxt('entreprise.email', 'E-mail', sc)}${fTxt('entreprise.siret', 'SIRET', sc)}</div>
            <div style="margin-top:12px">${fTxt('entreprise.mentions', 'Mentions en bas de page', Object.assign({ multi: true }, sc))}</div>
            <div class="row" style="margin-top:12px">${r.entreprise.logo ? `<img src="${r.entreprise.logo}" alt="Logo" style="height:40px">` : ''}<button class="btn sm" data-a="logo">${ico('up')}${r.entreprise.logo ? 'Changer le logo' : 'Ajouter un logo'}</button>${r.entreprise.logo ? '<button class="btn sm" data-a="logo-suppr">Retirer</button>' : ''}</div>
          </div>
          <div class="panel"><h3>Données et sauvegardes</h3>
            <p class="note" style="margin:0 0 10px">${PF.mode === 'app' ? 'Vos projets sont enregistrés automatiquement sur cet ordinateur, avec une copie de secours par jour (les 10 derniers jours).' : 'Dans la page Claude, les données restent dans ce navigateur. Pour retrouver vos projets de l\'application, importez la sauvegarde exportée depuis l\'application.'}</p>
            ${PF.mode === 'app' ? '<p class="note mono" id="dossier" style="word-break:break-all"></p>' : ''}
            <div class="row"><button class="btn pri" data-a="sauvegarde-export">${ico('down')}Exporter une sauvegarde</button><button class="btn" data-a="sauvegarde-import">${ico('up')}Importer une sauvegarde</button>${PF.mode === 'app' ? '<button class="btn" data-a="dossier">Ouvrir le dossier</button>' : ''}</div>
            <p class="note">${S.projets.length} projet(s), ${S.catalogue.length} produit(s) au catalogue.</p>
          </div>
          <div class="panel"><h3>À propos</h3><p class="note" style="margin:0">Bassin Métré Pro ${esc(PF.version)} — métré, calepinage et chiffrage des bassins à bâche. Les quantités sont des estimations à valider sur place et avec le fabricant de la bâche avant toute commande.</p></div>
        </div>
      </div>`;
    },
    async apres(el) {
      const d = $('#dossier', el); if (d) d.textContent = 'Dossier : ' + (await PF.dossierDonnees());
      el.addEventListener('click', (e) => { const a = e.target.closest('[data-lien]'); if (a) { e.preventDefault(); PF.ouvrirLien(a.dataset.lien); } });
      const acc = $('#acc-off', el); if (acc) acc.onchange = async () => { S.reglages.accelerationOff = acc.checked; touch({ calc: false }); const c = await PF.lireConfig(); c.accelerationOff = acc.checked; await PF.ecrireConfig(c); toast('Relancez l\'application pour appliquer ce réglage.'); };
    },
    async action(a) {
      if (a === 'test-ia') {
        const el = $('#test-ia-res'); el.textContent = 'Test en cours…';
        try { const t = await PF.ia('Réponds seulement : OK', { reglages: S.reglages }); el.innerHTML = '<span class="pill ok">Clé valide</span> ' + esc(t.slice(0, 40)); }
        catch (e) { el.innerHTML = '<span class="pill bad">Échec</span> ' + esc(e.message); }
      }
      if (a === 'maj') { const el = $('#maj-res'); el.textContent = 'Vérification…'; const r = await PF.verifierMaj(); el.innerHTML = !r ? '' : r.erreur ? esc(r.erreur) : r.nouvelle ? `<span class="pill warn">Version ${esc(r.derniere)} disponible</span> <a href="#" data-lien="${esc(r.url)}">Télécharger</a>` : `<span class="pill ok">À jour</span> (dernière : ${esc(r.derniere)})`; }
      if (a === 'dossier') PF.ouvrirDossierDonnees();
      if (a === 'logo') { const [f] = await choisirFichier('image/*'); if (!f) return; const d = await reduireImage(await lireDataURL(f), 500, 0.9); if (d) { S.reglages.entreprise.logo = d.data; touch({ calc: false }); rendre(); } }
      if (a === 'logo-suppr') { S.reglages.entreprise.logo = null; touch({ calc: false }); rendre(); }
    }
  };

  /* ---------- Sauvegardes ---------- */
  async function exporterSauvegarde() {
    const d = new Date().toISOString().slice(0, 10);
    const copie = JSON.parse(JSON.stringify(S));
    if (copie.reglages && copie.reglages.gemini) copie.reglages.gemini.cle = ''; // la clé reste sur l'ordinateur
    await PF.fichier(`sauvegarde-bassin-metre-pro-${d}.json`, JSON.stringify(copie, null, 1), 'application/json').then(() => toast('Sauvegarde exportée (sans la clé Gemini).')).catch((e) => toast(e.message));
  }
  async function importerSauvegarde() {
    const [f] = await choisirFichier('.json,application/json'); if (!f) return;
    let j; try { j = JSON.parse(await lireTexte(f)); } catch (e) { return toast('Fichier illisible.'); }
    if (!j.projets) { if (j.projet || j.contour) { const q = B.normaliserProjet(j.projet || j); q.id = 'p' + Date.now().toString(36); S.projets.push(q); S.actif = q.id; calculer(); touch(); rendre(); return toast('Projet importé.'); } return toast('Ce fichier n\'est pas une sauvegarde Bassin Métré Pro.'); }
    modal(`<h2>Importer la sauvegarde</h2><p>${j.projets.length} projet(s) dans ce fichier. Que faire ?</p><div class="acts"><button class="btn" data-x="annuler">Annuler</button><button class="btn" data-x="ajouter">Ajouter à mes projets</button><button class="btn pri" data-x="remplacer">Tout remplacer</button></div>`, (m, close) => {
      m.addEventListener('click', (e) => {
        const b = e.target.closest('[data-x]'); if (!b) return; close();
        const cle = S.reglages.gemini.cle;
        if (b.dataset.x === 'remplacer') { S = normaliserEtat(j); if (!S.reglages.gemini.cle) S.reglages.gemini.cle = cle; }
        if (b.dataset.x === 'ajouter') { const ids = new Set(S.projets.map((p) => p.id)); j.projets.forEach((p) => { const q = B.normaliserProjet(p); if (ids.has(q.id)) q.id = 'p' + uid(); S.projets.push(q); }); }
        if (b.dataset.x !== 'annuler') { appliquerTheme(); calculer(); touch(); rendre(); toast('Sauvegarde importée.'); }
      });
    });
  }

  /* ---------- Exports ---------- */
  function enteteHTML() {
    const e = S.reglages.entreprise;
    return `<header class="hd">${e.logo ? `<img src="${e.logo}" alt="">` : ''}<div><b>${esc(e.nom || 'Bassin Métré Pro')}</b><br>${esc(e.service || '')}<br>${esc(e.adresse || '')}${e.tel ? ' · ' + esc(e.tel) : ''}${e.email ? ' · ' + esc(e.email) : ''}${e.siret ? '<br>SIRET ' + esc(e.siret) : ''}</div></header>`;
  }
  const CSS_DOC = `body{font:11pt/1.4 "Source Sans 3","Segoe UI",Arial,sans-serif;color:#17242a;margin:0;padding:18mm 15mm}h1{font:600 22pt "Barlow Condensed","Arial Narrow",sans-serif;margin:0 0 4px}h2{font:600 14pt "Barlow Condensed","Arial Narrow",sans-serif;margin:18px 0 6px;text-transform:uppercase;letter-spacing:.05em;color:#0d6b7b}
    .hd{display:flex;gap:14px;align-items:center;border-bottom:2px solid #0d6b7b;padding-bottom:10px;margin-bottom:16px;font-size:10pt}.hd img{height:48px}.hd b{font-size:13pt}
    table{width:100%;border-collapse:collapse;font-size:10pt;margin:4px 0}th{text-align:left;font-size:8.5pt;text-transform:uppercase;letter-spacing:.05em;color:#4c5d63;border-bottom:1px solid #9aa9ad;padding:5px 6px}td{padding:5px 6px;border-bottom:1px solid #d3dcd9}td.n,th.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
    tr.tot td{font-weight:700;border-top:2px solid #17242a}.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.meta{color:#4c5d63;font-size:10pt}.note{font-size:9pt;color:#4c5d63}svg{max-width:100%;height:auto}.pb{page-break-before:always}.cli{border:1px solid #d3dcd9;padding:8px 10px;border-radius:4px}
    .warn{background:#f7e6d8;border-left:3px solid #a8571f;padding:6px 8px;margin:4px 0;font-size:10pt}.foot{margin-top:24px;font-size:8.5pt;color:#4c5d63;border-top:1px solid #d3dcd9;padding-top:6px}img.v3{width:100%;border:1px solid #d3dcd9}`;
  async function exporterRapport() {
    const p = P(); const m = R && R.m; if (!m || !m.ok) return toast('Corrigez d\'abord le projet.');
    let img3d = '';
    try {
      const tmp = document.createElement('div'); tmp.style.cssText = 'position:fixed;left:-2000px;top:0;width:900px;height:520px'; document.body.appendChild(tmp);
      const v = window.Vue3D.create(tmp, { materiau: p.bache.materiau }); if (v) { v.build(p, R); img3d = v.image(); v.detruire(); } tmp.remove();
    } catch (e) { /* 3D facultative */ }
    const c = R.cal, t = R.terr, e = R.eq;
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Métré — ${esc(p.nom)}</title><style>${CSS_DOC}</style></head><body>
      ${enteteHTML()}
      <h1>Métré du bassin — ${esc(p.nom)}</h1><p class="meta">Client : ${esc(p.client || '—')} · Lieu : ${esc(p.lieu || '—')} · ${new Date(p.date || Date.now()).toLocaleDateString('fr-FR')} · Bâche ${esc(p.bache.materiau)}</p>
      <div class="grid"><div><h2>Plan</h2>${planStatique(p, R, 520, 360)}</div><div><h2>Vue 3D</h2>${img3d ? `<img class="v3" src="${img3d}" alt="Vue 3D">` : '<p class="note">Vue 3D indisponible.</p>'}</div></div>
      <h2>Coupe-type</h2>${coupeSVG(p, R, 760, 260, true)}
      <h2>Surfaces</h2><table><thead><tr><th>Zone</th><th class="n">Profondeur</th><th class="n">Pente</th><th class="n">En plan</th><th class="n">Réelle</th></tr></thead><tbody>
      ${m.zones.map((z) => `<tr><td>${esc(z.type)}</td><td class="n">${z.de === z.a ? fr(z.a) : fr(z.de) + ' → ' + fr(z.a)} m</td><td class="n">${z.pente ? fr(z.pente, 0) + '°' : '—'}</td><td class="n">${fr(z.plan)} m²</td><td class="n">${fr(z.surface)} m²</td></tr>`).join('')}
      <tr><td>Ancrage ${fr(p.bache.ancrage)} m</td><td></td><td></td><td></td><td class="n">${fr(m.ancrage)} m²</td></tr><tr><td>Réserve plis ${fr(p.bache.plisPct, 0)} %</td><td></td><td></td><td></td><td class="n">${fr(m.plis)} m²</td></tr>
      <tr class="tot"><td>Surface développée</td><td></td><td></td><td></td><td class="n">${fr(m.developpee)} m²</td></tr><tr><td>Avec marge ${fr(p.bache.margePct, 0)} %</td><td></td><td></td><td></td><td class="n">${fr(m.aPrevoir)} m²</td></tr></tbody></table>
      <p class="note">Contrôle formule métier : ${fr(m.formuleMetier.L)} × ${fr(m.formuleMetier.W)} m = ${fr(m.formuleMetier.L * m.formuleMetier.W)} m² (L + 2P + 2 ancrages). Volume d'eau ${fr(m.volumeEau)} m³ (${fr(m.volumeEau * 1000, 0)} L).</p>
      ${(m.warnings || []).map((w) => `<div class="warn">${esc(w)}</div>`).join('')}
      <div class="pb"></div><h2>Calepinage</h2>${c ? calepinageSVG(p, R, 760, 420, true) + `<table><thead><tr><th>Lé</th><th class="n">Longueur</th><th class="n">Largeur</th><th class="n">Surface</th></tr></thead><tbody>${c.cal.les.map((l) => `<tr><td>Lé ${l.i}</td><td class="n">${fr(l.longueur)} m</td><td class="n">${fr(c.produit.largeur)} m</td><td class="n">${fr(l.longueur * c.produit.largeur)} m²</td></tr>`).join('')}<tr class="tot"><td>${esc(c.produit.nom)}</td><td class="n"></td><td></td><td class="n">${fr(c.cal.surfaceAchat)} m² achetés</td></tr></tbody></table><p class="note">Jonctions : ${fr(c.cal.jonction)} ml · rendement ${fr(c.cal.rendement * 100, 0)} % · orientation ${c.cal.angle}°.${R.geo ? ` Géotextile : ${esc(R.geo.produit.nom)}, ${fr(R.geo.cal.surfaceAchat * (p.bache.geotextileDessus ? 2 : 1))} m².` : ''}</p>` : '<p>Aucune bâche.</p>'}
      <div class="grid"><div><h2>Terrassement</h2><table><tbody><tr><td>Fouille</td><td class="n">${fr(t.trou)} m³</td></tr><tr><td>Sable</td><td class="n">${fr(t.sable)} m³ (${fr(t.sableT)} t)</td></tr><tr><td>Tranchée d'ancrage</td><td class="n">${fr(t.tranchee)} m³</td></tr><tr class="tot"><td>En place</td><td class="n">${fr(t.enPlace)} m³</td></tr><tr><td>À évacuer (foisonné)</td><td class="n">${fr(t.aEvacuer)} m³ · ${t.rotations} rotation(s)</td></tr></tbody></table></div>
      <div><h2>Équipement</h2><table><tbody><tr><td>Débit nécessaire</td><td class="n">${fr(e.debitRequis)} m³/h</td></tr><tr><td>Pompe</td><td>${e.pompe ? esc(e.pompe.p.nom) : '—'}</td></tr><tr><td>Filtre</td><td>${e.filtre ? esc(e.filtre.nom) : '—'}</td></tr><tr><td>UV</td><td>${e.uv ? esc(e.uv.nom) : '—'}</td></tr><tr><td>Skimmer / traversées</td><td class="n">${e.nbSkimmer} / ${e.traversees}</td></tr><tr><td>Plantes (palier, nénuphars, oxygénantes, berge)</td><td class="n">${e.plantesPalier} · ${e.nenuphars} · ${e.oxygenantes} · ${e.berge}</td></tr><tr><td>Galets</td><td class="n">${fr(e.galetsT)} t</td></tr></tbody></table></div></div>
      <p class="foot">${esc(S.reglages.entreprise.mentions || '')} — Établi avec Bassin Métré Pro ${esc(PF.version)}.</p></body></html>`;
    try { const r = await PF.pdf(html, nomFichier(p.nom) + '-metre.pdf'); if (r && r.ok !== false) toast(PF.peutPDF ? 'Rapport PDF enregistré.' : 'Rapport enregistré (ouvrez-le puis imprimez en PDF).'); } catch (er) { toast(er.message); }
  }
  async function exporterDevis() {
    const p = P(); const d = p.devis; const t = B.totaux(d); const e = S.reglages.entreprise;
    const cats = [...new Set(t.lignes.map((l) => l.cat || 'Divers'))];
    const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Devis ${esc(d.numero)}</title><style>${CSS_DOC}</style></head><body>
      ${enteteHTML()}
      <div class="grid"><div><h1>Devis ${esc(d.numero)}</h1><p class="meta">Date : ${new Date().toLocaleDateString('fr-FR')} · Valable ${esc(d.validite)} jours<br>Objet : ${esc(d.objet)}<br>Chantier : ${esc(p.lieu || '—')}</p></div>
      <div class="cli"><b>Client</b><br>${esc(p.client || '—')}<br>${esc(p.lieu || '')}</div></div>
      <table><thead><tr><th>Désignation</th><th class="n">Qté</th><th>Unité</th><th class="n">PU HT</th><th class="n">Total HT</th></tr></thead><tbody>
      ${cats.map((c) => `<tr><td colspan="5" style="font-weight:700;background:#f4f7f6">${esc(c)}</td></tr>` + t.lignes.filter((l) => (l.cat || 'Divers') === c).map((l) => `<tr><td>${esc(l.designation)}</td><td class="n">${fr(l.qte)}</td><td>${esc(l.unite)}</td><td class="n">${eur(l.puVente)}</td><td class="n">${eur(l.total)}</td></tr>`).join('')).join('')}
      </tbody></table>
      <table style="width:55%;margin-left:auto"><tbody><tr><td>Total HT</td><td class="n">${eur(t.ht)}</td></tr>${t.remise ? `<tr><td>Remise ${fr(d.remisePct, 1)} %</td><td class="n">− ${eur(t.remise)}</td></tr><tr><td>Total HT net</td><td class="n">${eur(t.htNet)}</td></tr>` : ''}<tr><td>TVA ${fr(d.tvaPct, 1)} %</td><td class="n">${eur(t.tva)}</td></tr><tr class="tot"><td>Total TTC</td><td class="n">${eur(t.ttc)}</td></tr></tbody></table>
      <p class="meta"><b>Conditions :</b> ${esc(d.conditions || '')}</p>
      <div class="grid" style="margin-top:20px"><div class="cli" style="min-height:80px">Bon pour accord, date et signature du client :</div><div class="cli" style="min-height:80px">Pour ${esc(e.nom || 'l\'entreprise')} :</div></div>
      <p class="foot">${esc(e.mentions || '')}</p></body></html>`;
    try { const r = await PF.pdf(html, `devis-${nomFichier(d.numero)}.pdf`); if (r && r.ok !== false) toast(PF.peutPDF ? 'Devis PDF enregistré.' : 'Devis enregistré (ouvrez-le puis imprimez en PDF).'); } catch (er) { toast(er.message); }
  }
  function xlsXML(feuilles) {
    const x = (v) => esc(v);
    const cell = (v) => typeof v === 'number' && isFinite(v) ? `<Cell><Data ss:Type="Number">${Math.round(v * 1000) / 1000}</Data></Cell>` : `<Cell><Data ss:Type="String">${x(v)}</Data></Cell>`;
    return `<?xml version="1.0" encoding="UTF-8"?><?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="h"><Font ss:Bold="1"/><Interior ss:Color="#D9EEF0" ss:Pattern="Solid"/></Style></Styles>
${feuilles.map(([nom, lignes]) => `<Worksheet ss:Name="${x(nom.slice(0, 31))}"><Table>${lignes.map((l, i) => `<Row${i === 0 ? ' ss:StyleID="h"' : ''}>${l.map(cell).join('')}</Row>`).join('')}</Table></Worksheet>`).join('\n')}</Workbook>`;
  }
  async function exporterExcel() {
    const p = P(); const m = R && R.m; if (!m || !m.ok) return toast('Corrigez d\'abord le projet.');
    const c = R.cal, t = R.terr, e = R.eq; const dv = B.totaux(p.devis.lignes && p.devis.lignes.length ? p.devis : Object.assign({}, p.devis, { lignes: R.auto }));
    const f = [
      ['Métré', [['Poste', 'Valeur', 'Unité'], ['Surface en plan', m.surfacePlan, 'm²'], ['Périmètre', m.perimetre, 'm'], ['Profondeur', m.dmax, 'm'], ['Fruit des berges', m.fruit, 'H/V'], ['Fond', m.fond, 'm²'], ['Paliers', m.paliers, 'm²'], ['Berges', m.talus, 'm²'], ['Ancrage', m.ancrage, 'm²'], ['Plis', m.plis, 'm²'], ['Surface développée', m.developpee, 'm²'], ['À prévoir avec marge', m.aPrevoir, 'm²'], ['Volume total', m.volume, 'm³'], ['Volume d\'eau', m.volumeEau, 'm³'], ['Formule métier L', m.formuleMetier.L, 'm'], ['Formule métier l', m.formuleMetier.W, 'm']]],
      ['Zones', [['Zone', 'De (m)', 'À (m)', 'Pente (°)', 'En plan (m²)', 'Réelle (m²)']].concat(m.zones.map((z) => [z.type, z.de, z.a, z.pente, z.plan, z.surface]))],
      ['Calepinage', c ? [['Lé', 'Longueur (m)', 'Largeur (m)', 'Surface (m²)']].concat(c.cal.les.map((l) => ['Lé ' + l.i, l.longueur, +c.produit.largeur, l.longueur * c.produit.largeur]), [['Produit', c.produit.nom], ['Surface achetée', c.cal.surfaceAchat], ['Jonctions (ml)', c.cal.jonction], ['Orientation (°)', c.cal.angle]]) : [['Aucune bâche']]],
      ['Terrassement', [['Poste', 'Valeur', 'Unité'], ['Fouille', t.trou, 'm³'], ['Sable', t.sable, 'm³'], ['Sable', t.sableT, 't'], ['Tranchée d\'ancrage', t.tranchee, 'm³'], ['Total en place', t.enPlace, 'm³'], ['Foisonné', t.foisonne, 'm³'], ['À évacuer', t.aEvacuer, 'm³'], ['Rotations', t.rotations, 'u'], ['Heures de pelle', t.heuresPelle, 'h']]],
      ['Équipement', [['Poste', 'Valeur'], ['Débit nécessaire (m³/h)', e.debitRequis], ['Pompe', e.pompe ? e.pompe.p.nom : '—'], ['Filtre', e.filtre ? e.filtre.nom : '—'], ['UV', e.uv ? e.uv.nom : '—'], ['Skimmers', e.nbSkimmer], ['Traversées', e.traversees], ['Plantes de palier', e.plantesPalier], ['Nénuphars', e.nenuphars], ['Oxygénantes', e.oxygenantes], ['Plantes de berge', e.berge], ['Galets (t)', e.galetsT]]],
      ['Devis', [['Poste', 'Désignation', 'Qté', 'Unité', 'PU achat HT', 'PU vente HT', 'Total HT']].concat(dv.lignes.map((l) => [l.cat || '', l.designation, +l.qte, l.unite, +l.pu, l.puVente, l.total]), [['', 'Total HT', '', '', '', '', dv.ht], ['', 'TVA', '', '', '', '', dv.tva], ['', 'Total TTC', '', '', '', '', dv.ttc]])],
      ['Contour', [['Point', 'X (m)', 'Y (m)']].concat(p.contour.map((q, i) => [i + 1, q[0], q[1]]))]
    ];
    await PF.fichier(nomFichier(p.nom) + '-metre.xls', xlsXML(f), 'application/vnd.ms-excel').then(() => toast('Classeur Excel enregistré.')).catch((er) => toast(er.message));
  }
  async function exporterCSV() {
    const p = P(); const m = R && R.m; if (!m || !m.ok) return toast('Corrigez d\'abord le projet.');
    const rows = [['Poste', 'Valeur', 'Unité'], ['Surface en plan', m.surfacePlan, 'm²'], ['Périmètre', m.perimetre, 'm'], ['Fond', m.fond, 'm²'], ['Paliers', m.paliers, 'm²'], ['Berges', m.talus, 'm²'], ['Ancrage', m.ancrage, 'm²'], ['Plis', m.plis, 'm²'], ['Surface développée', m.developpee, 'm²'], ['À prévoir', m.aPrevoir, 'm²'], ['Volume d\'eau', m.volumeEau, 'm³']];
    if (R.cal) rows.push(['Bâche achetée (' + R.cal.produit.nom + ')', R.cal.cal.surfaceAchat, 'm²'], ['Jonctions', R.cal.cal.jonction, 'ml']);
    const csv = '﻿' + rows.map((r) => r.map((v) => typeof v === 'number' ? fr(v).replace(/\s/g, '') : '"' + String(v).replace(/"/g, '""') + '"').join(';')).join('\n');
    await PF.fichier(nomFichier(p.nom) + '-metre.csv', csv, 'text/csv').then(() => toast('CSV enregistré.')).catch((er) => toast(er.message));
  }

  /* ---------- Démarrage ---------- */
  async function demarrer() {
    let brut = null;
    try { brut = await PF.charger(); } catch (e) { brut = null; }
    S = normaliserEtat(brut);
    shell(); appliquerTheme();
    calculer();
    let v0 = location.hash.slice(1);
    if (!VUES[v0]) { try { v0 = localStorage.getItem('bmp-vue') || ''; } catch (e) { v0 = ''; } }
    aller(VUES[v0] ? v0 : 'plan');
    if (!brut) sauver();
    PF.iaDispo(S.reglages).then((ok) => { const el = $('#ia-etat'); if (el) el.textContent = ok ? 'IA : ' + PF.iaNom() : ''; });
    if (PF.mode === 'app' && S.reglages.verifierMaj) {
      setTimeout(async () => {
        const r = await PF.verifierMaj();
        if (r && r.nouvelle) { const b = $('#banner'); b.innerHTML = `<b>Nouvelle version ${esc(r.derniere)} disponible.</b><span>Vos projets seront conservés.</span><button class="btn sm pri" id="maj-go">Télécharger</button><button class="btn sm" id="maj-x">Plus tard</button>`; b.hidden = false; $('#maj-go').onclick = () => PF.ouvrirLien(r.url); $('#maj-x').onclick = () => { b.hidden = true; }; }
      }, 2500);
    }
    window.addEventListener('beforeunload', () => { if (dirty) PF.enregistrer(S); });
  }
  window.BMPApp = { demarrer, etat: () => S, resultats: () => R };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
