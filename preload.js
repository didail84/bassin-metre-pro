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
