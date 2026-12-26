#!/usr/bin/env python3
"""Genera il sito statico in dist/ partendo da src/.

    python3 tools/build.py            # dist/ con indirizzi puliti (/servizi/seo/), da pubblicare
    python3 tools/build.py --preview  # copia con link a index.html espliciti, per aprirla dal disco o in anteprima

Richiede Python 3.9+, Jinja2 e Pillow (pip install jinja2 pillow).
"""
import hashlib
import json
import re
import shutil
import subprocess
import sys
from html import escape
from datetime import date, datetime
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
import icons  # noqa: E402  favicon


def load(p):
    return json.loads(Path(p).read_text(encoding='utf-8'))


# lingue: l'italiano è la base; le altre sono file con gli stessi nomi in src/content/<lingua>/ che coprono solo i testi
LANGS = [
    {'code': 'it', 'tag': 'it-IT', 'locale': 'it_IT', 'prefix': '', 'seg': {'svc': 'servizi', 'work': 'lavori', 'sec': 'per'}},
    {'code': 'en', 'tag': 'en', 'locale': 'en_GB', 'prefix': 'en/', 'seg': {'svc': 'services', 'work': 'work', 'sec': 'for'}},
]
BYCODE = {L['code']: L for L in LANGS}


def merge(a, b):
    """Il testo tradotto sopra quello italiano: oggetti chiave per chiave, liste della stessa lunghezza elemento per elemento."""
    if isinstance(a, dict) and isinstance(b, dict):
        return {**a, **{k: merge(a[k], v) if k in a else v for k, v in b.items()}}
    if isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
        return [merge(x, y) for x, y in zip(a, b)]
    return b


# il listino: i numeri stanno solo in pagine/prices.json; negli altri testi si scrive {vetrina.it} o {negozio.ch}. «base» è il prezzo svizzero con una lingua e in videochiamata
PRICES = load(SRC / 'content' / 'pagine' / 'prices.json')
TOKEN = re.compile(r'\{(' + '|'.join(PRICES['list']) + r')\.(it|ch|base)\}')


def money(key, country, lang, sp='\u00a0'):
    """1.200 € e CHF 1'800 in italiano, €1,200 e CHF 1,800 in inglese."""
    n = f"{PRICES['list'][key][country]:,}"
    if country != 'it':
        return 'CHF' + sp + (n if lang == 'en' else n.replace(',', "'"))
    return '€' + n if lang == 'en' else n.replace(',', '.') + sp + '€'


def fill(o, lang, sp='\u00a0'):
    if isinstance(o, str):
        return TOKEN.sub(lambda m: money(m.group(1), m.group(2), lang, sp), o)
    if isinstance(o, list):
        return [fill(v, lang, sp) for v in o]
    if isinstance(o, dict):
        return {k: v if k == '_src' else fill(v, lang, ' ' if k == 'seo' else sp) for k, v in o.items()}
    return o


def content(L):
    def ld(rel):
        d = load(SRC / 'content' / rel)
        key = d.get('slug')
        tr = SRC / 'content' / L['code'] / rel
        if L['code'] != 'it' and tr.exists():
            d = merge(d, load(tr))
        if key:
            d['id'] = key  # chiave comune alle lingue: lo slug italiano
        d['_src'] = [SRC / 'content' / rel] + ([tr] if L['code'] != 'it' and tr.exists() else [])
        if any(TOKEN.search(f.read_text(encoding='utf-8')) for f in d['_src']):
            d['_src'].append(SRC / 'content' / 'pagine' / 'prices.json')
        return fill(d, L['code'])
    C = {'site': ld('site.json'), 'home': ld('home.json')}
    C['site']['wa'] = 'https://wa.me/' + re.sub(r'\D', '', C['site']['phone'])
    C['site']['phone_nb'] = C['site']['phone'].replace(' ', '\u00a0')
    for k, folder in (('services', 'servizi'), ('cities', 'citta'), ('works', 'lavori'), ('sectors', 'settori')):
        C[k] = sorted((ld(f'{folder}/{f.name}') for f in (SRC / 'content' / folder).glob('*.json')), key=lambda d: d['order'])
    C['work_pages'] = [w for w in C['works'] if w.get('page', True)]
    C['voices'] = ld('voci.json')
    C['extra'] = {f.stem: ld(f'pagine/{f.name}') | {'id': f.stem} for f in (SRC / 'content' / 'pagine').glob('*.json')}
    # percorsi di ogni pagina in questa lingua, con una chiave comune per collegare le traduzioni
    P = {('home',): L['prefix']}
    for s in C['services']:
        P[('svc', s['id'])] = f"{L['prefix']}{L['seg']['svc']}/{s['slug']}/"
    for w in C['work_pages']:
        P[('work', w['id'])] = f"{L['prefix']}{L['seg']['work']}/{w['slug']}/"
    for c in C['cities']:
        P[('city', c['id'])] = f"{L['prefix']}{c['slug']}/"
    for x in C['sectors']:
        P[('sec', x['id'])] = f"{L['prefix']}{L['seg']['sec']}/{x['slug']}/"
    for k, x in C['extra'].items():
        P[('page', k)] = f"{L['prefix']}{x['slug']}/"
    C['P'] = P
    return C


