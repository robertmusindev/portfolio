/* ---------------- posters: coloured paper, a giant name in wood type, the screenshots glued on top ---------------- */
function halftone(x, W, H, col, f, s) {  // round dots at 45 degrees; f(u, v) in 0..1 is how much ink
  x.fillStyle = col; x.beginPath(); const r = s * .72, n = Math.ceil((W + H) / s) + 2;
  for (let a = -n; a < n; a++) for (let b = -n; b < n; b++) {
    const px = (a - b) * s * .5, py = (a + b) * s * .5; if (px < -s || py < -s || px > W + s || py > H + s) continue;
    const v = f(px / W, py / H); if (v <= .04) continue; const q = r * Math.sqrt(Math.min(1.1, v)); x.moveTo(px + q, py); x.arc(px, py, q, 0, 6.284);
  }
  x.fill();
}
function tornPath(x, X, Y, w, h, seed, amp, step) {
  const rnd = mulberry(seed); let v = 0, first = true; const j = () => { v = v * .72 + (rnd() - .5) * amp * 1.4; return v + (rnd() - .5) * amp * .5; }, pt = (a, b) => { if (first) { x.moveTo(a, b); first = false; } else x.lineTo(a, b); };
  x.beginPath(); for (let a = 0; a < w; a += step) pt(X + a, Y + j()); for (let b = 0; b < h; b += step) pt(X + w + j(), Y + b); for (let a = w; a > 0; a -= step) pt(X + a, Y + h + j()); for (let b = h; b > 0; b -= step) pt(X + j(), Y + b); x.closePath();
}
const imW = i => i.naturalWidth || i.width, imH = i => i.naturalHeight || i.height;
// a print cut out by hand: dithered shadow, white torn border
function photo(x, img, cx, cy, w, ang, seed, px, border = '#fdfdfb') {
  const h = w * imH(img) / imW(img), m = Math.max(7, w * .014), step = Math.max(4, w / 120);
  x.save(); x.translate(cx, cy);
  x.save(); x.translate(w * .014, w * .018); x.rotate(ang); tornPath(x, -w / 2 - m, -h / 2 - m, w + 2 * m, h + 2 * m, seed, m * .55, step); x.restore(); x.fillStyle = bayPat(x, '#000', 9, px); x.fill();
  x.rotate(ang); tornPath(x, -w / 2 - m, -h / 2 - m, w + 2 * m, h + 2 * m, seed, m * .55, step); x.fillStyle = border; x.fill();
  x.imageSmoothingQuality = 'high'; x.drawImage(img, -w / 2, -h / 2, w, h); x.restore();
}
function woodText(x, text, X, Y, W, h, col, gapK = .05) {
  x.fillStyle = col; x.beginPath(); for (const it of woodLine([...text], W, h, h * gapK, null)) if (it.c !== ' ') woodPath(x, it.c, X + it.x, Y + h, it.w, h, it.t); x.fill();
}
// one object of the engine, frozen and printed in the two inks of the poster
function printObject(key, size, tones) {
  if (!E) return null; const c = mk('canvas'); c.width = c.height = size;
  const v = { prog: key, w: size, h: size, px: 1, ctx: c.getContext('2d', { willReadFrequently: true }), seed: .1, k: 0, eye: null, u: { S: 2, H: 0, G: 0, X: 1.05, zoom: 1.12, melt: 0, shad: 0, rx: .12, ry: .05 } };
  const sc = [screen_.a, screen_.b]; screen_.a = screen_.b = 0; const r = E.draw(v, [0, 0], [0, 0]); [screen_.a, screen_.b] = sc; if (r !== true) return r;
  const id = v.ctx.getImageData(0, 0, size, size), d = id.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) { const l = d[i] < 14 ? 0 : d[i] < 60 ? 1 : d[i] < 140 ? 2 : d[i] < 220 ? 3 : 4, t = tones[l]; d[i] = t[0]; d[i + 1] = t[1]; d[i + 2] = t[2]; } v.ctx.putImageData(id, 0, 0); return c;
}
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
/* W, H in css px; p: { big, paper, ink, ink2, cloud }; imgs: one or two screenshots, or an object */
function drawPoster(x, W, H, p, imgs, o = {}) {
  const land = W > H, M = land ? W * .042 : W * .055, top = o.top === undefined ? (land ? Math.max(76, H * .085) + H * .02 : W * .06) : o.top, long = p.big.length > 6, sd = p.big.length * 7 + p.big.charCodeAt(0), px = P + (land ? 1 : 0), C = p.cloud || [1.05, 1.1];
  const all = o.part === undefined, paper = all || o.part < 0, glue = (i, img, cx, cy, ...a) => { if (all || o.part === i) { if (o.at) o.at[0] = [cx, cy]; photo(x, img, cx, cy, ...a); } };  // one layer at a time: -1 paper and name, 0 and 1 the pictures
  if (paper) { x.fillStyle = p.paper; x.fillRect(0, 0, W, H); if (p.ink2) halftone(x, W, H, p.ink2, (u, v) => 1.02 - 1.2 * Math.hypot((u - C[0]) * W / H * .62, v - C[1]), Math.max(land ? 11 : 8, W / 100)); }
  const h = Math.min(land ? H * (o.bare ? .7 : long ? .3 : .45) : H * .46, woodH([...p.big], W - 2 * M, .05, land ? .7 : .55)); if (paper) woodText(x, p.big, M, o.bare ? (H - h) * .42 : top, W - 2 * M, h, p.ink);
  if (o.bare || !imgs.length) return; const ar = i => imW(i) / imH(i);
  if (imgs[0].obj) { const s = land ? Math.min(H * .74, W * .5) : W * .98; x.imageSmoothingEnabled = false; const X = land ? W * .93 - s : (W - s) / 2, Y = land ? H * 1.0 - s : top + h * .9; x.globalAlpha = 1; x.drawImage(imgs[0].obj, X, Y, s, s); x.imageSmoothingEnabled = true; return; }
  if (land) {
    const y1 = top + h * .76, Hr = H * .955 - y1;
    if (imgs[1]) { const wA = Math.min(W * .6, Hr / (.5 / ar(imgs[0]) + .68 / ar(imgs[1]))), hA = wA / ar(imgs[0]), wB = wA * .68, hB = wB / ar(imgs[1]); photo(x, imgs[0], W * .945 - wA * .53, y1 + hA * .5, wA, -.04, 11 + sd, px); photo(x, imgs[1], W * .955 - wB * .5, y1 + hA * .5 + hB * .5, wB, .045, 31 + sd, px); }
    else { const wA = Math.min(W * .62, Hr * .94 * ar(imgs[0])), hA = wA / ar(imgs[0]); photo(x, imgs[0], W * .95 - wA * .52, y1 + hA * .53, wA, -.035, 11 + sd, px); }
  } else {
    const y1 = top + h * .78, Hr = H * .965 - y1;
    if (imgs[1]) { const wA = Math.min(W * 1.02, Hr / (.92 / ar(imgs[0]) + .8 / ar(imgs[1]))), hA = wA / ar(imgs[0]), wB = wA * .8, hB = wB / ar(imgs[1]); glue(0, imgs[0], W * .53, y1 + hA * .52, wA, -.05, 11 + sd, px); glue(1, imgs[1], W * .57, y1 + hA * .94 + hB * .5, wB, .045, 31 + sd, px); }
    else { const wA = Math.min(W * 1.3, Hr * .86 * ar(imgs[0])); glue(0, imgs[0], W * .08 + wA * .5, y1 + Hr * .54, wA, -.04, 11 + sd, px); }
  }
}
const loaded = {};
const loadImg = src => loaded[src] || (loaded[src] = new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => { delete loaded[src]; rej(new Error(src)); }; i.src = src; }));
// what a card declares: its poster and its pictures (big = the 1600 px files)
const posterOf = el => JSON.parse(el.dataset.poster);
async function posterImgs(el, big) {
  const p = posterOf(el);
  if (p.obj !== undefined) { const c = rgb(p.ink2), a = rgb(p.paper), tones = [[8, 8, 8], c.map(v => v * .3), c, a, [253, 253, 250]]; for (let k = 0; k < 200; k++) { const r = printObject('d' + p.obj, 250, tones); if (r === WAIT) { await sleep(40); continue; } return r ? [{ obj: r }] : []; } return []; }
  const im = $$('img.shot', el).slice(0, 2).map(i => { if (!big) return i.dataset.mid || i.src; const m = (i.getAttribute('srcset') || '').split(',').map(s => s.trim().split(' ')[0]); return m.length ? new URL(m[m.length - 1], D.baseURI).href : i.src; });
  return (await Promise.all(im.map(s => loadImg(s).catch(() => null)))).filter(Boolean);
}
/* a poster as a still picture inside a box: phone cards, related works */
const cards = [];
const cio = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { cio.unobserve(e.target); e.target.__card.paint(); } }, { rootMargin: '500px 400px' });
class Card {
  constructor(box, o = {}) { this.box = box; this.o = o; this.el = $('.poster', box); this.host = box.closest('[data-poster]'); box.__card = this; box.style.setProperty('--pa', posterOf(this.host).paper); cards.push(this); this.W = 0; if (o.wait) o.wait(() => cio.observe(box)); else cio.observe(box); }
  paint() { const W = this.box.clientWidth, H = this.box.clientHeight; if (!W || (this.W === W && this.H === H)) return this.job; this.done = false; this.W = W; this.H = H; return this.job = this.print(W, H); }
  async print(W, H) {
    const d = Math.min(2, DPR()), p = posterOf(this.host), imgs = this.o.bare ? [] : await posterImgs(this.host, W * d > 900);
    if (this.W !== W) return; const c = this.el; c.width = Math.round(W * d); c.height = Math.round(H * d); const x = c.getContext('2d'); x.scale(d, d); drawPoster(x, W, H, p, imgs, Object.assign({ top: W > H ? H * .07 : W * .06 }, this.o)); this.imgs = imgs; this.done = true; this.box.classList.add('dev');
  }
}
