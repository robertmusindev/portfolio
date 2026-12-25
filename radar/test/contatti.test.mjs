// Il modulo dei contatti, provato con il codice vero: Resend, DNS e IP sono finti.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { after, test } from 'node:test';
import { build } from 'esbuild';
import { Miniflare, convertV4MiniflareOptions } from 'miniflare';
import { forClient, forRobert, mobileIn } from '../../contatti/email.js';
import { world } from './world.mjs';

const open = [], URL_ = 'https://robertmusin.dev/api/contatto';
after(() => Promise.all(open.map(mf => mf.dispose())));
const until = async f => { for (let i = 0; i < 100; i++) { const v = await f(); if (v) return v; await new Promise(r => setTimeout(r, 40)); } throw new Error('non è mai successo'); };

async function site({ db = true, key = 're_prova\n' } = {}) {
  const s = { mails: [], down: 0, dns: {} };
  const { outputFiles: [{ text }] } = await build({
    stdin: { contents: `import { onRequestGet, onRequestPost } from './functions/api/contatto.js'; export default { fetch: (request, env, x) => (request.method === 'POST' ? onRequestPost : onRequestGet)({ request, env, waitUntil: p => x.waitUntil(p) }) };`, resolveDir: new URL('../..', import.meta.url).pathname },
    bundle: true, format: 'esm', write: false, target: 'es2022'
  });
  const out = async request => {
    const u = new URL(request.url);
    if (u.host === 'cloudflare-dns.com') { const a = s.dns[u.searchParams.get('name')]; if (a === 'rotto') return new Response('', { status: 500 }); return Response.json(a?.[u.searchParams.get('type')] || a?.all || { Status: 0, Answer: [{ type: 15, data: '10 mx.esempio.it.' }] }); }
    assert.equal(u.href, 'https://api.resend.com/emails');
    if (s.down > 0) { s.down--; return Response.json({ name: 'application_error', message: 'fermi' }, { status: 500 }); }
    if (s.refuse) return Response.json({ name: 'validation_error', message: 'The mail.robertmusin.dev domain is not verified.' }, { status: 403 });
    s.mails.push({ ...await request.json(), key: request.headers.get('idempotency-key'), agent: request.headers.get('user-agent'), auth: request.headers.get('authorization') });
    return Response.json({ id: 'x' });
  };
  s.mf = new Miniflare(convertV4MiniflareOptions({ modules: true, script: text, compatibilityDate: '2026-12-22', ...(db && { d1Databases: { DB: 'radar' } }), outboundService: out, bindings: key ? { RESEND_API_KEY: key } : {} }));
  open.push(s.mf);
  if (db) {
    s.db = await s.mf.getD1Database('DB');
    for (const q of (await readFile(new URL('../schema.sql', import.meta.url), 'utf8')).replace(/--.*$/gm, '').split(';').map(x => x.trim().replace(/\s+/g, ' ')).filter(Boolean)) await s.db.prepare(q).run();
    s.rows = async () => (await s.db.prepare('SELECT * FROM requests ORDER BY at').all()).results;
  }
  s.post = (o, h = {}) => s.mf.dispatchFetch(URL_, { method: 'POST', redirect: 'manual', headers: { 'content-type': 'application/json', origin: 'https://robertmusin.dev', 'cf-connecting-ip': '203.0.113.7', ...h }, body: JSON.stringify({ ...marco, id: crypto.randomUUID(), ...o }) });
  return s;
}
const marco = { ms: 24000, nome: 'Marco Rossi', serve: 'siti-web', contatto: 'marco@latrattoria.it', altro: 'Il sito di oggi è vecchio.\nVorrei prenotazioni online.', conferma: '', lingua: 'it', pagina: '/zurigo/' };