ALL = {L['code']: content(L) for L in LANGS}
site = ALL['it']['site']
BASE = site['url'].rstrip('/') + '/'
TODAY = date.today().isoformat()

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir(parents=True)

# assets, con un'impronta nella richiesta per non servire file vecchi dalla cache
shutil.copytree(SRC / 'assets', OUT / 'assets')


def slim(js):
    """Toglie i commenti su riga intera e i rientri: il codice resta leggibile, il file più leggero."""
    out = []
    for line in js.split('\n'):
        t = line.strip()
        if not t or t.startswith('//') or (t.startswith('/*') and t.endswith('*/')):
            continue
        out.append(t)
    return '\n'.join(out)


# il JavaScript è diviso in moduli numerati: qui diventano un file solo, chiuso in un blocco
mods = sorted((SRC / 'js').glob('*.js'))
(OUT / 'assets' / 'js').mkdir(parents=True, exist_ok=True)
(OUT / 'assets' / 'js' / 'site.js').write_text('/* Robert Musin, https://github.com/robertmusindev/portfolio */\n(() => {\n\'use strict\';\n' + '\n'.join(slim(m.read_text(encoding='utf-8')) for m in mods) + '\n})();\n', encoding='utf-8')
for m in (SRC / 'js' / 'pages').glob('*.js'):  # gli script di una pagina sola: le prove dei servizi, il laboratorio
    (OUT / 'assets' / 'js' / m.name).write_text("(() => {\n'use strict';\n" + slim(m.read_text(encoding='utf-8')) + '\n})();\n', encoding='utf-8')
# le immagini per i social sono fotografie delle pagine: le rifà tools/capture.py
shutil.copytree(SRC / 'og', OUT / 'og')
for extra in (SRC / 'static').glob('*'):
    shutil.copy(extra, OUT / extra.name)
ver = {}
for f in (OUT / 'assets').rglob('*'):
    if f.is_file():
        ver[f.relative_to(OUT).as_posix()] = hashlib.sha1(f.read_bytes()).hexdigest()[:8]

def hover_only(css):
    """Gli effetti al passaggio del mouse valgono solo dove il mouse c'è: sui telefoni restavano accesi dopo un tocco."""
    def one(m):
        sels, body = m.group(1), m.group(2)
        if ':hover' not in sels:
            return m.group(0)
        parts = [x.strip() for x in re.split(r',(?![^(]*\))', sels)]
        hov, rest = [x for x in parts if ':hover' in x], [x for x in parts if ':hover' not in x]
        return (','.join(rest) + '{' + body + '}' if rest else '') + '@media (hover:hover){' + ','.join(hov) + '{' + body + '}}'
    return re.sub(r'([^{}]+)\{([^{}]*)\}', one, css)


# il font: versione nel nome della richiesta, come CSS e JS
css_p = OUT / 'assets' / 'css' / 'site.css'
for f in (OUT / 'assets' / 'css').glob('*.css'):
    if f != css_p:
        f.write_text(hover_only(f.read_text()))
        ver[f.relative_to(OUT).as_posix()] = hashlib.sha1(f.read_bytes()).hexdigest()[:8]
