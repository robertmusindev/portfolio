/* ---------------- a page printed in four colours: the plates come down one by one and slide into register, then the screen closes up and the page is sharp ---------------- */
const PLATE_VS = `#version 300 es
precision highp float; in vec2 a; uniform vec2 uV, uS, uPos; uniform vec3 uRot; uniform float uZ, uPad; out vec2 vUV, vPx;
void main(){
  vec2 q = (a - .5) * (uS + 2. * uPad); vPx = q; vUV = q / uS + .5; vec3 p = vec3(q, uZ); float c = cos(uRot.z), s = sin(uRot.z); p.xy = mat2(c, s, -s, c) * p.xy;
  c = cos(uRot.x); s = sin(uRot.x); p = vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z); c = cos(uRot.y); s = sin(uRot.y); p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  float k = 2200. / (2200. - p.z); vec2 o = p.xy * k + uPos; gl_Position = vec4(o.x / (.5 * uV.x) - 1., 1. - o.y / (.5 * uV.y), 0., 1.);
}`;
const PLATE_FS = `#version 300 es
precision highp float; in vec2 vUV, vPx; out vec4 o; uniform sampler2D uTex; uniform float uK, uCell, uA, uAng, uMode, uDot; uniform vec2 uS; uniform vec3 uInk;
${GL_NOISE}
vec4 cmyk(vec3 c){ float k = pow(1. - max(c.r, max(c.g, c.b)), 1.15); return vec4(clamp((1. - c - k) / max(1e-3, 1. - k), 0., 1.), k); }
void main(){
  if (uMode < .5) { // the sheet, with crop marks and register crosses in its margin
    vec2 p = abs(vPx), h = .5 * uS; float lw = 1.1, m = 0.;
    if (p.x > h.x + 8. && p.x < h.x + 34. && abs(p.y - h.y) < lw || p.y > h.y + 8. && p.y < h.y + 34. && abs(p.x - h.x) < lw) m = 1.;
    vec2 r1 = vec2(vPx.x, p.y - h.y - 24.), r2 = vec2(p.x - h.x - 24., vPx.y), r = length(r1) < length(r2) ? r1 : r2; if (abs(length(r) - 8.) < lw * .8 || max(abs(r.x), abs(r.y)) < 14. && min(abs(r.x), abs(r.y)) < lw * .7) m = 1.;
    o = vec4(mix(vec3(1.), vec3(.05), m * uA), 1.); return;
  }
  if (uMode > 2.5) { if (bay(floor(gl_FragCoord.xy / uDot)) > uA) discard; o = vec4(vec3(.05), 1.); return; }      // the shadow of the sheet
  if (max(abs(vPx.x) - .5 * uS.x, abs(vPx.y) - .5 * uS.y) > 0.) discard;
  if (uMode > 1.5) { o = vec4(texture(uTex, vUV).rgb, uA); return; }                                                // the finished page
  float ca = cos(uAng), sa = sin(uAng); mat2 R = mat2(ca, sa, -sa, ca); vec2 g = R * vPx / uCell, uv = transpose(R) * (floor(g) + .5) * uCell / uS + .5;
  vec4 q = cmyk(texture(uTex, clamp(uv, .002, .998), 1.5).rgb); float v = uK < .5 ? q.w : uK < 1.5 ? q.x : uK < 2.5 ? q.y : q.z, w = fwidth(g.x) * .9, d; vec2 f = fract(g) - .5;
  if (v < .6) { float r = sqrt(v / 3.14159) * 1.03; d = 1. - smoothstep(r - w, r + w, length(f)); } else { float r = sqrt((1. - v) / 3.14159) * 1.03; d = smoothstep(r - w, r + w, length(.5 - abs(f))); }
  if (v < .012) d = 0.; if (v > .985) d = 1.; o = vec4(mix(vec3(1.), uInk, d * uA), 1.);
}`;
const PLATES = [{ ink: [.07, .07, .07], a: .7854 }, { ink: [0, .66, .93], a: .2618 }, { ink: [.93, .05, .55], a: 1.309 }, { ink: [1, .93, .05], a: 0 }];
class Plates {
  constructor(cv, back) { this.back = back; this.gl = null; this.open(cv); }
  open(cv) {
    let gl = null; try { gl = cv.getContext('webgl2', { alpha: false, antialias: true }); } catch (e) { gl = null; } if (!gl) return false; const was = this.gl; this.gl = gl; if (!this.setup()) { this.gl = was; return false; } this.cv = cv;
    keep(cv, () => {}, () => { if (this.cv === cv && this.setup()) this.back(); }, () => { if (this.cv !== cv) return true; const c = cv.cloneNode(false); if (!this.open(c)) return false; cv.replaceWith(c); this.back(); return true; }); return true;
  }
  setup() {
    const gl = this.gl, s = this.s = glsl(gl, PLATE_VS, PLATE_FS, ['uV', 'uS', 'uPos', 'uRot', 'uZ', 'uPad', 'uTex', 'uK', 'uCell', 'uA', 'uAng', 'uMode', 'uInk', 'uDot']); if (!s) return false;
    gl.useProgram(s.p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); if (this.img) this.image(this.img); return true;
  }
  image(img) { const gl = this.gl; this.img = img; gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); this.ar = imW(img) / imH(img); }
  /* s: 0..5, one unit for each step; box: centre and width of the page; mx, my: a little parallax */
  draw(W, H, d, s, box, mx, my) {
    const { gl, cv } = this, u = this.s.u; if (!gl || !this.ar) return; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    const ez = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, w = box.w, h = w / this.ar, flat = ez((s - 3.2) / 1.05), f = 1 - flat, pad = Math.max(30, w * .055), sm = Math.min(1, w / 640);
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(.91, .91, .898, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND);
    gl.uniform2f(u.uV, W, H); gl.uniform2f(u.uS, w, h); gl.uniform1f(u.uDot, (P + 1) * d); const place = (x, y, z, p) => { gl.uniform2f(u.uPos, box.x + x, box.y + y); gl.uniform1f(u.uZ, z); gl.uniform1f(u.uPad, p); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    gl.uniform3f(u.uRot, .9 * f - my * .05 * (.4 + f), mx * .07 * (.4 + f), -.4 * f);
    gl.blendFunc(gl.ONE, gl.ZERO); gl.uniform1f(u.uMode, 3); gl.uniform1f(u.uA, .5); place(16, 22, 0, pad); gl.uniform1f(u.uMode, 0); gl.uniform1f(u.uA, 1 - ez((s - 4.25) / .45)); place(0, 0, 0, pad);
    gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.uniform1f(u.uMode, 1); gl.uniform1f(u.uCell, Math.max(4.2, w / 165));
    PLATES.forEach((p, i) => {
      const t = ez((s - i - .05) / .8), a = clamp((s - i + .75) / .5, 0, 1); if (a <= 0) return; const z = (1 - t) * (260 + i * 90 * sm) * sm, off = 1 - ez((s - i - .55) / .7);
      gl.uniform1f(u.uK, i); gl.uniform1f(u.uAng, p.a); gl.uniform3f(u.uInk, ...p.ink); gl.uniform1f(u.uA, a); place(off * [6, -10, 9, -7][i], off * [-5, 7, 8, -9][i], z, 0);
    });
    const sharp = ez((s - 4.2) / .55); if (sharp > 0) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(u.uMode, 2); gl.uniform1f(u.uA, sharp); place(0, 0, 0, 0); }
  }
}
