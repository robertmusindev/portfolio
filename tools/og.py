"""Immagini Open Graph 1200x630 nello stile del sito: griglia di puntini, titolo in pixel, stampa di collage con dithering."""
import io
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PAL = [(0, 0, 0), (28, 28, 28), (95, 95, 95), (180, 180, 180), (253, 253, 253)]
BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
W, H, S = 1200, 630, 3  # S: dimensione del pixel


@lru_cache(None)
def ttf():
    from fontTools.ttLib import TTFont
    f = TTFont(ROOT / 'src' / 'assets' / 'fonts' / 'archivo.woff2')
    f.flavor = None
    b = io.BytesIO()
    f.save(b)
    return b.getvalue()


def font(size, wght=800, wdth=125):
    f = ImageFont.truetype(io.BytesIO(ttf()), size)
    try:
        f.set_variation_by_axes([wght, wdth])
    except Exception:
        pass
    return f


def quant(L):
    """Scala di grigi (L) -> 5 toni con Bayer 4x4."""
    px = L.load()
    out = Image.new('RGB', L.size)
    po = out.load()
    for y in range(L.size[1]):
        for x in range(L.size[0]):
            v = px[x, y] / 255 * 4
            i = int(v)
            if v - i > (BAY[(y & 3) * 4 + (x & 3)] + .5) / 16:
                i += 1
            po[x, y] = PAL[min(i, 4)]
    return out


@lru_cache(None)
def collage():
    from base64 import b64decode
    js = (ROOT / 'src' / 'assets' / 'js' / 'tex.js').read_text()
    data = js.split('col:"data:image/webp;base64,')[1].split('"')[0]
    return Image.open(io.BytesIO(b64decode(data))).convert('L')


def pixel_text(draw_size, text, size, fill=4):
    """Testo disegnato a bassa risoluzione e quantizzato come nel sito."""
    f = font(size)
    lines = text.split('|')
    lh = int(size * 1.02)
    w = max(int(f.getlength(l)) for l in lines) + 6
    h = lh * (len(lines) - 1) + int(size * 1.2) + 6
    m = Image.new('L', (w, h))
    d = ImageDraw.Draw(m)
    for i, l in enumerate(lines):
        d.text((3, 3 + i * lh), l, font=f, fill=255)
    out = Image.new('RGBA', (w, h))
    mp, op = m.load(), out.load()
    for y in range(h):
        for x in range(w):
            a = mp[x, y] / 255
            lv = fill if a > .7 else fill - 1 if a > .42 else fill - 2 if a > .18 else -1
            if lv >= 0:
                op[x, y] = PAL[lv] + (255,)
    return out


def make(path: Path, title: str, sub: str):
    path.parent.mkdir(parents=True, exist_ok=True)
    w, h = W // S, H // S
    im = Image.new('RGB', (w, h))
    d = ImageDraw.Draw(im)
    for y in range(0, h, 12):
        for x in range(0, w, 12):
            d.point((x, y), fill=PAL[2])
    # la stampa: un ritaglio del collage, con bordo di carta e ombra
    px0, py0, pw, ph = int(w * .6), int(h * .16), int(w * .33), int(h * .68)
    crop = collage()
    cw = crop.width * .42
    src = crop.crop((int(crop.width * .3), int(crop.height * .18), int(crop.width * .3 + cw), int(crop.height * .18 + cw * ph / pw)))
    src = src.resize((pw, ph), Image.BILINEAR).point(lambda v: int(v * .85))
    d.rectangle((px0 + 3, py0 + 4, px0 + pw + 3, py0 + ph + 4), fill=PAL[1])
    d.rectangle((px0 - 2, py0 - 2, px0 + pw + 1, py0 + ph + 1), fill=PAL[3])
    im.paste(quant(src), (px0, py0))
    # nome in alto e titolo
    logo = pixel_text(None, 'ROBERT MUSIN', 11)
    im.paste(logo, (int(w * .06), int(h * .1)), logo)
    size = 34 if max(len(l) for l in title.split('|')) <= 14 else 26 if max(len(l) for l in title.split('|')) <= 20 else 21
    t = pixel_text(None, title, size)
    while t.width > w * .5 and size > 12:
        size -= 1
        t = pixel_text(None, title, size)
    ty = int(h * .36)
    im.paste(t, (int(w * .06), ty), t)
    big = im.resize((W, H), Image.NEAREST)
    # sottotitolo a piena risoluzione, leggibile
    bd = ImageDraw.Draw(big)
    f = font(30, 500, 100)
    y = (ty + t.height) * S + 34
    words, line, lines = sub.split(), '', []
    for wd in words:
        test = (line + ' ' + wd).strip()
        if f.getlength(test) > W * .5:
            lines.append(line)
            line = wd
        else:
            line = test
    lines.append(line)
    for i, l in enumerate(lines[:3]):
        bd.text((int(W * .06), y + i * 42), l, font=f, fill=PAL[3])
    big.save(path, optimize=True)


if __name__ == '__main__':
    make(Path('/tmp/og-test.png'), 'Siti web|su misura', 'Progetto e sviluppo siti veloci, facili da aggiornare e pronti per Google.')
    print('ok')
