// Guarda il sito: quali pagine ci sono, quali sono cambiate, e avvisa Bing e gli altri motori.

const plain = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;|&#x27;/g, '’').replace(/&nbsp;/g, ' ');

export function parseSitemap(xml) {
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, u]) => ({
    url: plain((u.match(/<loc>\s*([^<]+?)\s*<\/loc>/) || [])[1] || ''),
    lastmod: (u.match(/<lastmod>\s*([^<]+?)\s*<\/lastmod>/) || [])[1] || ''
  })).filter(p => p.url);
}

export async function watchSite(env, c, now) {
  const at = now.toISOString();
  const r = await fetch(`${c.site}sitemap.xml`, { headers: { 'cache-control': 'no-cache' } });
  if (!r.ok) throw new Error(`il sitemap risponde ${r.status}`);
  const found = parseSitemap(await r.text());
  const known = new Map((await env.DB.prepare('SELECT url, place, lastmod, gone_at FROM pages').all()).results.map(p => [p.url, p]));
  const alive = [...known.values()].filter(p => !p.gone_at).length;
  // un sitemap vuoto o dimezzato di colpo è quasi sempre un guasto: meglio fermarsi che dichiarare sparite le pagine
  if (!found.length || found.length < alive / 2) throw new Error(`sitemap sospetto: ${found.length} pagine, prima erano ${alive}`);

  const here = new Set(found.map(p => p.url)), batch = [];
  found.forEach((p, i) => {
    const k = known.get(p.url);
    if (!k) batch.push(env.DB.prepare('INSERT INTO pages (url, place, lastmod, first_seen) VALUES (?, ?, ?, ?)').bind(p.url, i, p.lastmod, at));
    else if (k.lastmod !== p.lastmod || k.place !== i || k.gone_at) batch.push(env.DB.prepare('UPDATE pages SET place = ?, lastmod = ?, gone_at = NULL WHERE url = ?').bind(i, p.lastmod, p.url));
  });
  for (const k of known.values()) if (!here.has(k.url) && !k.gone_at) batch.push(env.DB.prepare('UPDATE pages SET gone_at = ? WHERE url = ?').bind(at, k.url));
  if (batch.length) await env.DB.batch(batch);

  const todo = (await env.DB.prepare('SELECT url FROM pages WHERE announced IS NOT COALESCE(gone_at, lastmod) ORDER BY place').all()).results.map(p => p.url);
  if (!todo.length) return;
  const by = await announce(c, todo);
  await env.DB.prepare('UPDATE pages SET announced = COALESCE(gone_at, lastmod) WHERE url IN (SELECT value FROM json_each(?))').bind(JSON.stringify(todo)).run();
  return `avvisati i motori di ${todo.length} ${todo.length === 1 ? 'pagina' : 'pagine'} (${by})`;
}

/**
 * IndexNow: basta che uno accetti, poi gli indirizzi passano a tutti gli altri. Google non partecipa.
 * Si bussa a più porte perché da Cloudflare escono tanti programmi con lo stesso indirizzo, e la prima spesso risponde "troppe richieste".
 */
const DOORS = ['api.indexnow.org', 'www.bing.com', 'search.seznam.cz', 'indexnow.yep.com'];
async function announce(c, urls) {
  const body = JSON.stringify({ host: c.host, key: c.indexNowKey, keyLocation: `${c.site}${c.indexNowKey}.txt`, urlList: urls }), no = [];
  for (const door of DOORS) {
    const r = await fetch(`https://${door}/indexnow`, { method: 'POST', headers: { 'content-type': 'application/json; charset=utf-8' }, body }).catch(e => ({ status: e.message }));
    if (r.status === 200 || r.status === 202) return door;
    no.push(`${door} ${r.status}`);
  }
  throw new Error(`IndexNow: ${no.join(', ')}`);
}

/** Titolo, descrizione e domande di una pagina, letti dal sito vero. */
export async function readPage(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} risponde ${r.status}`);
  const h = await r.text();
  const text = s => plain((s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  const all = re => [...h.matchAll(re)].map(m => text(m[1])).filter(Boolean);
  return {
    lang: (h.match(/<html[^>]*\slang="([a-z]{2})/i) || [])[1] || 'it',
    title: text((h.match(/<title>([\s\S]*?)<\/title>/i) || [])[1]),
    description: text((h.match(/<meta\s+name="description"\s+content="([^"]*)"/i) || [])[1]),
    h1: all(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)[0] || '',
    parts: all(/<h2[^>]*>([\s\S]*?)<\/h2>/gi).slice(0, 12),
    questions: all(/<summary[^>]*>([\s\S]*?)<\/summary>/gi).slice(0, 14)
  };
}
