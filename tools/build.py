#!/usr/bin/env python3
"""Genera il sito statico in dist/ partendo da src/.

    python3 tools/build.py            # dist/ con indirizzi puliti (/servizi/seo/), da pubblicare
    python3 tools/build.py --preview  # copia con link a index.html espliciti, per aprirla dal disco o in anteprima

Richiede Python 3.9+, Jinja2 e Pillow (pip install jinja2 pillow).
"""
import hashlib
import json
import shutil
import sys
from datetime import date
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'src'
PREVIEW = '--preview' in sys.argv
FINAL = Path(sys.argv[sys.argv.index('--out') + 1]) if '--out' in sys.argv else ROOT / ('preview' if PREVIEW else 'dist')
OUT = FINAL.with_name(FINAL.name + '.tmp')  # si costruisce a parte e si sostituisce alla fine, così chi la sta servendo non resta mai senza file

sys.path.insert(0, str(ROOT / 'tools'))
import og  # noqa: E402  immagini per i social
import icons  # noqa: E402  favicon


def load(p):
    return json.loads(Path(p).read_text(encoding='utf-8'))


site = load(SRC / 'content' / 'site.json')
home = load(SRC / 'content' / 'home.json')
services = sorted((load(p) for p in (SRC / 'content' / 'servizi').glob('*.json')), key=lambda s: s['order'])
works = sorted((load(p) for p in (SRC / 'content' / 'lavori').glob('*.json')), key=lambda w: w['order'])
BASE = site['url'].rstrip('/') + '/'
TODAY = date.today().isoformat()

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir(parents=True)

# assets, con un'impronta nel nome della query per non servire file vecchi dalla cache
shutil.copytree(SRC / 'assets', OUT / 'assets')
for extra in (SRC / 'static').glob('*'):
    shutil.copy(extra, OUT / extra.name)
ver = {}
for f in (OUT / 'assets').rglob('*'):
    if f.is_file():
        ver[f.relative_to(OUT).as_posix()] = hashlib.sha1(f.read_bytes()).hexdigest()[:8]

env = Environment(loader=FileSystemLoader(SRC / 'templates'), autoescape=select_autoescape(['html']), trim_blocks=True, lstrip_blocks=True)
env.filters['tojson_ld'] = lambda o: json.dumps(o, ensure_ascii=False, indent=1).replace('</', '<\\/')

work_pages = [w for w in works if w.get('page', True)]
by_slug_s = {s['slug']: s for s in services}
by_slug_w = {w['slug']: w for w in works}
pages = []  # (percorso, priorità) per la sitemap


PERSON = {'@id': BASE + '#persona'}


def crumbs(items):
    return {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': BASE + u} for i, (n, u) in enumerate(items)]}


def faq_ld(items):
    return {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
        {'@type': 'Question', 'name': f['q'], 'acceptedAnswer': {'@type': 'Answer', 'text': f['a']}} for f in items]}


def render(tpl, path, ctx):
    """path: '' per la home, 'servizi/seo/' per le altre pagine."""
    depth = path.count('/')
    root = '../' * depth
    if tpl == '404.html':
        root = '/'  # la 404 viene servita a qualsiasi profondità: servono percorsi assoluti

    def link(target, frag=''):
        # target come 'servizi/seo/' o '' (home); frag come '#lavori'
        if target in ('', '/'):
            href = root + ('index.html' if PREVIEW and root != '/' else '')
            if not href:
                href = './'
        else:
            href = root + target + ('index.html' if PREVIEW else '')
        return href + frag

    def asset(p):
        return root + p + '?v=' + ver.get(p, '0')

    def img(p):
        return root + p

    page = ctx['page']
    ctx.setdefault('ld', [])
    page.setdefault('url', BASE + path)
    page.setdefault('og', BASE + 'og/' + (path.strip('/').replace('/', '-') or 'home') + '.png')
    html = env.get_template(tpl).render(site=site, services=services, works=works, work_pages=work_pages, link=link, asset=asset, img=img,
                                        root=root, path=path, base=BASE, today=TODAY, preview=PREVIEW, **ctx)
    out = OUT / path / 'index.html' if path else OUT / 'index.html'
    if tpl == '404.html':
        out = OUT / '404.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding='utf-8')
    return page


# home
person = {'@context': 'https://schema.org', '@type': 'Person', '@id': BASE + '#persona', 'name': site['name'], 'url': BASE,
          'email': 'mailto:' + site['email'], 'jobTitle': site['role'], 'sameAs': [site['github']],
          'knowsAbout': ['Sviluppo web', 'Web design', 'SEO', 'CRM e gestionali su misura', 'Automazioni', 'WebGL']}
website = {'@context': 'https://schema.org', '@type': 'WebSite', '@id': BASE + '#sito', 'name': site['name'], 'url': BASE, 'inLanguage': 'it-IT', 'publisher': PERSON}
pro = {'@context': 'https://schema.org', '@type': 'ProfessionalService', '@id': BASE + '#servizi', 'name': site['name'] + ' · ' + site['role'],
       'url': BASE, 'email': site['email'], 'image': BASE + 'og/home.png', 'founder': PERSON, 'areaServed': {'@type': 'Country', 'name': 'Italia'},
       'knowsLanguage': 'it',
       'hasOfferCatalog': {'@type': 'OfferCatalog', 'name': 'Servizi', 'itemListElement': [
           {'@type': 'Offer', 'itemOffered': {'@type': 'Service', 'name': s['name'], 'url': BASE + 'servizi/' + s['slug'] + '/'}} for s in services]}}
