/* the drawings of the service pages: each one starts when it comes into view */
const { $, $$, mk, clamp, lerp, damp, ss, RM, FINE, halftone, pageT, DPR } = RMK, EASE = 'cubic-bezier(.22,1,.36,1)';
const wait = ms => new Promise(r => setTimeout(r, ms));
const acts = {};
const seen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); start(e.target); } }, { rootMargin: '0px 0px -24% 0px' });
function start(el) { const f = acts[el.dataset.sc]; el.classList.add('go'); if (f) f(el); }
// what has to be ready before the drawing starts
const prep = {};

/* ---- seo ---- */
// codes and numbers lose their hold and pile up under the address
acts.url = el => { if (RM) return; $$('.ua-j i', el).forEach((c, i) => { const s = getComputedStyle(c), x = parseFloat(s.getPropertyValue('--x')), y = 150 + parseFloat(s.getPropertyValue('--y')), r = parseFloat(s.getPropertyValue('--r')), at = (k, h, a, e) => ({ transform: `translate(${(x * k).toFixed(1)}px,${h.toFixed(1)}px) rotate(${(r * a).toFixed(1)}deg)`, easing: e });
  c.animate([{ transform: 'none', easing: 'cubic-bezier(.3,0,.6,1)', offset: 0 }, { transform: `translate(0,0) rotate(${i % 2 ? 7 : -7}deg)`, easing: 'cubic-bezier(.55,0,.95,.55)', offset: .16 }, { ...at(.62, y, 1.12, 'cubic-bezier(.1,.6,.4,1)'), offset: .56 }, { ...at(.8, y - 26, .9, 'cubic-bezier(.6,0,.9,.4)'), offset: .72 }, { ...at(.95, y, 1.03, 'cubic-bezier(.1,.6,.4,1)'), offset: .86 }, { ...at(.98, y - 5, .99, 'ease-in'), offset: .93 }, { ...at(1, y, 1, 'linear'), offset: 1 }], { duration: 1250, delay: i * 45, fill: 'backwards' }); }); };
// the same picture gets lighter, and says by how much
acts.kb = el => { if (RM) return; const bs = $$('b[data-n]', el), a = +bs[0].dataset.n; let t = 0; bs.slice(1).forEach(b => { b.textContent = a + ' KB'; }); pageT.push(dt => { if (t >= 1) return; t = Math.min(1, t + dt / 1.1); const e = 1 - Math.pow(1 - clamp((t - .2) / .8, 0, 1), 3); bs.slice(1).forEach(b => { b.textContent = Math.round(lerp(a, +b.dataset.n, e)) + ' KB'; }); }); };
// threads from the lines of code to the card
prep.data = el => { const box = $('.sd', el), sv = $('svg', el), paths = $$('path', sv), from = $$('.sd-c b', el), to = $$('.sd-p i', el);
  const fit = () => { const R = box.getBoundingClientRect(); sv.setAttribute('viewBox', `0 0 ${R.width} ${R.height}`); paths.forEach((p, i) => { const a = from[i].getBoundingClientRect(), b = to[i].getBoundingClientRect(), x0 = a.right - R.left + 12, y0 = a.top + a.height / 2 - R.top, x1 = to[i].offsetLeft + $('.sd-p', el).offsetLeft, y1 = to[i].offsetTop + to[i].offsetHeight / 2 + $('.sd-p', el).offsetTop, out = R.width - 12 - (from.length - 1 - i) * 12; p.setAttribute('pathLength', 1); p.setAttribute('d', `M${x0} ${y0}H${out - 10}q10 0 10 10V${y1 - 64 + i * 10}q0 10 -10 10H${x1 - 22 + i * 7}q-10 0 -10 10V${y1 - 8}q0 8 8 8H${x1}`); }); }; fit(); addEventListener('resize', () => setTimeout(fit, 180)); };
