/* ---------------- the wall: posters glued one over the other. Each peels off along a roll and leaves torn scraps at the edges ---------------- */
const GL_NOISE = `
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float b2(vec2 a){ a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
float bay(vec2 a){ return b2(.5 * a) * .25 + b2(a) + .03125; }
`;
const WALL_VS = `#version 300 es
precision highp float;
in vec2 a; uniform vec2 uW, uD, uL; uniform float uC, uRad, uKind; out vec2 vP; out float vT, vTh, vZ;
#define PI 3.14159265
void main(){
  vec2 p = a * uW; vP = p; vZ = 0.; vTh = 0.; vT = 1e5;
  if (uKind < .5) { gl_Position = vec4(a.x * 2. - 1., 1. - a.y * 2., 0., 1.); return; }  // flat
  float t = dot(p, uD) - uC, along = dot(p - .5 * uW, vec2(-uD.y, uD.x)) / length(uW), R = uRad * (1. + .7 * along); vec3 q = vec3(p, 0.);
  if (uKind > 2.5) { vT = t; gl_Position = vec4(a.x * 2. - 1., 1. - a.y * 2., 0., 1.); return; }     // flat, but it knows where the roll is
  if (t > 0.) { vTh = min(t / R, PI); float ex = max(0., t - PI * R); q.xy = p - uD * t + uD * (R * sin(vTh) - ex); q.z = R * (1. - cos(vTh)) + ex * .06; }
  vT = t; vZ = q.z; if (uKind > 1.5) { q.xy += uL * q.z; q.z = 0.; }                 // its shadow on the wall
  float F = 1.9 * max(uW.x, uW.y); vec2 s = (q.xy - .5 * uW) * F / (F - q.z); gl_Position = vec4(s.x / (.5 * uW.x), -s.y / (.5 * uW.y), -q.z / F * .9, 1.);
}`;
// distance from the torn outline, once for each sheet: > .5 comes away, < .5 stays on the wall
const MASK_FS = `#version 300 es
precision highp float; in vec2 vP; out vec4 o; uniform vec2 uW; uniform float uSeed, uM;
${GL_NOISE}
float side(float d, float s, float k){ float a = vn(vec2(s / 190., k)); return d - (a * a * 2.6 - .42) * uM - (vn(vec2(s / 47., k + 9.)) - .5) * uM * .42 - (vn(vec2(s / 9., k + 21.)) - .5) * 9. - (vn(vec2(s / 2.6, k + 33.)) - .5) * 3.; }
void main(){ vec2 p = vec2(vP.x, uW.y - vP.y); float m = min(min(side(p.x, p.y, uSeed), side(uW.x - p.x, p.y, uSeed + 3.)), min(side(p.y, p.x, uSeed + 5.), side(uW.y - p.y, p.x, uSeed + 7.))); o = vec4(vec3(clamp(m / 128. + .5, 0., 1.)), 1.); }`;
const WALL_FS = `#version 300 es
precision highp float; in vec2 vP; in float vT, vTh, vZ; out vec4 o;
uniform vec2 uW, uD; uniform float uMode, uSeed, uPx, uRad; uniform sampler2D uTex, uMask;
${GL_NOISE}
#define PI 3.14159265
void main(){
  if (uMode < .5) { o = texture(uTex, vP / uW); return; }                             // a whole sheet, or the frame of old scraps
  float m = (texture(uMask, vP / uW).r - .5) * 128., th = bay(floor(gl_FragCoord.xy / uPx)), open = smoothstep(-6., 40., vT), rim = (3. + 8. * vn(vP / 13. + uSeed)) * open;
  if (uMode < 1.5) {                                                                  // what stays, with its white torn edge
    float a = 1. - smoothstep(-.6, .6, m - rim * .8 - (1. - open) * 3.); if (a < .01) discard; vec3 c = texture(uTex, vP / uW).rgb; if (m > -rim * .35 && open > .02) c = vec3(.97) - .1 * vn(vP / 3.); o = vec4(c * a, a); return;
  }
  if (uMode < 2.5) { if (m < 0. || vT <= 0. || th > mix(.8, .42, smoothstep(0., uRad * 2., vZ))) discard; o = vec4(0., 0., 0., 1.); return; }
  if (uMode < 3.5 ? vT > 0. : vT <= 0.) discard;                                      // 3: still glued, 4: lifted
  float a = smoothstep(-.6, .6, m); if (a < .01) discard;
  vec3 N = vec3(-uD * sin(vTh), cos(vTh)), L = normalize(vec3(-.45, -.55, .8)), c; float dark;
  if (vTh < PI * .5) { c = texture(uTex, vP / uW).rgb; if (m < rim) c = vec3(.97) - .1 * vn(vP / 3.); dark = 1. - clamp(dot(N, L) * 1.3, 0., 1.); dark *= dark * 1.1; }
  else {                                                                              // the back: plain paper, the print shows through a little
    c = mix(vec3(.965) - .05 * vn(vP / 60.) - .05 * vn(vP / 5.), texture(uTex, vP / uW).rgb, .07); dark = .95 * (1. - clamp(dot(-N, L) / L.z, 0., 1.)) + .16 * smoothstep(PI, PI * .7, vTh) + .1 * smoothstep(uRad * 1.4, 0., vT - PI * uRad); if (m < rim) c = vec3(1.);
  }
  if (th < dark) c *= dark > .8 ? 0. : .12;
  o = vec4(c * a, a);
}`;
function glsl(gl, vs, fs, names) {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram(), V = sh(gl.VERTEX_SHADER, vs), F = sh(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(p, V); gl.attachShader(p, F); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(gl.getShaderInfoLog(V) || gl.getShaderInfoLog(F) || gl.getProgramInfoLog(p)); return null; }
  const u = {}; for (const n of names) u[n] = gl.getUniformLocation(p, n); return { p, u };
}
// where each roll starts: always a corner the card does not cover
const DIRS = [[.86, -.51], [.8, .6], [.5, -.87], [.86, .5], [.7, -.71], [.9, -.44]];
class Wall {
  constructor(cv, n, back) { this.n = n; this.back = back; this.gl = null; this.open(cv); }
  open(cv) {
    let gl = null; try { gl = cv.getContext('webgl2', { alpha: true, antialias: false, depth: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); } catch (e) { gl = null; } if (!gl) return false; const was = this.gl; this.gl = gl; if (!this.setup()) { this.gl = was; return false; } this.cv = cv;
    keep(cv, () => { if (this.cv === cv) this.lost = true; }, () => { if (this.cv === cv && this.setup()) this.back(); }, () => { if (this.cv !== cv) return true; const c = cv.cloneNode(false); if (!this.open(c)) return false; cv.replaceWith(c); this.back(); return true; }); return true;
  }
  setup() {
    const gl = this.gl, n = this.n; this.main = glsl(gl, WALL_VS, WALL_FS, ['uW', 'uD', 'uL', 'uC', 'uRad', 'uKind', 'uMode', 'uSeed', 'uPx', 'uTex', 'uMask']); this.mask = glsl(gl, WALL_VS, MASK_FS, ['uW', 'uKind', 'uSeed', 'uM']); if (!this.main || !this.mask) return false;
    const NX = 84, NY = 54, v = [], ix = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) v.push(i / NX, j / NY); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = j * (NX + 1) + i; ix.push(q, q + 1, q + NX + 1, q + 1, q + NX + 2, q + NX + 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); this.count = ix.length;
    this.tex = Array(n).fill(null); this.msk = Array(n).fill(null); this.fbo = gl.createFramebuffer(); this.gone = -1; this.lost = false; this.frame = this.blit = null; return true;
  }
  blankTex(w, h) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); this.par(gl.LINEAR); return t; }
  par(min) { const gl = this.gl; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
  size(W, H, d) {
    const gl = this.gl; this.W = W; this.H = H; this.d = d; this.cv.width = Math.round(W * d); this.cv.height = Math.round(H * d);
    for (const a of [this.tex, this.msk]) a.forEach((t, i) => { if (t) gl.deleteTexture(t); a[i] = null; }); if (this.frame) gl.deleteTexture(this.frame); this.frame = this.blankTex(this.cv.width, this.cv.height); this.gone = -1;
  }
  // same posters on a smaller canvas, for machines that cannot keep up
  res(d) { const gl = this.gl; this.d = d; this.cv.width = Math.round(this.W * d); this.cv.height = Math.round(this.H * d); gl.deleteTexture(this.frame); this.frame = this.blankTex(this.cv.width, this.cv.height); this.gone = -1; }
  setTex(i, src) {
    const gl = this.gl, { W, H } = this; if (this.tex[i]) gl.deleteTexture(this.tex[i]); const t = this.tex[i] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); this.par(gl.LINEAR_MIPMAP_LINEAR);
    if (!this.msk[i]) {
      const m = this.msk[i] = this.blankTex(Math.round(W), Math.round(H)); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, m, 0); gl.viewport(0, 0, Math.round(W), Math.round(H)); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
      gl.useProgram(this.mask.p); const u = this.mask.u; gl.uniform2f(u.uW, W, H); gl.uniform1f(u.uKind, 0); gl.uniform1f(u.uSeed, i * 17.3 + 2); gl.uniform1f(u.uM, (34 + 8 * i) * clamp(W / 1300, .7, 1.25)); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    this.gone = -1;
  }
  pass(tex, k, mode, kind, C, R) {
    const gl = this.gl, u = this.main.u, D_ = DIRS[k % DIRS.length]; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.msk[k] || null);
    gl.uniform2f(u.uW, this.W, this.H); gl.uniform2f(u.uD, D_[0], D_[1]); gl.uniform2f(u.uL, .42, .5); gl.uniform1f(u.uC, C); gl.uniform1f(u.uRad, R); gl.uniform1f(u.uKind, kind); gl.uniform1f(u.uMode, mode); gl.uniform1f(u.uSeed, k * 17.3 + 2); gl.uniform1f(u.uPx, (P + 1) * this.d); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0); gl.clear(gl.DEPTH_BUFFER_BIT);
  }
  ready(pos) { const i = Math.min(this.n - 1, Math.floor(pos)); return !this.lost && !!this.tex[i] && (i + 1 >= this.n || !!this.tex[i + 1]); }
  /* pos: 0 = first sheet whole, .5 = half torn, 1 = second sheet ... n = bare wall */
  draw(pos) {
    const gl = this.gl; if (!gl || this.lost) return; const { n } = this, i = Math.min(n - 1, Math.floor(pos)), f = clamp(pos - i, 0, 1), { W, H } = this;
    gl.useProgram(this.main.p); gl.uniform1i(this.main.u.uTex, 0); gl.uniform1i(this.main.u.uMask, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    // scraps of the sheets already gone: they change only when another one goes
    if (this.gone !== i) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.frame, 0); gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); let ok = true; for (let k = i - 1; k >= 0; k--) { if (this.tex[k]) this.pass(this.tex[k], k, 1, 0, 0, 1); else ok = false; } gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.gone = ok ? i : -1; }
    gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clearColor(.984, .984, .976, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (i + 1 < n && this.tex[i + 1] && f > 0) this.pass(this.tex[i + 1], i + 1, 0, 0, 0, 1);
    if (!this.tex[i]) return; const D_ = DIRS[i % DIRS.length], cs = [0, W * D_[0], H * D_[1], W * D_[0] + H * D_[1]], a = Math.min(...cs), b = Math.max(...cs), R = Math.min(W, H) * (.05 + .11 * f), C = b + 4 - (b - a + Math.PI * R * 1.5) * f;
    if (f <= 0) { this.pass(this.tex[i], i, 0, 0, 0, 1); if (i > 0) this.passFrame(); return; }
    this.pass(this.tex[i], i, 1, 3, C, R); this.pass(this.tex[i], i, 3, 1, C, R); if (i > 0) this.passFrame(); // scraps of this sheet, its part still glued, the older scraps
    this.pass(this.tex[i], i, 2, 2, C, R); this.pass(this.tex[i], i, 4, 1, C, R);                              // the shadow, then the lifted part
  }
  passFrame() { const gl = this.gl; if (!this.blit) this.blit = glsl(gl, `#version 300 es
in vec2 a; out vec2 v; void main(){ v = a; gl_Position = vec4(a * 2. - 1., 0., 1.); }`, `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D uTex; void main(){ o = texture(uTex, v); }`, ['uTex']); gl.useProgram(this.blit.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.frame); gl.uniform1i(this.blit.u.uTex, 0); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_SHORT, 0); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.main.p); }
}
