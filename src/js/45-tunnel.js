/* ---------------- phones: inside the pupil there is a tunnel of posters ---------------- */
// After the dive the visitor keeps falling. Five posters fly past, the sixth fills the screen,
// then it steps back to its place on the wall and its pictures are glued on top.
const DEEP = 6000, TA = 1.18, HIT = .2, TB = .58;  // depth of the last poster in px; seconds: the flight, the blow, the way back
// one line of the name, justified; the letter at place "at" is the wide one
function nameLine(x, T_, X, Y, W, h, gapK, at, amp = .85) { const b = T_.map((_, i) => amp * Math.exp(-Math.pow(i - at, 2) / .7)); for (const it of woodLine(T_, W, h, h * gapK, b)) woodPath(x, it.c, X + it.x, Y + h, it.w, h, it.t); }
// a poster that is only paper, halftone and its name, line after line down to the bottom
function bill(x, W, H, p) {
  x.fillStyle = p.paper; x.fillRect(0, 0, W, H); const C = p.cloud || [1.05, 1.1]; halftone(x, W, H, p.ink2, (u, v) => .96 - 1.2 * Math.hypot((u - C[0]) * W / H * .62, v - C[1]), 8);
  const T_ = [...p.big], M = W * .055, h0 = woodH(T_, W - 2 * M, .05, .35), n = Math.max(2, Math.round((H - 2 * M) / (h0 * 1.1))), g = h0 * .1, h = (H - 2 * M - g * (n - 1)) / n;
  x.fillStyle = p.ink; x.beginPath(); for (let i = 0; i < n; i++) nameLine(x, T_, M, M + i * (h + g), W - 2 * M, h, .05, (i * 1.35 + .4) % T_.length); x.fill();
}
class Tunnel {
  constructor(o) {
    Object.assign(this, o); // host: the pinned opening; sec, pin, wall, track, arts, dots: the works; pop: a canvas above them; hold: how far they stay still after the dive
    this.state = 'far'; this.t = 0; this.rush = 0; this.late = 0; this.c = 0; this.c0 = 0; this.rate = store.get('rm-tunnel') ? 1.25 : 1; this.bits = []; this.hits = 0; this.made = this.ready = false; this.quake = 0;
    const b = this.box = mk('div', 'tun'); b.setAttribute('aria-hidden', 'true'); this.sky = b.appendChild(mk('canvas', 'tun-s')); this.sx = this.sky.getContext('2d');
    this.P = this.arts.map(posterOf); const rnd = mulberry(11);
    // x, y: where it passes, in screens from the centre; d: how deep it hangs; then its tilt
    this.way = [null, [.60, -.27, 4350, -9, -26, 7], [-.62, .27, 3500, 8, 26, -6], [.62, .25, 2650, 10, -27, -6], [-.60, -.25, 1800, -11, 27, 7], [.52, .05, 950, 6, -24, 0]];
    this.el = this.arts.map((a, i) => { const c = mk('canvas', 'tun-p'); c.style.zIndex = i || 0; return c; }); this.el.forEach(c => b.appendChild(c));
    this.stars = Array.from({ length: 84 }, (_, i) => ({ a: rnd() * 6.283, r: 70 + 560 * Math.pow(rnd(), .8), z: rnd(), col: i % 6 ? '' : this.P[i % this.P.length].paper }));
    this.sec.insertBefore(b, this.pin); this.fit();
  }
  fit() {
    // the eye is centred on the small viewport, the paper covers the large one: on phones the address bar comes and goes
    const W = this.W = this.box.clientWidth, H = this.H = this.box.clientHeight, art = $('.work-art', this.arts[0]); this.cy = this.host.clientHeight / 2; this.cw = art.clientWidth; this.ch = art.clientHeight; this.q = Math.max(3, P * 1.5);
    this.sky.width = Math.ceil(W / this.q); this.sky.height = Math.ceil(H / this.q); this.wallTop = this.wall.offsetTop; this.lift = clamp(this.pin.offsetHeight - H + under(), 0, this.hold * .3); this.half = Math.hypot(W / 2, Math.max(this.cy, H - this.cy)); this.made = this.ready = false; if (this.state !== 'far' && this.state !== 'in') this.finish();
  }
  // the posters without pictures: coloured paper and a name. Nothing to download, so they are always ready
  async make() {
    if (this.made || !this.cw) return; this.made = true; const W = this.W, H = this.H;
    for (const i of [5, 4, 3, 2, 1, 0]) {
      const c = this.el[i]; if (!c) continue; const w = i ? this.cw : W, h = i ? this.ch : H, d = Math.min(i ? 1.25 : 1.5, DPR()); c.width = Math.round(w * d); c.height = Math.round(h * d);
      Object.assign(c.style, { width: w + 'px', height: h + 'px', marginLeft: -w / 2 + 'px', marginTop: -h / 2 + 'px' }); const x = c.getContext('2d'); x.scale(d, d);
      if (i) bill(x, w, h, this.P[i]); else { this.dots_ = this.screen(W, H); this.dots1 = this.screen(this.cw, this.ch); this.sheet(x, { x: 0, y: 0, w: W, h: H }, 0); }
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); if (this.W !== W) return;  // one at a time: during the dive there is no idle time to wait for
    }
    this.ready = true;
  }
  // the halftone of the first poster, once for all
  screen(W, H) { const p = this.P[0], d = Math.min(1.5, DPR()), c = mk('canvas'); c.width = Math.round(W * d); c.height = Math.round(H * d); const x = c.getContext('2d'); x.scale(d, d); const C = p.cloud; halftone(x, W, H, p.ink2, (u, v) => 1.02 - 1.2 * Math.hypot((u - C[0]) * W / H * .62, v - C[1]), 8); return c; }
  // the first poster between full screen (k = 0) and its card (k = 1): the lines of its name fold into one, the wooden letters stretch and shrink
  sheet(x, r, k, t = 0) {
    const p = this.P[0], T_ = [...p.big], cw = this.cw, ch = this.ch, W = this.W, H = this.H; x.save(); x.beginPath(); x.rect(r.x, r.y, r.w, r.h); x.clip(); x.fillStyle = p.paper; x.fillRect(r.x, r.y, r.w, r.h);
    if (this.dots_) x.drawImage(this.dots_, r.x, r.y, r.w, r.h); if (this.dots1 && k > .35) { x.globalAlpha = ss(.35, .8, k); x.fillRect(r.x, r.y, r.w, r.h); x.drawImage(this.dots1, r.x, r.y, r.w, r.h); x.globalAlpha = 1; }
    const Mc = cw * .055, hc = Math.min(ch * .46, woodH(T_, cw - 2 * Mc, .05, .55)), tc = cw * .06, Mf = W * .045, tf = 74, n = Math.max(3, Math.round((H - tf) / (woodH(T_, W - 2 * Mf, .04, .3) * 1.55))), gf = H * .014, hf = (H - tf - Mf - gf * (n - 1)) / n;
    const M = lerp(Mf / W, Mc / cw, k) * r.w, w = r.w - 2 * M, h = lerp(hf, hc, k), fold = Math.pow(1 - Math.min(1, k / .86), 1.4), wave = (1 - k) * .85; let y = r.y + lerp(tf, tc, k); x.fillStyle = p.ink;
    x.beginPath(); nameLine(x, T_, r.x + M, y, w, h, .05, (.2 + t * 5) % 4.6 - .3, wave); x.fill(); y += h;
    for (let i = 1; i < n && fold > .02; i++) { y += gf * fold; x.save(); x.translate(r.x + M, y); x.scale(1, fold); x.beginPath(); nameLine(x, T_, 0, 0, w, hf, .05, (i * 1.15 + .2 + t * 5) % 4.6 - .3, .85); x.fill(); x.restore(); y += hf * fold; }
    x.restore();
  }
  // the works are in place: whoever is still pushing gets a moment more, to see the pictures land
  done(p, busy) { return this.state === 'in' ? p > .97 : this.state === 'wall' && this.t > HIT + TB + (busy ? .5 : .06); }
  // p: how far the dive is; R: radius of the pupil; y: how far the page is past the point where the works begin
  step(dt, p, R, y) {
    if (!this.made && p > .02) this.make();
    this.climb(y); if (this.state === 'in') { this.pupil(p, R); return; } const here = y > -this.H * .2;
    // gone too far (the page was dragged by its bar), or the posters are not ready after a while: no show, just the works
    this.late = this.state === 'far' && here && p > .86 && !this.ready ? this.late + dt : 0;
    if (this.state === 'far' && here && (p > .62 && y > this.hold + this.H * .3 || this.late > 1.4)) { this.finish(); return; }
    const S = this.state;
    if (S === 'far') {
      if (p < .44) { this.show(false); this.c = 0; return; }
      this.show(true); this.c = damp(this.c || -1500, lerp(-1500, 700, ss(.44, .66, p)), 9, dt); if (p >= .62 && here && this.ready) { this.state = 'fly'; this.t = 0; this.c0 = this.c; }
    } else if (S === 'fly') {
      const back = p < .58; this.t += (back ? -2.4 : 1 + .5 * this.rush) * dt * this.rate; if (this.t <= 0) { this.state = 'far'; return; }
      const u = clamp(this.t / TA, 0, 1), v0 = 2300 * TA, v1 = 6800 * TA, c1 = DEEP, u2 = u * u, u3 = u2 * u; this.c = (2 * u3 - 3 * u2 + 1) * this.c0 + (u3 - 2 * u2 + u) * v0 + (3 * u2 - 2 * u3) * c1 + (u3 - u2) * v1;
      if (this.t >= TA) { this.land(); return; }
    } else { this.wallStep(dt, p); return; }
    this.fly(dt, R);
  }
  show(on) { if (on === this.on) return; this.on = on; this.box.classList.toggle('on', on); if (on) { this.cy = this.host.clientHeight / 2; this.half = Math.hypot(this.W / 2, Math.max(this.cy, this.H - this.cy)); this.box.style.setProperty('--cy', this.cy + 'px'); } }
  // one frame of the tunnel
  fly(dt, R) {
    const { W, H, c, q, half } = this, F = 900; this.box.style.clipPath = R < half ? `circle(${(R * .97).toFixed(1)}px at 50% ${this.cy.toFixed(1)}px)` : '';
    this.way.forEach((w, i) => {
      const e = this.el[i], Z = c - (w ? w[2] : DEEP), s = F / (F - Z); if (Z > 640 || s < .1) { if (!e.off) { e.off = true; e.style.visibility = 'hidden'; } return; }
      if (e.off !== false) { e.off = false; e.style.visibility = 'visible'; }
      const fog = Math.round(clamp((s - .1) / .17, 0, 1) * 8) / 8; e.style.opacity = fog;
      if (w) { const a = Math.min(0, Z) / 6000 * 1.5, X = w[0] * W, Y = w[1] * H, x = (X * Math.cos(a) - Y * Math.sin(a)) * s, y = (X * Math.sin(a) + Y * Math.cos(a)) * s; e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${(s * .82).toFixed(4)}) perspective(700px) rotateX(${w[5]}deg) rotateY(${w[4]}deg) rotateZ(${(w[3] + Z * .009).toFixed(2)}deg)`; }
      else e.style.transform = `translate3d(0,${((H / 2 - this.cy) * s).toFixed(1)}px,0) scale(${s.toFixed(4)}) rotate(${(Z * .0062).toFixed(2)}deg)`;
    });
    // sparks: the dots of the screen, streaming past
    const x = this.sx, w = this.sky.width, h = this.sky.height, L = 5200, cx = w / 2, cy = this.cy / q, sp = clamp((c - (this.cp === undefined ? c : this.cp)), -400, 400); this.cp = c; x.clearRect(0, 0, w, h);
    for (const k of this.stars) {
      const Z = ((k.z * L + c) % L + L) % L - L + 760, s = F / (F - Z), s2 = F / (F - Z + Math.abs(sp) * 1.6), n = s < .62 ? 1 : s < 1.7 ? 2 : 3, ca = Math.cos(k.a) * k.r / q, sa = Math.sin(k.a) * k.r / q; if (s < .17) continue;
      x.fillStyle = k.col || PAL[s < .26 ? 2 : s < .5 ? 3 : 4]; const m = Math.min(9, Math.ceil(Math.hypot(ca, sa) * (s - s2) / n) + 1); for (let j = 0; j < m; j++) { const r = lerp(s, s2, j / m), v = j ? Math.max(1, n - 1) : n; x.fillRect(Math.round(cx + ca * r - v / 2), Math.round(cy + sa * r - v / 2), v, v); }
    }
  }
  // while the works hold on, the wall climbs slowly: the page never feels stuck
  climb(y) { const k = clamp(y / Math.max(1, this.hold), 0, 1), v = Math.round(this.lift * k * (.35 + .65 * k) * 2) / 2; if (v !== this.up) { this.up = v; this.pin.style.transform = v ? `translate3d(0,${-v}px,0)` : ''; } }
  // the poster has reached the glass
  land() {
    const { sec, wall, pin, pop, W, H } = this, art = $('.work-art', this.arts[0]); this.state = 'wall'; this.t = 0; this.hits = 0; this.bits = []; this.quake = 1; store.set('rm-tunnel', '1'); if (navigator.vibrate) try { navigator.vibrate(14); } catch (e) { /* not allowed: no harm */ }
    this.track.scrollLeft = 0; sec.classList.remove('pre'); sec.classList.add('fly'); this.onland(); wall.style.transform = ''; const pr = pin.getBoundingClientRect(), ar = art.getBoundingClientRect(), wr = wall.getBoundingClientRect();
    const d = this.pd = Math.min(2, DPR()); pop.width = Math.round(W * d); pop.height = Math.round(H * d); Object.assign(pop.style, { display: 'block', top: -pr.top + 'px', width: W + 'px', height: H + 'px' }); this.px = pop.getContext('2d');
    this.to = { x: ar.left - pr.left, y: ar.top, w: ar.width, h: ar.height }; this.oc = [ar.left + ar.width / 2 - wr.left, ar.top + ar.height / 2 - wr.top]; wall.style.transformOrigin = this.oc.map(v => v.toFixed(1) + 'px').join(' ');
    this.home = this.dots.map(b => { const r = b.getBoundingClientRect(); return [r.left - pr.left + r.width / 2, r.top + r.height / 2, r.width]; });
    // the same poster in three layers: paper and name, then the two pictures
    this.card = art.__card; this.pic = []; this.lay = [this.layer(art, -1)]; this.glue(HIT + TB + .02); if (!this.card.done) this.card.paint(); art.style.visibility = 'hidden';
    this.words = [$('.px', $('.works-head', sec)), $('.px', this.arts[0])].filter(e => e && e.__pt).map(e => e.__pt); this.words.forEach(t => { t.on = false; t.rev = 0; t.draw(); }); this.wallStep(0, 1); this.show(false);
  }
  // on a slow line the pictures may come later: they are glued as soon as they are here
  glue(at) { if (!this.card.done || this.pic.length) return; const box = this.card.box; this.pic = this.card.imgs.slice(0, 2).map((im, i) => this.layer(box, i, this.card.imgs)); this.lay.push(...this.pic); this.q0 = at; }
  layer(art, part, imgs = []) {
    const W = art.clientWidth, H = art.clientHeight, d = Math.min(2, DPR()), c = mk('canvas', 'tun-l'), at = []; c.width = Math.round(W * d); c.height = Math.round(H * d); const x = c.getContext('2d'); x.scale(d, d);
    drawPoster(x, W, H, this.P[0], imgs, { top: W * .06, part, at }); if (part >= 0 && at[0]) { c.style.transformOrigin = at[0].map(v => v.toFixed(1) + 'px').join(' '); c.at = at[0]; c.style.visibility = 'hidden'; } art.appendChild(c); return c;
  }
  // the camera steps back, the wall comes together
  wallStep(dt, p) {
    if (p < .6) { this.finish(); return; }
    const t = this.t += dt * this.rate * (1 + .3 * this.rush), { W, H, wall, to } = this, x = this.px, u = clamp((t - HIT) / TB, 0, 1), s = 1.15, e = 1 + (s + 1) * Math.pow(u - 1, 3) + s * (u - 1) * (u - 1), f = Math.min(1, 1 - Math.pow(1 - u, 3));
    x.setTransform(this.pd, 0, 0, this.pd, 0, 0); x.clearRect(0, 0, W, H); this.quake = Math.max(0, this.quake - dt / .26); const sh = this.quake * this.quake * 9, qx = Math.round((Math.random() - .5) * sh), qy = Math.round((Math.random() - .5) * sh);
    // the wall around the poster
    const z = Math.exp(.72 * (1 - e)), dx = W / 2 - (to.x + to.w / 2), dy = H / 2 - (to.y + to.h / 2); wall.style.transform = u < 1 || sh > .4 ? `translate3d(${(dx * (1 - e) + qx).toFixed(1)}px,${(dy * (1 - e) + qy).toFixed(1)}px,0) scale(${z.toFixed(4)})` : '';
    if (u < 1) {
      // squash: the letters ring for a moment, like wood after a blow
      const ring = Math.exp(-t * 9) * Math.sin(t * 46) * .02 * u, r = { x: lerp(0, to.x, e) + qx, y: lerp(0, to.y, e) + qy, w: lerp(W, to.w, e), h: lerp(H, to.h, e) * (1 + ring) }; this.sheet(x, r, f, t);
    } else if (!this.set) { this.set = true; $('.work-art', this.arts[0]).style.visibility = ''; this.puff(to.x + to.w / 2, to.y + to.h * .6, to.w * .5, 12, [this.P[0].paper, this.P[0].ink2, '#fdfdfd']); }
    // the six squares jump from the poster to the title
    this.home.forEach((h, i) => { const v = clamp((t - HIT - .1 - i * .055) / .46, 0, 1), b = this.dots[i]; if (v <= 0) return; if (v >= 1) { if (b.style.opacity !== '') b.style.opacity = ''; b.classList.add('in'); return; } const g = 1 - Math.pow(1 - v, 3), a = h[2] * lerp(3.2, 1, g), X = lerp(W / 2, h[0], g) + Math.sin(v * 3.14) * (i - 2.5) * 26, Y = lerp(H / 2, h[1], g) - Math.sin(v * 3.14) * 60; x.fillStyle = this.P[i].paper; x.fillRect(Math.round(X - a / 2), Math.round(Y - a / 2), Math.round(a), Math.round(a)); });
    // words, then the two pictures: slap, slap
    if (t > HIT + .3) this.words.forEach(w => { w.on = true; }); this.glue(Math.max(t, HIT + TB) + .02); const q = this.pic.length ? t - this.q0 : -1;
    this.pic.forEach((c, i) => { const v = clamp((q - i * .2) / .17, 0, 1); if (v <= 0) return; if (c.style.visibility !== 'visible') c.style.visibility = 'visible'; const g = v * v, k = lerp(1.62, 1, g), a = (i ? -12 : 10) * (1 - g); c.style.transform = v < 1 ? `scale(${k.toFixed(3)}) rotate(${a.toFixed(2)}deg)` : ''; c.style.opacity = Math.min(1, v * 3); if (v >= 1 && this.hits <= i) { this.hits = i + 1; this.quake = .62; this.puff(to.x + c.at[0], to.y + c.at[1], to.w * .46, 16, ['#fdfdfd', '#fdfdfd', this.P[0].paper, '#b4b4b4']); if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) { /* same */ } } });
    if (t > HIT + TB + .1) this.sec.classList.add('told'); this.dust(x, dt); if (this.pic.length ? q > 1.1 : t > 5) this.finish();
  }
  // scraps of paper that jump off at every blow
  puff(x, y, r, n, cols) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 130 + Math.random() * 340; this.bits.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * .8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, s: this.q * (1 + (Math.random() * 2.4 | 0)), l: .3 + Math.random() * .34, c: cols[i % cols.length] }); } }
  dust(x, dt) { const q = this.q; this.bits = this.bits.filter(b => (b.l -= dt) > 0); for (const b of this.bits) { b.vy += 900 * dt; b.vx *= Math.exp(-dt * 2); b.x += b.vx * dt; b.y += b.vy * dt; const s = b.l < .14 ? q : b.s; x.fillStyle = b.c; x.fillRect(Math.round(b.x / q) * q, Math.round(b.y / q) * q, s, s); } }
  finish() {
    if (this.state === 'in') return; this.state = 'in'; this.rate = 1.25; this.show(false); this.box.style.clipPath = ''; $('.work-art', this.arts[0]).style.visibility = ''; const lay = this.lay || [], gone = () => lay.forEach(c => c.remove()); if (this.card && !this.card.done && lay.length) this.card.job.then(gone, gone); else gone(); this.lay = []; this.pic = []; this.set = false; this.bits = []; const w = this.wall.style; w.transform = w.transformOrigin = ''; this.pop.style.display = 'none'; this.dots.forEach(b => { b.style.opacity = ''; b.classList.remove('in'); });
    this.sec.classList.remove('fly', 'told', 'pre'); (this.words || []).forEach(t => { t.on = true; }); this.onland();
  }
  // on the way back the wall is seen through the pupil, smaller and smaller, until the eye closes over it
  pupil(p, R) {
    const half = this.half, s = this.pin.style, w = this.wall.style, whole = () => { if (this.cut) { this.cut = false; s.clipPath = s.pointerEvents = w.transform = w.transformOrigin = ''; } };
    if (p < .44) { whole(); this.state = 'far'; this.c = 0; this.onleave(); return; } if (R >= half || p > .82) { whole(); return; }
    const k = lerp(.16, 1, Math.pow(clamp(R / half, 0, 1), .85)); this.cut = true; s.pointerEvents = 'none'; s.clipPath = `circle(${(R * .97).toFixed(1)}px at 50% ${this.cy.toFixed(1)}px)`; w.transformOrigin = `50% ${(this.cy - this.wallTop).toFixed(1)}px`; w.transform = `scale(${k.toFixed(4)})`;
  }
}