test('una richiesta buona: salvata, email a Robert, conferma a chi scrive', async () => {
  const s = await site(), r = await s.post();
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true, copy: true });
  await until(() => s.mails.length === 2); const [a, b] = s.mails;
  assert.deepEqual(a.to, ['info@robertmusin.dev']); assert.equal(a.reply_to, 'marco@latrattoria.it'); assert.equal(a.from, 'Marco Rossi dal sito <sito@mail.robertmusin.dev>');
  assert.equal(a.subject, 'Marco Rossi: un sito web'); assert.match(a.text, /Cosa serve: un sito web/); assert.match(a.text, /Vorrei prenotazioni online\./); assert.match(a.html, /mail\/siti-web\.png/);
  assert.match(a.text, /Dalla pagina robertmusin\.dev\/zurigo\/, \S+ \d+ \S+ alle \d\d:\d\d\. La conferma automatica è partita\./);
  assert.deepEqual(b.to, ['marco@latrattoria.it']); assert.equal(b.reply_to, 'info@robertmusin.dev'); assert.equal(b.from, 'Robert Musin <info@mail.robertmusin.dev>'); assert.equal(b.subject, 'Marco Rossi, ho ricevuto la tua richiesta');
  assert.match(b.text, /Mi hai chiesto: un sito web\./); assert.doesNotMatch(b.html + b.text, /prenotazioni/); assert.equal(b.headers['Auto-Submitted'], 'auto-replied');
  assert.equal(a.auth, 'Bearer re_prova'); assert.equal(a.agent, 'robertmusin.dev'); assert.notEqual(a.key, b.key);
  const [row] = await until(async () => { const x = await s.rows(); return x[0]?.copied && x; });
  assert.equal(row.page, '/zurigo/'); assert.ok(row.mailed); assert.equal(row.doubt, 0); assert.match(row.who, /^[0-9a-f]{18}$/); assert.equal(row.more, marco.altro);
});

test('lo stesso messaggio rimandato non arriva due volte', async () => {
  const s = await site(), id = crypto.randomUUID();
  await s.post({ id }); await until(() => s.mails.length === 2);
  assert.equal((await s.post({ id })).status, 200); await new Promise(r => setTimeout(r, 300));
  assert.equal(s.mails.length, 2); assert.equal((await s.rows()).length, 1);
});

test('con il telefono non parte nessuna conferma, e c’è il link a WhatsApp', async () => {
  const s = await site(), r = await s.post({ contatto: '079 123 45 67', altro: '', serve: undefined });
  assert.deepEqual(await r.json(), { ok: true, copy: false }); await until(() => s.mails.length); await new Promise(r => setTimeout(r, 200));
  assert.equal(s.mails.length, 1); assert.equal(s.mails[0].reply_to, 'info@robertmusin.dev'); assert.match(s.mails[0].html, /https:\/\/wa\.me\/41791234567/); assert.equal(s.mails[0].subject, 'Marco Rossi: un consiglio');
  assert.deepEqual(['333 1234567', '+41 79 123 45 67', '0039 333 1234567', '02 1234567', '044 123 45 67'].map(mobileIn), ['393331234567', '41791234567', '393331234567', '', '']);
});

test('cosa manca viene detto, e niente parte', async () => {
  const s = await site(), why = async o => { const r = await s.post(o); return [r.status, (await r.json()).why]; };
  assert.deepEqual(await why({ nome: '  ' }), [400, 'name']); assert.deepEqual(await why({ contatto: '' }), [400, 'to']); assert.deepEqual(await why({ contatto: 'marco@' }), [400, 'wrong']); assert.deepEqual(await why({ contatto: '12345' }), [400, 'wrong']);
  s.dns['gmial.con'] = { all: { Status: 3 } }; const r = await s.post({ contatto: 'marco@gmial.con' }); assert.deepEqual([r.status, await r.json()], [400, { ok: false, why: 'domain', x: 'gmial.con' }]);
  s.dns['nullo.it'] = { MX: { Status: 0, Answer: [{ type: 15, data: '0 .' }] } }; assert.deepEqual(await why({ contatto: 'a@nullo.it' }), [400, 'domain']);
  s.dns['vuoto.it'] = { all: { Status: 0 } }; assert.deepEqual(await why({ contatto: 'a@vuoto.it' }), [400, 'domain']);
  assert.equal((await s.rows()).length, 0); assert.equal(s.mails.length, 0);
  s.dns['soloa.it'] = { MX: { Status: 0 }, A: { Status: 0, Answer: [{ type: 1, data: '1.2.3.4' }] } }; assert.equal((await s.post({ contatto: 'a@soloa.it' })).status, 200);
  s.dns['lento.it'] = 'rotto'; assert.equal((await s.post({ contatto: 'a@lento.it' })).status, 200);       // nel dubbio l'indirizzo è buono
});

test('i domini con la dieresi, come quelli svizzeri, funzionano', async () => {
  const s = await site(); s.dns['müller.ch'] = { all: { Status: 3 } };
  assert.deepEqual(await (await s.post({ contatto: 'info@Müller.ch' })).json(), { ok: true, copy: true }); await until(() => s.mails.length === 2);
  assert.equal(s.mails[0].reply_to, 'info@xn--mller-kva.ch'); assert.match(s.mails[0].text, /info@Müller\.ch/); assert.deepEqual(s.mails[1].to, ['info@xn--mller-kva.ch']);
});

