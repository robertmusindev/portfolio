// L'email del lunedì: poche righe, si legge in piedi dal telefono.
import { num, range, times } from './base.js';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const clicks = n => `${num(n)} clic`;
const grid = dots => dots.map((d, i) => (d ? '●' : '○') + (i % 14 === 13 && i < dots.length - 1 ? '\n' : '')).join('');   // un puntino per pagina, quattordici per riga
const move = m => (m.kind === 'new' ? `Nuova: «${m.query}», posizione ${num(m.to)}` : `${m.kind === 'up' ? 'Sale' : 'Scende'}: «${m.query}», da ${num(m.from)} a ${num(m.to)}`) + ` (${m.market})`;

export function compose(f, advice, c, { test } = {}) {
  const { on, total, more, dots, missing } = f.pages, short = u => u.replace(c.site, '/');
  const all = on === total, some = missing.slice(0, 3).map(short), rest = missing.length - some.length;
  const lines = [];
  if (more > 0) lines.push(`${num(more)} in più della settimana scorsa.`);
  if (more < 0) lines.push(`${num(-more)} in meno della settimana scorsa.`);
  if (!all) lines.push(missing.length <= 3 ? `Manca${missing.length > 1 ? 'no' : ''} ${some.join(', ')}.` : `Mancano ${some.join(', ')} e altre ${num(rest)}.`);
  if (!on) lines.splice(0, lines.length, 'Per un sito nuovo ci vogliono da qualche giorno a qualche settimana.');
  const parts = [{ title: !on ? 'Google non ha ancora preso le pagine' : all ? `Google ha preso tutte le ${total} pagine` : `Google ha preso ${num(on)} pagin${on === 1 ? 'a' : 'e'} su ${total}`, dots, lines }];

  if (!f.to || !f.seen.views) parts.push({ title: 'Ricerche', lines: [f.to ? `${range(f.from, f.to)} non sei comparso in nessuna ricerca da Italia e Svizzera.`.replace(/^d/, 'D') : 'Google non ha ancora numeri da mostrare. Per un sito nuovo è normale.'] });
  else {
    const was = f.seenBefore.views ? `La settimana prima: ${num(f.seenBefore.views)} e ${num(f.seenBefore.clicks)}.` : '';
    parts.push({
      title: range(f.from, f.to).replace(/^d/, 'D'),
      lines: [`Sei comparso ${times(f.seen.views)}, ${clicks(f.seen.clicks)}. ${was}`.trim(), f.markets.map(m => `${m.name}: ${num(m.views)} e ${num(m.clicks)}.`).join(' '),
        ...(f.ai ? [`Nelle risposte AI di Google: ${times(f.ai.views)}, ${clicks(f.ai.clicks)}.`] : [])]
    });
    if (f.movers.length) parts.push({ title: 'Parole', list: f.movers.map(move) });
  }

  const todo = [
    ...(advice.now ? [['Oggi', advice.now]] : []), ...(advice.next ? [['Nuovo', advice.next]] : []),
    ...(advice.description ? [['Descrizione', advice.description]] : []), ...(advice.question ? [['Domanda', advice.question]] : [])
  ];
  const up = (f.movers || []).find(m => m.kind === 'up');
  const subject = `${test ? 'Prova. ' : ''}Radar: ${!on ? 'Google non ha ancora preso le pagine' : all ? `tutte le ${total} pagine` : `${num(on)} pagin${on === 1 ? 'a' : 'e'} su ${total}`}${on ? ' su Google' : ''}${up ? `, sale «${up.query}»` : ''}`;

  const text = [
    ...parts.map(p => [p.title.toUpperCase(), p.dots && grid(p.dots), ...(p.lines || []), ...(p.list || [])].filter(Boolean).join('\n')),
    ['UNA COSA DA FARE', advice.title, advice.text, ...todo.map(([k, v]) => `${k}: ${v}`)].join('\n')
  ].join('\n\n') + `\n\nRadar, ${c.self.replace('https://', '')}\n`;

  const p = 'margin:0 0 6px;font-size:16px;line-height:1.5', h = 'margin:0 0 8px;font-size:20px;line-height:1.25;font-weight:800';
  const html = `<!doctype html><html lang="it"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light dark"><title>${esc(subject)}</title><style>:root{color-scheme:light dark}@media (prefers-color-scheme:dark){.k{border-color:#fff!important}}</style></head><body style="margin:0;padding:0"><div style="max-width:560px;margin:0 auto;padding:28px 20px 40px;font-family:'Helvetica Neue',Helvetica,Arial,sans-serif">`
    + `<p style="margin:0 0 28px;font-size:40px;line-height:1;font-weight:900;letter-spacing:-1px">Radar</p>`
    + parts.map(x => `<h2 style="${h}">${esc(x.title)}</h2>`
      + (x.dots ? `<p aria-hidden="true" style="margin:0 0 10px;font-size:20px;line-height:1.1;letter-spacing:4px">${grid(x.dots).replace(/\n/g, '<br>')}</p>` : '')
      + (x.lines || []).map(l => `<p style="${p}">${esc(l)}</p>`).join('')
      + (x.list ? `<ul style="margin:0;padding:0 0 0 20px">${x.list.map(l => `<li style="${p}">${esc(l)}</li>`).join('')}</ul>` : '') + '<div style="height:26px"></div>').join('')
    + `<div class="k" style="border:3px solid #000;padding:18px 18px 14px"><p style="margin:0 0 6px;font-size:16px;line-height:1.5">Una cosa da fare</p><h2 style="${h}">${esc(advice.title)}</h2><p style="${p}">${esc(advice.text)}</p>`
    + todo.map(([k, v]) => `<p style="${p}"><b>${k}:</b> ${esc(v)}</p>`).join('') + `</div></div></body></html>`;
  return { subject, text, html };
}

/** Se per cinque volte non ce la fa, lo dice: meglio di un lunedì senza notizie. */
export function trouble(e, c) {
  const why = String(e?.message || e).slice(0, 300), text = `Questa settimana non sono riuscito a leggere i numeri di Google.\n\nIl motivo: ${why}\n\nRiprovo lunedì prossimo.\n\nRadar, ${c.self.replace('https://', '')}\n`;
  return { subject: 'Radar: questa settimana qualcosa non va', text, html: `<!doctype html><html lang="it"><body style="font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;padding:20px">${text.trim().split('\n\n').map(p => `<p>${esc(p)}</p>`).join('')}</body></html>` };
}
