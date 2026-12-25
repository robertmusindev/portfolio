/* ---------------- wood type: capitals that can take any width ---------------- */
const CAP = 688, WG = {};
for (const c in GLY) {
  const [f, e, p] = GLY[c]; let x0a = 1e9, x1a = -1e9, x0b = 1e9, x1b = -1e9, top = 0;
  for (let i = 0; i < p.length; i += 4) { x0a = Math.min(x0a, p[i]); x1a = Math.max(x1a, p[i]); x0b = Math.min(x0b, p[i + 1]); x1b = Math.max(x1b, p[i + 1]); top = Math.max(top, p[i + 2], p[i + 3]); }
  WG[c] = { f, e, p, x0a, x0b, wa: x1a - x0a, wb: x1b - x0b, up: Math.max(0, top / CAP - 1.05) && top / CAP - 1 };
}
// adds to the path the glyph c, its ink box at x, w wide, h tall above the baseline; t is the place between the narrow and the wide master
function woodPath(ctx, c, x, base, w, h, t) {
  const g = WG[c]; if (!g || w <= 0) return;
  const { p, f, e } = g, ky = h / CAP, kx = w / (g.wa + (g.wb - g.wa) * t), x0 = g.x0a + (g.x0b - g.x0a) * t;
  const X = i => x + (p[i * 4] + (p[i * 4 + 1] - p[i * 4]) * t - x0) * kx, Y = i => base - (p[i * 4 + 2] + (p[i * 4 + 3] - p[i * 4 + 2]) * t) * ky;
  let s = 0;
  for (const end of e) {
    const n = end - s + 1, at = k => s + ((k % n) + n) % n; let k0 = 0; while (k0 < n && f[at(k0)] !== '1') k0++;
    ctx.moveTo(X(at(k0)), Y(at(k0)));
    for (let k = 1; k <= n; k++) {
      const i = at(k0 + k);
      if (f[i] === '1') ctx.lineTo(X(i), Y(i));
      else { const j = at(k0 + k + 1); if (f[j] === '1') { ctx.quadraticCurveTo(X(i), Y(i), X(j), Y(j)); k++; } else ctx.quadraticCurveTo(X(i), Y(i), (X(i) + X(j)) / 2, (Y(i) + Y(j)) / 2); }
    }
    ctx.closePath(); s = end + 1;
  }
}
const SPACE = .24, EYE = 1.14;  // a space and the eye, in cap heights
const woodW = (c, h, t) => c === ' ' ? h * SPACE : c === '@o' ? h * EYE : (WG[c].wa + (WG[c].wb - WG[c].wa) * t) * h / CAP;
// one justified line: every letter gets the width the line has left, plus what its bias asks for
function woodLine(items, W, h, gap, bias) {
  const n = items.length, rigid = c => c === ' ' || c === '@o', T_ = (u, i) => clamp(u + (bias ? bias[i] : 0), 0, 1);
  const sum = u => { let s = gap * (n - 1); for (let i = 0; i < n; i++) s += woodW(items[i], h, T_(u, i)); return s; };
  let lo = -1.2, hi = 1; for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (sum(m) > W) hi = m; else lo = m; }
  const u = (lo + hi) / 2; let fixed = gap * (n - 1); for (const c of items) if (rigid(c)) fixed += woodW(c, h, 0);
  const k = clamp((W - fixed) / Math.max(1, sum(u) - fixed), .5, 1.3), out = []; let x = 0;  // what the axis cannot give, a light stretch does
  for (let i = 0; i < n; i++) { const c = items[i], t = T_(u, i), w = woodW(c, h, t) * (rigid(c) ? 1 : k); out.push({ c, x, w, t }); x += w + gap; }
  out.w = x - gap; return out;
}
// the height at which a line fills the width with letters of medium width
const woodH = (items, W, gapK, t = .42) => { let s = gapK * (items.length - 1); for (const c of items) s += woodW(c, 1, t); return W / s; };

// ink or paper, nothing in between: the edge of a letter follows the same pixels as the rest of the print
function hard(x, w, h) { const im = x.getImageData(0, 0, w, h), d = new Uint32Array(im.data.buffer), n = d.length; let c = 0; for (let i = 0; i < n; i++) if (d[i] >>> 24 > 250) { c = d[i]; break; } if (!c) return; for (let i = 0; i < n; i++) { const v = d[i]; if (v && v !== c) d[i] = v >>> 24 > 127 ? c : 0; } x.putImageData(im, 0, 0); }

