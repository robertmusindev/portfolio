/* ---------------- between one page and the next the site blinks ---------------- */
const lids = (() => {
  if (RM) { store.del('rm-lids'); RT.classList.remove('came'); return null; } const cv = mk('canvas', 'lids pix'); cv.setAttribute('aria-hidden', 'true'); D.body.appendChild(cv); const x = cv.getContext('2d'); let w = 1, h = 1, q = 4, c = 0, tgt = 0, cb = null, wait = 0;
  function fit() { q = Math.max(3, P + 1); w = Math.ceil(VW / q); h = Math.ceil((VH + under()) / q); cv.width = w; cv.height = h; cv.style.width = w * q + 'px'; cv.style.height = h * q + 'px'; draw(); }
  function draw() {
    if (c <= 0) { cv.style.visibility = 'hidden'; return; } cv.style.visibility = 'visible'; x.clearRect(0, 0, w, h);
    const e = c * c * (3 - 2 * c), A = (1 - e) * h * 1.08, N = 48, up = [], lo = []; for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, a = A * (1 - (u / 1.45) ** 2), m = h * (.5 + .05 * (1 - u * u) * e); up.push([i / N * w, m - a]); lo.push([i / N * w, m + a]); }
    const lid = (pts, y0, d, col) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, y0); for (const [a, b] of pts) x.lineTo(Math.round(a), Math.round(b + d)); x.lineTo(w, y0); x.closePath(); x.fill(); };
    // a white rim, a dithered band, then black
    for (const [d, col] of [[0, '#fdfdfd'], [2, bayPat(x, '#fdfdfd', 8, 1)], [6, bayPat(x, '#fdfdfd', 3, 1)], [11, '#000']]) { if (typeof col !== 'string') { lid(up, -2, -d, '#000'); lid(lo, h + 2, d, '#000'); } lid(up, -2, -d, col); lid(lo, h + 2, d, col); }
    if (c >= 1) { x.fillStyle = '#000'; x.fillRect(0, 0, w, h); }
  }
  function step(dt) { if (c === tgt) return; c = tgt > c ? Math.min(tgt, c + dt / .26) : Math.max(tgt, c - dt / .5); draw(); if (c === tgt && cb) { const f = cb; cb = null; f(); } }
  const came = store.get('rm-lids') === '1'; store.del('rm-lids'); fit(); if (came) { c = tgt = 1; draw(); } RT.classList.remove('came');
  return { fit, step, came, open() { tgt = 0; }, reset() { clearTimeout(wait); c = tgt = 0; cb = null; draw(); },
    // a page that never comes (the visitor stops it, the line drops): after a while the eye opens again on this one
    close(f) { clearTimeout(wait); tgt = 1; cb = () => { f(); wait = setTimeout(() => { store.del('rm-lids'); tgt = 0; }, 7000); }; store.set('rm-lids', '1'); } };
})();
addEventListener('pageshow', e => { if (e.persisted && lids) { store.del('rm-lids'); lids.reset(); } });
D.addEventListener('click', e => {
  if (!lids || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href]'); if (!a || a.target || a.hasAttribute('download')) return; const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search) || !/\.html$|\/$/.test(url.pathname)) return;
  e.preventDefault(); lids.close(() => { location.href = url.href; });
});

/* ---------------- the grid of dots behind the black pages ---------------- */
const grid = (() => {
  const cv = $('#grid'); if (!cv) return { fit() {}, draw() {}, pulse() {}, step() {} }; const x = cv.getContext('2d'); let w = 0, h = 0, lx = -1e9, ly = -1e9, pz = null;
  function fit() { w = Math.ceil(VW / P) + 1; h = Math.ceil((VH + under()) / P) + 1; cv.width = w; cv.height = h; cv.style.width = w * P + 'px'; cv.style.height = h * P + 'px'; draw(true); }
  function draw(force) {
    const mx = mouse.x / P, my = mouse.y / P; if (!force && Math.abs(mx - lx) < .4 && Math.abs(my - ly) < .4) return; lx = mx; ly = my; x.clearRect(0, 0, w, h);
    const Rr = FINE && !RM && mouse.real ? 96 / P : 0, lit = [[], [], []], k = pz ? Math.min(1, pz.t / 1.15) : 0, ringR = pz ? (1 - Math.pow(1 - k, 3)) * Math.hypot(w, h) * .62 : 0, band = (18 + 30 * (1 - k)) / P;
    for (let j = 0; j < h; j += SP) for (let i = 0; i < w; i += SP) {
      let px = i, py = j, lv = 0; const by = BAY[((j / SP) & 3) * 4 + ((i / SP) & 3)] / 16;
      if (pz) { const dx = i - pz.x, dy = j - pz.y, d = Math.hypot(dx, dy), e = Math.abs(d - ringR); if (e < band) { const f = 1 - e / band; if (d > .01) { px = Math.round(i + dx / d * f * 4); py = Math.round(j + dy / d * f * 4); } lv = f > .55 ? 2 : f > by ? 1 : 0; } }
      if (Rr) { const dx = i - mx, dy = j - my, d = Math.hypot(dx, dy); if (d < Rr) { const f = 1 - d / Rr, push = f * f * 16 / P; if (d > .01) { px = Math.round(i + dx / d * push); py = Math.round(j + dy / d * push); } lv = Math.max(lv, f > .66 ? 2 : f > by * .95 ? 1 : 0); } }
      lit[lv].push(px, py);
    }
    for (let n = 0; n < 3; n++) { x.fillStyle = PAL[2 + n]; const a = lit[n]; for (let m = 0; m < a.length; m += 2) x.fillRect(a[m], a[m + 1], 1, 1); }
  }
  return { fit, draw, pulse(cx, cy) { if (!RM) pz = { x: cx / P, y: cy / P, t: 0 }; }, step(dt) { if (!pz) return; pz.t += dt; if (pz.t > 1.2) pz = null; draw(true); } };
})();