/* a vase in halftone: a profile that turns, lit from the left */
function vase(c, paper, ink) {
  const W = c.clientWidth, H = c.clientHeight, d = DPR(), x = c.getContext('2d'); if (!W) return; c.width = W * d; c.height = H * d; x.scale(d, d); x.fillStyle = paper; x.fillRect(0, 0, W, H);
  const cx = W * .5, top = H * .1, bot = H * .9, h = bot - top, R = h * .36, prof = [[0, .30], [.05, .33], [.12, .25], [.2, .24], [.34, .52], [.5, .86], [.62, .96], [.76, .84], [.9, .52], [1, .42]];
  const rad = t => { if (t < 0 || t > 1) return 0; let i = 0; while (i < prof.length - 2 && prof[i + 1][0] < t) i++; const [a, ra] = prof[i], [b, rb] = prof[i + 1], k = ss(0, 1, (t - a) / (b - a)); return lerp(ra, rb, k) * R; };
  const cell = Math.max(5, W / 58); halftone(x, W, H, ink, (u, v) => { const X = u * W - cx, Y = v * H, t = (Y - top) / h, dx = (X + H * .02) / (R * 1.5), sh = Math.hypot((X - R * .75) / (R * 1.25), (Y - bot - H * .005) / (H * .07)); let k = sh < 1 && Y > bot - H * .06 ? .75 * (1 - sh) : 0; return k; }, cell);
  x.save(); x.beginPath(); for (let i = 0; i <= 80; i++) x.lineTo(cx - rad(i / 80), top + h * i / 80); for (let i = 80; i >= 0; i--) x.lineTo(cx + rad(i / 80), top + h * i / 80); x.closePath(); x.fillStyle = '#fdfdfd'; x.fill(); x.clip();
  halftone(x, W, H, '#0a0a0a', (u, v) => { const X = u * W - cx, Y = v * H, t = (Y - top) / h, r = rad(clamp(t, 0, 1)) || 1, n = clamp(X / r, -1, 1), z = Math.sqrt(Math.max(0, 1 - n * n)), sl = (rad(clamp(t + .02, 0, 1)) - rad(clamp(t - .02, 0, 1))) / (h * .04), l = clamp(-n * .62 + z * .62 - sl * .34 + .08, 0, 1); let k = Math.pow(1 - l, 1.35); if (t > .4 && t < .43 || t > .46 && t < .475) k = Math.min(1, k + .5); return k; }, cell); x.restore();
}
prep.chat = el => { const c = $('.vase', el), go = () => vase(c, '#ff62c6', '#c4107f'); go(); addEventListener('resize', () => setTimeout(go, 200)); };