p = render('home.html', '', {'page': home['seo'] | {'kind': 'home', 'loader': True}, 'home': home,
                             'ld': [website, person, pro, faq_ld(home['faq']['items'])]})
pages.append(('', '1.0'))
og.make(OUT / 'og' / 'home.png', home['seo']['og_title'], home['seo']['og_sub'], SRC / 'og-art' / 'home.png')

# servizi
for s in services:
    path = f"servizi/{s['slug']}/"
    related = [by_slug_w[k] for k in s.get('related', []) if k in by_slug_w and by_slug_w[k].get('page', True)]
    others = [o for o in services if o['slug'] != s['slug']]
    ld = [{'@context': 'https://schema.org', '@type': 'Service', 'name': s['hero']['h1'], 'serviceType': s['name'], 'description': s['seo']['description'],
           'url': BASE + path, 'provider': PERSON, 'areaServed': {'@type': 'Country', 'name': 'Italia'}, 'inLanguage': 'it-IT'},
          crumbs([('Home', ''), ('Servizi', '#servizi'), (s['name'], path)]), faq_ld(s['faq'])]
    render('service.html', path, {'page': s['seo'] | {'kind': 'service'}, 's': s, 'related': related, 'others': others, 'cta': s.get('cta'), 'ld': ld})
    pages.append((path, '0.9'))
    og.make(OUT / 'og' / f"servizi-{s['slug']}.png", s['seo']['og_title'], s['seo']['og_sub'], SRC / 'og-art' / f"servizi-{s['slug']}.png")

# lavori
for i, w in enumerate(work_pages):
    path = f"lavori/{w['slug']}/"
    nxt = work_pages[(i + 1) % len(work_pages)]
    svc = [by_slug_s[k] for k in w.get('services', []) if k in by_slug_s]
    ld = [{'@context': 'https://schema.org', '@type': 'CreativeWork', 'name': w['name'], 'headline': w['seo']['title'], 'description': w['seo']['description'],
           'url': BASE + path, 'creator': PERSON, 'author': PERSON, 'inLanguage': 'it-IT', 'genre': w['kind'],
           'image': [BASE + im['src'] + '-1600.webp' for im in w['images']], 'keywords': ', '.join(w['stack'])}
          | ({'sameAs': w['link']} if w.get('link') else {}),
          crumbs([('Home', ''), ('Lavori', '#lavori'), (w['name'], path)])]
    render('work.html', path, {'page': w['seo'] | {'kind': 'work'}, 'w': w, 'next': nxt, 'svc': svc, 'cta': w.get('cta'), 'ld': ld})
    pages.append((path, '0.8'))
    og.make(OUT / 'og' / f"lavori-{w['slug']}.png", w['seo']['og_title'], w['seo']['og_sub'], SRC / (w['images'][0]['src'] + '-1600.webp') if w['images'] else None)

# 404
render('404.html', '404/', {'page': {'title': 'Pagina non trovata | Robert Musin', 'description': 'Questa pagina non esiste. Torna alla home di Robert Musin, web developer e designer.', 'kind': 'error', 'noindex': True, 'url': BASE + '404.html', 'og': BASE + 'og/home.png'}})
shutil.rmtree(OUT / '404', ignore_errors=True)

# sitemap, robots, manifest, icone
sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for path, pr in pages:
    sm.append(f'  <url><loc>{BASE}{path}</loc><lastmod>{TODAY}</lastmod><priority>{pr}</priority></url>')
sm.append('</urlset>')
(OUT / 'sitemap.xml').write_text('\n'.join(sm) + '\n', encoding='utf-8')
(OUT / 'robots.txt').write_text(f'User-agent: *\nAllow: /\n\nSitemap: {BASE}sitemap.xml\n', encoding='utf-8')
(OUT / 'site.webmanifest').write_text(json.dumps({
    'name': 'Robert Musin', 'short_name': 'Robert Musin', 'lang': 'it', 'start_url': './', 'display': 'browser',
    'background_color': '#000000', 'theme_color': '#000000',
    'icons': [{'src': 'icon-192.png', 'sizes': '192x192', 'type': 'image/png'}, {'src': 'icon-512.png', 'sizes': '512x512', 'type': 'image/png'}],
}, ensure_ascii=False, indent=1), encoding='utf-8')
icons.make(OUT)
(OUT / '.nojekyll').write_text('')
old = FINAL.with_name(FINAL.name + '.old')
shutil.rmtree(old, ignore_errors=True)
if FINAL.exists():
    FINAL.rename(old)
OUT.rename(FINAL)
shutil.rmtree(old, ignore_errors=True)
print(f'ok: {len(pages)} pagine in {FINAL}')
