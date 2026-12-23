// Le poche pagine pubbliche del Radar: la carta d'identità per Google e il collegamento iniziale.
import { config, recall, remember } from './base.js';
import { AUDIENCE, POOL, PROVIDER, SUBJECT, connect, publicKey } from './google.js';

const ACCOUNT = 'radar-worker';      // Google vuole almeno sei lettere
const head = type => ({ 'content-type': `${type}; charset=utf-8`, 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' });
const js = o => new Response(JSON.stringify(o), { headers: { ...head('application/json'), 'cache-control': 'public, max-age=300' } });

export async function answer(request, env, ctx) {
  const c = config(env), path = new URL(request.url).pathname, door = env.SETUP_CODE && `/google/${env.SETUP_CODE}`;
  if (request.method === 'POST' && path === door) return link(request, env, c, ctx);
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('No.', { status: 405, headers: head('text/plain') });
  if (path === '/.well-known/openid-configuration') return js({ issuer: c.self, jwks_uri: `${c.self}/jwks.json`, response_types_supported: ['id_token'], subject_types_supported: ['public'], id_token_signing_alg_values_supported: ['ES256'], claims_supported: ['iss', 'sub', 'aud', 'iat', 'exp'] });
  if (path === '/jwks.json') return js({ keys: [publicKey(env)] });
  if (path === door) return new Response(script(c, env), { headers: head('text/plain') });
  if (path === '/') return new Response(home(c), { headers: head('text/html') });
  return new Response('Qui non c’è niente.', { status: 404, headers: head('text/plain') });
}

/** Riceve da Google Cloud il numero del progetto: non è un segreto, serve solo a sapere dove bussare. */
async function link(request, env, c, ctx) {
  const f = new URLSearchParams(await request.text()), project = f.get('project') || '', number = f.get('number') || '';
  if (!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project) || !/^\d{6,20}$/.test(number)) return new Response('Dati non validi.\n', { status: 400, headers: head('text/plain') });
  const old = await recall(env.DB, 'google');
  if (old && old.number !== number && (await recall(env.DB, 'search_console'))?.ready) return new Response('Il Radar è già collegato.\n', { status: 409, headers: head('text/plain') });
  await remember(env.DB, 'google', { project, number, account: `${ACCOUNT}@${project}.iam.gserviceaccount.com`, at: new Date().toISOString() });
  ctx.waitUntil(connect(env, c, new Date()).catch(() => {}));      // se Google non è ancora pronto ci riprova il giro dell'ora dopo
  return new Response('Fatto. Puoi chiudere questa finestra, al resto pensa il Radar.\n', { headers: head('text/plain') });
}

/** Da incollare una volta sola in Google Cloud Shell. Si può rilanciare senza far danni. */
const script = (c, env) => `#!/usr/bin/env bash
# Collega il Radar (${c.self}) a Google senza creare nessuna chiave da copiare.
set -euo pipefail
P=${env.PROJECT}
A=${ACCOUNT}@$P.iam.gserviceaccount.com
G="gcloud --quiet --verbosity=error"
# un progetto appena nato ci mette un minuto a riconoscere il suo proprietario
again() { for i in 1 2 3 4 5 6 7 8; do "$@" && return; echo "   Google non è ancora pronto, riprovo fra 15 secondi"; sleep 15; done; return 1; }

echo "1 di 4. Preparo il progetto $P"
$G projects describe $P >/dev/null 2>&1 || $G projects create $P --name=Radar
N=$($G projects describe $P --format='value(projectNumber)')

echo "2 di 4. Accendo i servizi di Google, ci vuole un minuto"
$G services enable iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com searchconsole.googleapis.com siteverification.googleapis.com --project=$P

echo "3 di 4. Creo il Radar e gli do il permesso"
$G iam service-accounts describe $A --project=$P >/dev/null 2>&1 || again $G iam service-accounts create ${ACCOUNT} --display-name=Radar --project=$P
$G iam workload-identity-pools describe ${POOL} --location=global --project=$P >/dev/null 2>&1 || again $G iam workload-identity-pools create ${POOL} --location=global --display-name=Radar --project=$P
$G iam workload-identity-pools providers describe ${PROVIDER} --location=global --workload-identity-pool=${POOL} --project=$P >/dev/null 2>&1 || \\
  again $G iam workload-identity-pools providers create-oidc ${PROVIDER} --location=global --workload-identity-pool=${POOL} --project=$P \\
    --issuer-uri=${c.self} --allowed-audiences=${AUDIENCE} --attribute-mapping=google.subject=assertion.sub --attribute-condition="assertion.sub=='${SUBJECT}'"
again $G iam service-accounts add-iam-policy-binding $A --project=$P --role=roles/iam.workloadIdentityUser \\
  --member="principal://iam.googleapis.com/projects/$N/locations/global/workloadIdentityPools/${POOL}/subject/${SUBJECT}" >/dev/null

echo "4 di 4. Avviso il Radar"
curl -fsS -d "project=$P&number=$N" ${c.self}/google/${env.SETUP_CODE}
`;

const home = c => `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Radar</title><style>body{margin:0;min-height:100vh;display:grid;align-content:end;background:#000;color:#fff;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif}main{padding:24px;max-width:34rem}h1{margin:0 0 .2em;font-size:clamp(4rem,22vw,11rem);line-height:.85;letter-spacing:-.05em;font-weight:900}p{margin:0 0 1em;font-size:1.125rem;line-height:1.5}a{color:inherit}</style></head><body><main><h1>Radar</h1><p>Ogni lunedì legge come va un sito su Google e scrive una sola cosa da fare. Lo ha costruito <a href="${c.site}">Robert Musin</a>.</p></main></body></html>`;
