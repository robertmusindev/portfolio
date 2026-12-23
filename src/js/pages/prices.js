/* ---------------- prices: two lists glued one on the other; choose the other country and the strips come off the wall ---------------- */
const { $, $$, mk, clamp, mulberry, RM, DPR, halftone, PixelText, start } = window.RMK, sec = $('#pz'), radios = $$('input[name="paese"]', sec), said = $('#pz-said');
const rows = $$('.pz-i', sec).map((el, i) => ({ el, i, side: 1, f: Object.fromEntries($$('.pz-f', el).map(f => [f.dataset.c, f])) }));
let now = sec.dataset.paese;
// the small lines are in pixels too, like the titles
const small = $$('.h-sub, .pz-da, .pz-t li', sec).map(el => { const s = mk('span', 'px'), t = mk('span', 't'); s.dataset.text = t.textContent = el.textContent.trim(); s.appendChild(t); el.replaceChildren(s); return s; });

// the outline of a strip: cut along its length, torn by hand at the two ends
function strip(x, X, Y, w, h, seed, end, cut) {
  const r = mulberry(seed); let v = 0; const j = a => { v = v * .6 + (r() - .5) * a * 1.5; return v + (r() - .5) * a * .7; };
  x.beginPath(); for (let a = 0; a <= w; a += 9) x.lineTo(X + a, Y + j(cut)); for (let b = 6; b < h; b += 6) x.lineTo(X + w + j(end), Y + b);
  for (let a = w; a >= 0; a -= 9) x.lineTo(X + a, Y + h + j(cut)); for (let b = h - 6; b > 0; b -= 6) x.lineTo(X + j(end), Y + b); x.closePath();
}
// the corner a strip hung from when it came off: a scrap of it stays on the wall, over the sheet underneath
function corner(row, W, H) {
  const wide = W > 900, s = row.side = wide && row.i % 2 ? -1 : 1, r = mulberry(40 + row.i), a = s < 0 ? 31 : wide ? clamp(W * .08, 70, 120) : Math.min(42, W * .118), b = Math.min(H * .42, wide ? 78 : 62), N = wide ? 8 : 6, p = [];
  for (let k = 0; k <= N; k++) { const t = k / N, q = k && k < N ? (r() - .5) * (s < 0 ? 5 : 10) : 0, X = a * (1 - t) + q; p.push([s > 0 ? W - X : X, b * t + q * .8]); }
  return p;
}
// one sheet: white fibres where the paper is torn, its colour, the dots of the second ink behind the price, and the scrap of the other list
function paint(row, c) {
  const f = row.f[c], W = f.clientWidth, H = f.clientHeight; if (!W || (f.w === W && f.h === H)) return; f.w = W; f.h = H;
  const cv = $('.pz-cv', f), q = 14, d = Math.min(2, DPR()), x = cv.getContext('2d'), sd = row.i * 17 + (c === 'ch' ? 6 : 3), o = row.f[c === 'it' ? 'ch' : 'it'].dataset, p = corner(row, W, H), s = row.side, wide = W > 900;
  cv.width = Math.round((W + 2 * q) * d); cv.height = Math.round((H + 2 * q) * d); Object.assign(cv.style, { left: -q + 'px', top: -q + 'px', width: W + 2 * q + 'px', height: H + 2 * q + 'px' }); x.setTransform(d, 0, 0, d, q * d, q * d);
  strip(x, -3, -2, W + 6, H + 4, sd, 7, 2.6); x.fillStyle = '#fdfdfb'; x.fill();
  x.save(); strip(x, 4, 1.5, W - 8, H - 3, sd + 9, 6, 2.2); x.clip(); x.fillStyle = f.dataset.pa; x.fillRect(-q, -q, W + 2 * q, H + 2 * q);
  const cx = [1.03, .92, 1.03, .78][row.i], cy = [1.2, -.3, 1.25, 1.35][row.i], k = H / W; halftone(x, W, H, f.dataset.ink2, wide ? (u, v) => u < .5 ? 0 : 1.05 - 3.1 * Math.hypot(u - cx, (v - cy) * k * 1.5) : (u, v) => 1.02 - 3.3 * Math.hypot(u - 1.04, (v - .25) * k), wide ? clamp(W / 110, 9, 14) : 8);
  const X = s > 0 ? W + q : -q, scrap = (g, col) => { x.beginPath(); x.moveTo(X, -q); x.lineTo(p[0][0] - s * g, -q); p.forEach(([a, b], n) => x.lineTo(a - s * g * (1 + .5 * (n % 2)), b + g * (.9 + .4 * ((n + 1) % 2)))); x.lineTo(X, p[p.length - 1][1] + g); x.closePath(); x.fillStyle = col; x.fill(); };
  scrap(wide ? 5 : 4, '#fdfdfb'); scrap(0, o.pa); x.restore();
}
const paintAll = () => { for (const r of rows) for (const c in r.f) paint(r, c); };
const wood = f => $('.wood', f).__wood, idle = (f, on) => { const w = wood(f); if (w) w.off = !on; };

function go(c, hash) {
  if (c === now) return; const old = now; now = c; sec.dataset.paese = c; radios.forEach(r => { r.checked = r.value === c; if (r.checked) said.textContent = r.dataset.said; });
  if (hash) history.replaceState(null, '', '#' + radios.find(r => r.value === c).parentElement.id);
  rows.forEach(row => {
    const a = row.f[old], b = row.f[c], w = wood(b), box = row.el.getBoundingClientRect(); idle(b, true); clearTimeout(row.t); b.classList.remove('off'); b.style.clipPath = '';  // it may still be falling from the choice before
    if (RM || box.bottom < 0 || box.top > innerHeight) { idle(a, false); return; }
    // the sheet on top keeps everything but its corner, swings from there and falls
    const W = a.clientWidth, H = a.clientHeight, p = corner(row, W, H), s = row.side, pts = s > 0 ? [[-20, -20], [p[0][0], -20], ...p, [W + 20, p[p.length - 1][1]], [W + 20, H + 20], [-20, H + 20]] : [[W + 20, -20], [p[0][0], -20], ...p, [-20, p[p.length - 1][1]], [-20, H + 20], [W + 20, H + 20]];
    a.style.clipPath = `polygon(${pts.map(([u, v]) => u.toFixed(1) + 'px ' + v.toFixed(1) + 'px').join(',')})`; a.style.setProperty('--s', s); a.classList.remove('off'); void a.offsetWidth; a.classList.add('off');
    if (w) { w.g = 0; w.on = false; w.sig = ''; w.draw(); setTimeout(() => { w.on = true; }, 120 + row.i * 80); } $$('.px', b).forEach(q => { if (q.__pt) q.__pt.burst(1); });
    row.t = setTimeout(() => { a.classList.remove('off'); a.style.clipPath = ''; idle(a, false); }, 1250 + row.i * 80);
  });
}
radios.forEach(r => r.addEventListener('change', () => { if (r.checked) go(r.value, true); }));
addEventListener('hashchange', () => { const r = radios.find(q => '#' + q.parentElement.id === location.hash); if (r) go(r.value); });
const sync = () => radios.forEach(r => { r.checked = r.value === now; });  // some browsers put back the choice of the last visit
addEventListener('pageshow', sync);
start(() => { sync(); sec.classList.add('ok'); for (const s of small) if (!s.__pt) new PixelText(s, { instant: !!s.closest('h1') }); paintAll(); for (const r of rows) for (const c in r.f) idle(r.f[c], c === now); let t = 0; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(paintAll, 160); }).observe($('.pz-l', sec)); });
