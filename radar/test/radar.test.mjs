import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { CODE, SITE, world } from './world.mjs';
import { clock, range } from '../src/base.js';
import { chances, movers } from '../src/report.js';
import { fits } from '../src/advice.js';

const open = [];
const start = async () => { const w = await world(); open.push(w); return w; };
after(() => Promise.all(open.map(w => w.mf.dispose())));

const day = (from, n) => new Date(Date.parse(from + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const row = (keys, impressions, clicks, position) => ({ keys, impressions, clicks, ctr: clicks / impressions, position });
/** Google con qualche ricerca vera: fino a sabato 23 gennaio 2027. */
const someSearches = o => {
  const end = '2027-01-23', now = o.endDate === end, d = o.dimensions?.join() || '';
  if (d === 'date') return Array.from({ length: 14 }, (_, i) => row([day(end, i - 13)], 10, 1, 12));
  if (o.scope === 'generativeAi') return [{ clicks: 1, impressions: 12, ctr: .08 }];
  if (d === 'country') return now ? [row(['ita'], 160, 7, 14), row(['che'], 41, 2, 11), row(['usa'], 900, 0, 60)] : [row(['ita'], 100, 3, 20), row(['che'], 20, 1, 18)];
  if (d === 'query,country') return now ? [row(['web designer zurigo', 'che'], 30, 1, 10.6), row(['gestionale su misura milano', 'ita'], 22, 2, 9.1), row(['siti web lecco', 'ita'], 8, 0, 31), row(['twint shop', 'che'], 5, 0, 24), row(['musin', 'usa'], 50, 0, 3)]
    : [row(['web designer zurigo', 'che'], 12, 0, 18.2), row(['gestionale su misura milano', 'ita'], 10, 0, 14.4), row(['siti web lecco', 'ita'], 9, 0, 22)];
  if (d === 'query,page') return [row(['web designer zurigo', SITE + 'zurigo/'], 214, 1, 7.4), row(['sito web zurigo', SITE + 'zurigo/'], 61, 0, 9), row(['gestionale su misura milano', SITE + 'servizi/gestionali-crm/'], 40, 3, 9.1)];
  return [];
};

test('il primo giro impara le pagine e avvisa i motori una volta sola', async () => {
  const w = await start();
  await w.tick('2026-12-23T10:07:00Z');
  assert.equal((await w.db.prepare('SELECT COUNT(*) n FROM pages').first('n')), 42);
  assert.equal(w.announced.length, 1);
  assert.equal(w.announced[0].urlList.length, 42);
  assert.equal(w.announced[0].host, 'robertmusin.dev');
  assert.equal(w.announced[0].keyLocation, `${SITE}${w.announced[0].key}.txt`);
  await w.tick('2026-12-23T11:07:00Z');
  assert.equal(w.announced.length, 1);
  w.sitemap = w.sitemap.replace(/(<loc>https:\/\/robertmusin\.dev\/(?:prezzi|milano)\/<\/loc>\s*<lastmod>)[^<]+/g, '$12027-01-02T10:00:00+01:00');
  await w.tick('2026-12-23T12:07:00Z');
  assert.deepEqual(w.announced[1].urlList.sort(), [SITE + 'milano/', SITE + 'prezzi/']);
  assert.equal(w.mails.length, 0);
});

test('se il motore rifiuta, l’avviso riparte al giro dopo; un sitemap a metà non fa sparire le pagine', async () => {
  const w = await start();
  w.indexNow = 429;
  await w.tick('2026-12-23T10:07:00Z');
  assert.match((await w.log())[0].note, /IndexNow: api\.indexnow\.org 429, www\.bing\.com 429/);
  w.otherDoors = 200;
  await w.tick('2026-12-23T11:07:00Z');
  assert.equal(w.announced[0].urlList.length, 42);
  assert.equal(w.announced[0].door, 'www.bing.com');
  const whole = w.sitemap;
  w.sitemap = whole.slice(0, 2500) + '</urlset>';
  await w.tick('2026-12-23T12:07:00Z');
  assert.match((await w.log()).at(-1).note, /sitemap sospetto/);
  assert.equal(await w.db.prepare('SELECT COUNT(*) n FROM pages WHERE gone_at IS NOT NULL').first('n'), 0);
  w.sitemap = whole.replace(/<url>\s*<loc>https:\/\/robertmusin\.dev\/laboratorio\/<\/loc>[\s\S]*?<\/url>/, '');
  await w.tick('2026-12-23T13:07:00Z');
  assert.deepEqual(w.announced.at(-1).urlList, [SITE + 'laboratorio/']);
});

test('la porta di Google si apre solo con il codice giusto, e la chiave privata non esce', async () => {
  const w = await start();
  assert.equal((await w.get('/google/')).status, 404);
  assert.equal((await w.get('/google/undefined')).status, 404);
  assert.equal((await w.get('/google/sbagliato', { method: 'POST', body: 'project=radar-x&number=1234567' })).status, 405);
  const script = await (await w.get('/google/' + CODE)).text();
  assert.match(script, /^#!\/usr\/bin\/env bash/);
  assert.match(script, /--issuer-uri=https:\/\/radar\.robertmusin\.dev /);
  for (const id of [...script.matchAll(/(?:service-accounts|workload-identity-pools|create-oidc) (?:create )?([a-z-]+) --/g)].map(m => m[1])) assert.ok(id === 'radar' ? id.length >= 4 : id.length >= 6, id);
  assert.equal((await w.get('/google/' + CODE, { method: 'POST', body: 'project=../x&number=1' })).status, 400);
  const pub = await (await w.get('/jwks.json')).json();
  assert.deepEqual(Object.keys(pub.keys[0]).sort(), ['alg', 'crv', 'kid', 'kty', 'use', 'x', 'y']);
  const id = await (await w.get('/.well-known/openid-configuration')).json();
  assert.equal(id.issuer, 'https://radar.robertmusin.dev');
  assert.equal((await w.get('/')).headers.get('x-robots-tag'), 'noindex');
});

test('accende Search Console da solo e riprende da dove era arrivato', async () => {
  const w = await start();
  await w.get('/google/' + CODE, { method: 'POST', body: 'project=radar-robertmusin&number=123456789012' });
  await w.tick('2026-12-23T10:07:00Z');
  assert.match((await w.log()).find(l => l.job === 'google').note, /google-site-verification=PROVA/);
  assert.deepEqual(w.passport.claims.iss, 'https://radar.robertmusin.dev');
  assert.equal(w.passport.claims.sub, 'radar');
  assert.equal(w.passport.claims.exp - w.passport.claims.iat, 600);
  assert.equal(w.passport.good, true);
  assert.equal(w.passport.leaks, false);
  assert.match(w.passport.audience, /projects\/123456789012\/locations\/global\/workloadIdentityPools\/radar\/providers\/cloudflare$/);
  w.txt = true;
  await w.tick('2026-12-23T11:07:00Z');
  assert.deepEqual(w.added, ['sc-domain:robertmusin.dev']);
  assert.deepEqual(w.sitemaps, [SITE + 'sitemap.xml']);
  assert.ok(w.owners.includes('prova@example.com'));
  const n = w.calls.length;
  await w.tick('2026-12-23T12:07:00Z');
  assert.ok(!w.calls.slice(n).some(x => /siteVerification/.test(x)));
  for (let h = 13; h < 19; h++) await w.tick(`2026-12-23T${h}:07:00Z`);
  assert.equal(await w.db.prepare('SELECT COUNT(*) n FROM pages WHERE checked_at IS NULL').first('n'), 0);
});

test('l’email parte il lunedì alle 8 di Roma, una volta sola, anche con l’ora legale', async () => {
  const w = await start();
  await w.connectGoogle();
  for (const u of ['', 'milano/', 'zurigo/']) w.indexed.add(SITE + u);
  w.stuck = SITE + 'prezzi/';                                 // una pagina su cui Google dà errore non blocca le altre
  await w.checkAll('2027-01-24T07:07:00Z');                   // domenica
  assert.equal(w.mails.length, 0);
  await w.tick('2027-01-25T06:07:00Z');                       // lunedì, a Roma sono le 7
  assert.equal(w.mails.length, 0);
  await w.tick('2027-01-25T07:07:00Z');                       // le 8
  await w.tick('2027-01-25T08:07:00Z');
  assert.equal(w.mails.length, 1);
  assert.match(w.mails[0].subject, /^Radar: 3 pagine su 42 su Google$/);
  assert.match(w.mails[0].text, /Per un sito nuovo è normale/);
  assert.equal(clock(new Date('2027-07-05T06:07:00Z'), 'Europe/Rome').hour, 8);
  assert.deepEqual(clock(new Date('2027-07-04T22:30:00Z'), 'Europe/Rome'), { date: '2027-07-05', hour: 0, weekday: 1, monday: '2027-07-05' });
});

test('con le ricerche vere: numeri, parole e titolo nuovo controllato', async () => {
  const w = await start();
  await w.connectGoogle();
  w.analytics = someSearches;
  for (const m of w.sitemap.matchAll(/<loc>(https:\/\/robertmusin\.dev\/[^<]*)<\/loc>/g)) if (w.indexed.size < 31) w.indexed.add(m[1]);
  w.writer = () => ({ choices: [{ message: { content: '```json\n' + JSON.stringify({ proposte: [
    { titolo: 'Web designer Zurigo professionale, sconto 20% | Robert Musin', descrizione: 'x'.repeat(100) },
    { titolo: 'Web designer a Zurigo per la tua azienda | Robert Musin', descrizione: 'Siti web, negozi online e gestionali per aziende di Zurigo. Parliamo in italiano o in inglese, il sito parla anche tedesco.' },
    { titolo: 'Web designer a Zurigo che parla italiano | Robert Musin', descrizione: 'Siti web, e-commerce e gestionali per aziende di Zurigo. Parli con me in italiano o in inglese, prezzi in franchi e TWINT.' }] }) + '\n```' } }] });
  w.judge = () => ({ response: { scelta: 2 } });
  for (let h = 8; h < 14; h++) await w.tick(`2027-01-24T${String(h).padStart(2, '0')}:07:00Z`);
  await w.tick('2027-01-25T07:07:00Z');
  const { subject, text, html } = w.mails[0];
  assert.equal(subject, 'Radar: 31 pagine su 42 su Google, sale «web designer zurigo»');
  for (const s of ['Dal 17 al 23 gennaio'.toUpperCase(), 'Sei comparso 201 volte, 9 clic. La settimana prima: 120 e 4.', 'Italia: 160 e 7. Svizzera: 41 e 2.', 'Nelle risposte AI di Google: 12 volte, 1 clic.', 'Sale: «web designer zurigo», da 18 a 11 (Svizzera)', 'Scende: «siti web lecco», da 22 a 31 (Italia)', 'Nuova: «twint shop», posizione 24 (Svizzera)', 'Cambia il titolo di /zurigo/', 'è comparsa 275 volte ma l’hanno aperta una volta sola.', 'Nuovo: Web designer a Zurigo che parla italiano | Robert Musin']) assert.ok(text.includes(s), s + '\n---\n' + text);
  assert.ok(!text.includes('usa') && !html.includes('undefined') && !text.includes('undefined') && !html.includes('NaN'));
  assert.equal(w.mails[0].to, 'prova@example.com');
  await w.tick('2027-02-01T07:07:00Z');                       // il lunedì dopo non ripete lo stesso consiglio
  assert.ok(!/Cambia il titolo di \/zurigo\//.test(w.mails[1].text));
  if (process.env.EMAIL_OUT) (await import('node:fs')).writeFileSync(process.env.EMAIL_OUT, html);
});

test('se l’AI è muta o la posta non va, il Radar non si ferma', async () => {
  const w = await start();
  await w.connectGoogle();
  w.analytics = someSearches;
  await w.checkAll('2027-01-24T07:07:00Z');
  w.mailFails = true;
  await w.tick('2027-01-25T07:07:00Z');
  assert.match((await w.log()).at(-1).note, /la posta non va/);
  w.mailFails = false;
  const before = w.ai.length;
  await w.tick('2027-01-25T08:07:00Z');
  assert.equal(w.mails.length, 1);
  assert.equal(w.ai.length, before);                          // l'email era già scritta: non la riscrive
  assert.match(w.mails[0].text, /Metti quelle parole all’inizio del titolo/);
});

test('se Google non risponde per tutta la mattina, avvisa una volta e poi tace', async () => {
  const w = await start();
  await w.connectGoogle();
  await w.checkAll('2027-01-24T07:07:00Z');
  w.googleDown = true;
  for (let h = 7; h < 16; h++) await w.tick(`2027-01-25T${String(h).padStart(2, '0')}:07:00Z`);
  assert.equal(w.mails.length, 1);
  assert.equal(w.mails[0].subject, 'Radar: questa settimana qualcosa non va');
  assert.match(w.mails[0].text, /Google è fermo/);
  w.googleDown = false;
  await w.tick('2027-02-01T07:07:00Z');
  assert.match(w.mails[1].subject, /Google non ha ancora preso le pagine/);
});

test('ogni giro sta largo nei limiti del piano gratuito (50 richieste)', async () => {
  const w = await start();
  await w.connectGoogle();
  w.analytics = someSearches;
  let most = 0;
  await w.checkAll('2027-01-24T07:07:00Z');
  for (const t of ['2027-01-24T19:07:00Z', '2027-01-25T07:07:00Z', '2027-01-25T08:07:00Z']) most = Math.max(most, (await w.tick(t)).length);
  assert.ok(most <= 20, `${most} richieste verso l’esterno`);
});

test('le due prove a comando: la posta subito, l’email vera appena ha chiesto di tutte le pagine', async () => {
  const w = await start(), ask = v => w.db.prepare("INSERT INTO settings (k, v) VALUES ('prova', ?)").bind(JSON.stringify(v)).run();
  await ask('posta');
  await w.tick('2027-01-26T15:07:00Z');
  await w.tick('2027-01-26T16:07:00Z');
  assert.deepEqual(w.mails.map(m => m.subject), ['Radar: la posta funziona']);
  await ask(true);
  await w.connectGoogle();
  await w.tick('2027-01-27T09:07:00Z');
  assert.equal(w.mails.length, 1);
  await w.checkAll('2027-01-27T10:07:00Z');
  await w.tick('2027-01-27T17:07:00Z');
  assert.equal(w.mails.length, 2);
  assert.equal(w.mails[1].subject, 'Prova. Radar: Google non ha ancora preso le pagine');
  assert.match(w.mails[1].text, /^GOOGLE NON HA ANCORA PRESO LE PAGINE\n○{14}\n/);
});

test('il confronto con la settimana prima non guarda le email di prova', async () => {
  const w = await start(), pages = [...w.sitemap.matchAll(/<loc>(https:\/\/robertmusin\.dev\/[^<]*)<\/loc>/g)].map(m => m[1]), take = n => pages.slice(0, n).forEach(u => w.indexed.add(u));
  await w.connectGoogle();
  take(10);
  await w.checkAll('2027-01-21T07:07:00Z');
  await w.db.prepare("INSERT INTO settings (k, v) VALUES ('prova', 'true')").run();
  await w.tick('2027-01-21T19:07:00Z');
  take(20);
  await w.checkAll('2027-01-24T07:07:00Z');
  await w.tick('2027-01-25T07:07:00Z');
  take(25);
  await w.checkAll('2027-01-31T07:07:00Z');
  await w.tick('2027-02-01T07:07:00Z');
  assert.deepEqual(w.mails.map(m => /(\d+) pagine su 42/.exec(m.subject)?.[1]), ['10', '20', '25']);
  assert.ok(!/della settimana scorsa/.test(w.mails[1].text));     // la prima email vera non ha una settimana prima
  assert.match(w.mails[2].text, /5 in più della settimana scorsa/);
});

test('i conti', () => {
  assert.equal(range('2027-01-17', '2027-01-23'), 'dal 17 al 23 gennaio');
  assert.equal(range('2027-02-26', '2027-03-08'), 'dal 26 febbraio all’8 marzo');
  assert.equal(range('2027-03-11', '2027-03-17'), 'dall’11 al 17 marzo');
  assert.deepEqual(movers([row(['a', 'ita'], 2, 0, 5)], [row(['a', 'ita'], 1, 0, 50)], { ita: 'Italia' }), []);
  const page = (url, o) => ({ url, first_seen: '2026-12-01T00:00:00Z', verdict: 'PASS', canonical: url, fetch: 'SUCCESSFUL', ...o });
  const now = Date.parse('2027-01-25'), pages = [page('a'), page('b', { verdict: 'NEUTRAL', canonical: null, fetch: 'PAGE_FETCH_STATE_UNSPECIFIED' }), page('c', { verdict: 'FAIL', fetch: 'SERVER_ERROR', canonical: null })];
  assert.deepEqual(chances([], pages, now).map(x => x.type), ['broken', 'unread']);
  assert.deepEqual(chances([], pages, now, ['broken c', 'unread b']), []);
  assert.deepEqual(chances([], [page('https://a.it/', { verdict: 'NEUTRAL', canonical: 'https://www.a.it/' }), page('https://a.it/b/', { verdict: 'NEUTRAL', canonical: 'https://a.it/c/' })], now).map(x => x.type), ['twin', 'old']);
  const p = { title: 'Web designer a Zurigo, in italiano | Robert Musin', description: 'Prezzi in franchi, TWINT e nLPD.', h1: '', parts: [], questions: [] }, d = 'Siti web, negozi online e gestionali per aziende di Zurigo, in italiano o in inglese. Parli sempre con me.';
  assert.equal(fits({ titolo: 'Web designer a Zurigo per aziende | Robert Musin', descrizione: d }, p, 'web designer zurigo'), true);
  assert.equal(fits({ titolo: 'Il miglior web designer a Zurigo | Robert Musin', descrizione: d }, p, 'web designer zurigo'), false);
  assert.equal(fits({ titolo: 'Web designer a Zurigo da 1200 euro | Robert Musin', descrizione: d }, p, 'web designer zurigo'), false);
  assert.equal(fits({ titolo: 'Siti belli per tutti quanti | Robert Musin', descrizione: d }, p, 'web designer zurigo'), false);
});
