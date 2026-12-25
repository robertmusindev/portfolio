// Le due email del modulo: quella che arriva a Robert e la conferma per chi ha scritto. I testi della conferma stanno in src/content/site.json, voce brief.mail.
import T from './testi.js';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fill = (s, o) => s.replace(/\{(\w+)\}/g, (m, k) => o[k]);
const first = s => s.charAt(0).toUpperCase() + s.slice(1);

/** L'indirizzo scritto dentro un testo. Il dominio va in caratteri semplici: info@müller.ch diventa info@xn--mller-kva.ch, che la posta capisce. */
export function emailIn(v) {
  const m = String(v).match(/([^\s@<>"(),;:]+)@([^\s@<>"(),;:/?#%]+\.[a-z]{2,})/i);
  if (!m) return '';
  try { return `${m[1]}@${new URL(`http://${m[2]}`).hostname}`; } catch { return ''; }
}

/** Il numero per WhatsApp, quando si capisce il Paese: con il prefisso, cellulare italiano (3…) o svizzero (07…). */
export function mobileIn(v) {
  const d = String(v).replace(/[^\d+]/g, '').replace(/^00/, '+');
  return /^\+\d{8,15}$/.test(d) ? d.slice(1) : /^3\d{8,9}$/.test(d) ? '39' + d : /^07[5-9]\d{7}$/.test(d) ? '41' + d.slice(1) : '';
}

/* ---------------- come sono fatte: una colonna, il foglio colorato del servizio, il carattere del sito dove si può ---------------- */
const F = "font-family:Archivo,'Helvetica Neue',Helvetica,Arial,sans-serif;", P = `${F}margin:0 0 14px;font-size:17px;line-height:1.5`, SMALL = `${F}margin:0 0 8px;font-size:14px;line-height:1.5`;
/** Il foglio colorato: l'oggetto e il colore sono quelli del riquadro toccato nel modulo. */
const sheet = (need, small, big, more) => {
  const color = T.colors[need] || '#ffd23a', art = T.colors[need] ? `<td width="112" valign="top" style="padding:14px 0 6px 12px"><img src="${T.site}/assets/img/mail/${need}.png" width="96" height="96" alt="" style="display:block;width:96px;height:96px;border:0"></td>` : '';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${color}" style="margin:6px 0 24px;background:${color};color:#0a0a0a"><tr>${art}<td valign="middle" style="padding:20px 20px ${art ? 14 : 20}px ${art ? 12 : 22}px;color:#0a0a0a">${small ? `<p style="${F}margin:0 0 4px;font-size:15px;line-height:1.4">${esc(small)}</p>` : ''}<p style="${F}margin:0;font-size:26px;line-height:1.15;font-weight:800">${esc(big)}</p></td></tr>`
    + (more ? `<tr><td colspan="${art ? 2 : 1}" style="padding:4px 22px 22px;color:#0a0a0a"><p style="${F}margin:0;font-size:17px;line-height:1.5;white-space:pre-line">${esc(more)}</p></td></tr>` : '') + '</table>';
};
const link = (href, s, css = '') => `<a href="${esc(href)}" style="color:inherit;text-decoration:underline;text-underline-offset:3px;${css}">${esc(s)}</a>`;
const wrap = (lang, subject, preview, body) => `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><meta name="format-detection" content="telephone=no,date=no,address=no,email=no"><title>${esc(subject)}</title>`
  + `<style>@font-face{font-family:Archivo;src:url(${T.site}/assets/fonts/archivo.woff2) format("woff2");font-weight:100 900;font-stretch:62% 125%}:root{color-scheme:light dark}h1{font-stretch:112%}</style></head><body style="margin:0;padding:0">`
  + (preview ? `<div style="display:none;max-height:0;overflow:hidden">${esc(preview)} </div>` : '')
  + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" style="padding:30px 20px 44px"><!--[if mso]><table role="presentation" width="560"><tr><td><![endif]--><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px"><tr><td align="left">${body}</td></tr></table><!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>`;
const title = s => `<h1 style="${F}margin:0 0 18px;font-size:42px;line-height:1.02;font-weight:900;letter-spacing:-1px">${esc(s)}</h1>`;

/* ---------------- a Robert: chi è, cosa vuole, dove risponde ---------------- */
export function forRobert(r, copy) {
  const mail = emailIn(r.contact), mobile = mail ? '' : mobileIn(r.contact), name = r.name.replace(/["<>\\,;:@]/g, ' ').replace(/\s+/g, ' ').trim() || 'Qualcuno', need = T.it.needs[r.need];
  const subject = `${r.doubt ? 'Forse spam. ' : ''}${r.name}: ${need}`;
  const say = d => new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(d).replace(/ alle ore |, (?=\d\d:)/, ' alle ');
  const when = say(new Date(r.at)), by = r.doubt ? '' : `Hai promesso 24 ore: rispondi entro ${say(new Date(Date.parse(r.at) + 864e5))}.`;
  const from = `${T.site.replace('https://', '')}${r.page}`, notes = [r.lang === 'en' ? 'Ha scritto dal sito in inglese.' : '', copy ? 'La conferma automatica è partita.' : mail ? 'La conferma automatica non è partita.' : ''].filter(Boolean).join(' ');
  const text = [r.name.toUpperCase(), `Cosa serve: ${need}`, r.more, r.contact, mail ? 'Se premi Rispondi scrivi già a questo indirizzo.' : mobile ? `WhatsApp: https://wa.me/${mobile}` : '', by, `Dalla pagina ${from}, ${when}. ${notes}`.trim()].filter(Boolean).join('\n\n') + '\n';
  const html = wrap('it', subject, '', title(r.name) + sheet(r.need, '', first(need), r.more)
    + `<p style="${F}margin:0 0 6px;font-size:24px;line-height:1.3;font-weight:800;word-break:break-word">${mail ? link('mailto:' + mail, r.contact) : link('tel:' + r.contact.replace(/[^\d+]/g, ''), r.contact)}</p>`
    + `<p style="${P}">${mail ? 'Se premi «Rispondi» scrivi già a questo indirizzo.' : mobile ? link('https://wa.me/' + mobile, 'Scrivi su WhatsApp') : 'Ha lasciato un telefono, non un’email.'}${by && `<br>${esc(by)}`}</p>`
    + `<p style="${SMALL};margin-top:26px">Dalla pagina ${link(T.site + r.page, from)}, ${esc(when)}. ${esc(notes)}</p>`);
  return { from: `${name} dal sito <sito@${T.from}>`, to: [T.email], reply_to: mail || T.email, subject, text, html, tags: [{ name: 'tipo', value: 'richiesta' }] };
}

/* ---------------- a chi ha scritto: ci è arrivato, e risponde una persona ---------------- */
// Chiunque può scrivere nel modulo l'indirizzo di un altro: nella conferma entra solo un nome che sembra un nome, mai il testo libero.
export function forClient(r) {
  const t = T[r.lang].mail, name = /^[\p{L}\p{M}'’ .-]+$/u.test(r.name) && !/https?|www|\.\p{L}{2,}/iu.test(r.name) ? r.name : '', need = first(T[r.lang].needs[r.need]);
  const say = s => (name ? fill(s, { name }) : first(s.replace(/^\{name\}, |\s?\{name\}/, '')));
  const subject = say(t.subject), hello = say(t.text), site = T.site.replace('https://', '');
  const text = [t.title.toUpperCase(), hello, `${t.wrote} ${T[r.lang].needs[r.need]}.`, t.add, `${T.name}\n${T[r.lang].role}\n${T.site}${T[r.lang].home}\nWhatsApp ${T.phone}`, `${t.why} ${T[r.lang].privacy_l}: ${T.site}${T[r.lang].privacy}`].join('\n\n') + '\n';
  const html = wrap(r.lang, subject, t.preview, `<img src="${T.site}/assets/img/mail/occhio.gif" width="160" height="160" alt="" style="display:block;width:160px;height:160px;border:0;margin:0 0 22px -4px">` + title(t.title)
    + `<p style="${P}">${esc(hello)}</p>` + sheet(r.need, t.wrote, need) + `<p style="${P}">${esc(t.add)}</p>`
    + `<p style="${P};margin-top:28px"><b style="font-weight:800">${esc(T.name)}</b><br>${esc(T[r.lang].role)}<br>${link(T.site + T[r.lang].home, site)}<br>${link(T.wa, 'WhatsApp ' + T.phone)}</p>`
    + `<p style="${SMALL};margin-top:34px;opacity:.72">${esc(t.why)} ${link(T.site + T[r.lang].privacy, T[r.lang].privacy_l)}</p>`);
  return { from: `${T.name} <info@${T.from}>`, to: [emailIn(r.contact)], reply_to: T.email, subject, text, html, headers: { 'Auto-Submitted': 'auto-replied', 'X-Auto-Response-Suppress': 'All' }, tags: [{ name: 'tipo', value: 'conferma' }] };
}

/* ---------------- la pagina per chi naviga senza JavaScript ---------------- */
export function page(o, lang) {
  const t = T[lang], head = o.ok ? t.done.wood : t.err[o.why] ? fill(t.err[o.why], { x: o.x }) : t.err.down;
  const text = o.ok ? `${fill(t.done.thanks, { name: o.name })} ${fill(o.mail ? t.done.mail : t.done.tel, { x: o.to })}` : '';
  const down = !o.ok && (o.why === 'down' || !t.err[o.why]);
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(o.ok ? head : T.name)}</title><style>@font-face{font-family:Archivo;src:url(/assets/fonts/archivo.woff2) format("woff2");font-weight:100 900;font-stretch:62% 125%}body{margin:0;min-height:100vh;display:grid;align-content:center;gap:18px;padding:32px 6vw;box-sizing:border-box;background:#000;color:#fdfdfd;font:600 clamp(19px,2vw,26px)/1.45 Archivo,Helvetica,Arial,sans-serif}h1{margin:0;font-size:${o.ok ? 'clamp(52px,12vw,170px)' : 'clamp(28px,4.4vw,60px)'};line-height:1;font-weight:900;font-stretch:112%}p{margin:0;overflow-wrap:anywhere}a{color:inherit;text-underline-offset:4px}</style></head><body><h1>${esc(head)}</h1>`
    + (text ? `<p>${esc(text)}</p>` : '') + (down ? `<p><a href="mailto:${T.email}?subject=${encodeURIComponent(t.subject)}">${T.email}</a></p>` : '') + `<p><a href="${t.form}">${esc(T.site.replace('https://', ''))}</a></p></body></html>`;
}