css_p.write_text(hover_only(css_p.read_text()).replace('../fonts/archivo.woff2', '../fonts/archivo.woff2?v=' + ver['assets/fonts/archivo.woff2']))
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
    """Testo dei JSON con link semplici: [testo](servizi/seo/) diventa un link interno; [testo](it:) porta alla versione italiana."""
    out, last = [], 0
    for m in re.finditer(r'\[([^\]]+)\]\(([^)\s]+)\)', text):
        out.append(escape(text[last:m.start()]))
        target, lang = m.group(2), None
        mm = re.match(r'^([a-z]{2}):(.*)$', target)
        if mm and mm.group(1) in BYCODE:
            lang, target = mm.group(1), mm.group(2)
        target, frag = (target.split('#', 1) + [''])[:2]
        out.append(f'<a class="ilink" href="{escape(link(target.lstrip("/"), "#" + frag if frag else "", lang))}"{" hreflang=" + chr(34) + lang + chr(34) if lang else ""}>{escape(m.group(1))}</a>')
        last = m.end()
    out.append(escape(text[last:]))
    return Markup(re.sub(r'\b([Ee]-commerce)\b', r'<span class="nb">\1</span>', ''.join(out)))  # «e-commerce» non va a capo sul trattino


def plain(text):
    return re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', text)


# le misure dei caratteri di legno: le stesse di src/js/10-type.js, per sapere quanto è alto un titolo prima che venga disegnato
GLY = json.loads(re.search(r'GLY = (\{.*\});?', (SRC / 'js' / '02-glyphs.js').read_text(encoding='utf-8'), re.S).group(1))


def wood_ar(text, eye=False):
    """Larghezza diviso altezza di un titolo di legno giustificato."""
    def w(c):
        if c == ' ':
            return .24
        if c == '@' and eye:
            return 1.14
        p = GLY[c][2]
        a, b = max(p[0::4]) - min(p[0::4]), max(p[1::4]) - min(p[1::4])
        return (a + (b - a) * .42) / 688
    hs = [1 / (.055 * (len(line) - 1) + sum(w(c) for c in line)) for line in text.upper().split('|')]
    return round(1 / sum(h * (1.075 if i else 1) for i, h in enumerate(hs)), 3)


env = Environment(loader=FileSystemLoader(SRC / 'templates'), autoescape=select_autoescape(['html']), trim_blocks=True, lstrip_blocks=True)
env.filters['tojson_ld'] = lambda o: json.dumps(o, ensure_ascii=False, indent=1).replace('</', '<\\/')
env.filters['plain'] = plain
env.filters['wood_ar'] = wood_ar


def poster(w):
    """Il manifesto di un lavoro, da leggere in JavaScript: nome, carta, inchiostri."""
    return json.dumps(w['poster'], ensure_ascii=False, separators=(',', ':'))


def contrast(a, b):
    def lum(h):
        c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
        c = [v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4 for v in c]
        return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]
    a, b = sorted((lum(a), lum(b)), reverse=True)
    return (a + .05) / (b + .05)


def inks(w):
    """I tre inchiostri della scheda di un lavoro, ognuno con il testo che ci si legge sopra (almeno 4,5 a 1)."""
    p = w['poster'] | (w.get('theme') or {})
    out = []
    for i, (bg, likes) in enumerate(((p['paper'], [p['ink']]), (p['ink2'], ['#fdfdfd']), (p['ink'], [p['paper']])), 1):
        text = next(c for c in likes + ['#0a0a0a', '#fdfdfd'] if contrast(bg, c) >= 4.5)
        out.append(f'--c{i}:{bg};--t{i}:{text}')
    return ';'.join(out)


pages = []  # (percorso, data dell'ultima modifica, chiave comune alle lingue) per la sitemap

# dati strutturati: un solo grafo per pagina, con la persona e il sito sempre presenti
PID, SID = BASE + '#persona', BASE + '#sito'
PERSON = {'@id': PID}
site_node = {'@type': 'WebSite', '@id': SID, 'name': site['name'], 'url': BASE, 'inLanguage': [L['tag'] for L in LANGS], 'publisher': PERSON}


def alternates(key):
    alt = [{'lang': L['code'], 'url': BASE + ALL[L['code']]['P'][key]} for L in LANGS if key in ALL[L['code']]['P']]
    if len(alt) > 1:
        # chi cerca in una lingua che il sito non ha (per esempio in tedesco) riceve l'inglese
        alt.append({'lang': 'x-default', 'url': next(a['url'] for a in alt if a['lang'] == 'en')})
    return alt


