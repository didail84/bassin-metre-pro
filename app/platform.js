/* Couche « plateforme » : même interface pour l'application installée (Electron),
   la page Claude et un simple navigateur. */
(function () {
  'use strict';
  const N = window.bmpNative || null; // fourni par preload.js dans l'application
  const isClaude = !N && typeof window.claude !== 'undefined' && typeof window.claude.use === 'function';
  const LS_KEY = 'bassin-metre-pro-donnees';
  let downloadsCap = null, sampleCap = null;
  if (isClaude) {
    window.claude.use('downloads').then((d) => { downloadsCap = d; }).catch(() => {});
    window.claude.use('sample').then((s) => { sampleCap = s; }).catch(() => {});
  }
  function lsGet() { try { return localStorage.getItem(LS_KEY); } catch (e) { return null; } }
  function lsSet(v) { try { localStorage.setItem(LS_KEY, v); return true; } catch (e) { return false; } }

  function blobDownload(nom, data, type) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nom; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }

  const P = {
    mode: N ? 'app' : (isClaude ? 'claude' : 'web'),
    nom: N ? 'Application installée' : (isClaude ? 'Page Claude (mode réduit)' : 'Navigateur'),
    version: N ? N.version : (window.BMP && window.BMP.VERSION) || '1.0.0',
    peutPDF: !!N,
    peutInternet: !!N,
    async charger() {
      if (N) return N.charger();
      const s = lsGet(); if (!s) return null;
      try { return JSON.parse(s); } catch (e) { return null; }
    },
    async enregistrer(etat) {
      const txt = JSON.stringify(etat);
      if (N) return N.enregistrer(txt);
      lsSet(txt); return { ok: true };
    },
    /* Enregistrer un fichier choisi par l'utilisateur */
    async fichier(nom, data, type) {
      if (N) return N.enregistrerFichier(nom, typeof data === 'string' ? data : Array.from(new Uint8Array(data)), typeof data === 'string');
      if (isClaude) {
        const d = downloadsCap || await window.claude.use('downloads').catch(() => null);
        if (!d) throw new Error('Le téléchargement n\'est pas disponible dans cette vue.');
        const blob = data instanceof Blob ? data : new Blob([data], { type: type || 'application/octet-stream' });
        await d.save({ filename: nom, data: blob });
        return { ok: true };
      }
      blobDownload(nom, data, type); return { ok: true };
    },
    async pdf(html, nom) {
      if (N) return N.pdf(html, nom);
      return P.fichier(nom.replace(/\.pdf$/i, '.html'), html, 'text/html');
    },
    ouvrirLien(url) { if (N) N.ouvrirLien(url); else window.open(url, '_blank', 'noopener'); },
    async dossierDonnees() { return N ? N.dossierDonnees() : null; },
    async ouvrirDossierDonnees() { if (N) N.ouvrirDossierDonnees(); },
    async lireConfig() { return N ? N.lireConfig() : {}; },
    async ecrireConfig(c) { if (N) return N.ecrireConfig(c); },
    /* IA : Gemini dans l'application, Claude dans la page Claude */
    iaNom() { return N ? 'Gemini' : (isClaude ? 'Claude' : 'aucune'); },
    async iaDispo(reglages) {
      if (N) return !!(reglages && reglages.gemini && reglages.gemini.cle);
      if (isClaude) { const s = sampleCap || await window.claude.use('sample').catch(() => null); return !!s; }
      return false;
    },
    async ia(prompt, opts = {}) {
      const reg = opts.reglages || {};
      if (N) {
        const cle = reg.gemini && reg.gemini.cle;
        if (!cle) throw new Error('Collez votre clé Gemini dans Réglages pour utiliser l\'assistant.');
        const modele = (reg.gemini && reg.gemini.modele) || 'gemini-2.5-flash';
        const parts = [{ text: prompt }];
        for (const im of opts.images || []) parts.push({ inline_data: { mime_type: im.type, data: im.base64 } });
        const body = { contents: [{ role: 'user', parts }], generationConfig: { temperature: 0.4 } };
        if (opts.recherche) body.tools = [{ google_search: {} }];
        if (opts.json && !opts.recherche) body.generationConfig.responseMimeType = 'application/json';
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modele)}:generateContent?key=${encodeURIComponent(cle)}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: opts.signal
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(r.status === 400 || r.status === 403 ? 'Gemini refuse la clé : vérifiez-la dans Réglages.' : r.status === 429 ? 'Quota Gemini atteint : réessayez dans une minute.' : `Gemini ne répond pas (erreur ${r.status}).`);
        const txt = ((j.candidates || [])[0] || {}).content?.parts?.map((p) => p.text || '').join('') || '';
        if (!txt) throw new Error('Gemini n\'a rien répondu. Reformulez la question.');
        return txt;
      }
      if (isClaude) {
        const s = sampleCap || await window.claude.use('sample').catch(() => null);
        if (!s) throw new Error('L\'assistant n\'est pas disponible dans cette vue.');
        const o = { signal: opts.signal, onText: opts.onText ? ({ text }) => opts.onText(text) : undefined };
        if (opts.images && opts.images.length) o.images = opts.images.map((im) => im.blob);
        if (opts.chat) o.cache = false;
        try {
          const res = await s(prompt, o);
          return res.text;
        } catch (e) {
          const msg = { not_granted: 'Vous n\'avez pas autorisé la page à utiliser Claude.', rate_limited: 'Trop de demandes : réessayez dans un moment.', images_unavailable: 'Cette vue ne peut pas envoyer de photo à Claude.', cancelled: 'Demande arrêtée.' }[e && e.code];
          throw new Error(msg || 'Claude n\'a pas pu répondre. Réessayez.');
        }
      }
      throw new Error('Assistant indisponible dans ce navigateur.');
    },
    async verifierMaj() {
      if (!N) return null;
      try {
        const r = await fetch('https://api.github.com/repos/didail84/bassin-metre-pro/releases/latest', { headers: { Accept: 'application/vnd.github+json' } });
        if (!r.ok) return { erreur: r.status === 404 ? 'Aucune version publiée pour l\'instant sur GitHub.' : `GitHub répond ${r.status}.` };
        const j = await r.json();
        const v = String(j.tag_name || '').replace(/^v/i, '');
        return { derniere: v, url: j.html_url, notes: j.body || '', nouvelle: cmpVer(v, P.version) > 0 };
      } catch (e) { return { erreur: 'Pas de connexion Internet.' }; }
    }
  };
  function cmpVer(a, b) {
    const pa = String(a).split('.').map((x) => parseInt(x, 10) || 0), pb = String(b).split('.').map((x) => parseInt(x, 10) || 0);
    for (let i = 0; i < 3; i++) { if ((pa[i] || 0) > (pb[i] || 0)) return 1; if ((pa[i] || 0) < (pb[i] || 0)) return -1; }
    return 0;
  }
  P.cmpVer = cmpVer;
  window.PF = P;
})();
