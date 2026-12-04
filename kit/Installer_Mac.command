#!/bin/bash
# Bassin Métré Pro — installation sur Mac (double-clic)
cd "$(dirname "$0")"
KIT="$(pwd)"
NODE_V="20.18.1"
OUTILS="$HOME/.bassin-metre-pro-outils"
APPNAME="Bassin Metre Pro"

echo ""
echo "=============================================="
echo "   Installation de Bassin Métré Pro"
echo "=============================================="
echo ""

erreur() {
  echo ""
  echo "!!! PROBLÈME : $1"
  echo "    $2"
  echo ""
  echo "Copiez ce message (ou faites une capture) et envoyez-le à Claude."
  read -p "Appuyez sur Entrée pour fermer…" _
  exit 1
}

ARCH="$(uname -m)"
if [ "$ARCH" = "arm64" ]; then NARCH="arm64"; EARCH="--arm64"; else NARCH="x64"; EARCH="--x64"; fi

# 1. Node.js (outil de construction, installé dans votre dossier personnel, sans mot de passe)
echo "Étape 1/4 : outil de construction (Node.js)"
if command -v node >/dev/null 2>&1 && node -e "process.exit(+process.versions.node.split('.')[0]>=18?0:1)" 2>/dev/null; then
  echo "  Node.js $(node -v) déjà présent."
else
  if [ ! -x "$OUTILS/node-v$NODE_V-darwin-$NARCH/bin/node" ]; then
    echo "  Téléchargement de Node.js $NODE_V (environ 45 Mo)…"
    mkdir -p "$OUTILS" || erreur "Impossible de créer $OUTILS" "Vérifiez l'espace disque."
    curl -fL --progress-bar -o "$OUTILS/node.tar.gz" "https://nodejs.org/dist/v$NODE_V/node-v$NODE_V-darwin-$NARCH.tar.gz" \
      || erreur "Téléchargement de Node.js impossible." "Vérifiez la connexion Internet puis relancez."
    tar xzf "$OUTILS/node.tar.gz" -C "$OUTILS" || erreur "Archive Node.js abîmée." "Supprimez le dossier $OUTILS puis relancez."
    rm -f "$OUTILS/node.tar.gz"
  fi
  export PATH="$OUTILS/node-v$NODE_V-darwin-$NARCH/bin:$PATH"
  echo "  Node.js $(node -v) prêt."
fi

# 2. Dépendances
echo ""
echo "Étape 2/4 : préparation (Electron, environ 100 Mo, quelques minutes)…"
cd "$KIT/sources" || erreur "Dossier « sources » introuvable." "Dézippez entièrement le kit avant de lancer l'installation."
npm install --no-audit --no-fund --loglevel=error || erreur "La préparation a échoué." "Relancez : une coupure réseau suffit parfois. Sinon envoyez ce message."

# 3. Construction de l'application
echo ""
echo "Étape 3/4 : construction de l'application…"
rm -rf dist
CSC_IDENTITY_AUTO_DISCOVERY=false npx electron-builder --mac dir $EARCH --publish never \
  || erreur "La construction a échoué." "Envoyez ce message à Claude."
APP_SRC="$(ls -d dist/mac*/"$APPNAME.app" 2>/dev/null | head -1)"
[ -d "$APP_SRC" ] || erreur "Application introuvable après construction." "Envoyez ce message à Claude."

# 4. Copie dans Applications
echo ""
echo "Étape 4/4 : installation dans Applications…"
DEST="/Applications"
if [ ! -w "$DEST" ]; then DEST="$HOME/Applications"; mkdir -p "$DEST"; fi
rm -rf "$DEST/$APPNAME.app"
cp -R "$APP_SRC" "$DEST/" || erreur "Copie impossible dans $DEST." "Vérifiez l'espace disque."
xattr -cr "$DEST/$APPNAME.app" 2>/dev/null

echo ""
echo "=============================================="
echo "  C'est installé : $DEST/$APPNAME.app"
echo "  Vos projets sont dans :"
echo "  ~/Library/Application Support/$APPNAME"
echo "=============================================="
echo ""
open "$DEST/$APPNAME.app"
read -p "Appuyez sur Entrée pour fermer cette fenêtre…" _
