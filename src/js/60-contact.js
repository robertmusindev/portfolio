/* ---------------- contacts: a sentence to complete, and an eye that reads it ---------------- */
async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { const a = mk('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; D.body.appendChild(a); a.select(); let ok = false; try { ok = D.execCommand('copy'); } catch (e2) { ok = false; } a.remove(); return ok; } }
const contact = (() => {
  const box = $('#eye-big'); if (!box) return null;
  const form = $('#brief'), sent = $('#sent'), eye = new Eye({ base: .62 }), born = performance.now(), F = form && form.elements, S = form && JSON.parse(form.dataset.t);
  let view = null, field = null, typed = 0, warm = 0, busy = false, id = '';
  const said = i => i.matches('select') ? i.options[i.selectedIndex].text : i.value.trim(), mute = n => n.matches('.ruler') || (n.matches('.opt') && !said($('input', n)));
  const isMail = v => (v.match(/[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[a-z]{2,}/i) || [''])[0], put = (t, o) => t.replace(/\{(\w+)\}/g, (m, k) => o[k]);
  // the sentence as it reads on the page, with the words filled in; a blank left empty takes its own words away
  function sentence() {
    const go = n => n.nodeType === 3 ? n.textContent : n.matches('input,select') ? said(n) || '…' : mute(n) ? n.matches('.opt') ? '.' : '' : [...n.childNodes].map(go).join('');
    return go($('.brief-s', form)).replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim();
  }
  function build() {
    view = new View(box, 'eye', { seed: .71 }); view.eye = { x: 0, y: 0, r: 1, open: 0, pup: .4 }; box.addEventListener('click', () => eye.poke()); if (!form) return;
    const line = $('.brief-s', form), ruler = line.appendChild(mk('span', 'ruler')), ta = F.altro; ruler.setAttribute('aria-hidden', 'true'); form.noValidate = true;
    // every blank is as wide as its words; an address longer than the line gets smaller, then narrower, instead of hiding its end
    const fit = i => {
      const sel = i.matches('select'), empty = !sel && !i.value, pad = sel ? 34 : 10, room = line.clientWidth - pad - (i.closest('.nb') ? 12 : 0), low = Math.min(1, 16 / parseFloat(getComputedStyle(line).fontSize)); ruler.style.cssText = `font-weight:${empty ? 600 : 800}`; ruler.textContent = sel ? said(i) : i.value || i.placeholder;
      let w = ruler.offsetWidth, k = clamp(room / w, low, 1), st = 108; while (w * k > room && st > 66) { st -= 6; ruler.style.fontStretch = st + '%'; w = ruler.offsetWidth; } i.style.fontSize = k < 1 ? k + 'em' : ''; i.style.fontStretch = st < 108 ? st + '%' : ''; i.style.width = Math.ceil(Math.min(room, w * k)) + pad + 'px';
    };
    const grow = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
    build.fit = () => { $$('input,select', line).forEach(fit); grow(); }; build.fit();
    for (const i of $$('input,select,textarea', form)) {
      i.addEventListener('input', () => { if (i === ta) grow(); else if (line.contains(i)) fit(i); typed = 1; if (i.hasAttribute('aria-invalid')) clear(); }); i.addEventListener('focus', () => { field = i; lifeT = T; }); i.addEventListener('blur', () => { field = null; });
      if (i.enterKeyHint === 'next') i.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); (i === F.nome ? F.lavoro : F.contatto).focus(); } });
    }
    form.addEventListener('submit', send); $('.tlink', sent).addEventListener('click', fix);
    for (const m of [$('#mail'), $('.btn', form)]) if (m) { m.addEventListener('pointerenter', () => { warm = 1; }); m.addEventListener('pointerleave', () => { warm = 0; }); }
  }
  const clear = () => { $$('[aria-invalid]', form).forEach(i => { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }); $('.brief-e', form).textContent = ''; };
  // what is missing is said in words, and the eye looks at the blank
  function fault(why, x) {
    const i = why === 'name' ? F.nome : /^(to|wrong|domain)$/.test(why) ? F.contatto : null, p = $('.brief-e', form); clear(); p.textContent = put(S.err[why] || S.err.down, { x });
    if (!S.err[why] || why === 'down') { const a = p.appendChild(mk('a', 'ilink')); a.before(' '); a.textContent = S.err.down_a; a.after('.'); a.href = `mailto:${form.dataset.mail}?subject=${encodeURIComponent(form.dataset.subject + ': ' + said(F.serve))}&body=${encodeURIComponent([sentence(), F.altro.value.trim()].filter(Boolean).join('\n\n') + '\n\n')}`; }
    if (i) { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'brief-e'); i.focus(); } eye.wake = .6;
  }
  const missing = () => { const to = said(F.contatto); return !said(F.nome) ? 'name' : !to ? 'to' : !isMail(to) && (to.includes('@') || to.replace(/\D/g, '').length < 7) ? 'wrong' : ''; };
  async function post() {
    const o = { id, ms: Math.round(performance.now() - born) }; for (const i of F) if (i.name) o[i.name] = i.value.trim();
    if ('prova' in form.dataset) { await sleep(1100); return { ok: true, copy: !!isMail(o.contatto) }; }  // the copy of the site that is only to be looked at sends nothing
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
    try { const r = await fetch(form.action, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o), signal: stop.signal }); return await r.json(); } catch (e) { return { ok: false, why: navigator.onLine === false ? 'offline' : 'down' }; } finally { clearTimeout(t); }
  }
  // the message goes into the pupil one word after the other; if it cannot leave, the eye gives it back
  function fly() {
    const sec = form.closest('section'), o = sec.getBoundingClientRect(), b = box.getBoundingClientRect(), W = [], ta = F.altro;
    const add = (t, r, like, pad = 0) => { if (!r.width || W.length > 119) return; const c = getComputedStyle(like); W.push({ t, x: r.left - o.left + pad, y: r.top - o.top, css: `line-height:${r.height}px;font-size:${c.fontSize};font-weight:${c.fontWeight};font-stretch:${c.fontStretch}` }); };
    const go = n => { if (n.nodeType === 3) { const g = D.createRange(); for (const m of n.textContent.matchAll(/\S+/g)) { g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); add(m[0], g.getBoundingClientRect(), n.parentElement); } } else if (n.matches('input,select')) { if (said(n)) add(said(n), n.getBoundingClientRect(), n, 4); } else if (!mute(n)) n.childNodes.forEach(go); };
    go($('.brief-s', form)); if (ta.value.trim()) { const m = ta.parentElement.appendChild(mk('div', 'mirror')); m.textContent = ta.value; go(m); m.remove(); }
    const flock = sec.appendChild(mk('div', 'flock')), cx = b.left + b.width / 2 - o.left, cy = b.top + b.height / 2 - o.top, gap = Math.min(26, 900 / W.length); flock.setAttribute('aria-hidden', 'true');
    for (const w of W) { w.el = flock.appendChild(mk('span')); w.el.textContent = w.t; w.el.style.cssText = `left:${w.x}px;top:${w.y}px;${w.css}`; } for (const w of W) { w.dx = cx - w.x - w.el.offsetWidth / 2; w.dy = cy - w.y - w.el.offsetHeight / 2; }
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
    if (VW > 900) main.style.minHeight = h + 'px'; form.hidden = true; sent.hidden = false; main.classList.add('done'); if (w) { w.on = RM; w.g = RM ? 1 : 0; w.layout(); w.on = true; }
    if (!RM && VW <= 900) main.animate([{ height: h + 'px' }, { height: main.offsetHeight + 'px' }], { duration: 600, easing: 'cubic-bezier(.3,0,.1,1)' }); sent.focus({ preventScroll: true });
  }
  function fix() { sent.hidden = true; form.hidden = false; form.parentElement.classList.remove('done'); form.parentElement.style.minHeight = ''; id = ''; build.fit(); F.contatto.focus(); }
  function update(dt) {
    if (!view || !view.vis) return; const r = box.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    typed = Math.max(0, typed - dt * 1.6); eye.dil = busy ? 1.2 : Math.max(warm, typed); if (busy) lifeT = T;
    if (busy) eye.look = [0, 0]; else if (field) { const q = field.getBoundingClientRect(); lifeT = T; eye.look = [clamp((q.left + Math.min(q.width, 40 + (field.value || '').length * 14) - cx) / (VW * .45), -1, 1), clamp(-(q.top + q.height / 2 - cy) / (VH * .55), -1, 1)]; } else eye.look = null;
    eye.step(dt, cx, cy); Object.assign(view.eye, { x: r.width / 2, y: r.height / 2, r: Math.min(r.width, r.height) / 2 - 2, open: eye.open, pup: eye.pup }); view.mx = eye.gx; view.my = eye.gy;
    if (!E) { const x = view.ctx, k = 1 / view.px; x.clearRect(0, 0, view.w, view.h); eye2d(x, view.eye.x * k, view.eye.y * k, view.eye.r * k, eye.open, eye.gx, eye.gy, '#fdfdfd', '#000'); }
  }
  return { build, update, refit() { if (!build.fit) return; build.fit(); form.parentElement.style.minHeight = ''; } };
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
