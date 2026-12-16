#!/usr/bin/env python3
"""Genera il sito statico in dist/ partendo da src/.

    python3 tools/build.py            # dist/ con indirizzi puliti (/servizi/seo/), da pubblicare
    python3 tools/build.py --preview  # copia con link a index.html espliciti, per aprirla dal disco o in anteprima

Richiede Python 3.9+, Jinja2 e Pillow (pip install jinja2 pillow).
"""
import base64
import hashlib
import json
import re
import shutil
import subprocess
import sys
from html import escape
from datetime import date
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape
from markupsafe import Markup
from PIL import Image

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
cities = sorted((load(p) for p in (SRC / 'content' / 'citta').glob('*.json')), key=lambda c: c['order'])
works = sorted((load(p) for p in (SRC / 'content' / 'lavori').glob('*.json')), key=lambda w: w['order'])
BASE = site['url'].rstrip('/') + '/'
TODAY = date.today().isoformat()

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir(parents=True)

# assets, con un'impronta nel nome della query per non servire file vecchi dalla cache
shutil.copytree(SRC / 'assets', OUT / 'assets')
if not PREVIEW:
    tex = (OUT / 'assets' / 'js' / 'tex.js').read_text()
    (OUT / 'assets' / 'img' / 'tex').mkdir(parents=True, exist_ok=True)
    urls = {}
    for key in ('col', 'gear'):
        data = base64.b64decode(re.search(key + r':"data:image/webp;base64,([^"]+)"', tex).group(1))
        (OUT / 'assets' / 'img' / 'tex' / f'{key}.webp').write_bytes(data)
        urls[key] = f'assets/img/tex/{key}.webp?v=' + hashlib.sha1(data).hexdigest()[:8]
    (OUT / 'assets' / 'js' / 'tex.js').write_text('window.TEX=' + json.dumps(urls) + ';\n')
for extra in (SRC / 'static').glob('*'):
    shutil.copy(extra, OUT / extra.name)
ver = {}
for f in (OUT / 'assets').rglob('*'):
    if f.is_file():
        ver[f.relative_to(OUT).as_posix()] = hashlib.sha1(f.read_bytes()).hexdigest()[:8]

# il font: versione nel nome della richiesta, come CSS e JS
css_p = OUT / 'assets' / 'css' / 'site.css'
css_p.write_text(css_p.read_text().replace('../fonts/archivo.woff2', '../fonts/archivo.woff2?v=' + ver['assets/fonts/archivo.woff2']))
ver['assets/css/site.css'] = hashlib.sha1(css_p.read_bytes()).hexdigest()[:8]

# larghezze vere delle immagini, per srcset onesti
IMGW = {}
for f in (OUT / 'assets' / 'img' / 'lavori').glob('*.webp'):
    IMGW[f.relative_to(OUT).as_posix()] = Image.open(f).width


