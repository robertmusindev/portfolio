/* ---------------- WebGL engine: one context, many small pixel views ---------------- */
// a graphics card can take a drawing surface back: a driver that restarts, a phone put to sleep. When it returns, or after a while on a new canvas, everything is made again
let again = 0;
function keep(cv, gone, back, fresh) {
  let t = 0; const retry = () => { if (D.hidden) t = setTimeout(retry, 1200); else if (again++ < 12 && !fresh()) t = setTimeout(retry, 1000 * again); };
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); gone(); clearTimeout(t); t = setTimeout(retry, 3000); });
  cv.addEventListener('webglcontextrestored', () => { clearTimeout(t); back(); });
}
const WAIT = 'wait';
// ten characters of a 5x7 face, from light to dark, for the ASCII screen
const ASCII = [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 4], [0, 0, 4, 0, 0, 4, 0], [0, 0, 0, 14, 0, 0, 0], [0, 0, 14, 0, 14, 0, 0], [0, 4, 4, 31, 4, 4, 0], [0, 21, 14, 31, 14, 21, 0], [10, 10, 31, 10, 31, 10, 10], [24, 25, 2, 4, 8, 19, 3], [14, 17, 23, 21, 23, 16, 14]];
const SCREENS = 5;
const screen_ = { a: clamp(+(store.get('rm-retino') || 0), 0, SCREENS - 1) | 0, b: 0, r: 0, x: 0, y: 0, on: false }; screen_.b = screen_.a;
const E = (() => {
  let cv = null, gl = null, PSC = null, lost = false, progs = {}, letters = null, back = null;
  const NAMES = ['uR', 'uM', 'uOff', 'uWc', 'uRot', 'uT', 'uS', 'uH', 'uG', 'uK', 'uSeed', 'uX', 'uZoom', 'uMelt', 'uShad', 'uScr', 'uGly', 'uAsc', 'uEye', 'uOpen', 'uPup'];
  // where the browser can, shaders compile in the background: a view whose program is not ready yet waits a frame instead of freezing the page
  function setup() {
    lost = false; progs = {}; PSC = gl.getExtension('KHR_parallel_shader_compile');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    tex(0, letters || { data: new Uint8Array(1), w: 1, h: 1 });
    const a = new Uint8Array(60 * 8); ASCII.forEach((g, i) => g.forEach((r, y) => { for (let x = 0; x < 5; x++) if (r >> (4 - x) & 1) a[y * 60 + i * 6 + x] = 255; })); tex(1, { data: a, w: 60, h: 8 }, gl.NEAREST); if (back) back();
  }
  function open() {
    const c = D.createElement('canvas'); c.width = c.height = 64; let g = null;
    try { g = c.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); } catch (e) { g = null; }
    if (!g) return false; cv = c; gl = g; keep(c, () => { if (cv === c) lost = true; }, () => { if (cv === c) setup(); }, () => cv !== c || open()); setup(); return true;
  }
  function begin(key) {
    const v = gl.createShader(gl.VERTEX_SHADER), f = gl.createShader(gl.FRAGMENT_SHADER), pr = gl.createProgram();
    gl.shaderSource(v, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'); gl.compileShader(v); gl.shaderSource(f, FS(key)); gl.compileShader(f);
    gl.attachShader(pr, v); gl.attachShader(pr, f); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); return { wait: true, pr, f };
  }
  function finish(p) {
    if (!gl.getProgramParameter(p.pr, gl.LINK_STATUS)) { if (!lost) console.error(gl.getShaderInfoLog(p.f) || gl.getProgramInfoLog(p.pr)); return null; }
    const u = {}; for (const n of NAMES) u[n] = gl.getUniformLocation(p.pr, n); gl.useProgram(p.pr); gl.uniform1i(u.uGly, 0); gl.uniform1i(u.uAsc, 1); return { pr: p.pr, u };
  }
  function prog(key) {
    if (lost) return WAIT; let p = progs[key]; if (p === undefined) p = progs[key] = begin(key);
    if (p && p.wait) { if (PSC && !gl.getProgramParameter(p.pr, PSC.COMPLETION_STATUS_KHR)) return WAIT; p = progs[key] = finish(p); }
    return p;
  }
  function warm(keys) { if (PSC && !lost) for (const k of keys) if (progs[k] === undefined) progs[k] = begin(k); }
  function tex(unit, src, filter) {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    if (src.data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, src.w, src.h, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, src.data); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter || gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  }
  // v: a view; draws it on the shared canvas, then copies it where it belongs
  function draw(v, M, off) {
    if (lost || gl.isContextLost()) return WAIT; const p = prog(v.prog); if (!p) return false; if (p === WAIT) return WAIT;  // without the card the last picture stays
    if (cv.width < v.w || cv.height < v.h) { cv.width = Math.max(cv.width, v.w); cv.height = Math.max(cv.height, v.h); }
    gl.useProgram(p.pr); gl.viewport(0, 0, v.w, v.h); const u = p.u, o = v.u, k = 1 / v.px;
    gl.uniform2f(u.uR, v.w, v.h); gl.uniform2f(u.uM, M[0], M[1]); gl.uniform2f(u.uOff, off[0], off[1]); gl.uniform2f(u.uRot, o.rx, o.ry);
    const own = v.scr !== undefined; gl.uniform4f(u.uScr, own ? v.scr : screen_.a, own ? v.scr : screen_.b, screen_.on && !own ? screen_.r * k : -1, 0); gl.uniform2f(u.uWc, screen_.x * k, screen_.y * k);
    gl.uniform1f(u.uT, T + v.seed * 97); gl.uniform1f(u.uS, o.S); gl.uniform1f(u.uH, o.H); gl.uniform1f(u.uG, o.G); gl.uniform1f(u.uK, v.k); gl.uniform1f(u.uSeed, v.seed); gl.uniform1f(u.uX, o.X); gl.uniform1f(u.uZoom, o.zoom); gl.uniform1f(u.uMelt, o.melt); gl.uniform1f(u.uShad, o.shad);
    if (v.eye) { gl.uniform4f(u.uEye, v.eye.x * k, v.h - v.eye.y * k, v.eye.r * k, 0); gl.uniform1f(u.uOpen, v.eye.open); gl.uniform1f(u.uPup, v.eye.pup); }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const x = v.ctx, all = (how, c) => { x.globalCompositeOperation = how; x.fillStyle = c; x.fillRect(0, 0, v.w, v.h); x.globalCompositeOperation = 'source-over'; };
    x.clearRect(0, 0, v.w, v.h); if (v.tint) all('source-over', '#000'); x.drawImage(cv, 0, cv.height - v.h, v.w, v.h, 0, 0, v.w, v.h);
    // a colour laid over the picture touches only its white. It is mixed here because a CSS blend over a canvas can fail in Safari: it showed a plain square
    if (v.tint) all('multiply', v.tint);
    return true;
  }
  // the letters some objects carry on their faces: drawn once the font is here, kept for the day the card comes back
  return open() ? { prog, draw, warm, letters(c) { letters = c; if (!lost) tex(0, c); }, set onback(f) { back = f; } } : null;
})();
if (!E) RT.classList.add('nogl');

