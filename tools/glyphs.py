#!/usr/bin/env python3
"""I contorni delle maiuscole di Archivo ai due estremi della larghezza, per i titoli in caratteri di legno.

La pagina li mescola e ottiene ogni larghezza intermedia (src/js/10-type.js). Va rifatto solo se cambia il font:
    pip install fonttools brotli
    python3 tools/glyphs.py
"""
import json
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ÀÈÉÌÒÙÜÖÄ?!.,'’&-@:€"


def master(width):
    f = instancer.instantiateVariableFont(TTFont(ROOT / 'src' / 'assets' / 'fonts' / 'archivo.woff2'), {'wght': 900, 'wdth': width})
    names, glyf, out = f.getBestCmap(), f['glyf'], {}
    for c in CHARS:
        pts, ends, on = glyf[names[ord(c)]].getCoordinates(glyf)
        out[c] = ([tuple(p) for p in pts], list(ends), ''.join(str(int(x) & 1) for x in on))
    return out


a, b = master(62), master(125)
data = {c: [a[c][2], a[c][1], [round(v) for p, q in zip(a[c][0], b[c][0]) for v in (p[0], q[0], p[1], q[1])]] for c in CHARS}
out = ROOT / 'src' / 'js' / '02-glyphs.js'
out.write_text('/* capitals of Archivo Black at the two ends of its width axis (SIL OFL), made by tools/glyphs.py */\nconst GLY = '
               + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print(len(data), 'segni,', out.stat().st_size // 1024, 'KB')
