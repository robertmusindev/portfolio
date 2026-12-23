// Impostazioni, date e piccoli attrezzi usati da tutti gli altri file.

export const config = env => {
  const site = env.SITE.endsWith('/') ? env.SITE : env.SITE + '/';
  return {
    site,
    host: new URL(site).host,
    property: env.PROPERTY,
    self: env.SELF,
    tz: env.TZ,
    markets: JSON.parse(env.MARKETS),        // { "ita": "Italia", "che": "Svizzera" }
    indexNowKey: env.INDEXNOW_KEY,
    mailFrom: env.MAIL_FROM,
    mailTo: env.MAIL_TO,
    owner: env.OWNER
  };
};

/** Ora del posto (non del server): serve a mandare l'email il lunedì mattina anche quando cambia l'ora legale. */
export function clock(now, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short'
  }).formatToParts(now).map(x => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday) + 1;
  return { date, hour: +p.hour, weekday, monday: addDays(date, 1 - weekday) };
}

export const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);

const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
export function range(from, to) {
  const [, m1, d1] = from.split('-').map(Number), [, m2, d2] = to.split('-').map(Number);
  const al = d => (d === 8 || d === 11 ? 'all’' : 'al ') + d, dal = d => (d === 8 || d === 11 ? 'dall’' : 'dal ') + d;
  return m1 === m2 ? `${dal(d1)} ${al(d2)} ${MONTHS[m2 - 1]}` : `${dal(d1)} ${MONTHS[m1 - 1]} ${al(d2)} ${MONTHS[m2 - 1]}`;
}

export const num = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');
export const dec = n => (Math.round(n * 10) / 10).toString().replace('.', ',');
export const times = n => `${num(n)} ${Math.round(n) === 1 ? 'volta' : 'volte'}`;

/** Una richiesta che risponde JSON, con un errore leggibile quando va male. */
export async function json(url, { method = 'GET', body, token, headers } = {}) {
  const r = await fetch(url, {
    method,
    headers: { ...(body && { 'content-type': 'application/json' }), ...(token && { authorization: `Bearer ${token}` }), ...headers },
    body: body && JSON.stringify(body)
  });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { /* non è JSON: resta il testo */ }
  if (!r.ok) {
    const why = data?.error?.message || data?.error_description || data?.error || text.slice(0, 200);
    throw Object.assign(new Error(`${new URL(url).host} ${r.status}: ${typeof why === 'string' ? why : JSON.stringify(why)}`), { status: r.status });
  }
  return data;
}

// Piccola memoria nel database.
export const recall = async (DB, k) => { const v = await DB.prepare('SELECT v FROM settings WHERE k = ?').bind(k).first('v'); return v ? JSON.parse(v) : null; };
export const remember = (DB, k, v) => DB.prepare('INSERT INTO settings (k, v) VALUES (?1, ?2) ON CONFLICT (k) DO UPDATE SET v = ?2').bind(k, JSON.stringify(v)).run();
export const forget = (DB, k) => DB.prepare('DELETE FROM settings WHERE k = ?').bind(k).run();