/* ---- e-commerce ---- */
// the print sold in the test shop: an eye in halftone, on any paper
function eyePrint(c, paper, ink) {
  const W = c.clientWidth, H = c.clientHeight, d = DPR(), x = c.getContext('2d'); if (!W) return; c.width = W * d; c.height = H * d; x.scale(d, d); x.fillStyle = paper; x.fillRect(0, 0, W, H); const cx = W / 2, cy = H * .5, A = W * .44, B = W * .27;
  const lid = X => B * (1 - Math.pow(Math.abs(X / A), 2.1)), cell = Math.max(3.6, W / 44);
  halftone(x, W, H, ink, (u, v) => { const X = u * W - cx, Y = v * H - cy, q = Math.hypot(X, Y) / W; return clamp(.62 - q * .95, 0, .5) * (Math.abs(X) < A && Math.abs(Y) < lid(X) ? 0 : 1); }, cell);
  x.save(); x.beginPath(); x.moveTo(cx - A, cy); for (let i = -30; i <= 30; i++) x.lineTo(cx + A * i / 30, cy - lid(A * i / 30)); for (let i = 30; i >= -30; i--) x.lineTo(cx + A * i / 30, cy + lid(A * i / 30)); x.closePath(); x.fillStyle = '#fdfdfd'; x.fill(); x.clip();
  halftone(x, W, H, ink, (u, v) => { const X = u * W - cx, Y = v * H - cy, r = Math.hypot(X, Y) / (W * .205), a = Math.atan2(Y, X); if (r > 1) return .5 * ss(-lid(X) + W * .1, -lid(X), Y); return r < .44 ? 1 : clamp(.95 - .62 * ss(.44, .7, r) + .5 * ss(.82, 1, r) + .16 * Math.sin(a * 22), 0, 1); }, cell * .8);
  x.fillStyle = '#fdfdfd'; x.beginPath(); x.arc(cx - W * .062, cy - W * .068, W * .032, 0, 7); x.fill(); x.restore(); x.lineWidth = Math.max(3, W * .03); x.strokeStyle = ink; x.beginPath(); for (let i = -30; i <= 30; i++) x.lineTo(cx + A * i / 30, cy - lid(A * i / 30)); x.stroke();
}
const PRINTS = [['#fdfdfd', '#0a0a0a'], ['#ff62c6', '#4a0038'], ['#46b8ff', '#04246e'], ['#8fe45c', '#0d3f07'], ['#ffd23a', '#7e2600']];
prep.product = el => { const c = $('canvas', el), f = $('.pr-f', el), sw = $$('.pr-s i', el), sz = $$('.pr-z i', el); el.set = (i, z) => { if (i !== undefined) { eyePrint(c, ...PRINTS[i]); sw.forEach((b, k) => b.classList.toggle('on', k === i)); el.k = i; } if (z !== undefined) { f.style.setProperty('--z', [.74, .9, 1.06][z]); sz.forEach((b, k) => b.classList.toggle('on', k === z)); } };
  el.set(0, 0); sw.forEach((b, i) => b.addEventListener('click', () => { el.mine = true; el.set(i); })); sz.forEach((b, i) => b.addEventListener('click', () => { el.mine = true; el.set(undefined, i); })); addEventListener('resize', () => setTimeout(() => el.set(el.k), 200)); if (RM) el.set(0, 1); };
acts.product = async el => { if (RM) return; for (const [i, z] of [[1, 1], [2, 1], [3, 2], [4, 2], [0, 1]]) { await wait(620); if (el.mine) return; el.set(i, z); } };
// the price is typed again
acts.edit = async el => { if (RM) return; const b = $('.ed-p b', el), a = b.dataset.a, z = b.dataset.b, t = $('.ed-t b', el), s = $('.ed-t s', el), end = t.textContent; b.textContent = a; t.textContent = s.textContent; s.style.opacity = 0; await wait(420); let n = a.length; const same = (() => { let i = 0; while (a[i] === z[i]) i++; return i; })(); const tail = (() => { let i = 0; while (a[a.length - 1 - i] === z[z.length - 1 - i] && i < a.length - same) i++; return i; })(); const mid = z.slice(same, z.length - tail); b.textContent = a.slice(0, same) + a.slice(a.length - tail); await wait(330); for (let i = 1; i <= mid.length; i++) { b.textContent = z.slice(0, same) + mid.slice(0, i) + z.slice(z.length - tail); await wait(150); } await wait(420); t.textContent = end; s.style.opacity = ''; };
prep.gprod = el => { const c = $('canvas', el), go = () => eyePrint(c, ...PRINTS[0]); go(); addEventListener('resize', () => setTimeout(go, 200)); };
// the parcel moves along with the scroll
function way(el) { const li = $$('li', el); let p = -1; pageT.push(dt => { const r = el.getBoundingClientRect(); if (r.bottom < -80 || r.top > innerHeight + 80) return; const t = RM ? 1 : clamp((innerHeight * .74 - r.top) / (r.height + innerHeight * (innerWidth > 900 ? .3 : .06)), 0, 1), n = p < 0 ? t : damp(p, t, 8, dt); if (Math.abs(n - p) < .0004) return; p = n; el.style.setProperty('--p', p.toFixed(4)); li.forEach((l, i) => l.classList.toggle('on', p >= i / (li.length - 1) * (innerWidth > 900 ? .8 : .97) - .02)); }); }

