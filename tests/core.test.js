// Tests du moteur : node tests/core.test.js
const assert = require('assert');
const B = require('../app/core.js');
let n = 0;
const t = (nom, f) => { f(); n++; console.log('ok -', nom); };
const near = (a, b, tol = 1e-6, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} attendu ${b}, obtenu ${a}`);

t('surface et périmètre rectangle', () => {
  const p = [[0, 0], [12, 0], [12, 7], [0, 7]];
  near(B.area(p), 84); near(B.perimeter(p), 38);
});
t('décalage exact d\'un rectangle', () => {
  const r = B.offsetPolygon([[0, 0], [12, 0], [12, 7], [0, 7]], 1.5);
  assert.ok(r.ok); near(B.area(r.pts), 9 * 4, 1e-6);
});
t('décalage d\'une forme en L (concave) : vraie largeur constante', () => {
  const L = [[0, 0], [10, 0], [10, 4], [5, 4], [5, 8], [0, 8]];
  const r = B.offsetPolygon(L, 1);
  assert.ok(r.ok);
  // L décalé de 1 : [1,1]-[9,1]-[9,3]-[4,3]-[4,7]-[1,7] => 8*2 + 3*4 = 28
  near(B.area(r.pts), 28, 1e-6);
});
t('décalage extérieur', () => {
  const r = B.offsetPolygon([[0, 0], [4, 0], [4, 2], [0, 2]], -1);
  near(B.area(r.pts), 6 * 4, 1e-6);
});
t('fermeture détectée quand le fond disparaît', () => {
  const r = B.offsetPolygon([[0, 0], [4, 0], [4, 2], [0, 2]], 1.2);
  assert.strictEqual(r.ok, false);
});
t('volume d\'un tronc de pyramide exact', () => {
  const p = B.nouveauProjet(); p.contour = [[0, 0], [10, 0], [10, 6], [0, 6]];
  p.profil = { fruit: 1, profondeurMax: 1, revanche: 0, paliers: [] };
  const m = B.metre(p); assert.ok(m.ok, m.errors.join());
  // fond 8x4 ; V = h/3 (A1 + A2 + sqrt(A1A2)) = 1/3 (60+32+sqrt(1920))
  near(m.volume, (60 + 4 * 45 + 32) / 6, 1e-6); // prismatoïde exact
  near(m.fond, 32, 1e-6);
  // berges : annulus 28 m² × √2
  near(m.talus, 28 * Math.SQRT2, 1e-6);
});
t('parois verticales', () => {
  const p = B.nouveauProjet(); p.contour = [[0, 0], [5, 0], [5, 3], [0, 3]];
  p.profil = { fruit: 0, profondeurMax: 1, revanche: 0, paliers: [] };
  const m = B.metre(p); near(m.talus, 16, 1e-9); near(m.volume, 15, 1e-9);
});
t('palier comptabilisé', () => {
  const p = B.nouveauProjet(); p.contour = [[0, 0], [10, 0], [10, 6], [0, 6]];
  p.profil = { fruit: 0, profondeurMax: 1, revanche: 0, paliers: [{ nom: 'P', profondeur: 0.3, largeur: 0.5 }] };
  const m = B.metre(p); assert.ok(m.ok);
  near(m.paliers, 60 - 9 * 5, 1e-9); near(m.fond, 45, 1e-9);
  near(m.volume, 60 * 0.3 + 45 * 0.7, 1e-9);
});
t('formule métier L + 2P + 2 ancrages', () => {
  const p = B.nouveauProjet(); p.contour = [[0, 0], [12, 0], [12, 7], [0, 7]];
  p.profil = { fruit: 0.5, profondeurMax: 1.5, revanche: 0.05, paliers: [] };
  p.bache.ancrage = 0.5; p.bache.plisPct = 0;
  const m = B.metre(p);
  near(m.formuleMetier.L, 12 + 3 + 1, 1e-6); near(m.formuleMetier.W, 7 + 3 + 1, 1e-6);
  near(m.bacheUnique.L, 16, 1e-6);
});
t('le calepinage couvre la profondeur (défaut du prototype corrigé)', () => {
  const p = B.nouveauProjet(); p.contour = [[0, 0], [12, 0], [12, 7], [0, 7]];
  p.profil = { fruit: 0.5, profondeurMax: 1.5, revanche: 0.05, paliers: [] };
  p.bache.plisPct = 0; p.bache.ancrage = 0.5;
  const m = B.metre(p);
  const c = B.calepinage(p, m, { largeur: 2, longueur: 25 }, { orientation: 0, recouvrement: 0.1, coupe: 0, venteCoupe: true });
  // chaque lé doit mesurer au moins 12 + 2×1,5 + 2×0,5 = 16 m
  assert.ok(c.les.every((l) => l.longueur >= 15.99), 'lés trop courts ' + c.les.map((l) => l.longueur));
  // largeur couverte ≥ 11 m
  const couvert = c.n * 2 - (c.n - 1) * 0.1; assert.ok(couvert >= 11 - 1e-6);
  assert.strictEqual(c.n, 6);
});
t('orientation automatique ≤ orientations fixes', () => {
  const p = B.nouveauProjet(); p.contour = B.shape('haricot', 9, 5);
  const m = B.metre(p); assert.ok(m.ok, m.errors.join());
  const roll = { largeur: 4.57, longueur: 30.5 };
  const a = B.calepinage(p, m, roll, { orientation: 'auto', recouvrement: 0.075, coupe: 0.1, venteCoupe: true });
  const x = B.calepinage(p, m, roll, { orientation: 0, recouvrement: 0.075, coupe: 0.1, venteCoupe: true });
  const y = B.calepinage(p, m, roll, { orientation: 90, recouvrement: 0.075, coupe: 0.1, venteCoupe: true });
  assert.ok(a.surfaceAchat <= Math.min(x.surfaceAchat, y.surfaceAchat) + 1e-6);
});
t('rouleaux entiers : découpe et chutes', () => {
  const p = B.nouveauProjet(); p.contour = [[0, 0], [8, 0], [8, 5], [0, 5]];
  p.profil = { fruit: 1, profondeurMax: 1, revanche: 0, paliers: [] }; p.bache.plisPct = 0;
  const m = B.metre(p);
  const c = B.calepinage(p, m, { largeur: 2, longueur: 25 }, { orientation: 0, recouvrement: 0.1, coupe: 0, venteCoupe: false, chuteMin: 1 });
  const totPieces = c.pieces.reduce((s, q) => s + q.longueur, 0);
  assert.ok(c.nbRouleaux * 25 >= totPieces);
  assert.ok(c.rouleaux.every((r) => r.reste >= -1e-9));
});
t('formes prêtes valides', () => {
  for (const s of ['rectangle', 'carre', 'L', 'ovale', 'cercle', 'haricot', 'rein', 'libre']) {
    const pts = B.shape(s, 12, 8);
    assert.deepStrictEqual(B.validateContour(pts), [], s);
    const p = B.nouveauProjet(); p.contour = pts; const m = B.metre(p); assert.ok(m.ok, s + ' ' + (m.errors || []).join());
  }
});
t('contour croisé refusé', () => {
  assert.ok(B.validateContour([[0, 0], [4, 4], [4, 0], [0, 4]]).length > 0);
});
t('calcul complet et devis', () => {
  const p = B.nouveauProjet(); const cat = B.catalogueDefaut();
  const r = B.calculerTout(p, cat);
  assert.ok(r.m.ok); assert.ok(r.cal && r.cal.cal.surfaceAchat > r.m.mouillee);
  assert.ok(r.eq.pompe, 'pompe trouvée');
  assert.ok(r.auto.length > 8);
  const tt = B.totaux({ lignes: r.auto, margePct: 30, remisePct: 0, tvaPct: 20 });
  near(tt.ttc, tt.htNet * 1.2, 1e-6);
  assert.ok(tt.margeEur > 0);
});
t('import du format prototype 0.2', () => {
  const old = { name: 'Bassin test', contour: [[0, 0], [12, 0], [12, 7], [0, 7]], depth_m: 1.5, bottom_inset_m: 1.5, margin_percent: 10, roll_width_m: 2, roll_length_m: 25, overlap_m: 0.1, end_trim_m: 0.2, side_trim_m: 0.1, orientation: 'X', curve_reserve_m2: 0, anchorage_extra_m: 1.2 };
  const p = B.normaliserProjet(old);
  assert.strictEqual(p.nom, 'Bassin test'); near(p.profil.fruit, 1); near(p.bache.ancrage, 1.2);
  assert.ok(B.metre(p).ok);
});
t('volume d\'eau < volume total (revanche)', () => {
  const p = B.nouveauProjet(); const m = B.metre(p);
  assert.ok(m.volumeEau < m.volume && m.volumeEau > m.volume * 0.85);
});
console.log(`\n${n} tests réussis.`);
