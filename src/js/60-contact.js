/* ---------------- contacts: a few questions, and an eye that reads the answers ---------------- */
async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { const a = mk('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; D.body.appendChild(a); a.select(); let ok = false; try { ok = D.execCommand('copy'); } catch (e2) { ok = false; } a.remove(); return ok; } }
const contact = (() => {
  const box = $('#eye-big'); if (!box) return null;
  const form = $('#brief'), sent = $('#sent'), eye = new Eye({ base: .62 }), born = performance.now(), F = form && form.elements, S = form && JSON.parse(form.dataset.t);
  let view = null, field = null, typed = 0, warm = 0, busy = false, id = '', goal = [255, 255, 255], tone = goal;
  const said = i => i.value.trim(), put = (t, o) => t.replace(/\{(\w+)\}/g, (m, k) => o[k]), isMail = v => (v.match(/[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[a-z]{2,}/i) || [''])[0], picked = () => $('.pick input:checked', form), grow = () => { const t = F.altro; t.style.height = 'auto'; t.style.height = t.offsetHeight - t.clientHeight + t.scrollHeight + 'px'; };
  // the eye takes the colour of what was chosen
  const tint = () => { const p = picked(), c = p && p.parentElement.style.getPropertyValue('--pa').trim(); goal = c ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : [255, 255, 255]; };
  const colour = dt => { if (tone === goal) return; tone = RM || tone.every((v, i) => Math.abs(v - goal[i]) < 2) ? goal : tone.map((v, i) => damp(v, goal[i], 8, dt)); view.tint = tone.every(v => v > 254) ? '' : `rgb(${tone.map(Math.round)})`; view.dirty = true; };
  function build() {
    view = new View(box, 'eye', { seed: .71 }); view.eye = { x: 0, y: 0, r: 1, open: 0, pup: .4 }; box.addEventListener('click', () => eye.poke()); if (!form) return;
    form.noValidate = true; tint(); grow(); colour(9);
    for (const i of $$('input,textarea', form)) {
      i.addEventListener('input', () => { if (i === F.altro) grow(); if (i.type === 'radio') { tint(); eye.wake = .35; } else typed = 1; if (i.hasAttribute('aria-invalid')) clear(); }); i.addEventListener('focus', () => { field = i.closest('label') || i; lifeT = T; }); i.addEventListener('blur', () => { field = null; });
      if (i.enterKeyHint === 'next') i.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); F.contatto.focus(); } });
    }
    form.addEventListener('submit', send); $('.tlink', sent).addEventListener('click', fix);
    // WhatsApp opens with the message already started: it says what was chosen in the form
    const wa = $('#wa'); wa.addEventListener('click', () => { const p = picked(); wa.href = wa.href.split('?')[0] + '?text=' + encodeURIComponent(p ? put(S.wa.need, { need: S.need[p.value] }) : S.wa.hi); });
    for (const m of [wa, $('#mail'), $('.btn', form)]) if (m) { m.addEventListener('pointerenter', () => { warm = 1; }); m.addEventListener('pointerleave', () => { warm = 0; }); }
  }
  const clear = () => { $$('[aria-invalid]', form).forEach(i => { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }); $('.brief-e', form).textContent = ''; };
  // what is missing is said in words, and the eye looks at the empty box
  function fault(why, x) {
    const i = why === 'name' ? F.nome : /^(to|wrong|domain)$/.test(why) ? F.contatto : null, p = $('.brief-e', form); clear(); p.textContent = put(S.err[why] || S.err.down, { x });
    if (!S.err[why] || why === 'down') { const a = p.appendChild(mk('a', 'ilink')), need = S.need[(picked() || { value: 'advice' }).value]; a.before(' '); a.textContent = S.err.down_a; a.after('.'); a.href = `mailto:${form.dataset.mail}?subject=${encodeURIComponent(form.dataset.subject + ': ' + need)}&body=${encodeURIComponent([put(S.err.body, { name: said(F.nome), need }), said(F.altro), said(F.contatto)].filter(Boolean).join('\n\n') + '\n')}`; }
    if (i) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'brief-e'); i.focus(); } eye.wake = .6;
  }
  const missing = () => { const to = said(F.contatto); return !said(F.nome) ? 'name' : !to ? 'to' : !isMail(to) && (to.includes('@') || to.replace(/\D/g, '').length < 7) ? 'wrong' : ''; };
  async function post() {
    const o = { id, ms: Math.round(performance.now() - born) }; for (const i of F) if (i.name && (i.type !== 'radio' || i.checked)) o[i.name] = said(i);
    if ('prova' in form.dataset) { await sleep(1100); return { ok: true, copy: !!isMail(o.contatto) }; }  // the copy of the site that is only to be looked at sends nothing
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
    try { const r = await fetch(form.action, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o), signal: stop.signal }); return await r.json(); } catch (e) { return { ok: false, why: navigator.onLine === false ? 'offline' : 'down' }; } finally { clearTimeout(t); }
  }
  // questions, answers and the chosen square go into the pupil one after the other; if they cannot leave, the eye gives them back
  function fly() {
    const sec = form.closest('section'), o = sec.getBoundingClientRect(), b = box.getBoundingClientRect(), W = [];
    const add = (what, r, like, x = 0, y = 0) => { if (!r.width || W.length > 119) return; const c = getComputedStyle(like); W.push({ what, x: r.left - o.left + x, y: r.top - o.top + y, css: what.nodeType ? `width:${r.width}px;height:${r.height}px` : `line-height:${r.height - 2 * y}px;font-size:${c.fontSize};font-weight:${c.fontWeight};font-stretch:${c.fontStretch};color:${c.color}` }); };
    const words = (n, like) => { const g = D.createRange(); for (const m of n.textContent.matchAll(/\S+/g)) { g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); add(m[0], g.getBoundingClientRect(), like); } };
    const go = n => {
      if (n.nodeType === 3) { words(n, n.parentElement); return; } if (n.nodeType !== 1 || n.matches('.trap,.contact-actions,[type=hidden]')) return;
      if (n.matches('.pick')) { if ($(':checked', n)) { const k = n.cloneNode(true); $('input', k).remove(); add(k, n.getBoundingClientRect(), n); } }
      else if (n.matches('input')) { if (said(n)) add(said(n), n.getBoundingClientRect(), n, 18); }
      else if (n.matches('textarea')) { if (said(n)) { const m = n.parentElement.appendChild(mk('div', 'mirror')); m.style.cssText = `left:${n.offsetLeft}px;top:${n.offsetTop}px;width:${n.offsetWidth}px`; m.textContent = n.value; words(m.firstChild, n); m.remove(); } }
      else n.childNodes.forEach(go);
    }; go(form);
    const flock = sec.appendChild(mk('div', 'flock')), cx = b.left + b.width / 2 - o.left, cy = b.top + b.height / 2 - o.top, gap = Math.min(26, 900 / W.length); flock.setAttribute('aria-hidden', 'true');
    for (const w of W) { if (w.what.nodeType) w.el = flock.appendChild(w.what); else { w.el = flock.appendChild(mk('span')); w.el.textContent = w.what; } w.el.style.cssText += `;left:${w.x}px;top:${w.y}px;${w.css}`; } for (const w of W) { w.dx = cx - w.x - w.el.offsetWidth / 2; w.dy = cy - w.y - w.el.offsetHeight / 2; }
    const A = W.map((w, i) => w.el.animate([{ transform: 'none' }, { transform: `translate(${w.dx}px,${w.dy}px) rotate(${(Math.random() - .5) * 60}deg) scale(.03)` }], { duration: 660, delay: i * gap, easing: 'cubic-bezier(.6,0,.9,.5)', fill: 'both' })), end = () => Promise.race([Promise.all(A.map(a => a.finished.catch(() => {}))), sleep(2600)]);
    return { done: end(), back() { A.forEach(a => { a.playbackRate = 2.6; a.reverse(); }); return end(); }, end() { flock.remove(); } };
  }
  async function send(e) {
    e.preventDefault(); if (busy) return; const bad = missing(); if (bad) { fault(bad); return; }
    const go = $('.btn', form), text = go.textContent, a = D.activeElement; clear(); busy = true; id = id || (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)); if (a && form.contains(a) && a !== go) a.blur();
    form.setAttribute('aria-busy', 'true'); go.textContent = S.sending; const r = box.getBoundingClientRect(), top = nav ? nav.offsetHeight : 0; if (VW <= 900 || r.top < top || r.bottom > VH) goTo(topOf(box) - (VW <= 900 ? top + 14 : Math.max(top, (VH + top - r.height) / 2)), { duration: 1.1 });
    const out = RM ? null : fly(); if (out) form.classList.add('gone'); const res = await post(); if (out) await (res.ok ? out.done : out.back()); if (res.ok && !RM) { eye.want = 0; await sleep(260); }
    if (out) out.end(); form.classList.remove('gone'); form.removeAttribute('aria-busy'); go.textContent = text; busy = false; eye.want = null; eye.wake = .8; if (res.ok) show(res); else fault(res.why, res.x);
  }
  function show(res) {
    const main = form.parentElement, h = main.offsetHeight, w = $('.wood', sent).__wood, to = said(F.contatto), mail = isMail(to); const p = $('.sent-t', sent); p.textContent = ''; (put(S.done.thanks, { name: said(F.nome) }) + ' ' + put(mail ? S.done.mail : S.done.tel, { x: mail || to })).split('@').forEach((t, i) => { if (i) p.append('@', mk('wbr')); p.append(t); }); $('.sent-c', sent).hidden = !res.copy;
    sent.style.marginTop = ''; if (VW > 900) main.style.minHeight = h + 'px'; form.hidden = true; sent.hidden = false; main.classList.add('done'); if (w) { w.on = RM; w.g = RM ? 1 : 0; w.layout(); w.on = true; }
    if (VW > 900) { const b = box.getBoundingClientRect(); sent.style.marginTop = Math.max(0, b.top + b.height / 2 - main.getBoundingClientRect().top - sent.offsetHeight / 2) + 'px'; }  // the answer stands beside the eye, wherever the eye is
    if (!RM && VW <= 900) main.animate([{ height: h + 'px' }, { height: main.offsetHeight + 'px' }], { duration: 600, easing: 'cubic-bezier(.3,0,.1,1)' }); sent.focus({ preventScroll: true });
  }
  function fix() { sent.hidden = true; form.hidden = false; form.parentElement.classList.remove('done'); form.parentElement.style.minHeight = ''; id = ''; grow(); F.contatto.focus(); }
  function update(dt) {
    if (!view || !view.vis) return; const r = box.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; colour(dt);
    typed = Math.max(0, typed - dt * 1.6); eye.dil = busy ? 1.2 : Math.max(warm, typed); if (busy) lifeT = T;
    if (busy) eye.look = [0, 0]; else if (field) { const q = field.getBoundingClientRect(), i = $('input,textarea', field), n = i && i.type !== 'radio' ? 40 + i.value.length * 10 : q.width / 2; lifeT = T; eye.look = [clamp((q.left + Math.min(q.width, n) - cx) / (VW * .45), -1, 1), clamp(-(q.top + q.height / 2 - cy) / (VH * .55), -1, 1)]; } else eye.look = null;
    eye.step(dt, cx, cy); Object.assign(view.eye, { x: r.width / 2, y: r.height / 2, r: Math.min(r.width, r.height) / 2 - 2, open: eye.open, pup: eye.pup }); view.mx = eye.gx; view.my = eye.gy;
    if (!E) { const x = view.ctx, k = 1 / view.px; x.clearRect(0, 0, view.w, view.h); eye2d(x, view.eye.x * k, view.eye.y * k, view.eye.r * k, eye.open, eye.gx, eye.gy, view.tint || '#fdfdfd', '#000'); }
  }
  return { build, update, refit() { if (!form) return; grow(); form.parentElement.style.minHeight = sent.style.marginTop = ''; } };
})();