// letters need smaller dots to stay readable
const signs = () => screen_.b === 4 || (screen_.on && screen_.a === 4);
/* change of screen: it spreads from a point over the whole page */
function setRetino(i, x, y) {
  if (i === screen_.b && !screen_.on) return; screen_.a = screen_.b; screen_.b = i; screen_.x = x; screen_.y = y; screen_.r = RM ? 1e5 : 0; screen_.on = true; store.set('rm-retino', i);
  $$('[data-retino]').forEach(b => { b.checked = +b.dataset.retino === i; }); views.forEach(v => { v.dirty = true; v.fit(); });
}
function stepRetino(dt) { if (!screen_.on) return; screen_.r += dt * (420 + screen_.r * 2.6); if (screen_.r > Math.hypot(VW, VH) * 1.15) { screen_.a = screen_.b; screen_.on = false; views.forEach(v => v.fit()); } views.forEach(v => { v.dirty = true; }); }

/* ---------------- views ---------------- */
const HQ = /[?&]hq\b/.test(location.search);  // ?hq keeps full detail whatever the speed
const views = [];
if (E) E.onback = () => views.forEach(v => { v.dirty = true; });
const vio = new IntersectionObserver(es => { for (const e of es) { const v = e.target.__view; if (v) { v.vis = e.isIntersecting; v.dirty = true; } } }, { rootMargin: '80px 0px' });
class View {
  constructor(box, prog, o = {}) {
    this.box = box; this.el = $('canvas', box) || box.appendChild(mk('canvas', 'pix')); this.ctx = this.el.getContext('2d'); this.prog = prog; this.o = o; this.seed = o.seed === undefined ? Math.random() : o.seed; this.k = o.k || 0; this.px = P;
    this.u = { S: 0, H: 0, G: 0, X: o.x || 1, zoom: o.zoom || 1, melt: o.melt || 0, shad: o.shad === undefined ? .5 : o.shad, rx: 0, ry: 0 };
    this.extra = RM || HQ ? 0 : 3; this.min = 0; this.next = 0; this.heavy = 0; this.rest = 0; this.acc = 0; this.vis = false; this.dirty = true; this.w = this.h = this.mx = this.my = 0; this.hover = 0; this.spin = this.seed * 9; this.vx = this.vy = 0; this.drag = false; this.eye = null; this.gate = true;
    box.__view = this; views.push(this); vio.observe(box); this.fit();
    box.addEventListener('pointerenter', () => { this.hover = 1; }); box.addEventListener('pointerleave', () => { this.hover = 0; });
    if (o.grab) this.grab(o.grab === true ? box : o.grab);
  }
  // objects can be taken and spun: they keep some of the push and come back
  grab(el) {
    let lx = 0, ly = 0; el.classList.add('grab');
    el.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; this.drag = true; lx = e.clientX; ly = e.clientY; if (e.pointerType === 'mouse') { el.setPointerCapture(e.pointerId); e.preventDefault(); } });
    el.addEventListener('pointermove', e => { if (!this.drag) return; const dx = e.clientX - lx, dy = e.clientY - ly; lx = e.clientX; ly = e.clientY; this.vx = dx * .5; this.vy = dy * .5; this.u.rx += dx * .009; this.u.ry += dy * .009; });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => { this.drag = false; });
  }
  fit() {
    const full = this.o.full, r = full ? null : this.box.getBoundingClientRect(), px = this.px = (this.o.px ? this.o.px() : signs() ? Math.max(1, P - 1) : P) + this.extra, w = Math.max(2, Math.ceil((full ? VW : r.width) / px)), h = Math.max(2, Math.ceil((full ? VH : r.height) / px));
    if (w !== this.w || h !== this.h) { this.w = w; this.h = h; this.el.width = w; this.el.height = h; this.el.style.width = w * px + 'px'; this.el.style.height = h * px + 'px'; this.dirty = true; }
  }
  render(dt) {
    if (!E) return false; const full = this.o.full, r = full ? { left: 0, top: 0, width: VW, height: VH } : this.box.getBoundingClientRect(), u = this.u;
    if (!this.eye) {
      const sx = Math.max(r.width, 260) * .7, sy = Math.max(r.height, 260) * .7;
      this.mx = damp(this.mx, clamp((mouse.x - r.left - r.width / 2) / sx, -1, 1), 5, dt); this.my = damp(this.my, clamp(-(mouse.y - r.top - r.height / 2) / sy, -1, 1), 5, dt);
      if (!this.drag) { u.rx += this.vx * dt * .5; u.ry += this.vy * dt * .5; this.vx *= Math.exp(-dt * 2.2); this.vy *= Math.exp(-dt * 3); u.ry = damp(u.ry, 0, .9, dt); if (Math.abs(this.vx) < .5) u.rx = damp(u.rx, Math.round(u.rx / 6.2832) * 6.2832, .7, dt); }
      u.H = damp(u.H, this.hover, 6, dt); this.spin += dt * (1 + 1.2 * u.H) + Math.abs(vel) * .003; u.S = this.spin;
    }
    return E.draw(this, [this.mx, this.my], [Math.round(r.left / this.px), Math.round(r.top / this.px)]);
  }
}
let vel = 0;

