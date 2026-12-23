// Tutto quello che passa da Google.
//
// Nessuna chiave di Google salvata: il Radar firma da solo un documento che vale dieci minuti,
// Google controlla la firma con la chiave pubblica su /jwks.json e in cambio dà un permesso che scade in mezz'ora.
import { json, recall, remember } from './base.js';

const SC = 'https://searchconsole.googleapis.com';
const VERIFY = 'https://www.googleapis.com/siteVerification/v1';
const SCOPES = ['https://www.googleapis.com/auth/webmasters', 'https://www.googleapis.com/auth/siteverification'];
export const AUDIENCE = 'google', SUBJECT = 'radar', POOL = 'radar', PROVIDER = 'cloudflare';

const bytes = s => new TextEncoder().encode(s);
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const publicKey = env => { const { kty, crv, x, y, kid } = JSON.parse(env.SIGNING_JWK); return { kty, crv, x, y, kid, use: 'sig', alg: 'ES256' }; };

export async function passport(env, c, now) {
  const jwk = JSON.parse(env.SIGNING_JWK);
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const iat = Math.floor(now / 1000) - 30;
  const body = [{ alg: 'ES256', typ: 'JWT', kid: jwk.kid }, { iss: c.self, sub: SUBJECT, aud: AUDIENCE, iat, exp: iat + 600 }].map(o => b64(bytes(JSON.stringify(o)))).join('.');
  return `${body}.${b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, bytes(body)))}`;
}

let pass = null;                       // il permesso di Google resta in memoria finché vale
async function permit(env, c, g, now) {
  if (pass && pass.account === g.account && pass.until > +now) return pass.token;
  const swap = await json('https://sts.googleapis.com/v1/token', {
    method: 'POST',
    body: {
      grantType: 'urn:ietf:params:oauth:grant-type:token-exchange',
      audience: `//iam.googleapis.com/projects/${g.number}/locations/global/workloadIdentityPools/${POOL}/providers/${PROVIDER}`,
      scope: 'https://www.googleapis.com/auth/cloud-platform',
      requestedTokenType: 'urn:ietf:params:oauth:token-type:access_token',
      subjectTokenType: 'urn:ietf:params:oauth:token-type:jwt',
      subjectToken: await passport(env, c, now)
    }
  });
  const t = await json(`https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${g.account}:generateAccessToken`, {
    method: 'POST', token: swap.access_token, body: { scope: SCOPES, lifetime: '1800s' }
  });
  pass = { account: g.account, token: t.accessToken, until: +now + 25 * 60e3 };
  return pass.token;
}
export const dropPermit = () => { pass = null; };

/** Restituisce una funzione per chiamare Google, oppure null se Google non è ancora collegato. */
export async function google(env, c, now) {
  const g = await recall(env.DB, 'google');
  if (!g) return null;
  const token = await permit(env, c, g, now);
  return (url, o) => json(url, { ...o, token });
}

/**
 * Accende Search Console da solo, un passo alla volta: a ogni giro riprende da dove era arrivato.
 * 1 prova di proprietà (record TXT)  2 proprietà  3 sitemap  4 aggiunge Robert come proprietario
 */
export async function connect(env, c, now) {
  const s = await recall(env.DB, 'search_console') || {};
  if (s.ready) return;
  const call = await google(env, c, now);
  if (!call) return;
  const at = now.toISOString(), prop = encodeURIComponent(c.property);
  const keep = o => remember(env.DB, 'search_console', Object.assign(s, o));
  const site = { type: 'INET_DOMAIN', identifier: c.property.replace('sc-domain:', '') };

  if (!s.verified) {
    // se la proprietà esiste già e il Radar ci può entrare, non serve altro
    const mine = ((await call(`${SC}/webmasters/v3/sites`))?.siteEntry || []).find(x => x.siteUrl === c.property && x.permissionLevel !== 'siteUnverifiedUser');
    if (mine) await keep({ verified: at, added: at, byHand: mine.permissionLevel });
    else {
      if (!s.txt) await keep({ txt: (await call(`${VERIFY}/token`, { method: 'POST', body: { verificationMethod: 'DNS_TXT', site } })).token });
      try {
        const res = await call(`${VERIFY}/webResource?verificationMethod=DNS_TXT`, { method: 'POST', body: { site } });
        await keep({ verified: at, resource: res.id });
      } catch (e) {
        if (e.status !== 400) throw e;
        return `manca il record TXT su ${site.identifier}: ${s.txt}`;
      }
    }
  }
  if (!s.added) { await call(`${SC}/webmasters/v3/sites/${prop}`, { method: 'PUT' }); await keep({ added: at }); }
  if (!s.sitemap) { await call(`${SC}/webmasters/v3/sites/${prop}/sitemaps/${encodeURIComponent(c.site + 'sitemap.xml')}`, { method: 'PUT' }); await keep({ sitemap: at }); }
  if (s.resource && c.owner && !s.owner) {
    const id = encodeURIComponent(decodeURIComponent(s.resource));
    const res = await call(`${VERIFY}/webResource/${id}`);
    if (!res.owners.includes(c.owner)) await call(`${VERIFY}/webResource/${id}`, { method: 'PUT', body: { site: res.site, owners: [...res.owners, c.owner] } });
    await keep({ owner: at });
  }
  await keep({ ready: at });
  return 'Search Console è acceso, sitemap inviato';
}

/** Chiede a Google com'è messa ogni pagina: poche per volta, ognuna circa una volta al giorno. */
export async function inspectSome(env, c, now, max = 8) {
  if (!(await recall(env.DB, 'search_console'))?.ready) return;
  const old = new Date(now - 20 * 36e5).toISOString();
  const rows = (await env.DB.prepare('SELECT url FROM pages WHERE gone_at IS NULL AND (checked_at IS NULL OR checked_at < ?) ORDER BY checked_at IS NOT NULL, checked_at, place LIMIT ?').bind(old, max).all()).results;
  if (!rows.length) return;
  const call = await google(env, c, now), at = now.toISOString();
  const seen = await Promise.all(rows.map(({ url }) => call(`${SC}/v1/urlInspection/index:inspect`, { method: 'POST', body: { inspectionUrl: url, siteUrl: c.property, languageCode: 'it' } })
    .then(r => ({ url, i: r.inspectionResult?.indexStatusResult || {} }), error => ({ url, error }))));
  if (seen.every(s => s.error)) throw seen[0].error;                   // se non risponde su nessuna il problema è il collegamento, non la pagina
  await env.DB.batch(seen.map(({ url, i, error }) => (error
    ? env.DB.prepare('UPDATE pages SET checked_at = ? WHERE url = ?').bind(at, url)
    : env.DB.prepare(`UPDATE pages SET verdict = ?2, coverage = ?3, fetch = ?4, canonical = ?5, crawled_at = ?6, checked_at = ?7,
        on_google = CASE WHEN ?2 = 'PASS' THEN COALESCE(on_google, ?7) END WHERE url = ?1`)
      .bind(url, i.verdict || null, i.coverageState || null, i.pageFetchState || null, i.googleCanonical || null, i.lastCrawlTime || null, at))));
  return `chiesto a Google lo stato di ${seen.length} pagine`;
}

export const searches = (call, c, body) => call(`${SC}/webmasters/v3/sites/${encodeURIComponent(c.property)}/searchAnalytics/query`, { method: 'POST', body: { rowLimit: 1000, ...body } }).then(r => r?.rows || []);
