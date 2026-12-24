/* ---------------- a site printed one ink at a time: four rollers cross a sheet, then the sheet stands up and the dots close into the finished page ----------------
   everything is traced in one pass by a single shader: the table, the sheet, the rollers with what they are about to print */
const PRESS_FS = `#version 300 es
precision highp float; precision highp int; out vec4 o;
uniform vec2 uC, uH, uTop; uniform float uF, uM, uRad, uLen, uCell, uSharp, uTrim, uLod, uTexW, uGrid, uLift; uniform vec3 uO, uX, uY, uZ, uBg; uniform vec4 uL; uniform sampler2D uT;
const vec3 INK[4] = vec3[4](vec3(.045), vec3(0., .655, .93), vec3(.93, .045, .55), vec3(1., .895, .0));
const float ANG[4] = float[4](.7854, .2618, 1.309, 0.);
vec4 cmyk(vec3 c){ float k = pow(max(0., 1. - max(c.r, max(c.g, c.b))), 1.12); return vec4(clamp((1. - c - k) / max(1e-3, 1. - k), 0., 1.), k); }
vec2 uvOf(vec2 p){ return vec2(p.x / uH.x * .5 + .5, .5 - p.y / uH.y * .5); }
float spot(vec2 g){ vec2 k = cos(6.28318 * g); return .5 - .25 * (k.x + k.y); }                       // 1 in the middle of a cell, 0 at its corners
// one screen of dots: round in the lights, a chequer in the middle, round holes in the darks. ax, ay: how far the page moves from a pixel to the next
float dots(vec2 p, int i, vec2 ax, vec2 ay){
  float c = cos(ANG[i]), s = sin(ANG[i]); mat2 R = mat2(c, s, -s, c); vec2 g = R * p / uCell, uv = uvOf(((floor(g) + .5) * R) * uCell);
  if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return 0.;
  vec4 q = cmyk(textureLod(uT, uv, uLod).rgb); float v = i == 0 ? q.w : i == 1 ? q.x : i == 2 ? q.y : q.z; if (v < .025) return 0.;
  vec2 gr = 1.5708 * sin(6.28318 * g); float w = clamp((abs(dot(gr, R * ax)) + abs(dot(gr, R * ay))) / uCell * .62, .015, .5), t = clamp(1. - v + .4 * v * (v - .5) * (v - 1.), 0., 1.); return smoothstep(t - w, t + w, spot(g));
}
// shadows are dots too, on the grid of the window
float shade(float v){ v = clamp(v, 0., .94); float w = 1.1 / uGrid; return smoothstep(1. - v - w, 1. - v + w, spot(mat2(.7071, .7071, -.7071, .7071) * gl_FragCoord.xy / uGrid)) * smoothstep(0., .03, v); }
float gPx; float line(float d, float w){ float a = gPx * 1.2; return 1. - smoothstep(w - a, w + a, abs(d)); }
// crop marks and register crosses, printed by every roller; the colour strip takes one square from each
float marks(vec2 p){
  vec2 a = abs(p), h = uH; float m = 0., w = .0016, g = .018, l = .05;
  if (a.x > h.x + g && a.x < h.x + g + l) m = max(m, line(a.y - h.y, w)); if (a.y > h.y + g && a.y < h.y + g + l) m = max(m, line(a.x - h.x, w));
  vec2 r1 = vec2(p.x, a.y - h.y - .043), r2 = vec2(a.x - h.x - .043, p.y), r = length(r1) < length(r2) ? r1 : r2; float q = length(r);
  if (q < .06) { m = max(m, line(q - .014, w)); if (max(abs(r.x), abs(r.y)) < .026) m = max(m, max(line(r.x, w * .8), line(r.y, w * .8))); } return m;
}
float strip(vec2 p, int i){ vec2 d = abs(p - vec2(-uH.x + .16 + float(i) * .042, -uH.y - .043)) - .017; float e = max(d.x, d.y); return 1. - smoothstep(-gPx, gPx, e); }
vec3 env(vec3 r){ float a = atan(r.y, r.z); vec3 c = mix(vec3(.34), vec3(.8), max(r.z, 0.)); c += 2.6 * (1. - smoothstep(.09, .15, abs(a + .34))) * smoothstep(-.1, .2, r.z); c += .9 * (1. - smoothstep(.03, .07, abs(a - .32))); return c; }
vec3 paper(vec2 p, float px, vec2 ax, vec2 ay){
  float w = abs(ax.y) + abs(ay.y); vec3 c = vec3(1.); bool page = abs(p.x) < uH.x && abs(p.y) < uH.y;
  if (page && uSharp >= 1.) return textureLod(uT, uvOf(p), max(0., log2(px * uTexW))).rgb;
  float mk = page || uTrim > .6 ? 0. : marks(p) * (1. - uTrim);
  for (int i = 0; i < 4; i++) { float pr = smoothstep(-w, w, p.y - uL[i]); if (pr <= 0.) continue; float d = page ? dots(p, i, ax, ay) : max(mk, strip(p, i) * (1. - uTrim)); c *= mix(vec3(1.), INK[i], d * pr); }
  if (uSharp > 0. && page) c = mix(c, textureLod(uT, uvOf(p), max(0., log2(px * uTexW))).rgb, uSharp); return c;
}
void main(){
  vec3 d = normalize(uX * (gl_FragCoord.x - uC.x) + uY * (gl_FragCoord.y - uC.y) + uZ * uF), acc = vec3(0.); float left = 1., t0 = d.z < -1e-4 ? -uO.z / d.z : 1e4;
  vec2 pp = (uO + d * t0).xy, ax = dFdx(pp), ay = dFdy(pp); float px = t0 / uF; gPx = max(length(ax), length(ay)); float far = smoothstep(uTop.x, uTop.y, gl_FragCoord.y);  // far things dissolve under the title
  for (int i = 0; i < 4; i++) {                                                                       // the rollers, from the nearest
    vec2 oc = vec2(uO.y - uL[i], uO.z - uRad), dv = d.yz; float A = dot(dv, dv), B = dot(oc, dv), h = abs(oc.x * dv.y - oc.y * dv.x) / sqrt(A), C = dot(oc, oc) - uRad * uRad, tm = -B / A; if (tm < uRad * 1.2 || C < uRad * uRad * .6) continue;
    float e = tm / uF, cov = clamp((uRad - h) / e + .5, 0., 1.); if (cov <= 0.) continue; vec3 q = uO + d * ((-B - sqrt(max(0., B * B - A * C))) / A); float a = clamp((uLen - abs(q.x)) / e + .5, 0., 1.) * cov; if (a <= 0.) continue;
    vec3 n = vec3(0., q.y - uL[i], q.z - uRad) / uRad; float th = atan(-n.y, -n.z); if (th < -.6) th += 6.28318; vec2 sp = vec2(q.x, uL[i] - uRad * th); float f = clamp(-dot(d, n), 0., 1.);
    float im = abs(sp.y) < uH.y && abs(q.x) < uH.x ? dots(sp, i, vec2(e, 0.), vec2(0., e / max(.2, f))) : 0.;       // the part of the picture still to come, wrapped around the roller
    vec3 r = reflect(d, n), en = env(r), ink = INK[i];
    if (r.z < -.02) { vec2 g = (q - r * (q.z / r.z)).xy; en = (abs(g.x) < uH.x && abs(g.y) < uH.y && g.y > uL[0] ? textureLod(uT, uvOf(g), 4.).rgb : abs(g.x) < uH.x + uM && abs(g.y) < uH.y + uM ? vec3(1.) : uBg * .8) * .85; }
    float dark = 1. - (.42 + .62 * (.5 + .5 * n.z)) * mix(.55, 1., smoothstep(0., 1.1, q.z / uRad)); vec3 rc = mix(ink, i == 0 ? vec3(.17) : ink * .74, im * .9);
    rc = mix(rc, i == 0 ? vec3(0.) : ink * .15, shade(dark * 1.15) * .92) + en * (.04 + .96 * pow(1. - f, 5.)) + en * (i == 0 ? .075 : .11) * (1. - .5 * im); rc *= mix(.78, 1., smoothstep(0., .012, uLen - abs(q.x)));
    a *= 1. - (far > 0. ? shade(far) + step(.94, far) : 0.); a = clamp(a, 0., 1.); acc += left * a * rc; left *= 1. - a; if (left < .004) break;
  }
  if (left > .004) {
    vec2 hs = uH + uM * (1. - uTrim), e = abs(pp) - hs; float cv = clamp(.5 - max(e.x, e.y) / px, 0., 1.), li = 1.; vec2 sq = abs(pp - vec2(.012, -.018) * (1. + uLift)) - hs; float sd = length(max(sq, 0.)) + min(max(sq.x, sq.y), 0.);
    vec3 tb = uBg * (1. - .34 * exp(-max(sd, 0.) / (.03 + .03 * uLift))), sh = cv > 0. ? mix(tb, paper(pp, px, ax, ay), cv) : tb;
    for (int i = 0; i < 4; i++) { float dy = pp.y - uL[i], r2 = uRad * uRad, k = dy + uRad * .9, ao = r2 / (r2 + dy * dy); li *= 1. - smoothstep(-uRad * .7, uRad * .5, uLen - abs(pp.x)) * (.72 * ao * ao + .3 * exp(-k * k / (r2 * 1.3))); }
    li = mix(1., li, 1. - far); sh = mix(sh, vec3(.05), shade(1. - li) * (1. - cv)); acc += left * sh * mix(1., li, cv);
  }
  o = vec4(acc, 1.);
}`;
class Press {
  constructor(cv, back) { this.back = back; this.gl = null; this.ok = 0; this.open(cv); }
  open(cv) {
    let gl = null; try { gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch (e) { gl = null; } if (!gl) return false; this.gl = gl; this.setup(); this.cv = cv;
    keep(cv, () => {}, () => { if (this.cv === cv) { this.setup(); this.back(); } }, () => { if (this.cv !== cv) return true; const c = cv.cloneNode(false); if (!this.open(c)) return false; cv.replaceWith(c); this.back(); return true; }); return true;
  }
  // the shader compiles in the background where the browser can: nothing waits for it
  setup() {
    const gl = this.gl, sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, p = gl.createProgram(); this.ok = 0; this.psc = gl.getExtension('KHR_parallel_shader_compile'); this.fs = sh(gl.FRAGMENT_SHADER, PRESS_FS);
    gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }')); gl.attachShader(p, this.fs); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); this.p = p;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); if (this.img) this.image(this.img);
  }
  ready() {
    if (this.ok) return this.ok > 0; const gl = this.gl, p = this.p; if (this.psc && !gl.getProgramParameter(p, this.psc.COMPLETION_STATUS_KHR)) return false;
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { this.ok = -1; if (!gl.isContextLost()) console.error(gl.getShaderInfoLog(this.fs) || gl.getProgramInfoLog(p)); return false; }
    const u = this.u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); } gl.useProgram(p); this.ok = 1; return true;
  }
  image(img) { const gl = this.gl; this.img = img; gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); this.ar = imW(img) / imH(img); }
  /* s: 0..5, one unit for each step. v: where things are, in css px: cx, cy, w while it prints, ex, ey, ew at the end, top: where the title ends, yaw and pitch of the table, un: how much the drawing goes on below the window. The page is 1 wide, lies flat and has its top far away */
  draw(W, H, d, s, v) {
    const { gl, cv, u } = this, B = H + v.un, w = Math.round(W * d), h = Math.round(B * d); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const E5 = x => { x = clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); }, hx = .5, hy = .5 / this.ar, M = .095, R = hy / Math.PI, f = E5((s - 3.98) / .84), V = (hy + M) * 2.24, out = hy + M + R * 1.2, L = [0, 1, 2, 3].map(i => { const y = hy + M + R * .4 - (s - i) * V, k = -out - y; return k > 0 ? y - k * k * 3 : y; });
    const pit = lerp(v.pitch, 0, f) - v.my * .045, yaw = lerp(v.yaw, 0, f), orb = v.mx * .06, F = H * d * v.f, D_ = F / (lerp(v.w, v.ew, f) * d), cp = Math.cos(pit), sp = Math.sin(pit), cy = Math.cos(yaw), sy = Math.sin(yaw), co = Math.cos(orb), so = Math.sin(orb), rot = (x, y, z) => [cy * x - sy * y, sy * x + cy * y, z], X = rot(co, sp * so, -cp * so), Y = rot(0, cp, sp), Z = rot(-so, sp * co, -cp * co);
    const close = ss(4.3, 4.9, s), cell = v.cell / v.w * lerp(1, .3, close);
    gl.viewport(0, 0, w, h); gl.uniform2f(u.uC, lerp(v.cx, v.ex, f) * d, (B - lerp(v.cy, v.ey, f)) * d); gl.uniform1f(u.uF, F); gl.uniform2f(u.uH, hx, hy); gl.uniform1f(u.uM, M); gl.uniform1f(u.uRad, R); gl.uniform1f(u.uLen, hx + M + .05); gl.uniform1f(u.uCell, cell); gl.uniform1f(u.uSharp, ss(4.46, 4.88, s)); gl.uniform1f(u.uTrim, ss(4.12, 4.6, s)); gl.uniform1f(u.uLift, ss(4.2, 4.95, s));
    gl.uniform1f(u.uLod, Math.max(0, Math.log2(cell * imW(this.img)) - .4)); gl.uniform1f(u.uTexW, imW(this.img)); gl.uniform1f(u.uGrid, v.grid * d); gl.uniform2f(u.uTop, (B - v.top - v.fade) * d, (B - v.top) * d);
    gl.uniform3f(u.uO, -Z[0] * D_, -Z[1] * D_, -Z[2] * D_); gl.uniform3f(u.uX, ...X); gl.uniform3f(u.uY, ...Y); gl.uniform3f(u.uZ, ...Z); gl.uniform3f(u.uBg, .9098, .9098, .898); gl.uniform4f(u.uL, ...L); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
