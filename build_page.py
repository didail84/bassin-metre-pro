#!/usr/bin/env python3
"""Construit la page Claude (un seul fichier HTML) à partir des sources de l'application."""
import re, pathlib
ROOT = pathlib.Path(__file__).parent
A = ROOT / 'app'
css = (A / 'style.css').read_text(encoding='utf-8')
css = re.sub(r'@font-face \{[^}]*\}\n?', '', css)  # polices : Google Fonts dans la page
css += '\n' + (A / 'socle' / 'socle.css').read_text(encoding='utf-8')
js = '\n'.join((A / n).read_text(encoding='utf-8') for n in ['core.js', 'platform.js', 'view3d.js', 'app.js', 'socle/socle.js', 'socle/hote-bassin-metre-pro.js'])
js = js.replace('</script>', '<\\/script>')
page = f'''<title>Bassin Métré Pro</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700&family=JetBrains+Mono:wght@400;500&family=Source+Sans+3:wght@400;600;700&display=swap">
<style>
{css}
html, body {{ height: 100%; }}
</style>
<div id="bmp-root"><div style="padding:40px;font-family:sans-serif">Chargement de Bassin Métré Pro…</div></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script>
{js}
</script>
'''
out = ROOT / 'page-claude' / 'bassin-metre-pro.html'
out.parent.mkdir(exist_ok=True)
out.write_text(page, encoding='utf-8')
print(out, len(page) // 1024, 'Ko')
