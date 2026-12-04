// Bassin Métré Pro — processus principal Electron
'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, Notification } = require('electron');
const path = require('path');
/* Banc d'essai (npm test) : données dans un dossier temporaire vide */
const BANC = process.argv.includes('--banc-essai');
if (BANC) app.setPath('userData', path.join(require('os').tmpdir(), 'bassin-metre-pro-banc-' + process.pid));
const fs = require('fs');
const os = require('os');

app.setName('Bassin Metre Pro');
const DONNEES = app.getPath('userData');
const FICHIER = path.join(DONNEES, 'donnees.json');
const SECOURS = path.join(DONNEES, 'sauvegardes');
const CONFIG = path.join(DONNEES, 'config.json');
const VERSION = require('./package.json').version;

function lireJSON(f, def) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return def; } }
const config = lireJSON(CONFIG, {});
if (config.accelerationOff) app.disableHardwareAcceleration();

if (!BANC && !app.requestSingleInstanceLock()) { app.quit(); }
let win = null;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function ecrireAtomique(f, txt) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, txt, 'utf8');
  fs.renameSync(tmp, f);
}
function copieDuJour(txt) {
  try {
    fs.mkdirSync(SECOURS, { recursive: true });
    const jour = new Date().toISOString().slice(0, 10);
    fs.writeFileSync(path.join(SECOURS, `donnees-${jour}.json`), txt, 'utf8');
    const anciens = fs.readdirSync(SECOURS).filter((n) => /^donnees-\d{4}-\d\d-\d\d\.json$/.test(n)).sort();
    while (anciens.length > 10) fs.unlinkSync(path.join(SECOURS, anciens.shift()));
  } catch (e) { /* la copie de secours ne doit jamais bloquer */ }
}
function manifesteRelais() {
  // Fiche lue par Relais (centre de mises à jour de Didier)
  try {
    const dir = path.join(os.homedir(), '.relais', 'applications');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'bassin-metre-pro.json'), JSON.stringify({
      id: 'bassin-metre-pro', nom: 'Bassin Métré Pro', version: VERSION, depot: 'didail84/bassin-metre-pro', canal: 'stable',
      executable: process.execPath, donnees: DONNEES, plateforme: process.platform, architecture: process.arch, vuLe: new Date().toISOString()
    }, null, 2));
  } catch (e) { /* facultatif */ }
}

function creerFenetre() {
  win = new BrowserWindow({
    width: 1380, height: 900, minWidth: 980, minHeight: 640, title: 'Bassin Métré Pro', backgroundColor: '#e9eeec', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false }
  });
  if (BANC) require('./tests/demarrage.js')(win, app);
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
}

function menu() {
  const mac = process.platform === 'darwin';
  const t = [
    ...(mac ? [{ label: 'Bassin Métré Pro', submenu: [{ role: 'about', label: 'À propos' }, { type: 'separator' }, { role: 'hide', label: 'Masquer' }, { role: 'quit', label: 'Quitter' }] }] : []),
    { label: 'Fichier', submenu: [{ label: 'Ouvrir le dossier des données', click: () => shell.openPath(DONNEES) }, { type: 'separator' }, mac ? { role: 'close', label: 'Fermer' } : { role: 'quit', label: 'Quitter' }] },
    { label: 'Édition', submenu: [{ role: 'cut', label: 'Couper' }, { role: 'copy', label: 'Copier' }, { role: 'paste', label: 'Coller' }, { role: 'selectAll', label: 'Tout sélectionner' }] },
    { label: 'Affichage', submenu: [{ role: 'reload', label: 'Recharger' }, { role: 'resetZoom', label: 'Taille réelle' }, { role: 'zoomIn', label: 'Agrandir' }, { role: 'zoomOut', label: 'Réduire' }, { type: 'separator' }, { role: 'togglefullscreen', label: 'Plein écran' }, { role: 'toggleDevTools', label: 'Outils de développement' }] },
    { label: 'Aide', submenu: [{ label: 'Page GitHub du logiciel', click: () => shell.openExternal('https://github.com/didail84/bassin-metre-pro') }, { label: 'Obtenir une clé Gemini gratuite', click: () => shell.openExternal('https://aistudio.google.com/app/apikey') }] }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(t));
}

ipcMain.on('version', (e) => { e.returnValue = VERSION; });
ipcMain.handle('charger', () => {
  if (fs.existsSync(FICHIER)) {
    const d = lireJSON(FICHIER, null); if (d) return d;
    // fichier abîmé : on repart de la dernière copie de secours
    try { const l = fs.readdirSync(SECOURS).filter((n) => n.endsWith('.json')).sort().pop(); if (l) return lireJSON(path.join(SECOURS, l), null); } catch (e) { /* aucune copie */ }
  }
  return null;
});
ipcMain.handle('enregistrer', (e, txt) => { ecrireAtomique(FICHIER, txt); copieDuJour(txt); return { ok: true }; });
ipcMain.handle('enregistrerFichier', async (e, nom, data, texte) => {
  const r = await dialog.showSaveDialog(win, { title: 'Enregistrer', defaultPath: path.join(app.getPath('documents'), nom) });
  if (r.canceled || !r.filePath) return { ok: false };
  fs.writeFileSync(r.filePath, texte ? data : Buffer.from(data));
  shell.showItemInFolder(r.filePath);
  return { ok: true, chemin: r.filePath };
});
ipcMain.handle('pdf', async (e, html, nom) => {
  const r = await dialog.showSaveDialog(win, { title: 'Enregistrer le PDF', defaultPath: path.join(app.getPath('documents'), nom), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return { ok: false };
  const tmp = path.join(app.getPath('temp'), 'bmp-impression-' + Date.now() + '.html');
  fs.writeFileSync(tmp, html, 'utf8');
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
  try {
    await w.loadFile(tmp);
    const pdf = await w.webContents.printToPDF({ pageSize: 'A4', printBackground: true, margins: { marginType: 'none' } });
    fs.writeFileSync(r.filePath, pdf);
    shell.openPath(r.filePath);
    return { ok: true, chemin: r.filePath };
  } finally { w.destroy(); fs.unlink(tmp, () => {}); }
});
ipcMain.handle('ouvrirLien', (e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });
ipcMain.handle('dossierDonnees', () => DONNEES);
ipcMain.handle('ouvrirDossierDonnees', () => shell.openPath(DONNEES));
ipcMain.handle('lireConfig', () => lireJSON(CONFIG, {}));
ipcMain.handle('ecrireConfig', (e, c) => { ecrireAtomique(CONFIG, JSON.stringify(c || {}, null, 2)); return true; });

app.whenReady().then(() => {
  require('./socle-main.js').installer({ app, ipcMain, shell, dialog, Notification, PKG: require('./package.json'), fenetre: () => BrowserWindow.getAllWindows()[0] });
  menu(); creerFenetre(); manifesteRelais();
});
app.on('window-all-closed', () => app.quit());
