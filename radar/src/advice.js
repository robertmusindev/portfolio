// Una sola cosa da fare. I conti scelgono dove intervenire, l'AI scrive la proposta, le regole qui sotto la controllano.
// Se l'AI non risponde o scrive qualcosa che non passa il controllo, il consiglio resta valido con parole semplici.
import { num, times } from './base.js';
import { readPage } from './site.js';

// Scelti provandoli su pagine vere: Gemma scrive l'italiano più naturale e non confonde i fatti, l'altro serve se il primo non risponde.
const WRITERS = [['@cf/google/gemma-4-26b-a4b-it', { chat_template_kwargs: { enable_thinking: false } }], ['@cf/mistralai/mistral-small-3.1-24b-instruct']];
const JUDGES = [['@cf/openai/gpt-oss-120b', { reasoning_effort: 'low' }], ['@cf/meta/llama-3.3-70b-instruct-fp8-fast']];

async function ask(env, models, system, data) {
  for (const [model, extra] of models) {
    try {
      const r = await env.AI.run(model, { messages: [{ role: 'system', content: system }, { role: 'user', content: JSON.stringify(data) }], max_tokens: 2000, temperature: .5, ...extra });
      const x = r?.response ?? r?.choices?.[0]?.message?.content;
      const o = typeof x === 'object' && x ? x : JSON.parse(String(x).match(/\{[\s\S]*\}/)[0]);
      if (o) return o;
    } catch { /* si prova con il modello dopo */ }
  }
  return null;
}

const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const words = s => fold(s).split(/[^a-z0-9]+/).filter(w => w.length > 2);
const BANNED = /professional|innovativ|soluzion|leader|miglior|n\.? ?1\b|garanti|gratis|sconto|eccellen|passione|a 360|best |cutting|seamless|leading|solutions/i;

/** Una proposta passa solo se è lunga il giusto, usa le parole cercate e non inventa niente. */
export function fits(o, page, query) {
  const t = String(o?.titolo || '').trim(), d = String(o?.descrizione || '').trim(), both = `${t} ${d}`;
  const known = fold([page.title, page.description, page.h1, ...page.parts, ...page.questions].join(' '));
  const need = words(query), have = words(t);
  const used = need.filter(w => have.some(h => h.slice(0, 5) === w.slice(0, 5))).length;
  return t.length >= 20 && t.length <= 60 && d.length >= 80 && d.length <= 158
    && !/[!\u{1F000}-\u{1FFFF}\u2600-\u27BF]/u.test(both)
    && (both.match(/\d+/g) || []).every(n => known.includes(n))
    && !(BANNED.test(both) && !BANNED.test(known))
    && t !== page.title && used >= Math.ceil(need.length / 2);
}

async function newTitle(env, chance, page) {
  const query = chance.queries[0].query, tail = (page.title.match(/\s\|\s[^|]+$/) || [''])[0];
  const data = { lingua: page.lang, titolo_di_oggi: page.title, descrizione_di_oggi: page.description, titolo_grande: page.h1, sezioni: page.parts, domande: page.questions, parole_cercate: chance.queries.map(q => q.query) };
  const out = await ask(env, WRITERS, `Scrivi titoli per i risultati di Google. Ricevi i dati di UNA pagina e le parole con cui la gente la cerca. Dai 8 proposte diverse tra loro.
"titolo": al massimo 55 caratteri${tail ? ` contando anche «${tail.trim()}», che va in fondo` : ''}. Nella lingua del campo "lingua". Deve suonare come lo direbbe una persona, con articoli e preposizioni («Web designer a Zurigo», non «Web designer Zurigo»). Le parole più cercate vengono per prime; dopo, la cosa più concreta che trovi nei dati.
"descrizione": tra 90 e 150 caratteri, una o due frasi concrete, nella stessa lingua. Solo cose scritte nei dati.
Vietati: numeri, premi, sconti, garanzie, superlativi, punti esclamativi, emoji, e parole vuote come «professionale», «innovativo», «soluzioni».
Rispondi solo con JSON: {"proposte": [{"titolo": "", "descrizione": ""}]}`, data);
  const good = (Array.isArray(out?.proposte) ? out.proposte : []).filter(o => fits(o, page, query)).map(o => ({ title: o.titolo.trim(), description: o.descrizione.trim() }));
  if (good.length < 2) return good[0] || null;
  const pick = await ask(env, JUDGES, `Scegli la proposta con il titolo più naturale e più chiaro per chi cerca «${query}». Scarta quelle con errori di grammatica, quelle che suonano come un elenco di parole e quelle che dicono cose non scritte in "pagina". Rispondi solo con JSON: {"scelta": numero}`, { pagina: { ...page, questions: undefined }, proposte: good.map((g, i) => ({ numero: i + 1, titolo: g.title, descrizione: g.description })) });
  return good[(pick?.scelta | 0) - 1] || good[0];
}

