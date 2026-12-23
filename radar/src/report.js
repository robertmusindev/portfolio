// Dai numeri ai fatti: cosa è cambiato in una settimana e qual è l'occasione più grossa. Solo conti, niente AI.
import { addDays, recall } from './base.js';
import { google, searches } from './google.js';

const sum = rows => rows.reduce((t, r) => ({ views: t.views + r.impressions, clicks: t.clicks + r.clicks }), { views: 0, clicks: 0 });

/** Le parole che salgono, scendono o sono nuove, Paese per Paese. Righe con keys [parola, paese]. */
export function movers(cur, prev, markets, few = 4) {
  const key = r => r.keys.join('\n'), before = new Map(prev.map(r => [key(r), r])), out = [];
  for (const r of cur) {
    const [query, country] = r.keys, b = before.get(key(r));
    if (!markets[country] || r.impressions + (b ? b.impressions : 0) < few) continue;   // con due o tre viste la posizione balla da sola
    const m = { query, market: markets[country], to: r.position, views: r.impressions };
    if (!b) { if (r.impressions >= few) out.push({ ...m, kind: 'new', weight: r.impressions }); continue; }
    const step = b.position - r.position;
    if (Math.abs(step) < (Math.min(b.position, r.position) <= 20 ? 1.5 : 4)) continue;
    out.push({ ...m, kind: step > 0 ? 'up' : 'down', from: b.position, weight: Math.abs(step) * Math.sqrt(r.impressions + b.impressions) });
  }
  const top = (kinds, n) => out.filter(m => kinds.includes(m.kind)).sort((a, b) => b.weight - a.weight).slice(0, n);
  return [...top(['up', 'new'], 3), ...top(['down'], 2)].map(({ weight, ...m }) => m);
}

const bare = u => u.replace(/^https?:\/\/(www\.)?/, '');

// Quanti clic ci si aspetta più o meno in ogni posizione. Serve solo a mettere in fila le occasioni: nell'email non compare.
const CTR = [0, .28, .15, .1, .07, .05, .04, .03, .025, .022, .02];
const expected = p => (p <= 10.5 ? CTR[Math.max(1, Math.round(p))] : p <= 20 ? .01 : .004);

/**
 * Le cose che si possono fare, dalla più utile. Righe con keys [parola, pagina] degli ultimi 28 giorni.
 * broken: Google non riesce a leggere la pagina    twin: Google ne ha scelta un'altra al suo posto
 * old: Google ricorda ancora il vecchio indirizzo della stessa pagina, con o senza www
 * title: la vedono ma non cliccano                  push: è appena sotto la prima pagina
 * unread: dopo tre settimane Google non l'ha ancora presa
 */
export function chances(rows, pages, now, done = []) {
  const list = [], add = (type, url, gain, more) => { if (!done.includes(`${type} ${url}`)) list.push({ type, url, gain, ...more }); };
  for (const p of pages) {
    if (p.fetch && !['SUCCESSFUL', 'PAGE_FETCH_STATE_UNSPECIFIED'].includes(p.fetch)) add('broken', p.url, 1e6, { note: p.coverage });
    else if (p.canonical && p.canonical !== p.url && p.verdict !== 'PASS') bare(p.canonical) === bare(p.url) ? add('old', p.url, .3, { other: p.canonical }) : add('twin', p.url, 1e5, { other: p.canonical });
    else if (p.verdict && p.verdict !== 'PASS' && now - Date.parse(p.first_seen) > 21 * 864e5) add('unread', p.url, .2, { note: p.coverage });
  }
  const alive = new Set(pages.map(p => p.url)), per = new Map();
  for (const r of rows) {
    const url = r.keys[1].split('#')[0];
    if (alive.has(url)) per.set(url, [...(per.get(url) || []), { query: r.keys[0], views: r.impressions, clicks: r.clicks, pos: r.position }]);
  }
  for (const [url, all] of per) {
    const qs = all.sort((a, b) => b.views - a.views);
    const near = qs.filter(q => q.pos <= 12), views = near.reduce((t, q) => t + q.views, 0), clicks = near.reduce((t, q) => t + q.clicks, 0);
    const want = near.reduce((t, q) => t + q.views * expected(q.pos), 0);
    if (views >= 30 && want - clicks >= 1 && clicks < want / 2) add('title', url, want - clicks, { queries: near.slice(0, 5), views, clicks });
    const low = qs.filter(q => q.pos > 7.5 && q.pos <= 25 && q.views >= 8);
    if (low.length) add('push', url, .5 * low.reduce((t, q) => t + q.views * (expected(Math.max(1, q.pos - 6)) - expected(q.pos)), 0), { queries: low.slice(0, 5) });
  }
  return list.sort((a, b) => b.gain - a.gain);
}

/** Raccoglie i fatti della settimana. */
export async function collect(env, c, now) {
  const pages = (await env.DB.prepare('SELECT * FROM pages WHERE gone_at IS NULL ORDER BY place').all()).results;
  const last = await env.DB.prepare('SELECT facts FROM reports WHERE sent_at IS NOT NULL AND week NOT LIKE \'prova%\' ORDER BY week DESC LIMIT 1').first('facts');
  const on = pages.filter(p => p.verdict === 'PASS'), before = last ? JSON.parse(last).pages.on : null;
  const facts = {
    pages: {
      total: pages.length, on: on.length, more: before === null ? null : on.length - before,
      dots: pages.map(p => +(p.verdict === 'PASS')), missing: pages.filter(p => p.verdict !== 'PASS').map(p => p.url)
    }
  };
  const call = await google(env, c, now);
  const today = now.toISOString().slice(0, 10);
  const days = await searches(call, c, { startDate: addDays(today, -20), endDate: addDays(today, -1), dimensions: ['date'] });
  if (!days.length) return { facts, rows: [], pages };

  const end = days.map(d => d.keys[0]).sort().pop();                 // gli ultimi due o tre giorni Google non li ha ancora chiusi
  const week = { startDate: addDays(end, -6), endDate: end }, past = { startDate: addDays(end, -13), endDate: addDays(end, -7) };
  const [land, landB, words, wordsB, ai, rows] = await Promise.all([
    searches(call, c, { ...week, dimensions: ['country'] }), searches(call, c, { ...past, dimensions: ['country'] }),
    searches(call, c, { ...week, dimensions: ['query', 'country'] }), searches(call, c, { ...past, dimensions: ['query', 'country'] }),
    searches(call, c, { ...week, scope: 'generativeAi' }),
    searches(call, c, { startDate: addDays(end, -27), endDate: end, dimensions: ['query', 'page'], rowLimit: 5000 })
  ]);
  const inside = r => sum(r.filter(x => c.markets[x.keys[0]]));
  Object.assign(facts, {
    from: week.startDate, to: end,
    seen: inside(land), seenBefore: inside(landB),
    markets: Object.entries(c.markets).map(([k, name]) => ({ name, ...sum(land.filter(x => x.keys[0] === k)) })),
    ai: ai.length ? sum(ai) : null,
    movers: movers(words, wordsB, c.markets)
  });
  return { facts, rows, pages };
}

/** Gli argomenti già consigliati nelle ultime otto settimane, per non ripetersi. */
export const alreadySaid = async DB => (await DB.prepare('SELECT topic FROM reports WHERE topic IS NOT NULL AND sent_at IS NOT NULL ORDER BY week DESC LIMIT 8').all()).results.map(r => r.topic);

export const isReady = async DB => Boolean((await recall(DB, 'search_console'))?.ready);
