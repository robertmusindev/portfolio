#!/usr/bin/env python3
"""Fotografa l'occhio della home e gli oggetti 3D delle pagine servizio, per le immagini dei social.

Strumento di sviluppo, non serve per pubblicare: richiede Playwright e Chrome.
    cd dist && python3 -m http.server 8765 &
    python3 tools/capture.py http://127.0.0.1:8765/
Le immagini finiscono in src/og-art/ e tools/build.py le usa al giro successivo.
"""
import asyncio
import json
import sys
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'src' / 'og-art'


async def main(base):
    OUT.mkdir(exist_ok=True)
    services = [json.loads(p.read_text()) for p in (ROOT / 'src' / 'content' / 'servizi').glob('*.json')]
    jobs = [('home', '', '#frame')] + [(f"servizi-{s['slug']}", f"servizi/{s['slug']}/", '.p-hero-art') for s in services]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900}, device_scale_factor=1)
        await ctx.add_init_script("try{sessionStorage.setItem('rm-intro','1')}catch(e){}")
        for key, path, sel in jobs:
            page = await ctx.new_page()
            await page.goto(base + path)
            await page.add_style_tag(content='.cur{display:none!important}')
            await page.mouse.move(520, 300)
            await page.wait_for_timeout(3200)
            await page.locator(sel).screenshot(path=str(OUT / f'{key}.png'))
            await page.close()
            print('ok', key)
        await b.close()

asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/'))