def render(tpl, path, ctx, L, key=None):
    """path: '' per la home italiana, 'en/services/seo/' per le altre pagine."""
    C = ALL[L['code']]
    depth = path.count('/')
    root = '../' * depth
    if tpl == '404.html':
        root = '/'  # la 404 viene servita a qualsiasi profondità: servono percorsi assoluti

    def to(full, frag=''):
        if full == '':
            h = root + ('index.html' if PREVIEW and root != '/' else '')
            h = h or './'
        else:
            h = root + full + ('index.html' if PREVIEW else '')
        return h + frag

    def link(target, frag='', lang=None):
        # target relativo alla radice della lingua ('servizi/seo/', '' per la home); lang porta alla radice di un'altra lingua
        pre = BYCODE[lang]['prefix'] if lang else L['prefix']
        return to(pre + ('' if target in ('', '/') else target), frag)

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
    page.setdefault('og', BASE + 'og/' + (path.strip('/').replace('/', '-') or 'home') + '.jpg')
    others = []
    if key:
        for O in LANGS:
            if O['code'] != L['code'] and key in ALL[O['code']]['P']:
                others.append({'code': O['code'], 'label': ALL[O['code']]['site']['ui']['lang_label'], 'name': ALL[O['code']]['site']['ui']['lang_name'], 'href': to(ALL[O['code']]['P'][key])})
    html = env.get_template(tpl).render(
        site=C['site'], ui=C['site']['ui'], services=C['services'], cities=C['cities'], sectors=C['sectors'], works=C['works'], work_pages=C['work_pages'], voices=C['voices'], extra=C['extra'], L=L,
        alts=alternates(key) if key else [], langs=others, locales=[O['locale'] for O in LANGS if O['code'] != L['code']],
        link=link, u_svc=lambda s: to(C['P'][('svc', s['id'])]), u_work=lambda w: to(C['P'][('work', w['id'])]), u_city=lambda c: to(C['P'][('city', c['id'])]), u_sec=lambda x: to(C['P'][('sec', x['id'])]), u_page=lambda k, frag='': to(C['P'][('page', k)], frag), u_svc_id=lambda i: to(C['P'][('svc', i)]), poster=poster, inks=inks, money=lambda k, c, wood=False: money(k, c, L['code'], ' ' if wood else '\u00a0'),
        asset=asset, img=img, imgw=imgw, md=md, root=root, path=path, base=BASE, today=TODAY, preview=PREVIEW, **ctx)
    out = OUT / path / 'index.html' if path else OUT / 'index.html'
    if tpl == '404.html':
        out = OUT / '404.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding='utf-8')
    return page