/* ---- business software ---- */
prep.scan = el => { const c = $('canvas', el), go = () => wideEye(c, '#fdfdfd', '#0a0a0a'); go(); addEventListener('resize', () => setTimeout(go, 200)); };
// the same eye, close up, for a wide frame
function wideEye(c, paper, ink) {
  const W = c.clientWidth, H = c.clientHeight, d = DPR(), x = c.getContext('2d'); if (!W) return; c.width = W * d; c.height = H * d; x.scale(d, d); x.fillStyle = paper; x.fillRect(0, 0, W, H); const cx = W / 2, cy = H * .5, A = Math.min(W * .46, H * 1.05), B = H * .4, R = H * .335, cell = Math.max(3.8, H / 46), lid = X => B * (1 - Math.pow(Math.min(1, Math.abs(X / A)), 2.2));
  halftone(x, W, H, ink, (u, v) => { const X = u * W - cx, Y = v * H - cy; if (Math.abs(X) < A && Math.abs(Y) < lid(X)) return 0; return clamp(.62 - Math.hypot(X * .62, Y) / H * .8, 0, .5); }, cell);
  x.save(); x.beginPath(); for (let i = -40; i <= 40; i++) x.lineTo(cx + A * i / 40, cy - lid(A * i / 40)); for (let i = 40; i >= -40; i--) x.lineTo(cx + A * i / 40, cy + lid(A * i / 40)); x.closePath(); x.fillStyle = '#fdfdfd'; x.fill(); x.clip();
  halftone(x, W, H, ink, (u, v) => { const X = u * W - cx, Y = v * H - cy, r = Math.hypot(X, Y) / R, a = Math.atan2(Y, X); if (r > 1) return .45 * ss(-lid(X) + H * .13, -lid(X), Y); return r < .42 ? 1 : clamp(.95 - .66 * ss(.42, .7, r) + .5 * ss(.84, 1, r) + .18 * Math.sin(a * 24), 0, 1); }, cell * .8);
  x.fillStyle = '#fdfdfd'; x.beginPath(); x.arc(cx - R * .3, cy - R * .32, R * .15, 0, 7); x.fill(); x.restore(); x.lineWidth = H * .035; x.strokeStyle = ink; x.beginPath(); for (let i = -40; i <= 40; i++) x.lineTo(cx + A * i / 40, cy - lid(A * i / 40)); x.stroke();
}
// a spreadsheet: the chosen cell goes down with the page, the formula follows
function sheet(el) { const li = $$('li', el), fx = JSON.parse(el.dataset.xl), b = $('.xl-f b', el), f = $('.xl-f span', el), sel = mk('i', 'xl-s'); sel.setAttribute('aria-hidden', 'true'); el.appendChild(sel); let k = -1, w = 0;
  const put = i => { const h = $('h3', li[i]), y = li[i].offsetTop + li[i].parentElement.offsetTop; sel.style.width = h.offsetWidth + 6 + 'px'; sel.style.height = li[i].offsetHeight + 6 + 'px'; sel.style.transform = `translate(${h.offsetLeft + li[i].parentElement.offsetLeft - 2}px,${li[i].offsetTop - 2}px)`; if (i !== k) { k = i; li.forEach((l, n) => l.classList.toggle('on', n === i)); b.textContent = 'A' + (i + 1); f.textContent = fx[i]; } };
  pageT.push(() => { const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; const y = innerHeight * .58; let i = 0; li.forEach((l, n) => { if (l.getBoundingClientRect().top < y) i = n; }); if (i !== k || w !== el.clientWidth) { w = el.clientWidth; put(i); } }); put(0); }

