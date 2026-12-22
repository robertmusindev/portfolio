/* ---------------- logo: the same name and the same eye, small ---------------- */
const nav = $('#nav');
const logo = (() => {
  const el = $('#logo'); if (!el) return null; const c = $('canvas', el) || el.appendChild(mk('canvas')), x = c.getContext('2d'), eye = new Eye({ base: .75 }); c.setAttribute('aria-hidden', 'true'); let W = 0, H = 0, d = 1, sig = '', hov = 0;
  el.addEventListener('pointerenter', () => { hov = 1; eye.wake = .6; }); el.addEventListener('pointerleave', () => { hov = 0; });
  function draw(dt) {
    if (W !== el.clientWidth) { W = el.clientWidth; H = el.clientHeight; d = Math.max(2, DPR()); c.width = W * d; c.height = H * d; sig = ''; } if (!W || el.offsetParent === null && getComputedStyle(el).position !== 'fixed') return; const r = el.getBoundingClientRect(); eye.step(dt, r.left + W * .28, r.top + 12);
    const g = [eye.open.toFixed(2), eye.gx.toFixed(2), eye.gy.toFixed(2)].join(); if (g === sig) return; sig = g; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); const M = 8, w = W - 2 * M, L = [['R', '@o', 'B', 'E', 'R', 'T'], [...'MUSIN']], hs = L.map(l => woodH(l, w, .07, .5)), k = Math.min(1, (H - 11) / (hs[0] + hs[1] + 3)); let y = (H - (hs[0] + hs[1]) * k - 3) / 2;
    L.forEach((l, i) => { const h = hs[i] * k; x.fillStyle = '#fdfdfd'; x.beginPath(); let e = null; for (const it of woodLine(l, w, h, h * .07)) { if (it.c === '@o') e = it; else woodPath(x, it.c, M + it.x, y + h, it.w, h, it.t); } x.fill(); if (e) eye2d(x, M + e.x + e.w / 2, y + h / 2, e.w / 2, eye.open, eye.gx, eye.gy, '#fdfdfd', '#000'); y += h + 3; });
  }
  return { draw, eye };
})();
/* the icon in the tab closes its eye when nobody is watching */
{
  const link = $('link[rel="icon"][type="image/svg+xml"]'), awake = link && link.href; if (link && !RM) D.addEventListener('visibilitychange', () => { if (!D.hidden) { link.href = awake; return; } const c = mk('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64); eye2d(x, 32, 32, 28, 0, 0, 0, '#fdfdfd', '#000'); link.href = c.toDataURL(); });
}

/* ---------------- the choice of the screen ---------------- */
$$('.retini').forEach(g => {
  const bs = $$('[data-retino]', g);
  bs.forEach((b, n) => {
    const i = +b.dataset.retino, c = b.appendChild(mk('canvas', 'pix')), S = 15; c.width = c.height = S; const x = c.getContext('2d'), id = x.createImageData(S, S); c.setAttribute('aria-hidden', 'true');
    for (let y = 0; y < S; y++) for (let q = 0; q < S; q++) { let v = clamp((q + (S - y)) / (S * 1.7) - .06, 0, 1), t; const X = q + .5, Y = y + .5; if (i === 0) t = (BAY[(y & 3) * 4 + (q & 3)] + .5) / 16; else if (i === 1) { const a = (X + Y) / Math.SQRT2 / 5.4 * 6.283, e = (X - Y) / Math.SQRT2 / 5.4 * 6.283; t = .5 + .25 * (Math.cos(a) + Math.cos(e)); } else if (i === 2) t = Math.abs(((Y + 1.2 * Math.sin(X * .4)) / 5 % 1 + 1) % 1 - .5) * 2; else if (i === 3) { const f = .06711056 * q * 3 + .00583715 * y * 7; t = (52.9829189 * (f - Math.floor(f))) % 1; } else { const a = [[2, 2], [8, 2], [2, 9], [8, 9]].findIndex(([a0, b0]) => q >= a0 && q < a0 + 5 && y >= b0 && y < b0 + 7); if (a < 0) { t = 2; } else { const [a0, b0] = [[2, 2], [8, 2], [2, 9], [8, 9]][a], G = ASCII[[8, 9, 4, 7][a]]; t = G[y - b0] >> (4 - (q - a0)) & 1 ? -1 : 2; } } const on = v > t ? 253 : 0, k = (y * S + q) * 4; id.data[k] = id.data[k + 1] = id.data[k + 2] = on; id.data[k + 3] = 255; }
    x.putImageData(id, 0, 0); const set = () => { const r = b.getBoundingClientRect(); setRetino(i, r.left + r.width / 2, r.top + r.height / 2); bs.forEach(o => { o.tabIndex = o === b ? 0 : -1; }); };
    b.setAttribute('aria-checked', String(i === screen_.b)); b.tabIndex = i === screen_.b ? 0 : -1; b.addEventListener('click', set);
    b.addEventListener('keydown', e => { const m = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!m) return; e.preventDefault(); const o = bs[(n + m + bs.length) % bs.length]; o.focus(); o.click(); });
  });
});

/* ---------------- cursor ---------------- */
const ci = $('#cur-i'), cb = $('#cur-b'); let cbx = mouse.x, cby = mouse.y, cbw = 36, cbh = 36, hovEl = null;
function cursor(dt) {
  if (!FINE || !ci) return; const k = 1 - Math.exp(-dt * 14); let tx = mouse.x - 18, ty = mouse.y - 18, w = 36, h = 36, off = false;
  // over a link or a button the square steps aside: the element shows its own hover, the dot stays
  if (hovEl && hovEl.isConnected) { const r = hovEl.getBoundingClientRect(); if (r.width < 700) { tx = r.left; ty = r.top; w = r.width; h = r.height; } off = true; }
  cbx += (tx - cbx) * k; cby += (ty - cby) * k; cbw += (w - cbw) * k; cbh += (h - cbh) * k; ci.style.transform = `translate3d(${mouse.x}px,${mouse.y}px,0)`; cb.style.transform = `translate3d(${Math.round(cbx / P) * P}px,${Math.round(cby / P) * P}px,0)`; cb.style.width = Math.round(cbw) + 'px'; cb.style.height = Math.max(3, Math.round(cbh)) + 'px'; cb.classList.toggle('off', off);
}
D.addEventListener('pointerover', e => { hovEl = e.target.closest('a,button,summary,input,select,textarea,label'); });

/* ---------------- menu, services panel, anchors ---------------- */
const menuBtn = $('#menu-btn');
function setMenu(open) { if (!menuBtn) return; nav.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', String(open)); if (lenis) { if (open) lenis.stop(); else lenis.start(); } RT.style.overflow = open ? 'hidden' : ''; }
if (menuBtn) {
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true')); addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuBtn.focus(); } });
  $$('#nav-links a').forEach(a => a.addEventListener('click', () => setMenu(false)));
}
const sub = $('#nav-sub'), subBtn = $('#nav-sub-btn');
if (sub && subBtn) {
  let tClose = 0, pinned = false; const setSub = open => { sub.classList.toggle('open', open); subBtn.setAttribute('aria-expanded', String(open)); if (!open) pinned = false; }, desk = () => FINE && innerWidth > 900;
  // a click on a panel opened by hover keeps it open; a second click closes it
  subBtn.addEventListener('click', () => { const open = subBtn.getAttribute('aria-expanded') === 'true'; if (open && desk() && !pinned) { pinned = true; return; } setSub(!open); pinned = !open; });
  sub.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && desk()) { clearTimeout(tClose); setSub(true); } }); sub.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && desk() && !pinned) tClose = setTimeout(() => setSub(false), 220); });
  sub.addEventListener('focusout', e => { if (desk() && !sub.contains(e.relatedTarget)) setSub(false); }); addEventListener('keydown', e => { if (e.key === 'Escape' && sub.classList.contains('open')) { setSub(false); subBtn.focus(); e.stopImmediatePropagation(); } }, true);
  D.addEventListener('pointerdown', e => { if (desk() && !sub.contains(e.target)) setSub(false); });
}
// where a section really starts: the works begin when the dive ends
const anchorY = el => el === worksSec ? topOf(el) + (VW > 900 && works && works.desk ? 1 : 0) : el.classList.contains('svc') ? topOf(el) + (VW > 900 && works && works.desk ? 0 : 0) : el.classList.contains('method') ? topOf(el) + 1 : topOf(el) - (VW > 900 ? 76 : 64) + 2;
D.addEventListener('click', e => {
  const a = e.target.closest('a[href*="#"]'); if (!a) return; const url = new URL(a.href, location.href); if (url.pathname !== location.pathname || !url.hash) return; const tg = url.hash === '#main' || url.hash === '#top' ? 0 : $(url.hash); if (tg === null) return;
  e.preventDefault(); const y = tg ? anchorY(tg) : 0; goTo(y, { duration: clamp(Math.abs(y - scrollY) / 2600, .9, 2.4), easing: EIO }); if (url.hash !== '#main') history.replaceState(null, '', url.hash); if (tg) { tg.setAttribute('tabindex', '-1'); tg.focus({ preventScroll: true }); }
});
function goHash() { if (location.hash.length < 2) return; let tg = null; try { tg = $(location.hash); } catch (e) { return; } if (tg) goTo(anchorY(tg), { immediate: true }); }
