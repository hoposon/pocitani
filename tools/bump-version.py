#!/usr/bin/env python3
"""Před každým commitem: nová verze do version.js a ?v=… u skriptů a stylu v HTML,
aby tablet po „Je nová verze“ opravdu stáhl nové soubory (GitHub Pages je cachuje 10 minut)."""
import pathlib, re, datetime
root = pathlib.Path(__file__).resolve().parent.parent
v = datetime.datetime.now().strftime('%Y-%m-%d %H:%M')
(root / 'version.js').write_text(re.sub(r"^const APP_VERSION = '[^']*'", f"const APP_VERSION = '{v}'", (root / 'version.js').read_text(), flags=re.M))
q = v.replace(' ', 'T')
for name in ('index.html', 'rodice.html'):
    p = root / name
    s = re.sub(r'((?:src|href)="[\w.-]+\.(?:js|css))(?:\?v=[^"]*)?"', rf'\1?v={q}"', p.read_text())
    p.write_text(s)
print('verze', v)