def build_lang(L):
    C = ALL[L['code']]
    site, home, services, cities, works, work_pages, P = C['site'], C['home'], C['services'], C['cities'], C['works'], C['work_pages'], C['P']
    ui = site['ui']
    by_slug_s = {s['id']: s for s in services}
    by_slug_w = {w['id']: w for w in works}
    AREA = {'areaServed': site['area']} if site.get('area') else {}
    ADDR = {'address': site['address']} if site.get('address') else {}
    person_node = {'@type': 'Person', '@id': PID, 'name': site['name'], 'url': BASE, 'email': 'mailto:' + site['email'],
                   'jobTitle': site['role'], 'sameAs': [site['github']]}
    tag = L['tag']

    def graph(*nodes, person=None):
        return [{'@context': 'https://schema.org', '@graph': [person or person_node, site_node, *nodes]}]

    def webpage(path, name, main=None):
        n = {'@type': 'WebPage', '@id': BASE + path + '#pagina', 'url': BASE + path, 'name': name, 'isPartOf': {'@id': SID}, 'inLanguage': tag}
        if main:
            n['mainEntity'] = {'@id': main}
        if path != L['prefix']:
            n['breadcrumb'] = {'@id': BASE + path + '#briciole'}
        return n

    def crumbs(path, items):
        return {'@type': 'BreadcrumbList', '@id': BASE + path + '#briciole', 'itemListElement': [
            {'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': BASE + u} for i, (n, u) in enumerate(items)]}

    def faq_ld(items):
        return {'@type': 'FAQPage', 'mainEntity': [
            {'@type': 'Question', 'name': f['q'], 'acceptedAnswer': {'@type': 'Answer', 'text': plain(f['a'])}} for f in items]}

    def mod(*items):
        return lastmod(*[f for d in items for f in d['_src']], SRC / 'templates')

    hp = P[('home',)]
    # home
    pro = {'@type': 'ProfessionalService', '@id': BASE + '#attivita', 'name': site['name'] + ', ' + site['role'].lower(),
           'url': BASE + hp, 'email': 'mailto:' + site['email'], 'telephone': site['phone'], 'image': BASE + 'og/home.jpg', 'founder': PERSON, 'knowsLanguage': site.get('languages', ['it']),
           'hasOfferCatalog': {'@type': 'OfferCatalog', 'name': ui['services'], 'itemListElement': [
               {'@type': 'Offer', 'itemOffered': {'@id': BASE + P[('svc', s['id'])] + '#servizio', 'name': s['name']}} for s in services]}} | AREA | ADDR
    render('home.html', hp, {'page': home['seo'] | {'kind': 'home'}, 'home': home,
                             'ld': graph(webpage(hp, home['seo']['title'], PID) | {'@type': ['WebPage', 'ProfilePage'], 'dateModified': mod(site, home, *services, *works)}, pro, faq_ld(home['faq']['items']),
                                         person=person_node | {'knowsAbout': [s['name'] for s in services] + ['WebGL']})}, L, ('home',))
    pages.append((hp, mod(site, home, *services, *works), ('home',)))

    # servizi
    for s in services:
        path = P[('svc', s['id'])]
        related = [by_slug_w[k] for k in s.get('related', []) if k in by_slug_w and by_slug_w[k].get('page', True)]
        others = [o for o in services if o['id'] != s['id']]
        sid = BASE + path + '#servizio'
        ld = graph({'@type': 'Service', '@id': sid, 'name': s['name'], 'alternateName': s['hero']['wood'].replace('|', ' ') + ' ' + s['hero']['sub'], 'serviceType': s.get('service_type', s['name']), 'description': plain(s['short']),
                    'url': BASE + path, 'provider': PERSON} | AREA,
                   webpage(path, s['seo']['title'], sid), crumbs(path, [(ui['home'], hp), (s['name'], path)]), faq_ld(s['faq']))
        render('service.html', path, {'page': s['seo'] | {'kind': 'service'}, 's': s, 'related': related, 'others': others, 'cta': s.get('cta'), 'ld': ld}, L, ('svc', s['id']))
        pages.append((path, mod(s), ('svc', s['id'])))

    # per chi: una pagina per ogni tipo di cliente per cui il lavoro è già stato fatto
    for x in C['sectors']:
        path = P[('sec', x['id'])]
        sid = BASE + path + '#servizio'
        done = {k['work']: by_slug_w[k['work']] for k in x['cases']}
        ld = graph({'@type': 'Service', '@id': sid, 'name': x['hero']['wood'].replace('|', ' '), 'serviceType': by_slug_s['siti-web'].get('service_type', by_slug_s['siti-web']['name']), 'description': plain(x['seo']['description']),
                    'audience': {'@type': 'Audience', 'audienceType': x['name']}, 'url': BASE + path, 'provider': PERSON} | AREA,
                   webpage(path, x['seo']['title'], sid), crumbs(path, [(ui['home'], hp), (x['name'], path)]), faq_ld(x['faq']))
        render('sector.html', path, {'page': x['seo'] | {'kind': 'sector'}, 'x': x, 'by_work': done, 'others': [o for o in C['sectors'] if o['id'] != x['id']], 'cta': x['cta'], 'ld': ld}, L, ('sec', x['id']))
        pages.append((path, mod(x), ('sec', x['id'])))

    # città: dove lavoro
    for c in cities:
        path = P[('city', c['id'])]
        related = [by_slug_w[k] for k in c.get('related', []) if k in by_slug_w and by_slug_w[k].get('page', True)]
        city = {'@type': 'City', 'name': c['city']} | ({'alternateName': c['city_alt']} if c.get('city_alt') else {})
        area = next((a for a in site.get('area', []) if a['name'] == c['city']), city)
        svc = {'@type': 'Service', '@id': BASE + path + '#servizio', 'name': c['hero']['h1'], 'serviceType': by_slug_s['web-design'].get('service_type', 'Web design'), 'description': plain(c['seo']['description']),
               'url': BASE + path, 'provider': PERSON, 'areaServed': area, 'availableChannel': {'@type': 'ServiceChannel', 'serviceUrl': BASE + path, 'availableLanguage': site.get('languages', ['it'])}}
        low, cur = PRICES['list']['vetrina'], 'CHF' if c['country'] == 'ch' else 'EUR'
        svc['offers'] = {'@type': 'Offer', 'url': BASE + P[('page', 'prices')] + '#' + C['extra']['prices']['switch']['id'][c['country']], 'priceCurrency': cur,
                         'priceSpecification': {'@type': 'PriceSpecification', 'priceCurrency': cur, 'minPrice': low['base'] if cur == 'CHF' else low['it']}}
        wp = webpage(path, c['seo']['title'], BASE + path + '#servizio') | {'about': city}
        ld = graph(svc, wp, crumbs(path, [(ui['home'], hp), (c['city'], path)]), faq_ld(c['faq']))
        render('city.html', path, {'page': c['seo'] | {'kind': 'city'}, 'c': c, 'related': related, 'cta': c.get('cta'), 'ld': ld}, L, ('city', c['id']))
        pages.append((path, mod(c), ('city', c['id'])))

    # collaborazioni
    x = C['extra']['collab']
    path = P[('page', 'collab')]
    related = [by_slug_w[k] for k in x['related']]
    svc = {'@type': 'Service', '@id': BASE + path + '#servizio', 'name': x['hero']['sub'], 'serviceType': by_slug_s['siti-web'].get('service_type', by_slug_s['siti-web']['name']), 'description': x['seo']['description'], 'url': BASE + path, 'provider': PERSON} | AREA
    ld = graph(svc, webpage(path, x['seo']['title'], BASE + path + '#servizio'), crumbs(path, [(ui['home'], hp), (ui['collab'], path)]), faq_ld(x['faq']))
    render('collab.html', path, {'page': x['seo'] | {'kind': 'collab'}, 'x': x, 'related': related, 'cta': x['cta'], 'ld': ld}, L, ('page', 'collab'))
    pages.append((path, mod(x), ('page', 'collab')))

    # prezzi: due listini nella stessa pagina, uno per Paese
    x = C['extra']['prices']
    path = P[('page', 'prices')]
    offers = [{'@type': 'Offer', 'url': BASE + path + '#' + x['switch']['id'][c], 'priceCurrency': cur, 'eligibleRegion': {'@type': 'Country', 'name': land}, 'seller': PERSON,
               'priceSpecification': {'@type': 'PriceSpecification', 'priceCurrency': cur, 'minPrice': PRICES['list'][it['key']][c]},
               'itemOffered': {'@type': 'Service', 'name': it['name'], 'description': '. '.join(it[c]['has'] + ([it[c]['plus']] if it[c].get('plus') else [])) + '.', 'provider': PERSON}}
              for c, cur, land in (('it', 'EUR', 'IT'), ('ch', 'CHF', 'CH')) for it in x['items']]
    offers += [{'@type': 'Offer', 'url': BASE + path + '#' + x['switch']['id']['ch'], 'priceCurrency': 'CHF', 'eligibleRegion': {'@type': 'Country', 'name': 'CH'}, 'seller': PERSON,
                'priceSpecification': {'@type': 'PriceSpecification', 'priceCurrency': 'CHF', 'minPrice': PRICES['list'][it['key']]['base']},
                'itemOffered': {'@type': 'Service', 'name': it['name'], 'description': '. '.join(it['ch']['has'] + [it['ch']['less']]) + '.', 'provider': PERSON}} for it in x['items'] if it['ch'].get('less')]
    cat = {'@type': 'OfferCatalog', '@id': BASE + path + '#catalogo', 'name': x['seo']['title'].split(' | ')[0], 'url': BASE + path, 'itemListElement': offers}
    ld = graph(cat, webpage(path, x['seo']['title'], BASE + path + '#catalogo'), crumbs(path, [(ui['home'], hp), (ui['prices'], path)]), faq_ld(x['faq']))
    render('prices.html', path, {'page': x['seo'] | {'kind': 'prices'}, 'x': x, 'cta': x['cta'], 'ld': ld}, L, ('page', 'prices'))
    pages.append((path, mod(x), ('page', 'prices')))

    # laboratorio: uno strumento vero, con i suoi dati per i motori di ricerca
    x = C['extra']['lab']
    path = P[('page', 'lab')]
    app = {'@type': 'WebApplication', '@id': BASE + path + '#app', 'name': x['seo']['title'].split(' | ')[0], 'description': x['seo']['description'], 'url': BASE + path, 'applicationCategory': 'MultimediaApplication',
           'operatingSystem': 'Web', 'browserRequirements': 'JavaScript', 'inLanguage': tag, 'isAccessibleForFree': True, 'author': PERSON, 'offers': {'@type': 'Offer', 'price': '0', 'priceCurrency': 'EUR'}}
    ld = graph(app, webpage(path, x['seo']['title'], BASE + path + '#app'), crumbs(path, [(ui['home'], hp), (ui['lab'], path)]), faq_ld(x['faq']))
    render('lab.html', path, {'page': x['seo'] | {'kind': 'lab'}, 'x': x, 'cta': x['cta'], 'ld': ld}, L, ('page', 'lab'))
    pages.append((path, mod(x), ('page', 'lab')))

    # privacy
    x = C['extra']['privacy']
    path = P[('page', 'privacy')]
    render('privacy.html', path, {'page': x['seo'] | {'kind': 'privacy', 'og': BASE + 'og/' + ('home' if L['code'] == 'it' else L['code']) + '.jpg'}, 'x': x, 'ld': graph(webpage(path, x['seo']['title']), crumbs(path, [(ui['home'], hp), (ui['privacy'], path)]))}, L, ('page', 'privacy'))
    pages.append((path, mod(x), ('page', 'privacy')))

    # lavori
    for i, w in enumerate(work_pages):
        path = P[('work', w['id'])]
        nxt = work_pages[(i + 1) % len(work_pages)]
        svc = [by_slug_s[k] for k in w.get('services', []) if k in by_slug_s]
        wid = BASE + path + '#lavoro'
        cw = {'@type': 'CreativeWork', '@id': wid, 'name': w['name'], 'headline': w['name'] + (': ' + w['h1_sub'] if w.get('h1_sub') else ''),
              'description': w['seo']['description'], 'url': BASE + path, 'creator': PERSON, 'inLanguage': tag, 'genre': w['kind'],
              'image': [BASE + im['src'] + '-1600.webp' for im in w['images']], 
              'mainEntityOfPage': {'@id': BASE + path + '#pagina'}}
        if w.get('stack'):
            cw['keywords'] = ', '.join(w['stack'])
        if w.get('link'):
            cw['sameAs'] = w['link']
        if w.get('client_ld'):
            cw['about'] = w['client_ld']
        ld = graph(cw, webpage(path, w['seo']['title'], wid), crumbs(path, [(ui['home'], hp), (w['name'], path)]))
        render('work.html', path, {'page': w['seo'] | {'kind': 'work'}, 'w': w, 'next': nxt, 'svc': svc, 'sec': [x for x in C['sectors'] if any(k['work'] == w['id'] for k in x['cases'])], 'cta': w.get('cta'), 'ld': ld}, L, ('work', w['id']))
        pages.append((path, mod(w), ('work', w['id'])))