/* ---------------- an eye with a mind of its own ---------------- */
class Eye {
  constructor(o = {}) {
    this.x = this.y = 0; this.r = 100; this.o = Object.assign({ base: .6 }, o); this.open = o.shut ? 0 : this.o.base; this.pup = .4; this.gx = this.gy = 0; this.tx = this.ty = 0; this.mood = 0; this.want = null;
    this.blinkT = 2 + Math.random() * 3; this.blink = 0; this.wake = 0; this.pokes = 0; this.pokeT = -9; this.roll = 0; this.next = 0; this.shut = !!o.shut; this.dil = 0; this.look = null; this.lid = 1; this.force = 0;
  }
  doBlink(n = 1) { if (this.blink <= 0) { this.blink = 1; this.twice = n > 1; } }
  poke() { this.doBlink(); this.wake = .5; this.pokes = T - this.pokeT < 1.2 ? this.pokes + 1 : 1; this.pokeT = T; if (this.pokes >= 5) { this.pokes = 0; this.roll = 1; } }
  // sx, sy: where the eye is on screen
  step(dt, sx = this.x, sy = this.y) {
    if (RM) { this.open = this.shut ? 0 : this.want === null ? this.o.base : this.want; this.gx = this.gy = 0; return; }  // reduced motion: open and still
    const quiet = T - Math.max(lifeT, this.born || 0), awake = quiet < 11 || this.want !== null;
    if (this.asleep && awake) { this.asleep = false; this.wake = .8; }
    // gaze: the pointer, a place somebody asked for, or here and there
    let gx, gy;
    if (this.look) { gx = this.look[0]; gy = this.look[1]; }
    else if (mouse.real && T - mouse.t < (FINE ? 6 : 1.6)) { gx = clamp((mouse.x - sx) / Math.max(260, VW * .42), -1, 1); gy = clamp(-(mouse.y - sy) / Math.max(220, VH * .5), -1, 1); }
    else { if (T > this.next) { this.next = T + .7 + Math.random() * 1.9; const a = Math.random() * 6.283, m = Math.random() < .3 ? 0 : .35 + Math.random() * .55; this.tx = Math.cos(a) * m; this.ty = Math.sin(a) * m * .7; } gx = this.tx; gy = this.ty; }
    if (this.roll > 0) { this.roll = Math.max(0, this.roll - dt / 1.1); const a = Math.PI * (.5 + (1 - this.roll) * 2); gx = Math.cos(a) * .95; gy = Math.sin(a) * .95; }
    const kk = this.roll > 0 ? 18 : 11; this.gx = damp(this.gx, gx, kk, dt); this.gy = damp(this.gy, gy, kk, dt);
    // lids: base opening, surprise, sleep, then the blink on top
    this.wake = Math.max(0, this.wake - dt); let t = this.o.base + (this.gy > 0 ? .1 : .06) * this.gy;
    if (this.want !== null) t = this.want; else if (this.wake > 0) t = Math.min(.97, this.o.base + .34); else if (quiet > 11) { const s = ss(11, 17, quiet); t = lerp(t, .13 + .05 * Math.sin(T * .9), s); if (quiet > 19) { t = 0; this.asleep = true; } }
    if (this.shut) t = 0;
    this.lid = damp(this.lid, t, this.wake > 0 || this.want !== null ? 14 : 7, dt);
    if (this.blink > 0) { this.blink = Math.max(0, this.blink - dt / .3); if (!this.blink && this.twice) { this.twice = false; this.blink = 1; } }
    else if (!this.asleep && !this.shut && this.want === null) { this.blinkT -= dt; if (this.blinkT < 0) { this.blinkT = 2.4 + Math.random() * 4.6; this.doBlink(Math.random() < .18 ? 2 : 1); } }
    const b = this.blink, shut = b > 0 ? (b > .62 ? 1 - (b - .62) / .38 : b > .5 ? 1 : b / .5) : 0; this.open = clamp(this.lid * (1 - shut * shut * (3 - 2 * shut)), 0, 1);
    const pu = .4 + .018 * Math.sin(T * .9) + .24 * this.dil - (this.wake > 0 ? .08 : 0); this.pup = damp(this.pup, pu, 6, dt);
  }
}
/* the same eye in plain 2D, for the logo, for the icon, and for browsers without WebGL. bg: colour of the pupil, fg: colour of the lids */
function eye2d(x, cx, cy, r, open, gx, gy, fg, bg) {
  x.fillStyle = fg; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); const c = r * .84, h = r * .8 * open;
  if (open < .08) { x.strokeStyle = bg; x.lineWidth = Math.max(1, r * .1); x.beginPath(); x.moveTo(cx - c, cy); x.quadraticCurveTo(cx, cy + r * .28, cx + c, cy); x.stroke(); return; }
  x.save(); x.beginPath(); x.moveTo(cx - c, cy); x.quadraticCurveTo(cx, cy - h * 2, cx + c, cy); x.quadraticCurveTo(cx, cy + h * 2, cx - c, cy); x.closePath(); x.fillStyle = bg; x.fill(); x.clip();
  x.fillStyle = fg; x.beginPath(); x.arc(cx + gx * r * .34, cy - gy * r * .3, r * .44, 0, 7); x.fill(); x.fillStyle = bg; x.beginPath(); x.arc(cx + gx * r * .38, cy - gy * r * .34, r * .24, 0, 7); x.fill(); x.restore();
}
/* letters and signs that some objects carry on their faces */
function glyphAtlas() {
  const c = D.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  ['RM', '<', '/', '>', '@', '#', '{', '}'].forEach((ch, i) => { x.font = `800 ${i ? 46 : 27}px Archivo, "Arial Black", sans-serif`; x.fillText(ch, 32 + i * 64, 35); }); return c;
}
