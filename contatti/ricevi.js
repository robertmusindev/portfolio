// Chi riceve il modulo dei contatti. Controlla quello che è scritto, lo salva nel database del Radar (tabella requests) e poi spedisce le due email con Resend.
// Se Resend non risponde la richiesta è già salvata, e la manda il Radar al giro dopo. Se non va il database, parte subito l'email.
import T from './testi.js';
import { emailIn, forClient, forRobert, page } from './email.js';

const HOUR = 36e5, DAY = 864e5;
const LIMITS = { perHour: 6, perDay: 300, copies: 40, doubtful: 3 };                 // Resend, gratis: 100 email al giorno
const ago = (now, ms) => new Date(now - ms).toISOString();

export async function receive(ctx) {
  const { request, env } = ctx, js = (request.headers.get('content-type') || '').includes('json'), now = Date.now();
  let lang = 'it';
  const answer = (status, o) => js
    ? Response.json(o, { status, headers: { 'cache-control': 'no-store' } })
    : new Response(page(o, lang), { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  const no = (status, why, x) => answer(status, { ok: false, why, ...(x && { x }) });

  // solo dalle pagine del sito, e solo messaggi di misura umana
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return no(403, 'down');
  const raw = await read(request, js);
  if (!raw) return no(400, 'down');
  if (raw.lingua === 'en') lang = 'en';

  const r = {
    id: typeof raw.id === 'string' && /^[\w-]{8,64}$/.test(raw.id) ? raw.id : crypto.randomUUID(),                 // lo stesso messaggio rimandato dopo un errore ha lo stesso id: non arriva due volte
    at: new Date(now).toISOString(), lang,
    page: /^\/[\w/-]{0,120}$/.test(raw.pagina) ? raw.pagina : '/',
    name: line(raw.nome, 60), job: line(raw.lavoro, 80), contact: line(raw.contatto, 120), more: text(raw.altro, 2000),
    need: Object.hasOwn(T.it.needs, raw.serve) ? raw.serve : 'advice', soon: /^[0-2]$/.test(raw.quando) ? +raw.quando : 0
  };
  const mail = emailIn(r.contact);
  const yes = copy => answer(200, { ok: true, copy, ...(!js && { name: r.name, to: mail || r.contact, mail: Boolean(mail) }) });
  if (!r.name) return no(400, 'name');
  if (!r.contact) return no(400, 'to');
  if (!mail && (r.contact.includes('@') || r.contact.replace(/\D/g, '').length < 7)) return no(400, 'wrong');
  if (mail && !(await takesMail(mail.split('@')[1]))) return no(400, 'domain', mail.split('@')[1]);

  // chi sembra un programma non viene buttato: la richiesta resta salvata e arriva con scritto «forse spam», ma nessuno riceve conferme
  r.doubt = raw.conferma || (js && (!origin || !(+raw.ms >= 2500))) || /<a\s|\[url|\[link/i.test(r.more) || (r.more.match(/https?:\/\//gi) || []).length > 3 ? 1 : 0;
  r.who = await badge(request, env, now);
  r.mail = mail ? mail.toLowerCase().replace(/\+[^@]*@/, '@') : null;                 // la stessa casella, comunque sia scritta: riceve una conferma al giorno

  let n = null;
  try {
    n = await env.DB.prepare(`SELECT COUNT(*) AS day, COALESCE(SUM(who = ?1 AND at > ?2), 0) AS mine, COALESCE(SUM(doubt), 0) AS doubtful,
      COALESCE(SUM(copied IS NOT NULL), 0) AS copies, COALESCE(SUM(copied IS NOT NULL AND mail = ?3), 0) AS same FROM requests WHERE at > ?4`)
      .bind(r.who, ago(now, HOUR), r.mail, ago(now, DAY)).first();
    if (n.mine >= LIMITS.perHour) return no(429, 'often');
    if (n.day >= LIMITS.perDay) return no(503, 'down');
    const { meta } = await env.DB.prepare('INSERT OR IGNORE INTO requests (id, at, lang, page, name, job, need, soon, contact, mail, more, doubt, who) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)')
      .bind(r.id, r.at, r.lang, r.page, r.name, r.job, r.need, r.soon, r.contact, r.mail, r.more, r.doubt, r.who).run();
    if (!meta.changes) return yes(Boolean(mail && js && !r.doubt));
  } catch (e) { console.error('contatto, database:', e?.message || e); n = null; }

  const copy = Boolean(mail && js && n && !r.doubt && !n.same && n.copies < LIMITS.copies);
  if (n) {
    if (r.doubt && n.doubtful >= LIMITS.doubtful) ctx.waitUntil(note(env, r.id, 'mailed', 'no'));   // resta salvata, ma non riempie la posta
    else ctx.waitUntil(deliver(env, r, copy));
    return yes(copy);
  }
  try { await send(env, `${r.id}/robert`, forRobert(r, false)); } catch (e) { console.error('contatto, email:', e?.message || e); return no(502, 'down'); }
  return yes(false);
}

/** Le email partono dopo la risposta: chi scrive non le aspetta. */
async function deliver(env, r, copy) {
  try {
    await send(env, `${r.id}/robert`, forRobert(r, copy));
    await note(env, r.id, 'mailed');
  } catch (e) {
    console.error('contatto, email:', e?.message || e);
    await note(env, r.id, 'error', String(e?.message || e).slice(0, 300));
  }
  if (copy) try {
    await send(env, `${r.id}/conferma`, forClient(r));
    await note(env, r.id, 'copied');
  } catch (e) { console.error('contatto, conferma:', e?.message || e); }
}

const note = (env, id, column, value = new Date().toISOString()) => env.DB.prepare(`UPDATE requests SET ${column} = ?1 WHERE id = ?2`).bind(value, id).run();

async function send(env, key, message) {
  if (!env.RESEND_API_KEY) throw new Error('manca RESEND_API_KEY');
  for (let i = 0; ; i++) {
    const res = await fetch(`${env.RESEND_URL || 'https://api.resend.com'}/emails`, {
      method: 'POST', signal: AbortSignal.timeout(10000), body: JSON.stringify(message),
      headers: { authorization: `Bearer ${env.RESEND_API_KEY.trim()}`, 'content-type': 'application/json', 'user-agent': 'robertmusin.dev', 'idempotency-key': key }
    });
    if (res.ok) return;
    const why = `Resend ${res.status}: ${(await res.text()).slice(0, 240)}`;
    if (i || (res.status < 500 && res.status !== 429)) throw new Error(why);
    await new Promise(go => setTimeout(go, 1200));
  }
}

async function read(request, js) {
  try {
    if (+request.headers.get('content-length') > 24000) return null;
    if (!js) return Object.fromEntries(await request.formData());
    const body = await request.text();
    const o = body.length > 24000 ? null : JSON.parse(body);
    return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
  } catch { return null; }
}

const line = (v, max) => [...String(v ?? '').replace(/[\s\p{Cc}\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]+/gu, ' ').trim()].slice(0, max).join('');
const text = (v, max) => [...String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200e\u200f\u2028-\u202e\u2066-\u2069]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()].slice(0, max).join('');

/** Il dominio esiste e riceve posta? Nel dubbio sì: un indirizzo buono non va mai fermato. */
async function takesMail(domain) {
  const ask = async type => (await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(1500) })).json();
  try {
    const mx = await ask('MX'), hosts = (mx.Answer || []).filter(a => a.type === 15).map(a => a.data.trim());
    if (mx.Status === 3) return false;
    if (hosts.length || mx.Status) return !hosts.length || hosts.some(h => !/^\d+ \.$/.test(h));          // «0 .» vuol dire: qui non si riceve posta
    const a = await ask('A');
    return a.Status !== 0 || (a.Answer || []).length > 0;
  } catch { return true; }
}

/** Un codice ricavato dall'indirizzo IP, diverso ogni giorno: serve solo a contare le richieste di seguito, e il Radar lo cancella il giorno dopo. */
async function badge(request, env, now) {
  const ip = request.headers.get('cf-connecting-ip');
  if (!ip) return null;
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${ip}|${Math.floor(now / DAY)}|${env.RESEND_API_KEY || 'modulo'}`));
  return [...new Uint8Array(h)].slice(0, 9).map(b => b.toString(16).padStart(2, '0')).join('');
}
