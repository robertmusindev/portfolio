"""Favicon e icone: l'occhio del nome, disegnato con le stesse proporzioni del logo."""
from pathlib import Path

from PIL import Image, ImageDraw

W, K = (253, 253, 253), (0, 0, 0)


def quad(p0, p1, p2, n=40):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t * t * p2[0], (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t * t * p2[1]) for t in (i / n for i in range(n + 1))]


def eye(size, r=.47, bg=K):
    """Un disco bianco, la mandorla nera, l'iride, la pupilla. Disegnato quattro volte più grande e poi ridotto."""
    S = size * 4
    im = Image.new('RGB', (S, S), bg)
    d = ImageDraw.Draw(im)
    c, R = S / 2, S * r
    disc = lambda q, col: d.ellipse((c - q, c - q, c + q, c + q), fill=col)
    disc(R, W)
    a, h = R * .86, R * .74
    d.polygon(quad((c - a, c), (c, c - h * 2), (c + a, c)) + quad((c + a, c), (c, c + h * 2), (c - a, c)), fill=K)
    disc(R * .46, W)
    disc(R * .24, K)
    return im.resize((size, size), Image.LANCZOS)


def svg():
    r, c = 30, 32
    a, h = r * .86, r * .74
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M0 0h64v64H0z"/><circle cx="{c}" cy="{c}" r="{r}" fill="#fdfdfd"/>'
            f'<path d="M{c - a:.1f} {c}Q{c} {c - 2 * h:.1f} {c + a:.1f} {c}Q{c} {c + 2 * h:.1f} {c - a:.1f} {c}z"/><circle cx="{c}" cy="{c}" r="{r * .46:.1f}" fill="#fdfdfd"/><circle cx="{c}" cy="{c}" r="{r * .24:.1f}"/></svg>\n')


def make(out: Path):
    (out / 'favicon.svg').write_text(svg(), encoding='utf-8')
    for name, size, r in (('favicon-32.png', 32, .47), ('apple-touch-icon.png', 180, .38), ('icon-192.png', 192, .4), ('icon-512.png', 512, .4)):
        eye(size, r).save(out / name, optimize=True)
    eye(32).save(out / 'favicon.ico', sizes=[(16, 16), (32, 32)])
