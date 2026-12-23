import { clock, config, forget, recall } from './base.js';
import { advise } from './advice.js';
import { connect, inspectSome } from './google.js';
import { compose, trouble } from './mail.js';
import { alreadySaid, chances, collect, isReady } from './report.js';
import { watchSite } from './site.js';
import { answer } from './web.js';

export default {
  fetch: answer,
  scheduled: (event, env, ctx) => ctx.waitUntil(round(env, new Date(event.scheduledTime)))
};

/** Un giro ogni ora. Ogni lavoro è separato: se uno si rompe gli altri vanno avanti, e l'errore resta scritto. */
export async function round(env, now) {
  const c = config(env), t = clock(now, c.tz);
  const job = async (name, work) => {
    let ok = 1, note;
    try { note = await work(); } catch (e) { ok = 0; note = String(e?.message || e).slice(0, 600); }
    if (note) await env.DB.prepare('INSERT INTO log (at, job, ok, note) VALUES (?, ?, ?, ?)').bind(now.toISOString(), name, ok, note).run();
    return note;
  };
  await job('sito', () => watchSite(env, c, now));
  await job('google', () => connect(env, c, now));
  const wrote = await job('email', () => weekly(env, c, now, t));
  if (!wrote) await job('pagine', () => inspectSome(env, c, now));     // non nello stesso giro dell'email: il piano gratuito conta le richieste
  if (t.hour === 4) await env.DB.prepare('DELETE FROM log WHERE at < ?').bind(new Date(now - 90 * 864e5).toISOString()).run();
}

/** L'email del lunedì dalle 8 in poi. Se qualcosa va storto riprova ogni ora; alla quinta volta avvisa invece di stare zitto. */
async function weekly(env, c, now, t) {
  const test = await recall(env.DB, 'prova');                           // per provarla subito: settings.prova
  if (!test && !(t.weekday === 1 && t.hour >= 8)) return;
  if (!(await isReady(env.DB))) return;
  if (test) await forget(env.DB, 'prova');
  const week = test ? `prova ${now.toISOString().slice(0, 16)}` : t.monday, at = now.toISOString();
  await env.DB.prepare('INSERT OR IGNORE INTO reports (week, made_at) VALUES (?, ?)').bind(week, at).run();
  const row = await env.DB.prepare('SELECT * FROM reports WHERE week = ?').bind(week).first();
  if (row.sent_at || row.tries >= 5) return;
  await env.DB.prepare('UPDATE reports SET tries = tries + 1 WHERE week = ?').bind(week).run();

  const send = m => env.EMAIL.send({ from: { email: c.mailFrom, name: 'Radar' }, to: c.mailTo, subject: m.subject, text: m.text, html: m.html });
  try {
    let mail = row.body && { subject: row.subject, ...JSON.parse(row.body) };      // già scritta: si riprova solo a spedirla
    if (!mail) {
      const { facts, rows, pages } = await collect(env, c, now);
      const advice = await advise(env, c, chances(rows, pages, now, await alreadySaid(env.DB)));
      mail = compose(facts, advice, c, { test: Boolean(test) });
      await env.DB.prepare('UPDATE reports SET facts = ?, advice = ?, topic = ?, subject = ?, body = ? WHERE week = ?')
        .bind(JSON.stringify(facts), JSON.stringify(advice), test ? null : advice.topic, mail.subject, JSON.stringify({ text: mail.text, html: mail.html }), week).run();
    }
    await send(mail);
    await env.DB.prepare('UPDATE reports SET sent_at = ? WHERE week = ?').bind(at, week).run();
    return `email mandata: ${mail.subject}`;
  } catch (e) {
    if (row.tries === 4) await send(trouble(e, c)).catch(() => {});
    throw e;
  }
}