const woods = [];
const wio = new IntersectionObserver(es => { for (const e of es) { const w = e.target.__wood; w.vis = e.isIntersecting; if (w.vis && !w.o.manual) w.on = true; } }, { rootMargin: '0px 0px -8% 0px' });
class Wood {
  constructor(el, o = {}) {
    this.el = el; this.o = Object.assign({ px: P, gap: .055, lead: .075, amp: .62 }, o);
    this.c = mk('canvas', 'pix'); this.c.setAttribute('aria-hidden', 'true'); el.appendChild(this.c); this.x = this.c.getContext('2d', { willReadFrequently: true });
    this.vis = false; this.on = !!(o.instant || RM); this.g = this.on ? 1 : 0; this.wave = Math.random() * 6; this.amp = 0; this.sig = ''; el.__wood = this; woods.push(this); wio.observe(el); this.layout(); el.classList.add('ok');
  }
  lines() { const s = ((this.o.tall ? VH > VW && VW < 700 || VW < 1100 && VH > VW * 1.1 : VW < 700) && this.el.dataset.narrow) || this.el.dataset.wood; return s.split('|').map(l => { const a = []; for (let i = 0; i < l.length; i++) { if (l[i] === '@' && this.o.eye) a.push('@o'); else a.push(l[i]); } return a; }); }
  layout() {
    const W = this.el.clientWidth, o = this.o; if (!W) return; this.W = W;
    const L = this.lines(), hw = this.el.classList.contains('wood-f') && parseFloat(getComputedStyle(this.el).getPropertyValue('--hw')); let hs = L.map(l => o.fixed ? o.fixed() : hw ? W * hw : woodH(l, W, o.gap));  // wood-f: every line as tall as --hw times the width, whatever it says
    if (this.vw !== VW) { this.vw = VW; this.vh = VH; } const cap = this.el.dataset.maxl ? this.vh * +this.el.dataset.maxl : 1e9; hs = hs.map(h => Math.min(h, cap));  // no line taller than this part of the window, whose height on a phone changes with the address bar
    const lead = h => Math.max(8, h * o.lead); let tot = hs.reduce((a, h, i) => a + h + (i ? lead(h) : 0), 0);
    const max = o.maxH ? o.maxH() : this.el.dataset.maxh ? VH * +this.el.dataset.maxh * (VW < 700 ? 1.25 : 1) : 1e9; if (tot > max) { const k = max / tot; hs = hs.map(h => h * k); tot = max; }
    // the canvas reaches above the first line for the eye, and for the accents of its capitals
    const px = o.px, ring = o.eye ? Math.ceil(hs[0] * (EYE - 1) / 2) + px * 2 : 0, over = Math.max(ring, Math.ceil(hs[0] * Math.max(...L[0].map(c => WG[c] ? WG[c].up : 0)) / px) * px); this.over = over;
    let y = over; this.L = L.map((items, i) => { const h = Math.round(hs[i] / px) * px; if (i) y += Math.round(lead(h) / px) * px; const l = { items, h, y, b: items.map(() => 0), ori: items.indexOf('@o') }; y += h; return l; });
    const low = Math.max(ring, ...this.L.map((l, i) => i === L.length - 1 && l.items.includes(',') ? Math.ceil(l.h * .2 / px) * px : 0)); this.H = y + low; const cw = Math.ceil(W / px) + 1, ch = Math.ceil(this.H / px) + 1;
    if (this.c.width !== cw || this.c.height !== ch) { this.c.width = cw; this.c.height = ch; }
    Object.assign(this.c.style, { width: cw * px + 'px', height: ch * px + 'px', marginTop: -over + 'px', marginBottom: -low + 'px' });
    this.col = getComputedStyle(this.el).color; this.sig = ''; this.draw();
  }
  tick(dt) {
    if ((!this.vis && !this.o.always) || this.off) return;
    if (this.on && this.g < 1) this.g = Math.min(1, this.g + dt / (this.o.dur || 1.15));
    if (RM) return;
    const r = this.el.getBoundingClientRect(), near = mouse.real && FINE && mouse.y > r.top - 90 && mouse.y < r.bottom + 90;
    this.amp = damp(this.amp, near ? 1 : 0, near ? 7 : 2.2, dt); this.wave += dt;
    const mx = mouse.x - r.left, my = mouse.y - r.top; let xs = 0;
    for (const l of this.L) {
      const fy = Math.exp(-Math.pow((my - (l.y - this.over + l.h / 2)) / (l.h * 1.1 + 60), 2)), n = l.items.length;
      for (let i = 0; i < n; i++) {
        const cx = l.last ? l.last[i].x + l.last[i].w / 2 : (i + .5) / n * this.W;
        const m = this.amp * this.o.amp * fy * Math.exp(-Math.pow((cx - mx) / (this.W * .15), 2));
        // with nobody around the letters breathe on their own
        const w = (1 - this.amp) * .16 * (1 + Math.sin(this.wave * .9 - i * .85 - l.y * .01));
        l.b[i] = damp(l.b[i], m + w, 9, dt); xs++;
      }
    }
    this.draw();
  }
  draw() {
    const x = this.x, px = this.o.px, q = v => Math.round(v / px), G = this.g; let sig = G.toFixed(3); const boxes = [];
    this.L.forEach((l, li) => {
      const L = woodLine(l.items, this.W, l.h, l.h * this.o.gap, l.b); l.last = L; const n = L.length, o = l.ori < 0 ? 0 : l.ori;
      // letters open one after the other, starting from the eye or from the left
      const gi = i => { if (G >= 1) return 1; const d = Math.abs(i - o) + li * .9, a = clamp((G * (1 + (n + this.L.length) * .1) - d * .1) / .55, 0, 1); return 1 - Math.pow(1 - a, 4); };
      const gap = l.h * this.o.gap;
      if (G < 1) { let xx = L[o].x + L[o].w; for (let i = o + 1; i < n; i++) { const g = gi(i); xx += gap * g; L[i].x = xx; L[i].w *= g; xx += L[i].w; } xx = L[o].x; for (let i = o - 1; i >= 0; i--) { const g = gi(i); L[i].w *= g; xx -= gap * g + L[i].w; L[i].x = xx; } if (l.ori < 0) L[0].w *= gi(0); }
      for (const it of L) { const a = q(it.x), b = q(it.x + it.w); boxes.push([it, a, b, l]); sig += ',' + a + ',' + b; }
      if (l.ori >= 0 && this.o.eye) { const it = L[l.ori]; this.o.eye(it.x + it.w / 2, l.y - this.over + l.h / 2, it.w / 2); }
    });
    if (sig === this.sig) return; this.sig = sig;
    x.clearRect(0, 0, this.c.width, this.c.height); x.fillStyle = this.col; x.beginPath();
    for (const [it, a, b, l] of boxes) if (it.c !== ' ' && it.c !== '@o') woodPath(x, it.c, a, q(l.y + l.h), b - a, l.h / px, it.t);
    x.fill(); hard(x, this.c.width, this.c.height);
  }
}

