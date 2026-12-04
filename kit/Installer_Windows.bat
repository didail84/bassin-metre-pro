@echo off
chcp 65001 >nul
setlocal EnableExtensions
REM Bassin Métré Pro - installation sur Windows (double-clic)
cd /d "%~dp0"
set "KIT=%~dp0"
set "NODE_V=20.18.1"
set "OUTILS=%LOCALAPPDATA%\BassinMetrePro-outils"
set "APPNAME=Bassin Metre Pro"
set "DEST=%LOCALAPPDATA%\Programs\Bassin Metre Pro"

echo.
echo ==============================================
echo    Installation de Bassin Métré Pro
echo ==============================================
echo.

echo Étape 1/4 : outil de construction (Node.js)
where node >nul 2>&1
if %errorlevel%==0 (
  node -e "process.exit(+process.versions.node.split('.')[0]>=18?0:1)" >nul 2>&1
  if not errorlevel 1 ( echo   Node.js déjà présent. & goto deps )
)
if not exist "%OUTILS%\node-v%NODE_V%-win-x64\node.exe" (
  echo   Téléchargement de Node.js %NODE_V% ^(environ 30 Mo^)...
  if not exist "%OUTILS%" mkdir "%OUTILS%"
  powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol='Tls12'; $ProgressPreference='SilentlyContinue'; Invoke-WebRequest -UseBasicParsing 'https://nodejs.org/dist/v%NODE_V%/node-v%NODE_V%-win-x64.zip' -OutFile '%OUTILS%\node.zip'"
  if errorlevel 1 ( set "MSG=Téléchargement de Node.js impossible." & set "AIDE=Vérifiez Internet. Sur le PC du travail, le pare-feu peut bloquer : essayez sur le PC de la maison." & goto erreur )
  powershell -NoProfile -ExecutionPolicy Bypass -Command "Expand-Archive -Force '%OUTILS%\node.zip' '%OUTILS%'"
  if errorlevel 1 ( set "MSG=Archive Node.js abîmée." & set "AIDE=Supprimez le dossier %OUTILS% puis relancez." & goto erreur )
  del "%OUTILS%\node.zip"
)
set "PATH=%OUTILS%\node-v%NODE_V%-win-x64;%PATH%"
echo   Node.js prêt.

:deps
echo.
echo Étape 2/4 : préparation (Electron, environ 100 Mo, quelques minutes)...
cd /d "%KIT%sources"
if errorlevel 1 ( set "MSG=Dossier sources introuvable." & set "AIDE=Dézippez entièrement le kit avant de lancer l'installation." & goto erreur )
call npm install --no-audit --no-fund --loglevel=error
if errorlevel 1 ( set "MSG=La préparation a échoué." & set "AIDE=Relancez : une coupure réseau suffit parfois. Sinon envoyez ce message." & goto erreur )

echo.
echo Étape 3/4 : construction de l'application...
if exist dist rmdir /s /q dist
call npx electron-builder --win dir --x64 --publish never
if errorlevel 1 ( set "MSG=La construction a échoué." & set "AIDE=Envoyez ce message à Claude." & goto erreur )
if not exist "dist\win-unpacked\%APPNAME%.exe" ( set "MSG=Application introuvable après construction." & set "AIDE=Envoyez ce message à Claude." & goto erreur )

echo.
echo Étape 4/4 : installation et raccourcis...
taskkill /im "%APPNAME%.exe" /f >nul 2>&1
if exist "%DEST%" rmdir /s /q "%DEST%"
robocopy "dist\win-unpacked" "%DEST%" /e /njh /njs /nfl /ndl >nul
if %errorlevel% geq 8 ( set "MSG=Copie impossible." & set "AIDE=Fermez Bassin Métré Pro s'il est ouvert, puis relancez." & goto erreur )
copy /y "build\icon.ico" "%DEST%\icone.ico" >nul
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=New-Object -ComObject WScript.Shell; foreach($d in @([Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs'))){ $l=$s.CreateShortcut((Join-Path $d 'Bassin Metre Pro.lnk')); $l.TargetPath='%DEST%\%APPNAME%.exe'; $l.WorkingDirectory='%DEST%'; $l.IconLocation='%DEST%\icone.ico'; $l.Description='Metre et calepinage des bassins'; $l.Save() }"

echo.
echo ==============================================
echo   C'est installé. Raccourci sur le Bureau :
echo   « Bassin Métré Pro »
echo   Vos projets sont dans :
echo   %APPDATA%\%APPNAME%
echo ==============================================
echo.
start "" "%DEST%\%APPNAME%.exe"
pause
exit /b 0

:erreur
echo.
echo !!! PROBLÈME : %MSG%
echo     %AIDE%
echo.
echo Copiez ce message (ou faites une capture) et envoyez-le à Claude.
pause
exit /b 1