/* ---- automation ---- */
// a departure board: the flaps turn until they find their letter
acts.flap = async el => { if (RM) return; const rows = $$('.fl p', el), AZ = 'ABCDEFGHILMNOPRSTUVZ', turn = (i, ch) => { i.textContent = ch; i.classList.remove('flip'); void i.offsetWidth; i.classList.add('flip'); };
  rows.forEach((r, k) => $$('i', r).forEach((i, n) => { const end = i.classList.contains('fl-n') ? r.dataset.a[n - (r.children.length - 1 - r.dataset.a.length)] : i.textContent; if (!end) return; let c = 4 + k + (n * 7 + k * 3) % 5; const go = () => { turn(i, c ? (i.classList.contains('fl-n') ? (c * 3 + n) % 10 : AZ[(c * 5 + n * 3) % AZ.length]) : end); if (c--) setTimeout(go, 62); }; setTimeout(go, n * 34 + k * 160); }));
  await wait(2100); for (let k = 0; k < rows.length; k++) { const a = +rows[k].dataset.a, b = +rows[k].dataset.b, d = $$('.fl-n', rows[k]); for (let v = a - 1; v >= b; v--) { const t = String(v).padStart(2, '0'); d.forEach((i, n) => { if (i.textContent !== t[n]) turn(i, t[n]); }); await wait(520 - k * 90); } } };
// the tools around the hub, joined by curved wires with something always travelling on them
prep.hub = el => { const box = $('.hb', el), sv = $('svg', box), hub = $('b', box), tools = $$('span', box), NS = 'http://www.w3.org/2000/svg', wires = tools.map((t, i) => { const p = document.createElementNS(NS, 'path'), r = document.createElementNS(NS, 'rect'); r.setAttribute('width', 13); r.setAttribute('height', 13); sv.append(p, r); return { p, r, t: i * .37, i }; });
  const fit = () => { const R = box.getBoundingClientRect(), c = q => { const b = q.getBoundingClientRect(); return [b.left - R.left + b.width / 2, b.top - R.top + b.height / 2]; }, [hx, hy] = c(hub); wires.forEach((w, i) => { const [x, y] = c(tools[i]), low = Math.abs(x - hx) < 30; w.p.setAttribute('d', low ? `M${x} ${y}L${hx} ${hy}` : `M${x} ${y}C${x} ${lerp(y, hy, .75)} ${lerp(x, hx, .35)} ${hy} ${hx} ${hy}`); w.len = w.p.getTotalLength(); }); }; fit(); addEventListener('resize', () => setTimeout(fit, 200));
  pageT.push(dt => { const r = box.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; for (const w of wires) { if (!RM) w.t = (w.t + dt * .42) % 2; const k = w.t < 1 ? w.t : 2 - w.t, q = w.p.getPointAtLength(w.len * (w.i % 2 ? 1 - k : k)); w.r.setAttribute('x', q.x - 6.5); w.r.setAttribute('y', q.y - 6.5); } }); };
// the steps are nodes on one wire: the current follows the page
function nodes(el) { const li = $$('li', el), sv = $('svg', el), [a, b] = $$('path', sv); let p = -1, W = 0;
  const fit = () => { W = el.clientWidth; const R = el.getBoundingClientRect(), wide = innerWidth > 900, B = li.map(l => { const r = l.getBoundingClientRect(); return { x: r.left - R.left, y: r.top - R.top, w: r.width, h: r.height }; }); let d = ''; for (let i = 0; i < B.length - 1; i++) { const u = B[i], v = B[i + 1]; if (wide) { const x0 = u.x + u.w, y0 = u.y + u.h / 2, x1 = v.x, y1 = v.y + v.h / 2, m = (x0 + x1) / 2; d += `M${x0} ${y0}C${m + 8} ${y0} ${m - 8} ${y1} ${x1} ${y1}`; } else { const x0 = u.x + u.w / 2, y0 = u.y + u.h, x1 = v.x + v.w / 2, y1 = v.y, m = (y0 + y1) / 2; d += `M${x0} ${y0}C${x0} ${m + 12} ${x1} ${m - 12} ${x1} ${y1}`; } } for (const q of [a, b]) { q.setAttribute('d', d); q.setAttribute('pathLength', 1); } }; fit(); addEventListener('resize', () => setTimeout(fit, 200));
  pageT.push(dt => { const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; if (W !== el.clientWidth) fit(); const t = RM ? 1 : clamp((innerHeight * .7 - r.top) / (r.height + innerHeight * (innerWidth > 900 ? .22 : -.02)), 0, 1), n = p < 0 ? t : damp(p, t, 8, dt); if (Math.abs(n - p) < .0005 && p >= 0) return; p = n; el.style.setProperty('--p', p.toFixed(4)); li.forEach((l, i) => l.classList.toggle('on', p >= i / (li.length - 1) - .02)); }); }