/* ---------------- the flyer: tear off a strip and the address is yours ---------------- */
$$('.strip').forEach(b => b.addEventListener('click', async () => { const f = b.closest('.flyer').parentElement, ok = await copyText(b.dataset.copy); b.classList.add('off'); b.setAttribute('aria-disabled', 'true'); const o = $('.flyer-ok', f); if (o) o.textContent = ok ? o.dataset.done : o.dataset.fail; }));

/* ---------------- the end of the page: the name again, and the eye closes ---------------- */
const foot = (() => {
  const wm = $('.foot-wm'); if (!wm) return null; const box = $('.foot-eye', wm), eye = new Eye({ base: .6 }), at = { x: 0, y: 0, r: 40 }; let view = null, wood = null;
  function build() {
    wood = new Wood(wm, { px: P, dur: 1.4, eye: (x, y, r) => { at.x = x; at.y = y; at.r = r; } }); place(); view = new View(box, 'eye', { seed: .12 }); view.eye = { x: 0, y: 0, r: 1, open: 0, pup: .4 }; box.style.pointerEvents = 'auto';
    box.addEventListener('click', () => { eye.wake = 1; goTo(0, { duration: 1.8 }); });
  }
  function place() { const r = at.r + 2; Object.assign(box.style, { inset: 'auto', left: at.x - r + 'px', top: at.y - r + 'px', width: r * 2 + 'px', height: r * 2 + 'px' }); }
  function layout() { if (wood) { wood.layout(); place(); if (view) view.fit(); } }
  function update(dt) {
    if (!view || !view.vis) return; const left = RT.scrollHeight - VH - scrollY, k = 1 - clamp((left - 8) / 300, 0, 1); eye.want = RM ? null : lerp(eye.o.base, 0, ss(.1, 1, k)); if (k > .985 && !RM && eye.wake <= 0) eye.lid = damp(eye.lid, 0, 8, dt);
    const r = box.getBoundingClientRect(); place(); eye.step(dt, r.left + r.width / 2, r.top + r.height / 2); Object.assign(view.eye, { x: r.width / 2, y: r.height / 2, r: at.r, open: eye.open, pup: eye.pup }); view.mx = eye.gx; view.my = eye.gy - .5 * k;
    if (!E) { const x = view.ctx, q = 1 / view.px; x.clearRect(0, 0, view.w, view.h); eye2d(x, view.eye.x * q, view.eye.y * q, at.r * q, eye.open, eye.gx, eye.gy, '#fdfdfd', '#000'); }
  }
  return { build, layout, update };
})();
