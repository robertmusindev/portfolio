/* ---------------- contacts: a sentence to complete, and an eye that reads it ---------------- */
async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { const a = mk('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; D.body.appendChild(a); a.select(); let ok = false; try { ok = D.execCommand('copy'); } catch (e2) { ok = false; } a.remove(); return ok; } }
const contact = (() => {
  const box = $('#eye-big'); if (!box) return null; const form = $('#brief'), eye = new Eye({ base: .62 }); let view = null, field = null, typed = 0, warm = 0;
  function sentence() {  // the sentence as it reads on the page, with the words filled in
    let s = ''; for (const n of $('.brief-s', form).childNodes) { if (n.nodeType === 3) s += n.textContent; else if (n.matches('input')) s += n.value.trim() || '…'; else if (n.matches('select')) s += n.options[n.selectedIndex].text; else if (!n.matches('.ruler')) s += n.textContent; }
    return s.replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim();
  }
  function build() {
    view = new View(box, 'eye', { seed: .71 }); view.eye = { x: 0, y: 0, r: 1, open: 0, pup: .4 }; box.addEventListener('click', () => eye.poke()); if (!form) return;
    const mail = form.dataset.mail, ruler = $('.brief-s', form).appendChild(mk('span', 'ruler')); ruler.setAttribute('aria-hidden', 'true');
    const fit = i => { const sel = i.matches('select'), empty = !sel && !i.value; ruler.style.fontWeight = empty ? 600 : 800; ruler.textContent = sel ? i.options[i.selectedIndex].text : i.value || i.placeholder; i.style.width = Math.ceil(ruler.offsetWidth) + (sel ? 34 : 10) + 'px'; };
    for (const i of $$('input,select', form)) { fit(i); i.addEventListener('input', () => { fit(i); typed = 1; }); i.addEventListener('focus', () => { field = i; lifeT = T; }); i.addEventListener('blur', () => { field = null; }); }
    build.fit = () => $$('input,select', form).forEach(fit);
    form.addEventListener('submit', e => { e.preventDefault(); const s = sentence(), sub = form.dataset.subject + ': ' + $('select', form).options[$('select', form).selectedIndex].text; eye.wake = 1; location.href = `mailto:${mail}?subject=${encodeURIComponent(sub)}&body=${encodeURIComponent(s + '\n\n')}`; });
    const cp = $('#copy-msg'); if (cp) { const l = cp.textContent; cp.addEventListener('click', async () => { const ok = await copyText(sentence() + '\n\n' + mail); cp.textContent = ok ? cp.dataset.done : cp.dataset.fail; eye.doBlink(2); setTimeout(() => { cp.textContent = l; }, 2600); }); }
    const m = $('#mail'); if (m) { m.addEventListener('pointerenter', () => { warm = 1; }); m.addEventListener('pointerleave', () => { warm = 0; }); }
  }
  function update(dt) {
    if (!view || !view.vis) return; const r = box.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    typed = Math.max(0, typed - dt * 1.6); eye.dil = Math.max(warm, typed);
    if (field) { const q = field.getBoundingClientRect(); lifeT = T; eye.look = [clamp((q.left + Math.min(q.width, 40 + (field.value || '').length * 14) - cx) / (VW * .45), -1, 1), clamp(-(q.top + q.height / 2 - cy) / (VH * .55), -1, 1)]; } else eye.look = null;
    eye.step(dt, cx, cy); Object.assign(view.eye, { x: r.width / 2, y: r.height / 2, r: Math.min(r.width, r.height) / 2 - 2, open: eye.open, pup: eye.pup }); view.mx = eye.gx; view.my = eye.gy;
    if (!E) { const x = view.ctx, k = 1 / view.px; x.clearRect(0, 0, view.w, view.h); eye2d(x, view.eye.x * k, view.eye.y * k, view.eye.r * k, eye.open, eye.gx, eye.gy, '#fdfdfd', '#000'); }
  }
  return { build, update, refit() { if (build.fit) build.fit(); } };
})();

/* ---------------- the flyer: tear off a strip and the address is yours ---------------- */
$$('.strip').forEach(b => b.addEventListener('click', async () => { const f = b.closest('.flyer').parentElement, ok = await copyText(b.dataset.copy); b.classList.add('off'); b.setAttribute('aria-disabled', 'true'); const o = $('.flyer-ok', f); if (o) o.textContent = ok ? o.dataset.done : o.dataset.fail; }));

/* ---------------- the end of the page: the name again, and the eye closes ---------------- */
const foot = (() => {
  const wm = $('.foot-wm'); if (!wm) return null; const box = $('.foot-eye', wm), eye = new Eye({ base: .6 }), at = { x: 0, y: 0, r: 40 }; let view = null, wood = null;
  function build() {
    wood = new Wood(wm, { px: VW < 700 ? 2 : 3, dur: 1.4, eye: (x, y, r) => { at.x = x; at.y = y; at.r = r; } }); place(); view = new View(box, 'eye', { seed: .12 }); view.eye = { x: 0, y: 0, r: 1, open: 0, pup: .4 }; box.style.pointerEvents = 'auto';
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
