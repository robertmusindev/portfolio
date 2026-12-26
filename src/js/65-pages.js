/* ---------------- inner pages: glued prints, coloured bands, posters, the lost eye ---------------- */
// a print cut out by hand under a real picture: white torn border and dithered shadow
const pio = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { pio.unobserve(e.target); e.target.classList.add('in'); } }, { rootMargin: '0px 0px -14% 0px' });
const prints = $$('.print').map(el => {
  const c = $('canvas', el), im = $('img', el) || $('.who-a', el), o = { el, w: 0 }; el.style.setProperty('--a', (el.dataset.ang || 0) + 'deg'); if (RM) el.classList.add('in'); else pio.observe(el);
  o.fit = () => {
    const W = el.clientWidth, H = im.clientHeight || Math.round(W * im.getAttribute('height') / im.getAttribute('width')); if (!W || (o.w === W && o.h === H)) return; o.w = W; o.h = H; const m = clamp(W * .016, 8, 20), sx = W * .012, sy = W * .016, pad = m * 2 + 4, d = Math.min(1.5, DPR()), x = c.getContext('2d'), sd = +el.dataset.seed || 1, step = Math.max(4, W / 150);
    c.width = (W + 2 * pad + sx) * d; c.height = (H + 2 * pad + sy) * d; Object.assign(c.style, { left: -pad + 'px', top: -pad + 'px', width: W + 2 * pad + sx + 'px', height: H + 2 * pad + sy + 'px' }); x.scale(d, d);
    const path = () => tornPath(x, pad - m, pad - m, W + 2 * m, H + 2 * m, sd, m * .55, step); x.save(); x.translate(sx, sy); path(); x.restore(); x.fillStyle = bayPat(x, '#000', 9, P); x.fill(); path(); x.fillStyle = '#fdfdfb'; x.fill();
  }; return o;
});
const bands = $$('.w-band,.q-hero,.who-a').map(el => {
  const c = $('.w-dots', el), o = { w: 0, h: 0 }; o.fit = () => { const W = el.clientWidth, H = el.clientHeight; if (!W || (o.w === W && Math.abs(o.h - H) < 4)) return; o.w = W; o.h = H; const d = Math.min(1.5, DPR()), x = c.getContext('2d'); c.width = W * d; c.height = H * d; x.scale(d, d); const n = Math.max(1, Math.round(H / Math.max(500, W * .62))); const low = el.matches('.q-band,.sc-band');
    const one = el.dataset.cloud && !el.classList.contains('w-band') && el.dataset.cloud.split(',').map(Number); if (one) { const k = Math.min(1, W / H), q = Math.min(1, H / W), fall = !el.classList.contains('q-hero') ? 1.3 : W > 900 ? 1.75 : 2.5; halftone(x, W, H, el.dataset.ink2, (u, v) => 1.02 - fall * Math.hypot((u - one[0]) * k, (v - one[1]) * q), Math.max(8, W / 100)); return; }
    halftone(x, W, H, el.dataset.ink2, (u, v) => { let a = 0; for (let i = 0; i <= n; i++) a = Math.max(a, 1.04 - 1.9 * Math.hypot((u - (i & 1 ? -.04 : 1.04)) * .9, (v - i / n) * H / W * .9)); return low ? a * clamp((1 - v) * H / 260 - .12, 0, 1) : a; }, Math.max(9, W / 100)); }; return o;
});
// the facts of a work: every tile is printed when it comes into view. The ink arrives in dots, closes, and then nothing moves any more
const inked = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { inked.unobserve(e.target); e.target.classList.add('in'); } }, { rootMargin: '0px 0px -5% 0px' });
$$('.w-ft dl>div').forEach((e, i) => { const end = () => e.classList.add('ok'); if (RM) { end(); return; } e.style.setProperty('--n', VW > 900 ? i : i % 2); e.addEventListener('transitionend', v => { if (v.target === e) end(); }); inked.observe(e); });
$$('.rel-art').forEach(b => new Card(b));
$$('.w-poster').forEach(b => new Card(b, { get top() { return VW > 900 ? undefined : 72; } }));
// the next project: only its name on its paper, and the ink gathers under the pointer
$$('.w-next a').forEach(a => {
  const c = $('.poster', a), p = posterOf(a.closest('[data-poster]')), x = c.getContext('2d'); let W = 0, H = 0, cx = p.cloud[0], cy = p.cloud[1], tx = cx, ty = cy, vis = false, dirty = true, fr = 0; a.style.setProperty('--pa', p.paper);
  new IntersectionObserver(es => { vis = es[es.length - 1].isIntersecting; }, { rootMargin: '200px 0px' }).observe(a);
  a.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || RM) return; const r = a.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height; }); a.addEventListener('pointerleave', () => { tx = p.cloud[0]; ty = p.cloud[1]; });
  pageT.push(dt => {
    if (!vis) return; if (W !== a.clientWidth || H !== a.clientHeight) { W = a.clientWidth; H = a.clientHeight; const d = Math.min(1.5, DPR()); c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); dirty = true; }
    if (Math.abs(tx - cx) + Math.abs(ty - cy) > .004) { cx = damp(cx, tx, 4, dt); cy = damp(cy, ty, 4, dt); dirty = true; } if (!dirty || (fr = !fr)) return; dirty = false; drawPoster(x, W, H, Object.assign({}, p, { cloud: [cx, cy] }), [], { bare: true });
  });
});
// what a client says is printed one word at a time, at the pace of who reads
const says = RM ? [] : $$('.say p').map(p => { const W = p.textContent.trim().split(/\s+/), s = W.map(w => { const e = mk('span'); e.textContent = w; return e; }); p.textContent = ''; s.forEach((e, i) => { if (i) p.append(' '); p.append(e); }); return { p, s, n: 0 }; });
if (says.length) pageT.push(() => { for (const q of says) { if (q.n === q.s.length) continue; const r = q.p.getBoundingClientRect(); if (r.top > VH || r.bottom < 0) continue; const n = Math.round(clamp((VH * .9 - r.top) / (VH * .3 + r.height * .7), 0, 1) * q.s.length); for (; q.n < n; q.n++) q.s[q.n].classList.add('on'); } });
// objects made of ink start as a drop and take their shape
const forming = v => { pageT.push(dt => { if (!v.vis || v.u.melt <= 0) return; v.t0 = (v.t0 || 0) + dt; if (v.t0 > .35) v.u.melt = Math.max(0, v.u.melt - dt / 1.25); }); };
/* 404: the zero is an eye, and it is looking for the page too */
const lost = (() => {
  const wm = $('#nf-word'); if (!wm) return null; const box = $('.nf-eye', wm), eye = new Eye({ base: .72, shut: !RM }), at = { x: 0, y: 0, r: 40 }; let view = null, wood = null;
  const place = () => Object.assign(box.style, { left: at.x - at.r - 2 + 'px', top: at.y - at.r - 2 + 'px', width: at.r * 2 + 4 + 'px', height: at.r * 2 + 4 + 'px' });
  return {
    build() { wood = new Wood(wm, { eye: (x, y, r) => { at.x = x; at.y = y; at.r = r; }, maxH: () => VH * .56, always: true }); place(); view = new View(box, 'eye', { seed: .9 }); view.eye = { x: 0, y: 0, r: 1, open: 0, pup: .4 }; box.addEventListener('click', () => eye.poke()); setTimeout(() => { eye.shut = false; eye.born = T; }, 700); },
    layout() { if (wood) { wood.layout(); place(); view.fit(); } },
    update(dt) { if (!view) return; const r = box.getBoundingClientRect(); place(); eye.step(dt, r.left + r.width / 2, r.top + r.height / 2); Object.assign(view.eye, { x: r.width / 2, y: r.height / 2, r: at.r, open: eye.open, pup: eye.pup }); view.mx = eye.gx; view.my = eye.gy; if (!E) { const x = view.ctx, q = 1 / view.px; x.clearRect(0, 0, view.w, view.h); eye2d(x, view.eye.x * q, view.eye.y * q, at.r * q, eye.open, eye.gx, eye.gy, '#fdfdfd', '#000'); } }
  };
})();
// on a phone the coloured sheets are a row to swipe: with a keyboard it must be reachable too
const rowsX = $$('.for-l'), reach = () => rowsX.forEach(u => { if (u.scrollWidth > u.clientWidth + 2) u.tabIndex = 0; else u.removeAttribute('tabindex'); });
const pages = { build() { reach(); prints.forEach(p => p.fit()); idle(() => bands.forEach(b => b.fit())); if (lost) lost.build(); }, update(dt) { for (const f of pageT) f(dt); if (lost) lost.update(dt); }, layout() { reach(); prints.forEach(p => p.fit()); bands.forEach(b => b.fit()); if (lost) lost.layout(); } };