async function newQuestion(env, chance, page) {
  const out = await ask(env, WRITERS, `Una pagina web è quasi in prima pagina su Google per le parole in "parole_cercate". Scrivi UNA domanda da aggiungere alle domande frequenti della pagina: quella che farebbe davvero una persona che cerca quelle parole.
Nella lingua del campo "lingua", al massimo 90 caratteri, finisce con il punto interrogativo, e non deve somigliare alle domande che ci sono già. Non scrivere la risposta.
Rispondi solo con JSON: {"domanda": ""}`, { lingua: page.lang, titolo: page.title, sezioni: page.parts, domande_gia_presenti: page.questions, parole_cercate: chance.queries.map(q => q.query) });
  const q = String(out?.domanda || '').trim(), old = page.questions.map(x => words(x).join(' '));
  return q.length >= 15 && q.length <= 100 && q.endsWith('?') && !old.includes(words(q).join(' ')) ? q : null;
}

export async function advise(env, c, list) {
  const x = list[0], short = u => u.replace(c.site, '/');
  if (!x) return { topic: null, title: 'Niente da cambiare', text: 'Questa settimana il sito va lasciato com’è.' };
  const where = short(x.url), topic = `${x.type} ${x.url}`;
  if (x.type === 'broken') return { topic, title: `Google non riesce a leggere ${where}`, text: `La pagina ha un problema da sistemare subito. Google dice: «${x.note || 'errore di lettura'}».` };
  if (x.type === 'twin') return { topic, title: `Google confonde due pagine`, text: `Al posto di ${where} mostra ${short(x.other)}. Si somigliano troppo: una delle due va riscritta.` };
  if (x.type === 'old') return { topic, title: 'Niente da cambiare', text: `Google ricorda ancora il vecchio indirizzo ${x.other.replace(/^https?:\/\/|\/$/g, '')}. Se rimanda già alla pagina giusta, basta aspettare che Google ripassi.` };
  if (x.type === 'unread') return { topic, title: `Dai una spinta a ${where}`, text: `È online da più di tre settimane e Google non l’ha ancora presa. Mettile un link dalla home o da una pagina che Google ha già letto.` };

  const page = await readPage(x.url).catch(() => null), q = x.queries[0];
  if (x.type === 'title') {
    const n = page && await newTitle(env, x, page);
    const text = `In quattro settimane ${where} è comparsa ${times(x.views)} ${x.clicks ? `ma l’hanno aperta ${x.clicks === 1 ? 'una volta sola' : `solo ${times(x.clicks)}`}` : 'ma nessuno l’ha aperta'}. La cercano soprattutto con «${q.query}».`;
    return n ? { topic, title: `Cambia il titolo di ${where}`, text, now: page.title, next: n.title, description: n.description }
      : { topic, title: `Cambia il titolo di ${where}`, text: `${text} Metti quelle parole all’inizio del titolo.`, now: page?.title };
  }
  const ask1 = page && await newQuestion(env, x, page);
  const text = `Per «${q.query}» sei in posizione ${num(q.pos)}: manca poco alla parte alta della prima pagina.`;
  return ask1 ? { topic, title: `Aggiungi una domanda a ${where}`, text, question: ask1 }
    : { topic, title: `Rinforza ${where}`, text: `${text} Aggiungi un paragrafo che parla proprio di questo.` };
}