for L in LANGS:
    build_lang(L)

# i testi per chi riceve il modulo (functions/api/contatto.js): gli stessi della pagina, più quelli dell'email di conferma
def reply_texts(L):
    b, u, home = ALL[L['code']]['site']['brief'], ALL[L['code']]['site']['ui'], ALL[L['code']]['P'][('home',)]
    return {k: b[k] for k in ('err', 'done', 'mail', 'subject')} | {'needs': b['services'], 'role': ALL[L['code']]['site']['role'], 'home': '/' + home, 'form': '/' + home + '#' + u['id']['contact'], 'privacy': '/' + ALL[L['code']]['P'][('page', 'privacy')], 'privacy_l': u['privacy']}


if not PREVIEW:
    texts = {'site': BASE.rstrip('/'), 'name': site['name'], 'email': site['email'], 'phone': site['phone'], 'wa': site['wa'], 'from': site['mail_from'], 'colors': {x['id']: x['theme']['paper'] for x in ALL['it']['services']}} | {L['code']: reply_texts(L) for L in LANGS}
    (ROOT / 'contatti').mkdir(exist_ok=True)
    (ROOT / 'contatti' / 'testi.js').write_text('// Generato da tools/build.py: i testi si cambiano in src/content/.\nexport default ' + json.dumps(texts, ensure_ascii=False, indent=1) + ';\n', encoding='utf-8')