/* ---- websites ---- */
// the line between code and page sways once, then follows a finger or the mouse
prep.xray = el => { const b = $('.xr', el); let x = 52, t = -1, to = null; b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); to = clamp((e.clientX - r.left) / r.width * 100, 4, 96); }); b.addEventListener('pointerleave', () => { to = null; }); el.sway = () => { t = 0; }; if (!RM) x = 6;
  pageT.push(dt => { const r = b.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; let g = 52; if (to !== null) g = to; else if (t < 0 && !RM) g = 6; else if (t < 2.6) { t += dt; g = 52 + 40 * Math.sin(t / 2.6 * Math.PI * 1.5) * (1 - t / 2.6 * .5) * (t < 2.6 ? 1 : 0); } const n = damp(x, g, to !== null ? 14 : 6, dt); if (Math.abs(n - x) < .02) return; x = n; b.style.setProperty('--x', x.toFixed(2) + '%'); }); b.style.setProperty('--x', x + '%'); };
acts.xray = el => { if (!RM) el.sway(); };
// what is typed in the panel appears on the page
acts.cms = async el => { if (RM) return; const a = $('.cm-p b', el), z = $('.cm-s p', el), t = a.dataset.t; a.textContent = z.textContent = ''; await wait(420); for (let i = 1; i <= t.length; i++) { a.textContent = z.textContent = t.slice(0, i); await wait(t[i - 1] === ' ' ? 95 : 48); } };
// a site is built in the window while its steps go by
function building(el) { const li = $$('li', el); let k = -1; const at = i => { if (i === k) return; k = i; el.dataset.s = i; li.forEach((l, n) => l.classList.toggle('on', n === i)); }; at(0); const v = $('.bd-v', el); pageT.push(() => { const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; const wide = innerWidth > 900, y = wide ? innerHeight * .5 : lerp(v.getBoundingClientRect().bottom, innerHeight, .42); let i = 0; li.forEach((l, n) => { if (l.getBoundingClientRect().top + (wide ? 0 : 20) < y) i = n; }); at(i); }); }