test('chi sembra un programma: resta scritto, arriva come «forse spam», nessuna conferma', async () => {
  const s = await site();
  for (const o of [{ conferma: 'https://spam.example' }, { ms: 300 }, { altro: 'compra <a href="x">qui</a>' }, { ms: undefined }]) assert.deepEqual(await (await s.post({ ...o, contatto: 'x@y.it' })).json(), { ok: true, copy: false });
  const bare = await s.mf.dispatchFetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(marco) }); assert.deepEqual(await bare.json(), { ok: true, copy: false });
  await until(async () => (await s.rows()).every(r => r.mailed)); assert.equal(s.mails.length, 3);
  assert.ok(s.mails.every(m => m.subject.startsWith('Forse spam. ') && m.to[0] === 'info@robertmusin.dev')); assert.equal((await s.rows()).filter(r => r.mailed === 'no').length, 2);
});

test('nessuno può usare la conferma per scrivere ad altri', async () => {
  const s = await site();
  await s.post({ nome: 'Vinci subito www.truffa.example', altro: 'chiama 3331234567' }); await until(() => s.mails.length === 2);
  assert.doesNotMatch(s.mails[1].html + s.mails[1].text + s.mails[1].subject, /truffa|3331234567|Vinci/); assert.equal(s.mails[1].subject, 'Ho ricevuto la tua richiesta'); assert.match(s.mails[1].text, /Ciao, grazie\./);
  assert.deepEqual(await (await s.post()).json(), { ok: true, copy: false });                                 // una conferma al giorno per indirizzo
  await until(() => s.mails.length === 3); assert.match(s.mails[2].text, /La conferma automatica non è partita/);
  for (const contatto of ['Marco+2@LaTrattoria.it', 'marco@latrattoria.it o 333 1234567']) assert.deepEqual(await (await s.post({ contatto }, { 'cf-connecting-ip': '203.0.113.9' })).json(), { ok: true, copy: false });
  for (let i = 0; i < 4; i++) assert.equal((await s.post({ contatto: `a${i}@b.it` })).status, 200);
  const r = await s.post({ contatto: 'ultimo@b.it' }); assert.deepEqual([r.status, (await r.json()).why], [429, 'often']);
  assert.equal((await s.post({ contatto: 'altro@b.it' }, { 'cf-connecting-ip': '203.0.113.8' })).status, 200);
});