# 404, una sola per tutte le lingue
render('404.html', '404/', {'page': {'title': 'Pagina non trovata | Robert Musin', 'description': 'Questa pagina non esiste. Torna alla home di Robert Musin, web designer e developer.', 'kind': 'error', 'noindex': True, 'url': BASE + '404.html', 'og': BASE + 'og/home.jpg'}}, LANGS[0])
shutil.rmtree(OUT / '404', ignore_errors=True)

# sitemap con le versioni nelle altre lingue, robots, manifest, icone
sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">']
IMGS = {('work', w['id']): [im['src'] + '-1600.webp' for im in w['images']] for w in ALL['it']['work_pages']}
# la data di una pagina cambia solo quando cambia quello che si legge: così Google e Bing possono fidarsi del sitemap,
# e il Radar (radar/) avvisa i motori soltanto per le pagine toccate davvero
DATES = ROOT / 'tools' / 'dates.json'
dates, dated = load(DATES) if DATES.exists() else {}, {}


def read_mark(path):
    return mark_of((OUT / path / 'index.html').read_text(encoding='utf-8'))


def mark_of(h):
    # il modulo, la riga delle 24 ore e la chat sono uguali dappertutto: se cambiano loro, la pagina non è una pagina nuova
    h = re.sub(r'<form id="brief".*?</form>|<p class="(?:brief-t|soon)">.*?</p>|<div class="sent".*?</div>|<a class="mail px" id="wa".*?</a>', ' ', h, flags=re.S)
    main = re.sub(r'<(script|style|svg|template)\b.*?</\1>', ' ', re.search(r'<main\b.*?</main>', h, re.S).group(0), flags=re.S)
    seen = re.findall(r'<title>(.*?)</title>', h, re.S) + re.findall(r'<meta name="description" content="([^"]*)"', h)
    seen += re.findall(r'\b(?:href|src)="([^"?]*)', main) + [re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', main))]
    return hashlib.sha256('\n'.join(seen).encode()).hexdigest()[:16]


for path, lm, key in pages:
    mark, was = read_mark(path), dates.get('/' + path)
    lm = lm if not was else was[1] if was[0] == mark else datetime.now().astimezone().isoformat(timespec='seconds')
    dated['/' + path] = [mark, lm]
    sm.append(f'  <url>\n    <loc>{BASE}{path}</loc>\n    <lastmod>{lm}</lastmod>')
    for a in alternates(key):
        sm.append(f'    <xhtml:link rel="alternate" hreflang="{a["lang"]}" href="{a["url"]}"/>')
    for src in IMGS.get(key, []):
        sm.append(f'    <image:image><image:loc>{BASE}{src}</image:loc></image:image>')
    sm.append('  </url>')
sm.append('</urlset>')
(OUT / 'sitemap.xml').write_text('\n'.join(sm) + '\n', encoding='utf-8')
if not PREVIEW and FINAL == ROOT / 'dist':
    DATES.write_text(json.dumps(dated, ensure_ascii=False, indent=0) + '\n', encoding='utf-8')
ll = [f"# {site['name']}", '']
for L in LANGS:
    C = ALL[L['code']]
    u, link_ = C['site']['ui'], lambda key: BASE + C['P'][key]
    ll += [f"> {C['home']['hero']['role']}. {C['home']['hero']['lead']}", '', f"{' '.join(C['home']['about']['say'])} {' '.join(plain(t) for t in C['home']['about']['paragraphs'])}", '',
           f"## {u['services']}", ''] + [f"- [{s['name']}]({link_(('svc', s['id']))}): {s['short']}" for s in C['services']] + [
           '', f"## {u['works']}", ''] + [f"- [{w['name']}]({link_(('work', w['id']))}): {w['summary']}" for w in C['work_pages']] + [
           '', f"## {u['sectors']}", ''] + [f"- [{x['name']}]({link_(('sec', x['id']))}): {x['short']}" for x in C['sectors']] + [
           '', f"## {u['where']}", ''] + [f"- [{c['city']}]({link_(('city', c['id']))}): {c['hero']['h1']}, {c['hero']['h1_sub']}. {plain(c['hero']['lead'])}" for c in C['cities']] + [
           '', f"## {u['contacts']}", '', f"- Email: {site['email']}", f"- WhatsApp: {site['phone']}", f"- {C['site']['brief']['soon']}", f"- GitHub: {site['github']}"] + [f"- [{u[k]}]({link_(('page', k))}): {C['extra'][k]['seo']['description']}" for k in ('prices', 'collab', 'lab')] + ['']
(OUT / 'llms.txt').write_text('\n'.join(ll), encoding='utf-8')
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