/* ---- web design ---- */
acts.brand = async el => { const b = $('.br', el); let i = 0; b.addEventListener('click', () => { i = (i + 1) % 3; b.dataset.i = i; }); if (RM) return; for (const k of [1, 2, 0]) { await wait(1150); if (+b.dataset.i !== i) return; i = k; b.dataset.i = k; } };
// the area the thumb reaches, in halftone
prep.thumb = el => { const c = $('canvas', el), go = () => { const W = c.clientWidth, H = c.clientHeight, d = DPR(), x = c.getContext('2d'); if (!W) return; c.width = W * d; c.height = H * d; x.scale(d, d); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); halftone(x, W, H, '#ff62c6', (u, v) => { const r = Math.hypot(u * W - W * 1.02, v * H - H * .8); return clamp(1.12 - r / (W * .98), 0, .96); }, 8); }; go(); addEventListener('resize', () => setTimeout(go, 200)); };
// the handle is pulled and the number in the code follows it
acts.handle = async el => { if (RM) return; const b = $('.hd-b', el), u = $('.hd-c u', el); let t = 0; pageT.push(dt => { if (t >= 1) return; t = Math.min(1, t + dt / 2.3); const k = t < .4 ? ss(0, .4, t) : t < .55 ? 1 : 1 - ss(.55, 1, t), q = Math.round(lerp(40, 84, k)) - (t > .98 ? 0 : 0); b.style.setProperty('--q', q + 'px'); u.textContent = q + 'px'; }); };
// real widths, read from the page
prep.grow = el => { const fit = () => $$('p', el).forEach(p => { $('span', p).textContent = Math.round($('em', p).getBoundingClientRect().width) + ' px'; }); fit(); addEventListener('resize', () => setTimeout(fit, 200)); if (document.fonts) document.fonts.ready.then(fit); };
acts.grow = el => { if (RM) return; $$('p', el).forEach((p, i) => { const e = $('em', p), s = $('span', p), w = e.getBoundingClientRect().width, a = Math.min(w, $$('em', el)[0].getBoundingClientRect().width); if (!i) return; let t = -i * .22; pageT.push(dt => { if (t >= 1) return; t = Math.min(1, t + dt / .9); const k = 1 - Math.pow(1 - clamp(t, 0, 1), 4), q = lerp(a, w, k); e.style.width = t >= 1 ? '' : q + 'px'; s.textContent = Math.round(q) + ' px'; }); }); };
// each layer has an eye: it opens when its turn comes
function layers(el) { const li = $$('li', el).map(l => ({ l, c: $('canvas', l), o: 0, d: -1, b: 1 })); let next = 2;
  pageT.push(dt => { const r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; next -= dt; const w = next < 0 ? (next = 1.6 + Math.random() * 3, li[Math.random() * li.length | 0]) : null; if (w) w.b = 0; li.forEach(q => { const on = RM || q.l.getBoundingClientRect().top < innerHeight * .68; if (on !== q.on) { q.on = on; q.l.classList.toggle('on', on); } q.b = Math.min(1, q.b + dt / .26); q.o = damp(q.o, on ? 1 : 0, 9, dt); const v = q.o * Math.abs(q.b * 2 - 1); if (Math.abs(v - q.d) < .004) return; q.d = v; lid(q.c, v); }); }); }
function lid(c, o) { const W = c.clientWidth, H = c.clientHeight, d = DPR(), x = c.getContext('2d'); if (c.width !== W * d) { c.width = W * d; c.height = H * d; } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); const cx = W / 2, cy = H / 2, a = W * .46, h = H * .92 * o; x.lineWidth = 4; x.strokeStyle = '#0a0a0a'; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - a, cy); if (o < .06) { x.quadraticCurveTo(cx, cy + H * .34, cx + a, cy); x.stroke(); return; } x.quadraticCurveTo(cx, cy - h, cx + a, cy); x.quadraticCurveTo(cx, cy + h, cx - a, cy); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.save(); x.clip(); x.fillStyle = '#0a0a0a'; x.beginPath(); x.arc(cx, cy, H * .29, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(cx - H * .1, cy - H * .1, H * .08, 0, 7); x.fill(); x.restore(); x.stroke(); }

/* the suggestion under the middle of the window is the chosen one */
function follow(list, on = 'on') { const li = $$('li', list); if (!li.length) return; let k = -1; pageT.push(() => { const r = list.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; const y = innerHeight * .56; let b = 0; li.forEach((l, i) => { if (l.getBoundingClientRect().top < y) b = i; }); if (b !== k) { k = b; li.forEach((l, i) => l.classList.toggle(on, i === b)); } }); }

RMK.start(() => {
  $$('[data-sc]').forEach(el => { const f = prep[el.dataset.sc]; if (f) f(el); if (RM) start(el); else seen.observe(el); });
  $$('.sb-l').forEach(l => follow(l)); $$('[data-way]').forEach(way); $$('[data-xl]').forEach(sheet); $$('[data-nodes]').forEach(nodes); $$('[data-build]').forEach(building); $$('[data-layers]').forEach(layers);
});
