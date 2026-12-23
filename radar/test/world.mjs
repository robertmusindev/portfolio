// Un finto mondo per provare il Radar senza toccare niente di vero: il sito, Google, IndexNow, l'AI e la posta.
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';

const DIST = new URL('../../dist/', import.meta.url), KEY = 'f00dfeedf00dfeedf00dfeedf00dfeed';
export const SITE = 'https://robertmusin.dev/', CODE = 'porta-di-prova-123';
const J = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });

export async function world() {
  const w = {
    announced: [], indexNow: 202, otherDoors: 429, mails: [], mailFails: false, ai: [], calls: [], txt: false, added: [], sitemaps: [], owners: ['radar-worker@radar-robertmusin.iam.gserviceaccount.com'],
    indexed: new Set(), broken: new Set(), analytics: () => [], sitemap: await readFile(new URL('sitemap.xml', DIST), 'utf8'), writer: null, judge: null
  };
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = { ...await crypto.subtle.exportKey('jwk', pair.privateKey), kid: 'prova' };

  const out = async request => {
    const u = new URL(request.url), body = request.method === 'GET' ? '' : await request.text(), o = (() => { try { return JSON.parse(body); } catch { return {}; } })();
    w.calls.push(`${request.method} ${u.host}${u.pathname}`);
    if (u.href === SITE + 'sitemap.xml') return new Response(w.sitemap);
    if (u.href.startsWith(SITE)) return new Response(await readFile(new URL('.' + u.pathname + 'index.html', DIST)));
    if (u.pathname === '/indexnow') { const st = u.host === 'api.indexnow.org' ? w.indexNow : w.otherDoors; if (st < 300) w.announced.push({ ...o, door: u.host }); return new Response('', { status: st }); }
    if (u.host === 'posta.finta') { if (w.mailFails) return new Response('la posta non va', { status: 500 }); w.mails.push(o); return J({}); }
    if (u.host === 'ai.finta') { w.ai.push(o); const f = /8 proposte|UNA domanda/.test(o.messages[0].content) ? w.writer : w.judge; return f ? J(f(o)) : new Response('occupata', { status: 500 }); }
    if (u.href === 'https://sts.googleapis.com/v1/token') {
      const [h, p, s] = o.subjectToken.split('.'), raw = x => Uint8Array.from(atob(x.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      const { keys: [pub] } = await (await w.mf.dispatchFetch('https://radar.robertmusin.dev/jwks.json')).json();
      const key = await crypto.subtle.importKey('jwk', { kty: pub.kty, crv: pub.crv, x: pub.x, y: pub.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      w.passport = { head: JSON.parse(atob(h)), claims: JSON.parse(atob(p)), good: await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, raw(s), new TextEncoder().encode(`${h}.${p}`)), leaks: 'd' in pub, audience: o.audience };
      return w.passport.good ? J({ access_token: 'scambio' }) : J({ error: 'invalid_grant', error_description: 'firma sbagliata' }, 400);
    }
    if (u.host === 'iamcredentials.googleapis.com') return request.headers.get('authorization') === 'Bearer scambio' ? J({ accessToken: 'permesso', expireTime: '2099-01-01T00:00:00Z' }) : J({ error: { message: 'chi sei' } }, 401);
    if (w.googleDown && u.pathname.endsWith('/searchAnalytics/query')) return J({ error: { message: 'Google è fermo' } }, 503);
    if (request.headers.get('authorization') !== 'Bearer permesso') return J({ error: { message: 'senza permesso' } }, 401);
    if (u.pathname === '/siteVerification/v1/token') return J({ method: 'DNS_TXT', token: 'google-site-verification=PROVA' });
    if (u.pathname === '/siteVerification/v1/webResource') return w.txt ? J({ id: 'dns%3A%2F%2Frobertmusin.dev', site: o.site, owners: w.owners }) : J({ error: { message: 'The necessary verification token could not be found on your site.' } }, 400);
    if (u.pathname.startsWith('/siteVerification/v1/webResource/')) { if (request.method === 'PUT') w.owners = o.owners; return J({ id: 'x', site: { type: 'INET_DOMAIN', identifier: 'robertmusin.dev' }, owners: w.owners }); }
    if (u.pathname === '/webmasters/v3/sites') return J({ siteEntry: w.added.map(siteUrl => ({ siteUrl, permissionLevel: 'siteOwner' })) });
    if (u.pathname.endsWith('/searchAnalytics/query')) return J({ rows: w.analytics(o) });
    if (u.pathname.includes('/sitemaps/')) { w.sitemaps.push(decodeURIComponent(u.pathname.split('/sitemaps/')[1])); return new Response(null, { status: 204 }); }
    if (request.method === 'PUT' && u.pathname.startsWith('/webmasters/v3/sites/')) { w.added.push(decodeURIComponent(u.pathname.split('/sites/')[1])); return new Response(null, { status: 204 }); }
    if (u.pathname === '/v1/urlInspection/index:inspect') {
      if (w.stuck === o.inspectionUrl) return J({ error: { message: 'internal error' } }, 500);
      const url = o.inspectionUrl, yes = w.indexed.has(url), bad = w.broken.has(url);
      return J({ inspectionResult: { indexStatusResult: { verdict: yes ? 'PASS' : 'NEUTRAL', coverageState: yes ? 'Pagina inviata e indicizzata' : bad ? 'Errore server (5xx)' : 'Rilevata, ma attualmente non indicizzata', pageFetchState: bad ? 'SERVER_ERROR' : yes ? 'SUCCESSFUL' : 'PAGE_FETCH_STATE_UNSPECIFIED', googleCanonical: yes ? url : undefined, lastCrawlTime: yes ? '2027-01-10T10:00:00Z' : undefined } } });
    }
    return J({ error: { message: 'indirizzo non previsto ' + u.href } }, 404);
  };

  // lo stesso codice che va online, con AI e posta finte al posto dei collegamenti di Cloudflare
  const { outputFiles: [{ text }] } = await build({
    stdin: { contents: `import w from './src/index.js';
      const post = async (host, o) => { const r = await fetch('https://' + host + '/', { method: 'POST', body: JSON.stringify(o) }); if (!r.ok) throw new Error(await r.text()); return r.json(); };
      const env2 = e => ({ ...e, AI: { run: (model, o) => post('ai.finta', { model, ...o }) }, EMAIL: { send: o => post('posta.finta', o) } });
      export default { fetch: (r, e, x) => w.fetch(r, env2(e), x), scheduled: (v, e, x) => w.scheduled(v, env2(e), x) };`, resolveDir: new URL('..', import.meta.url).pathname },
    bundle: true, format: 'esm', write: false, target: 'es2022'
  });
  w.mf = new Miniflare(convertV4MiniflareOptions({
    modules: true, script: text, compatibilityDate: '2026-12-01', d1Databases: { DB: 'radar' }, outboundService: out,
    bindings: { SITE, SELF: 'https://radar.robertmusin.dev', PROPERTY: 'sc-domain:robertmusin.dev', TZ: 'Europe/Rome', MARKETS: '{"ita":"Italia","che":"Svizzera"}', INDEXNOW_KEY: KEY, MAIL_FROM: 'radar@radar.robertmusin.dev', MAIL_TO: 'prova@example.com', OWNER: 'prova@example.com', PROJECT: 'radar-robertmusin', SETUP_CODE: CODE, SIGNING_JWK: JSON.stringify(jwk) }
  }));
  w.db = await w.mf.getD1Database('DB');
  for (const q of (await readFile(new URL('../schema.sql', import.meta.url), 'utf8')).replace(/--.*$/gm, '').split(';').map(s => s.trim().replace(/\s+/g, ' ')).filter(Boolean)) await w.db.prepare(q).run();
  w.tick = async iso => { const n = w.calls.length; const f = await w.mf.getWorker(); await f.scheduled({ scheduledTime: new Date(iso), cron: '7 * * * *' }); return w.calls.slice(n); };
  w.log = async () => (await w.db.prepare('SELECT * FROM log ORDER BY id').all()).results;
  w.get = (p, o) => w.mf.dispatchFetch('https://radar.robertmusin.dev' + p, o);
  w.connectGoogle = async () => { w.txt = true; await w.get('/google/' + CODE, { method: 'POST', body: 'project=radar-robertmusin&number=123456789012' });
    for (let i = 0; i < 100 && !/ready/.test(await w.db.prepare("SELECT v FROM settings WHERE k = 'search_console'").first('v') || ''); i++) await new Promise(r => setTimeout(r, 50)); };
  w.checkAll = async iso => { for (let i = 0; i < 6; i++) await w.tick(new Date(Date.parse(iso) + i * 36e5).toISOString()); };
  return w;
}