/* ---------------- pixel type: titles in upper and lower case ---------------- */
const texts = [];
const tio = new IntersectionObserver(es => { for (const e of es) { const t = e.target.__pt; if (!t) continue; t.vis = e.isIntersecting; if (t.vis && !t.o.manual) t.on = true; } }, { rootMargin: '0px 0px -6% 0px' });
const toCanvas = id => { const c = D.createElement('canvas'); c.width = id.width; c.height = id.height; c.getContext('2d').putImageData(id, 0, 0); return c; };
// Safari knows the word "expanded" on a canvas but draws the normal width: there the width has to come from the style of a canvas that is in the page
let thin = -1;
const narrow = m => {
  if (thin < 0) { if ('fontStretch' in m) thin = 0; else { const w = f => { m.font = f; return m.measureText('Mobile').width; }; thin = w('expanded 800 40px Archivo') - w('800 40px Archivo') < 1 ? 1 : 0; } }
  return thin === 1;
};
class PixelText {
  constructor(el, o = {}) {
    this.el = el; this.o = o; this.text0 = (el.dataset.text || el.textContent).trim();
    this.c = mk('canvas', 'pix'); this.c.setAttribute('aria-hidden', 'true'); el.appendChild(this.c); this.x = this.c.getContext('2d');
    this.g = 0; this.on = !!(o.instant || RM); this.rev = this.on ? 1 : 0; this.vis = false; this.W = 0; el.__pt = this; texts.push(this); tio.observe(el);
    this.layout(); el.classList.add('ok');
    (el.closest('a,button') || el).addEventListener('pointerenter', () => this.burst(o.hoverG || .5));
  }
  font(m, fs) {
    const f = `${this.o.w || 800} ${fs}px Archivo, "Arial Black", sans-serif`, c = m.canvas, out = narrow(m) && !c.isConnected;
    if (narrow(m)) c.style.fontStretch = '125%'; if (out) RT.appendChild(c);
    m.font = f; m.font = 'expanded ' + f; if ('fontStretch' in m) m.fontStretch = 'expanded'; if (out) c.remove();  // twice: a browser that does not know the keyword keeps the first one
  }
  layout() {
    const cs = getComputedStyle(this.el), fz = parseFloat(cs.fontSize), s = this.o.scale || (fz > 60 ? Math.max(3, P) : fz < 27 ? Math.max(1, P - 1) : P);
    this.text = (VW < 700 && this.el.dataset.narrow) || this.text0; let fs = Math.max(6, Math.round(parseFloat(cs.fontSize) / s)); const m = this.x; this.font(m, fs);
    // the drawing never gets wider than its box: the box of the parent for one-line titles
    const room = Math.max(24, Math.floor((this.o.nowrap ? this.el.parentElement.clientWidth : this.el.clientWidth) / s) - 8), maxW = this.o.nowrap ? 1e9 : room;
    const widest = re => Math.max(...this.text.split(re).map(w => m.measureText(w).width));
    if (!this.o.free && (this.o.shrink || this.o.nowrap)) { const w0 = widest('|'); if (w0 > room) { fs = Math.max(6, fs * room / w0); this.font(m, fs); } }
    if (!this.o.nowrap) { const ww = widest(/[ |]/); if (ww > room) { fs = Math.max(6, fs * room / ww); this.font(m, fs); } }
    const wrap = lim => { const out = []; for (const para of this.text.split('|')) { let line = ''; for (const w of para.split(' ')) { const tt = line ? line + ' ' + w : w; if (line && m.measureText(tt).width > lim) { out.push(line); line = w; } else line = tt; } out.push(line); } return out; };
    let lines = wrap(maxW);
    // balanced lines: the narrowest width that keeps the same number of lines, so no word is left alone
    if (!this.o.nowrap && lines.length > 1) { let lo = maxW * .4, hi = maxW; for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (wrap(mid).length > lines.length) lo = mid; else hi = mid; } lines = wrap(hi); }
    const mt = m.measureText('ÀÉMgjpq'), asc = Math.ceil(mt.actualBoundingBoxAscent || fs * .92), dsc = Math.ceil(mt.actualBoundingBoxDescent || fs * .24), lh = Math.round(fs * (this.o.lh || 1.04)), pad = 3;
    let W = 0; for (const l of lines) W = Math.max(W, Math.ceil(m.measureText(l).width)); W += pad * 2 + 2; const H = (lines.length - 1) * lh + asc + dsc + pad * 2;
    const b = D.createElement('canvas'); b.width = W; b.height = H; const bx = b.getContext('2d'); this.font(bx, fs); bx.fillStyle = '#fff'; bx.textBaseline = 'alphabetic';
    lines.forEach((l, i) => bx.fillText(l, pad, pad + asc + i * lh));
    const d = bx.getImageData(0, 0, W, H).data, own = this.el.closest('.paper,.ink'), dark = (!!own && own.classList.contains('paper')) !== !!this.o.invert, tones = dark ? [3, 2, 0] : [2, 3, 4], ghost = dark ? [3, 3, 3] : [1, 1, 2];
    const fine = fs < 17; const mkImg = map => { const o = new ImageData(W, H), od = o.data; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255, l = fine ? (a > .7 ? 2 : a > .42 ? 1 : a > .18 ? 0 : -1) : a > .47 ? 2 : -1; if (l >= 0) { const c = PALV[map[l]]; od[i] = c[0]; od[i + 1] = c[1]; od[i + 2] = c[2]; od[i + 3] = 255; } } return o; };
    this.b = toCanvas(mkImg(tones)); this.gh = toCanvas(mkImg(ghost)); this.W = W; this.H = H; this.c.width = W; this.c.height = H;
    Object.assign(this.c.style, { width: W * s + 'px', height: H * s + 'px', marginLeft: -pad * s + 'px', marginTop: -pad * s + 'px', marginBottom: -pad * s + 'px', marginRight: this.o.tight ? -(pad + 2) * s + 'px' : '' });
    this.draw();
  }
  draw() {
    const x = this.x, W = this.W, H = this.H, g = this.g; if (!W) return; x.clearRect(0, 0, W, H); if (this.rev <= 0) return;
    if (g < .01) x.drawImage(this.b, 0, 0);
    else for (let y = 0; y < H;) {
      const bh = 1 + ((Math.random() * Math.max(2, H * .14)) | 0), r = Math.random(); if (r < g * .22) { y += bh; continue; }
      const off = r < g * .8 ? Math.round((Math.random() - .5) * g * Math.min(W, 170) * .35) : 0;
      if (Math.random() < g * .6) x.drawImage(this.gh, 0, y, W, bh, off + Math.round((Math.random() - .5) * 8 * g), y, W, bh);
      x.drawImage(this.b, 0, y, W, bh, off, y, W, bh); y += bh;
    }
    // titles come up dot by dot, like a print in the developer
    if (this.rev < 1) { x.globalCompositeOperation = 'destination-in'; x.fillStyle = bayPat(x, '#000', Math.round(this.rev * 16), 1); x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over'; }
  }
  burst(a = .6) { if (RM || this.rev < 1) return; this.g = Math.max(this.g, a); }
  tick(dt) {
    if (this.on && !this.seen) { this.seen = true; this.el.classList.add('in'); } let d = false; if (this.on && this.rev < 1) { this.rev = Math.min(1, this.rev + dt / .55); d = true; }
    if (this.g > 0) { this.g = Math.max(0, this.g - dt * (this.o.decay || 1.6)); d = true; } if (d) this.draw();
  }
}