test('solo dalle pagine del sito, solo messaggi di misura umana', async () => {
  const s = await site();
  assert.equal((await s.post({}, { origin: 'https://altrosito.example' })).status, 403);
  assert.equal((await s.mf.dispatchFetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json' }, body: 'non è json' })).status, 400);
  assert.equal((await s.post({ altro: 'x'.repeat(30000) })).status, 400);
  assert.equal((await s.post({ altro: 'è'.repeat(4000), nome: 'n'.repeat(200) })).status, 200); const [r] = await s.rows(); assert.equal(r.more.length, 2000); assert.equal(r.name.length, 60);
  const g = await s.mf.dispatchFetch(URL_, { redirect: 'manual' }); assert.equal(g.status, 303); assert.equal(g.headers.get('location'), 'https://robertmusin.dev/#contatti');
});

test('se Resend è fermo un attimo riprova; se rifiuta, la richiesta la manda il Radar', async () => {
  const s = await site(); s.down = 1; await s.post(); await until(() => s.mails.length === 2);
  const t = await site(); t.refuse = true; assert.deepEqual(await (await t.post()).json(), { ok: true, copy: true });
  const [row] = await until(async () => { const x = await t.rows(); return x[0]?.error && x; }); assert.equal(row.mailed, null); assert.match(row.error, /Resend 403: .*not verified/);
  const w = await world(); open.push(w.mf);
  const cols = Object.keys(row), put = r => w.db.prepare(`INSERT INTO requests (${cols}) VALUES (${cols.map(() => '?')})`).bind(...cols.map(k => r[k])).run();
  await put({ ...row, at: '2026-12-24T12:55:00.000Z' }); await put({ ...row, id: 'vecchissima', at: '2025-12-20T10:00:00.000Z', mailed: 'x' }); await put({ ...row, id: 'ieri-ieri', at: '2026-12-22T10:00:00.000Z', mailed: 'x' });
  await w.tick('2026-12-24T13:00:00Z'); assert.equal(w.mails.length, 0);                                       // appena arrivata: il tempo di partire da sola
  await w.tick('2026-12-24T14:07:00Z'); assert.equal(w.mails.length, 1); assert.equal(w.mails[0].replyTo, 'marco@latrattoria.it'); assert.equal(w.mails[0].to, 'prova@example.com'); assert.match(w.mails[0].subject, /^Marco Rossi: un sito web/);
  await w.tick('2026-12-24T15:07:00Z'); assert.equal(w.mails.length, 1);
  assert.match((await w.log()).find(l => l.job === 'richieste').note, /una richiesta mandata dal Radar: Resend 403/);
  const left = (await w.db.prepare('SELECT id, who FROM requests ORDER BY at').all()).results; assert.deepEqual(left.map(r => r.id), ['ieri-ieri', row.id]); assert.equal(left[0].who, null); assert.ok(left[1].who);
});

test('senza database, o senza chiave, non si perde niente', async () => {
  const s = await site({ db: false }); assert.deepEqual(await (await s.post()).json(), { ok: true, copy: false }); assert.equal(s.mails.length, 1);
  s.refuse = true; const r = await s.post(); assert.deepEqual([r.status, (await r.json()).why], [502, 'down']);
  const t = await site({ key: '' }); assert.equal((await t.post()).status, 200); const [row] = await until(async () => { const x = await t.rows(); return x[0]?.error && x; }); assert.match(row.error, /manca RESEND_API_KEY/);
});

test('senza JavaScript risponde una pagina', async () => {
  const s = await site(), form = o => s.mf.dispatchFetch(URL_, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'https://robertmusin.dev' }, body: new URLSearchParams({ ...marco, ms: '', ...o }) });
  const r = await form({ lingua: 'en', nome: 'Anna <b>Meier</b>', serve: 'seo', contatto: 'anna@verein.ch' }), h = await r.text();
  assert.match(r.headers.get('content-type'), /text\/html/); assert.match(h, /<html lang="en">/); assert.match(h, /<h1>Got it!<\/h1>/); assert.match(h, /Thank you, Anna &lt;b&gt;Meier&lt;\/b&gt;\. I'll reply to anna@verein\.ch within 24 hours\./);
  await until(() => s.mails.length); assert.equal(s.mails.length, 1); assert.match(s.mails[0].html, /<h1[^>]*>Anna &lt;b&gt;Meier&lt;\/b&gt;<\/h1>.*Più visibilità su Google/); assert.equal(s.mails[0].subject, 'Anna <b>Meier</b>: più visibilità su Google'); assert.match(s.mails[0].text, /Ha scritto dal sito in inglese\. La conferma automatica non è partita/);
  assert.equal((await s.rows()).length, 1);
  const bad = await form({ contatto: '' }); assert.equal(bad.status, 400); assert.match(await bad.text(), /Manca dove risponderti/);
});

test('le due email, da guardare', async () => {
  const r = { ...{ id: 'x', at: '2026-12-24T13:05:00.000Z', lang: 'it', page: '/zurigo/', name: 'Francesca Bianchi', need: 'ecommerce', contact: 'francesca.bianchi@pizzerialalanterna.ch', more: 'Il sito attuale è vecchio e dal telefono non si legge. Vorrei far ordinare online: oggi ricevo tutto su WhatsApp e mi perdo i pezzi.\n\nSe possibile anche in tedesco.', doubt: 0 } };
  if (process.env.GUARDA) for (const [n, m] of [['robert', forRobert(r, true)], ['cliente', forClient(r)], ['cliente_en', forClient({ ...r, lang: 'en', need: 'gestionali-crm' })], ['robert_tel', forRobert({ ...r, contact: '+41 79 123 45 67', more: '', need: 'advice', lang: 'en' }, false)]]) { await writeFile(`${process.env.GUARDA}/${n}.html`, m.html); await writeFile(`${process.env.GUARDA}/${n}.txt`, `Da: ${m.from}\nA: ${m.to}\nRispondi a: ${m.reply_to}\nOggetto: ${m.subject}\n\n${m.text}`); }
  const a = forRobert(r, true), b = forClient(r), c = forClient({ ...r, lang: 'en' });                     // la promessa delle 24 ore c'è in tutte e due, a Robert con il giorno e l'ora
  for (const x of [a.text, a.html]) assert.match(x, /Hai promesso 24 ore: rispondi entro venerdì 25 dicembre alle 14:05\./); assert.doesNotMatch(forRobert({ ...r, doubt: 1 }, false).text, /promesso/);
  assert.match(b.text, /ti rispondo entro 24 ore/); assert.match(b.text, /WhatsApp \+39 324 075 3153/); assert.match(b.html, /href="https:\/\/wa\.me\/393240753153"/); assert.match(c.text, /within 24 hours/);
  assert.ok(forClient(r).html.length < 60000);                                                             // Gmail taglia le email sopra i 102 KB
});
