#!/usr/bin/env python3
"""Fotografa le pagine già costruite: le immagini per i social (src/og/) e le due schermate del caso studio del portfolio.

Strumento di sviluppo, non serve per pubblicare: richiede Playwright e Chrome.
    python3 tools/build.py
    python3 tools/capture.py            # tutte le immagini per i social
    python3 tools/capture.py home lab   # solo alcune
    python3 tools/capture.py --shots    # le schermate del portfolio in src/assets/img/lavori/
Poi si rifà la build, che le copia in dist/og/.
"""
import asyncio
import functools
import http.server
import io
import sys
import threading
from pathlib import Path

from PIL import Image
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
DIST, OUT = ROOT / 'dist', ROOT / 'src' / 'og'
ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
HIDE = '''.nav,.cur,.crumbs,.hero-side,.hero-cta,.retini,.work-links,.wdots,.skip,.lids,.menu-btn{display:none!important}
.pg-home .intro-pin{--nav:22px}.pg-home .hero .lead{font-size:24px;max-width:46ch}.pg-home .role{font-size:34px}
.s-hero{padding-top:44px!important}.s-hero .h-sub{font-size:40px!important}.s-hero .lead{font-size:23px}.s-hero-b{width:560px!important}
.w-hero .wcard{width:420px!important}.w-hero h1 .px{font-size:44px}
.c-hero{padding-top:36px!important}.c-txt{width:480px!important}.c-txt .lead{font-size:20px}
.k-hero{padding-top:34px!important}.k-hero .flyer{width:860px!important}
.pg-lab .lab{padding-top:40px!important}.pg-lab .lab-ctl{display:none}.pg-lab .lab-tool{display:block;margin-top:26px}.pg-lab #lab-cv{width:1080px!important;height:818px!important}
.pg-prices .pz{padding-top:34px!important}.pg-prices .pz-bar{display:none!important}.pg-prices .pz h1 .h-sub{font-size:33px;margin-top:18px}.pg-prices .pz-l{margin-top:24px}.pg-prices .pz-t .tlink{display:none}.pg-prices .pz-f{padding-block:20px 8px!important}
.edge{display:none!important}'''


def serve():
    h = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(DIST))
    h.log_message = lambda *a: None
    s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), h)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{s.server_address[1]}/'


async def social(browser, base, only):
    OUT.mkdir(exist_ok=True)
    ctx = await browser.new_context(viewport={'width': 1200, 'height': 630}, device_scale_factor=1)
    for f in sorted(DIST.rglob('index.html')):
        path = f.parent.relative_to(DIST).as_posix()
        path = '' if path == '.' else path + '/'
        name = path.strip('/').replace('/', '-') or 'home'
        if (only and name not in only) or 'privacy' in name:  # la privacy usa l'immagine della home
            continue
        page = await ctx.new_page()
        await page.goto(base + path + '?hq')
        await page.add_style_tag(content=HIDE)
        await page.set_viewport_size({'width': 1190, 'height': 630})  # un ridimensionamento vero: i titoli si ridisegnano alla misura giusta
        await page.wait_for_timeout(300)
        await page.set_viewport_size({'width': 1200, 'height': 630})
        await page.mouse.move(*((250, 106) if path in ('', 'en/') else (700, 330)))
        await page.wait_for_timeout(5200 if 'lab' in name or not path or path == 'en/' else 4200)
        im = Image.open(io.BytesIO(await page.screenshot())).convert('RGB')
        im.save(OUT / f'{name}.jpg', quality=84, optimize=True, progressive=True)
        await page.close()
        print('ok', name, (OUT / f'{name}.jpg').stat().st_size // 1024, 'KB')


async def shots(browser, base):
    """La prima schermata e un manifesto a metà strappo, per il caso studio di questo sito."""
    ctx = await browser.new_context(viewport={'width': 1600, 'height': 900}, device_scale_factor=1)
    page = await ctx.new_page()
    await page.goto(base + '?hq')
    await page.add_style_tag(content='.cur{display:none!important}')
    await page.mouse.move(300, 190)
    await page.wait_for_timeout(5000)
    save(await page.screenshot(), 'portfolio-webgl-home')
    top = await page.evaluate("document.querySelector('section.works').offsetTop")
    unit = 900 * .92
    await page.evaluate(f'scrollTo({{top:{top + 3 * unit + 4},behavior:"instant"}})')
    await page.wait_for_timeout(6000)
    for k in range(9):  # tiene fermo il foglio a metà
        await page.evaluate(f'scrollTo({{top:{top + 3.68 * unit + k % 2 * 2},behavior:"instant"}})')
        await page.wait_for_timeout(120)
    save(await page.screenshot(), 'portfolio-webgl-manifesti')


def save(png, name):
    im = Image.open(io.BytesIO(png)).convert('RGB')
    for w in (1600, 800, 480):
        im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(ROOT / 'src' / 'assets' / 'img' / 'lavori' / f'{name}-{w}.webp', quality=82, method=6)
    print('ok', name)


async def main():
    base = serve()
    args = sys.argv[1:]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
        if '--shots' in args:
            await shots(b, base)
        else:
            await social(b, base, args)
        await b.close()

asyncio.run(main())
