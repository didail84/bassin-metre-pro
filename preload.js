// Pont sécurisé entre l'interface et l'ordinateur
'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('bmpNative', {
  version: ipcRenderer.sendSync('version'),
  charger: () => ipcRenderer.invoke('charger'),
  enregistrer: (txt) => ipcRenderer.invoke('enregistrer', txt),
  enregistrerFichier: (nom, data, texte) => ipcRenderer.invoke('enregistrerFichier', nom, data, texte),
  pdf: (html, nom) => ipcRenderer.invoke('pdf', html, nom),
  ouvrirLien: (url) => ipcRenderer.invoke('ouvrirLien', url),
  dossierDonnees: () => ipcRenderer.invoke('dossierDonnees'),
  ouvrirDossierDonnees: () => ipcRenderer.invoke('ouvrirDossierDonnees'),
  lireConfig: () => ipcRenderer.invoke('lireConfig'),
  ecrireConfig: (c) => ipcRenderer.invoke('ecrireConfig', c)
});

/* Socle 2.0 : base commune, liens entre logiciels, sauvegardes du socle */

contextBridge.exposeInMainWorld('socleDisque', {
  electron: true,
  listerSauvegardes: (l) => ipcRenderer.invoke('socle:listerSauvegardes', l),
  ecrireSauvegarde: (l, f, t, m) => ipcRenderer.invoke('socle:ecrireSauvegarde', l, f, t, m),
  lireSauvegarde: (l, id) => ipcRenderer.invoke('socle:lireSauvegarde', l, id),
  supprimerSauvegarde: (l, id) => ipcRenderer.invoke('socle:supprimerSauvegarde', l, id),
  copierVers: (d, l, f, t) => ipcRenderer.invoke('socle:copierVers', d, l, f, t),
  choisirDossier: () => ipcRenderer.invoke('socle:choisirDossier'),
  lireBase: () => ipcRenderer.invoke('socle:lireBase'),
  ecrireBase: (t) => ipcRenderer.invoke('socle:ecrireBase', t),
  enregistrerSous: (n, c) => ipcRenderer.invoke('socle:enregistrerSous', n, c),
  ouvrirExterne: (u) => ipcRenderer.invoke('socle:ouvrirExterne', u),
  notifier: (t, x) => ipcRenderer.invoke('socle:notifier', t, x),
  ouvrirLien: (u) => ipcRenderer.invoke('socle:ouvrirLien', u),
  surLien: (fn) => ipcRenderer.on('socle:lien', (e, url) => fn(url)),
  lireCommun: (n) => ipcRenderer.invoke('socle:lireCommun', n),
  ecrireCommun: (n, t) => ipcRenderer.invoke('socle:ecrireCommun', n, t),
  deposer: (d, f, t) => ipcRenderer.invoke('socle:deposer', d, f, t),
  relever: (d) => ipcRenderer.invoke('socle:relever', d),
  jeter: (d, f) => ipcRenderer.invoke('socle:jeter', d, f),
  infoAppli: () => ipcRenderer.invoke('socle:infoAppli'),
  lancer: (e) => ipcRenderer.invoke('socle:lancer', e),
  ranger: (o) => ipcRenderer.invoke('socle:ranger', o),
  bornes: () => ipcRenderer.invoke('socle:bornes'),
  placer: (b) => ipcRenderer.invoke('socle:placer', b),
  derniereVersion: (d) => ipcRenderer.invoke('socle:derniereVersion', d),
  espaceDisque: () => ipcRenderer.invoke('socle:espaceDisque'),
  toutCopier: () => ipcRenderer.invoke('socle:toutCopier'),
  plateforme: process.platform,
  pagePDF: (o) => ipcRenderer.invoke('socle:pagePDF', o),
  imprimer: (o) => ipcRenderer.invoke('socle:imprimer', o),
  enregistrerEnvoi: (l, n, c) => ipcRenderer.invoke('socle:enregistrerEnvoi', l, n, c),
  montrerFichier: (p) => ipcRenderer.invoke('socle:montrerFichier', p),
  ouvrirFichier: (p) => ipcRenderer.invoke('socle:ouvrirFichier', p),
  mailAvecPJ: (l, m) => ipcRenderer.invoke('socle:mailAvecPJ', l, m),
  lancerScanner: () => ipcRenderer.invoke('socle:lancerScanner'),
  nouveauxFichiers: (t) => ipcRenderer.invoke('socle:nouveauxFichiers', t),
  lireFichier: (p) => ipcRenderer.invoke('socle:lireFichier', p),
  piecesDossiers: (l) => ipcRenderer.invoke('socle:piecesDossiers', l),
  piecesLister: (l, d) => ipcRenderer.invoke('socle:piecesLister', l, d),
  pieceAjouter: (l, d, n, c) => ipcRenderer.invoke('socle:pieceAjouter', l, d, n, c),
  pieceSupprimer: (l, d, n) => ipcRenderer.invoke('socle:pieceSupprimer', l, d, n)
});
