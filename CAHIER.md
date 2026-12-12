# Bassin Métré Pro — fiche projet

Suite **Chantier**. Dépôt : `didail84/bassin-metre-pro`.

## État au 4 décembre 2026

- Version : **1.1.0** (1.0.0 = version livrée par Didier, premier envoi).
- Ce que fait le logiciel : Métré, calepinage de bâche et chiffrage des bassins, vue 3D.
- Technique : Electron 33.4.11 ; page Claude construite par build_page.py ; tests : npm test (tests/core.test.js) ; kit d’installation dans kit/.

## Reste à faire

- Contrôle qualité complet (valeurs de référence recopiées à la main, cas réels) en plus des tests du moteur.
- Export des lots « didail-lot » vers Devis Global.

## Historique

- 2026-12-12 — **1.3.0** : socle 3.3.0 « Partager » (envoyer par WhatsApp ou mail avec PDF de l’écran, contacts communs, impression avec en-tête et mention ©, numérisation scanner / caméra / photo en PDF, documents et photos par dossier).

- 2026-12-05 — **1.2.0** : socle 3.0.0 « Le Carrefour » (réglages communs, registre et lancement des logiciels, Ctrl+Maj+K, rangement de la fenêtre, panneaux redimensionnables, dispositions, mode chantier, presse-papiers chantier, envois entre logiciels, Quoi de neuf, Prochainement, Mon idée, astuces, santé).

- 2026-12-04 — **1.1.0** : socle 2.0 (barre d’état, Ctrl+K, base commune, assistant, profils, verrouillage, Réglages communs, plantages), banc d’essai `npm test` (tests du moteur + socle + démarrage réel), installateurs fabriqués par GitHub (electron-builder), page Claude reconstruite avec le socle.

- 2026-12-04 : première mise en ligne du code sur GitHub.

## Propriété (2026-12-11)
- Mention « © DIDIER BELTRAN — Toute reproduction et modification du logiciel est interdite. » en bas de la fenêtre (barre d'état) et dans « À propos » — socle 3.2.0 pour les logiciels JavaScript, étiquette permanente de la barre d'état pour les logiciels Python. Licence : tous droits réservés (fichier `LICENSE`, `"license": "UNLICENSED"`), validé par Didier le 11/12/2026.
