# Bassin Métré Pro

Métré, calepinage et chiffrage des bassins à bâche (EPDM, PVC, PEHD) — application Mac et Windows (Electron) et page Claude.

## Rubriques
- **Projets** : fiche client, statut, notes, photos de chantier, duplication, import/export (y compris projets du prototype 0.2 en Python).
- **Plan 2D** : formes prêtes (haricot, ovale, rond, rein, rectangle, carré, L, libre), édition des points à la souris ou au clavier, aimantation, cotes, mesure, fond de plan calibré, arrondir/simplifier/pivoter/miroir/mise à l'échelle, annuler/refaire.
- **Profil et paliers** : fruit des berges, profondeur, revanche, paliers ; coupe-type cotée ; profils types (ornement, mare, koïs, baignade).
- **Vue 3D** : berges, paliers, fond, eau, sol et lés de bâche posés ; export PNG.
- **Métré bâche** : surfaces réelles par zone (décalage exact du contour), ancrage, plis, marge, contrôle par la formule métier L + 2P + 2A.
- **Calepinage** : orientation la plus économique, largeur de rouleau la moins chère, lés, jonctions, vente à la coupe ou rouleaux entiers avec chutes, géotextile.
- **Terrassement et eau** : fouille, sable, tranchée d'ancrage, foisonnement, rotations, heures de pelle, volume d'eau, remplissage, évaporation.
- **Équipement** : pompe (débit réel à la hauteur de refoulement), filtre, UV, skimmers, traversées, solaire, plantes, galets.
- **Devis** : lignes automatiques depuis le métré et le catalogue, lignes verrouillées ou manuelles, marge, remise, TVA ; PDF à l'en-tête de l'entreprise ; Excel.
- **Catalogue** : produits, fournisseurs, prix ; import/export CSV ; estimation des prix par Gemini (marquée « Estimation IA »).
- **Assistant IA** : vérification du projet, questions, forme estimée d'après une photo (Gemini dans l'application, Claude dans la page).
- **Réglages** : thème sombre, clé Gemini, en-tête et logo, sauvegardes, mises à jour GitHub, accélération graphique.

## Développement
```
npm install
npm start          # lancer l'application
npm test           # tests du moteur de calcul
python3 build_page.py   # régénérer la page Claude (page-claude/bassin-metre-pro.html)
```
Versions retenues pour macOS 12 Monterey : Electron 33, Node.js 20.

## Structure
- `app/core.js` : moteur de calcul (sans dépendance, testé par `tests/core.test.js`)
- `app/app.js` : interface ; `app/view3d.js` : 3D (three.js r128) ; `app/platform.js` : application / page Claude
- `main.js`, `preload.js` : Electron (sauvegarde atomique, copie de secours quotidienne, PDF, fiche Relais)
