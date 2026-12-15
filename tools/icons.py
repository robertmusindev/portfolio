"""Favicon e icone: un occhio in pixel art, gli stessi cinque toni del sito."""
from pathlib import Path

from PIL import Image

# 16x16: K nero, 1 carbone, 2 fumo, 3 nebbia, W bianco
EYE = [
    "................",
    "................",
    "................",
    ".....WWWWWW.....",
    "...WW222222WW...",
    "..W2233333322W..",
    ".W2233KKKK3322W.",
    "W22233KKWK33222W",
    "W22233KKKK33222W",
    ".W2233KKKK3322W.",
    "..W2233333322W..",
    "...WW222222WW...",
    ".....WWWWWW.....",
    "................",
    "................",
    "................",
]
COL = {'.': (0, 0, 0), 'K': (0, 0, 0), '1': (28, 28, 28), '2': (95, 95, 95), '3': (180, 180, 180), 'W': (253, 253, 253)}


def base():
    im = Image.new('RGB', (16, 16))
    for y, row in enumerate(EYE):
        for x, c in enumerate(row):
            im.putpixel((x, y), COL[c])
    return im


def svg():
    rects = []
    for y, row in enumerate(EYE):
        x = 0
        while x < 16:
            c = row[x]
            if c in '.K':
                x += 1
                continue
            x0 = x
            while x < 16 and row[x] == c:
                x += 1
            r, g, b = COL[c]
            rects.append(f'<path d="M{x0} {y}h{x - x0}v1H{x0}z" fill="#{r:02x}{g:02x}{b:02x}"/>')
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">'
            '<rect width="16" height="16" fill="#000"/>' + ''.join(rects) + '</svg>\n')


def make(out: Path):
    im = base()
    (out / 'favicon.svg').write_text(svg(), encoding='utf-8')
    for name, size in (('favicon-32.png', 32), ('apple-touch-icon.png', 180), ('icon-192.png', 192), ('icon-512.png', 512)):
        k = max(1, size // 16)
        big = im.resize((16 * k, 16 * k), Image.NEAREST)
        canvas = Image.new('RGB', (size, size))
        canvas.paste(big, ((size - big.width) // 2, (size - big.height) // 2))
        canvas.save(out / name)
    im.resize((32, 32), Image.NEAREST).save(out / 'favicon.ico', sizes=[(16, 16), (32, 32)])