def lastmod(*files):
    """Data dell'ultima modifica vera dei file da cui nasce una pagina (git), oppure oggi se sono modificati e non ancora salvati."""
    fs = [str(f) for f in files]
    try:
        dirty = subprocess.run(['git', 'status', '--porcelain', '--', *fs], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        if dirty:
            return TODAY
        d = subprocess.run(['git', 'log', '-1', '--format=%cs', '--', *fs], cwd=ROOT, capture_output=True, text=True).stdout.strip()
        return d or TODAY
    except OSError:
        return TODAY


def md_links(text, link):
    """Testo dei JSON con link semplici: [testo](lavori/asd-puma/) diventa un link interno."""
    out, last = [], 0
    for m in re.finditer(r'\[([^\]]+)\]\(([^)\s]+)\)', text):
        out.append(escape(text[last:m.start()]))
        target, frag = (m.group(2).split('#', 1) + [''])[:2]
        out.append(f'<a class="ilink" href="{escape(link(target.lstrip("/"), "#" + frag if frag else ""))}">{escape(m.group(1))}</a>')
        last = m.end()
    out.append(escape(text[last:]))
    return Markup(''.join(out))


def plain(text):
    return re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', text)


env = Environment(loader=FileSystemLoader(SRC / 'templates'), autoescape=select_autoescape(['html']), trim_blocks=True, lstrip_blocks=True)
env.filters['tojson_ld'] = lambda o: json.dumps(o, ensure_ascii=False, indent=1).replace('</', '<\\/')
env.filters['plain'] = plain

work_pages = [w for w in works if w.get('page', True)]
by_slug_s = {s['slug']: s for s in services}
by_slug_w = {w['slug']: w for w in works}
pages = []  # (percorso, data dell'ultima modifica) per la sitemap

# dati strutturati: un solo grafo per pagina, con la persona e il sito sempre presenti
PID, SID = BASE + '#persona', BASE + '#sito'
PERSON = {'@id': PID}
person_node = {'@type': 'Person', '@id': PID, 'name': site['name'], 'url': BASE, 'email': 'mailto:' + site['email'],
               'jobTitle': site['role'], 'sameAs': [site['github']]}
site_node = {'@type': 'WebSite', '@id': SID, 'name': site['name'], 'url': BASE, 'inLanguage': 'it-IT', 'publisher': PERSON}
AREA = {'areaServed': site['area']} if site.get('area') else {}
ADDR = {'address': site['address']} if site.get('address') else {}


def graph(*nodes, person=None):
    return [{'@context': 'https://schema.org', '@graph': [person or person_node, site_node, *nodes]}]


def webpage(path, name, main=None):
    n = {'@type': 'WebPage', '@id': BASE + path + '#pagina', 'url': BASE + path, 'name': name, 'isPartOf': {'@id': SID}, 'inLanguage': 'it-IT'}
    if main:
        n['mainEntity'] = {'@id': main}
    if path:
        n['breadcrumb'] = {'@id': BASE + path + '#briciole'}
    return n


def crumbs(path, items):
    return {'@type': 'BreadcrumbList', '@id': BASE + path + '#briciole', 'itemListElement': [
        {'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': BASE + u} for i, (n, u) in enumerate(items)]}


def faq_ld(items):
    return {'@type': 'FAQPage', 'mainEntity': [
        {'@type': 'Question', 'name': f['q'], 'acceptedAnswer': {'@type': 'Answer', 'text': plain(f['a'])}} for f in items]}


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

    def imgw(p):
        return IMGW.get(p, 0)

    def md(text):
        return md_links(text, link)

    page = ctx['page']
    ctx.setdefault('ld', [])
    page.setdefault('url', BASE + path)
    page.setdefault('og', BASE + 'og/' + (path.strip('/').replace('/', '-') or 'home') + '.png')
    html = env.get_template(tpl).render(site=site, services=services, cities=cities, works=works, work_pages=work_pages, link=link, asset=asset, img=img, imgw=imgw, md=md,
                                        root=root, path=path, base=BASE, today=TODAY, preview=PREVIEW, **ctx)
    out = OUT / path / 'index.html' if path else OUT / 'index.html'
    if tpl == '404.html':
        out = OUT / '404.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding='utf-8')
    return page


# home
pro = {'@type': 'ProfessionalService', '@id': BASE + '#attivita', 'name': site['name'] + ', ' + site['role'].lower(),
       'url': BASE, 'email': 'mailto:' + site['email'], 'image': BASE + 'og/home.png', 'founder': PERSON, 'knowsLanguage': site.get('languages', ['it']),
       'hasOfferCatalog': {'@type': 'OfferCatalog', 'name': 'Servizi', 'itemListElement': [
           {'@type': 'Offer', 'itemOffered': {'@id': BASE + 'servizi/' + s['slug'] + '/#servizio', 'name': s['name']}} for s in services]}} | AREA | ADDR
p = render('home.html', '', {'page': home['seo'] | {'kind': 'home', 'loader': True}, 'home': home,
                             'ld': graph(webpage('', home['seo']['title'], PID), pro, faq_ld(home['faq']['items']),
                                         person=person_node | {'knowsAbout': [s['name'] for s in services] + ['WebGL']})})
pages.append(('', lastmod(*(SRC / 'content').rglob('*.json'), SRC / 'templates')))
og.make(OUT / 'og' / 'home.png', home['seo']['og_title'], home['seo']['og_sub'], SRC / 'og-art' / 'home.png')

# servizi
for s in services:
    path = f"servizi/{s['slug']}/"
    related = [by_slug_w[k] for k in s.get('related', []) if k in by_slug_w and by_slug_w[k].get('page', True)]
    others = [o for o in services if o['slug'] != s['slug']]
    sid = BASE + path + '#servizio'
    ld = graph({'@type': 'Service', '@id': sid, 'name': s['name'], 'alternateName': s['hero']['h1'] + (' ' + s['hero']['h1_sub'] if s['hero'].get('h1_sub') else ''), 'serviceType': s.get('service_type', s['name']), 'description': plain(s['short']),
                'url': BASE + path, 'provider': PERSON, 'inLanguage': 'it-IT'} | AREA,
               webpage(path, s['seo']['title'], sid), crumbs(path, [('Home', ''), (s['name'], path)]), faq_ld(s['faq']))
    render('service.html', path, {'page': s['seo'] | {'kind': 'service'}, 's': s, 'related': related, 'others': others, 'cta': s.get('cta'), 'ld': ld})
    pages.append((path, lastmod(SRC / 'content' / 'servizi' / f"{s['slug']}.json", SRC / 'templates')))
    og.make(OUT / 'og' / f"servizi-{s['slug']}.png", s['seo']['og_title'], s['seo']['og_sub'], SRC / 'og-art' / f"servizi-{s['slug']}.png")

# città: dove lavoro
for c in cities:
    path = f"{c['slug']}/"
    related = [by_slug_w[k] for k in c.get('related', []) if k in by_slug_w and by_slug_w[k].get('page', True)]
    city = {'@type': 'City', 'name': c['city']} | ({'alternateName': c['city_alt']} if c.get('city_alt') else {})
    wp = webpage(path, c['seo']['title'], BASE + '#attivita') | {'about': city}
    ld = graph(wp, crumbs(path, [('Home', ''), (c['city'], path)]), faq_ld(c['faq']))
    render('city.html', path, {'page': c['seo'] | {'kind': 'city'}, 'c': c, 'related': related, 'cta': c.get('cta'), 'ld': ld})
    pages.append((path, lastmod(SRC / 'content' / 'citta' / f"{c['slug']}.json", SRC / 'templates')))
    og.make(OUT / 'og' / f"{c['slug']}.png", c['seo']['og_title'], c['seo']['og_sub'], SRC / 'og-art' / 'home.png')

# lavori
for i, w in enumerate(work_pages):
    path = f"lavori/{w['slug']}/"
    nxt = work_pages[(i + 1) % len(work_pages)]
    svc = [by_slug_s[k] for k in w.get('services', []) if k in by_slug_s]
    wid = BASE + path + '#lavoro'
    cw = {'@type': 'CreativeWork', '@id': wid, 'name': w['name'], 'headline': w['name'] + (': ' + w['h1_sub'] if w.get('h1_sub') else ''),
          'description': w['seo']['description'], 'url': BASE + path, 'creator': PERSON, 'inLanguage': 'it-IT', 'genre': w['kind'],
          'image': [BASE + im['src'] + '-1600.webp' for im in w['images']], 'keywords': ', '.join(w['stack']),
          'mainEntityOfPage': {'@id': BASE + path + '#pagina'}}
    if w.get('link'):
        cw['sameAs'] = w['link']
    if w.get('client_ld'):
        cw['about'] = w['client_ld']
    ld = graph(cw, webpage(path, w['seo']['title'], wid), crumbs(path, [('Home', ''), (w['name'], path)]))
    render('work.html', path, {'page': w['seo'] | {'kind': 'work'}, 'w': w, 'next': nxt, 'svc': svc, 'cta': w.get('cta'), 'ld': ld})
    pages.append((path, lastmod(SRC / 'content' / 'lavori' / f"{w['slug']}.json", SRC / 'templates')))
    og.make(OUT / 'og' / f"lavori-{w['slug']}.png", w['seo']['og_title'], w['seo']['og_sub'], SRC / (w['images'][0]['src'] + '-1600.webp') if w['images'] else None)

# 404
render('404.html', '404/', {'page': {'title': 'Pagina non trovata | Robert Musin', 'description': 'Questa pagina non esiste. Torna alla home di Robert Musin, web developer e designer.', 'kind': 'error', 'noindex': True, 'url': BASE + '404.html', 'og': BASE + 'og/home.png'}})
shutil.rmtree(OUT / '404', ignore_errors=True)

# sitemap, robots, manifest, icone
sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
for path, lm in pages:
    sm.append(f'  <url><loc>{BASE}{path}</loc><lastmod>{lm}</lastmod></url>')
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
