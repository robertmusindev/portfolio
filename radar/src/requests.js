// Le richieste del modulo dei contatti. Di solito le email partono dal sito, con Resend: qui c'è la rete di sicurezza, e le pulizie.
import { forRobert } from '../../contatti/email.js';

/** Se dopo dieci minuti l'email di una richiesta non è partita, la manda il Radar per un'altra strada (la posta di Cloudflare). */
export async function rescue(env, c, now) {
  const { results } = await env.DB.prepare('SELECT * FROM requests WHERE mailed IS NULL AND tries < 10 AND at < ? ORDER BY at LIMIT 5').bind(new Date(now - 6e5).toISOString()).all();
  for (const r of results) {
    await env.DB.prepare('UPDATE requests SET tries = tries + 1 WHERE id = ?').bind(r.id).run();
    const m = forRobert(r, Boolean(r.copied));
    await env.EMAIL.send({ from: { email: c.mailFrom, name: 'Modulo del sito' }, to: c.mailTo, replyTo: m.reply_to, subject: m.subject, text: m.text, html: m.html });
    await env.DB.prepare('UPDATE requests SET mailed = ? WHERE id = ?').bind(now.toISOString(), r.id).run();
  }
  if (results.length) return `${results.length === 1 ? 'una richiesta mandata' : `${results.length} richieste mandate`} dal Radar: ${[...new Set(results.map(r => r.error || 'il sito non ha lasciato scritto perché'))].join('; ')}`.slice(0, 600);
}

/** Quello che dice la pagina Privacy: il codice ricavato dall'IP resta un giorno, la richiesta dodici mesi. */
export async function tidy(env, now) {
  const year = new Date(now); year.setUTCFullYear(year.getUTCFullYear() - 1);
  await env.DB.batch([
    env.DB.prepare('UPDATE requests SET who = NULL WHERE who IS NOT NULL AND at < ?').bind(new Date(now - 864e5).toISOString()),
    env.DB.prepare('DELETE FROM requests WHERE at < ?').bind(year.toISOString())
  ]);
}
