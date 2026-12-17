{
'use strict';
const D = document, RT = D.documentElement;
const $ = (s, r = D) => r.querySelector(s), $$ = (s, r = D) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
const MAIL = 'info@robertmusin.dev';
const PAL = ['#000000', '#1c1c1c', '#5f5f5f', '#b4b4b4', '#fdfdfd'];
const PALV = [[0, 0, 0], [28, 28, 28], [95, 95, 95], [180, 180, 180], [253, 253, 253]];
const SP = 12;
let VW = innerWidth, VH = innerHeight, T = 0;
const pick = () => VW < 700 ? 2 : VW < 1700 ? 3 : 4;
let P = pick();
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const mulberry = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
if (FINE) RT.classList.add('fine');
RT.style.setProperty('--px', P + 'px');

const mouse = { x: VW * .5, y: VH * .42, moved: true, t: 0, real: false };
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = true; mouse.t = T; mouse.real = true; if (e.pointerType === 'mouse') RT.classList.add('moved'); }, { passive: true });
// the custom cursor hides when the mouse leaves the page, instead of staying stuck at the edge
document.documentElement.addEventListener('mouseleave', () => RT.classList.remove('moved'));
addEventListener('blur', () => RT.classList.remove('moved'));

/* ---------------- dot grid (fixed, reacts to the cursor) ---------------- */
const grid = (() => {
  const cv = $('#grid'), x = cv.getContext('2d');
  let w = 0, h = 0, lx = -1e9, ly = -1e9, pz = null;
  function fit() { w = Math.ceil(VW / P) + 1; h = Math.ceil(VH / P) + 1; cv.width = w; cv.height = h; cv.style.width = w * P + 'px'; cv.style.height = h * P + 'px'; draw(true); }
  function draw(force) {
    const mx = mouse.x / P, my = mouse.y / P;
    if (!force && Math.abs(mx - lx) < .4 && Math.abs(my - ly) < .4) return;
    lx = mx; ly = my; x.clearRect(0, 0, w, h);
    const Rr = FINE && !RM && mouse.real ? 30 : 0, lit = [[], [], []];
    // the ring: radius grows fast then slows, its band thins as it goes
    const k = pz ? Math.min(1, pz.t / 1.15) : 0, ringR = pz ? (1 - Math.pow(1 - k, 3)) * Math.hypot(w, h) * .62 : 0, band = 6 + 10 * (1 - k);
    for (let j = 0; j < h; j += SP) for (let i = 0; i < w; i += SP) {
      let px = i, py = j, lv = 0;
      if (pz) {
        const dx = i - pz.x, dy = j - pz.y, d = Math.hypot(dx, dy), e = Math.abs(d - ringR);
        if (e < band) {
          const f = 1 - e / band;
          if (d > .01) { px = Math.round(i + dx / d * f * 3); py = Math.round(j + dy / d * f * 3); }
          lv = f > .55 ? 2 : (f > BAY[((j / SP) & 3) * 4 + ((i / SP) & 3)] / 16 ? 1 : 0);
        }
      }
      if (Rr) {
        const dx = i - mx, dy = j - my, d = Math.hypot(dx, dy);
        if (d < Rr) {
          const f = 1 - d / Rr, push = f * f * 5;
          if (d > .01) { px = Math.round(i + dx / d * push); py = Math.round(j + dy / d * push); }
          lv = Math.max(lv, f > .66 ? 2 : (f > BAY[((j / SP) & 3) * 4 + ((i / SP) & 3)] / 16 * .95 ? 1 : 0));
        }
      }
      lit[lv].push(px, py);
    }
    for (let k = 0; k < 3; k++) { x.fillStyle = PAL[2 + k]; const a = lit[k]; for (let n = 0; n < a.length; n += 2) x.fillRect(a[n], a[n + 1], 1, 1); }
  }
  function pulse(cx, cy) { if (!RM) pz = { x: cx / P, y: cy / P, t: 0 }; }
  function step(dt) { if (!pz) return; pz.t += dt; if (pz.t > 1.2) pz = null; draw(true); }
  return { fit, draw, pulse, step };
})();

/* ---------------- shaders ---------------- */
const COMMON = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uR, uM, uOff;
uniform float uT, uS, uH, uG, uI, uK, uSeed, uB, uSp, uX;
uniform vec4 uRect, uRect2;
uniform sampler2D uCol, uGear, uGly, uShot, uShot2;
#define TAU 6.2831853
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float vnp(vec2 p, float per){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float i0 = mod(i.x, per), i1 = mod(i.x + 1., per);
  return mix(mix(h21(vec2(i0, i.y)), h21(vec2(i1, i.y)), f.x), mix(h21(vec2(i0, i.y + 1.)), h21(vec2(i1, i.y + 1.)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; } return s; }
float b2(vec2 a){ a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
float bay(vec2 a){ return b2(.5 * a) * .25 + b2(a); }
float paper(vec2 fc, vec4 r, float L, inout float cut){
  vec2 a = r.xy, b = r.zw;
  vec2 so = fc + vec2(-5., 7.);
  if (so.x > a.x && so.x < b.x && so.y > a.y && so.y < b.y) {
    L *= .35;
    // a shadow falling on a print already in colour is drawn as dithered black dots
    if (cut > .5 && bay(fc) < .55) { cut = 0.; L = 0.; }
  }
  if (fc.x > a.x - 1. && fc.x < b.x + 1. && fc.y > a.y - 1. && fc.y < b.y + 1.) {
    if (fc.x < a.x || fc.x > b.x || fc.y < a.y || fc.y > b.y) { cut = 0.; L = .74; }
    else cut = 1.;
  }
  return L;
}
float lvl(float i){ return i < .5 ? 0. : i < 1.5 ? .1098 : i < 2.5 ? .3725 : i < 3.5 ? .7059 : .9922; }
vec3 dith(float v, vec2 fc){ v = clamp(v, 0., 1.) * 4.; float i = floor(v) + step(bay(fc) + .03125, fract(v)); return vec3(lvl(min(i, 4.))); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float sst(float a, float b, float x){ return smoothstep(a, b, x); }
float sdSeg2(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
float edgeD(vec2 fc){ return min(min(fc.x, uR.x - fc.x), min(fc.y, uR.y - fc.y)); }
float tornN(vec2 fc){ return 2. + vn(vec2((fc.x + fc.y) * .09, uSeed * 13.)) * 5. + vn(vec2((fc.x - fc.y) * .45, uSeed * 7. + 5.)) * 1.8; }
`;

const EYE = `
float scl(vec3 n, float ci){
  vec2 sp = n.xy * 2.3 + n.z * .7;
  float L = .97;
  float v1 = 1. - abs(fbm(sp * 2.6 + 11.) * 2. - 1.);
  float v2 = 1. - abs(fbm(sp * 5.2 + 2.7) * 2. - 1.);
  float per = 1. - sst(.15, .9, ci);
  L -= (sst(.86, .97, v1) * .62 + sst(.9, .98, v2) * .36) * per;
  L -= .2 * sst(.5, .82, fbm(n.xy * 2.4 + 5.)) * (.4 + .6 * per);
  return L;
}
float irisL(float ir, float a, float pr){
  float u = a / TAU;
  float fib = vnp(vec2(u * 24., ir * 2.6), 24.) * .3 + vnp(vec2(u * 64., ir * 4.), 64.) * .4 + vnp(vec2(u * 150., ir * 9.), 150.) * .3;
  float L = .42 + (fib - .5) * .66;
  L += .2 * sst(pr + .06, pr + .2, ir) * (1. - sst(.6, .68, ir));
  L -= .17 * sst(.69, .72, ir) * (1. - sst(.78, .82, ir));
  L -= .42 * sst(.84, .99, ir);
  float zz = .64 + .022 * sin(a * 15.);
  L += .2 * exp(-pow((ir - zz) * 42., 2.));
  L -= .24 * sst(.6, .8, vnp(vec2(u * 18., ir * 5. + 3.), 18.)) * sst(.7, .74, ir) * (1. - sst(.86, .9, ir));
  L -= .34 * (1. - sst(pr, pr + .07, ir));
  return L;
}
vec4 gearAt(vec2 p, vec2 c, float r, float a){
  vec2 uv = rot(a) * (p - c) / r * .5 + .5;
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return vec4(0.);
  return texture2D(uGear, uv);
}
float collage(vec2 ps, float asp){
  float k = min(1., 1.6 / asp);
  vec2 tu = ps * k;
  vec2 uv = vec2(tu.x / 1.6 + .5, .5 - tu.y) - uM * vec2(.006, -.006);
  return pow(texture2D(uCol, clamp(uv, .001, .999)).r, 1.12) * .8;
}
float felineL(vec2 p){
  vec2 rp = p - vec2(0., .02);
  vec2 dir = rot(.5 + .35 * rp.y) * normalize(rp + vec2(.001));
  vec2 fp = vec2(dot(p, dir), dot(p, vec2(-dir.y, dir.x)));
  float fur = vn(vec2(fp.x * 18., fp.y * 170.)) * .5 + vn(vec2(fp.x * 40., fp.y * 360.)) * .3 + vn(vec2(fp.x * 7., fp.y * 60.)) * .2;
  float tone = .5 + .5 * vn(p * 3.5 + uSeed * 9.);
  float L = .16 + .44 * fur * (.45 + .55 * tone);
  L *= .6 + .55 * sst(-.6, .45, p.y + p.x * .3);
  vec2 q = rot(-.17) * (p - vec2(.03, .04));
  float A = .35, B = .2;
  float rc = (A * A + B * B) / (2. * B);
  float al = max(length(q - vec2(0., B - rc)) - rc, length(q - vec2(0., rc - B)) - rc);
  float rimF = exp(-pow((al - .055) * 13., 2.));
  L += .36 * exp(-pow(length((q - vec2(-.04, .26)) * vec2(1., 2.2)) * 5., 2.)) + .3 * exp(-pow(length((q - vec2(-.2, -.36)) * vec2(1.3, 1.)) * 4., 2.));
  L += .3 * rimF * (.4 + .6 * (1. - sst(-.05, .1, q.y)));
  vec2 ta = vec2(-A + .02, -.01), tb = vec2(-A - .13, -.4);
  float tseg = sdSeg2(q, ta, tb);
  float th = clamp(dot(q - ta, tb - ta) / dot(tb - ta, tb - ta), 0., 1.);
  L = mix(L, .05, (1. - sst(.012 + .03 * th, .03 + .05 * th, tseg)) * (1. - th * .4));
  L = mix(L, .03, 1. - sst(0., .026 + .01 * step(q.y, 0.), al));
  if (al < 0.) {
    vec2 ip = q - uM * vec2(.06, .035);
    float ir = length(ip) / .37;
    float u = atan(ip.y, ip.x) / TAU;
    float fib = vnp(vec2(u * 46., ir * 3.2), 46.) * .45 + vnp(vec2(u * 120., ir * 8.), 120.) * .35 + vnp(vec2(u * 16., ir * 1.6), 16.) * .2;
    float iris = .7 + .44 * (fib - .5);
    iris += .18 * (1. - sst(.15, .6, ir));
    iris -= .4 * sst(.8, 1., ir);
    iris += .12 * exp(-pow((ir - .55) * 9., 2.));
    float pr = mix(.12, .17, uH) + .005 * sin(uT * 1.3);
    float pd = length(ip * vec2(1., .86)) / pr - 1.;
    iris -= .28 * exp(-pow(pd * 3.5, 2.));
    iris = mix(iris, .015, 1. - sst(-.1, .05, pd));
    iris *= mix(.38, 1., 1. - sst(-.02, B * .95, q.y));
    vec2 hp = ip - vec2(-.07, .07);
    iris += 1.1 * (1. - sst(.012, .026, max(abs(hp.x) * 1.3, abs(hp.y))));
    iris += .28 * (1. - sst(0., .015, abs(ip.x * .7 + ip.y - .13))) * step(abs(ip.x - .1), .05);
    L = iris;
  }
  return L;
}
vec4 feline(vec2 fc){
  float e = edgeD(fc) - tornN(fc);
  if (e < 0.) return vec4(0.);
  vec2 p = (fc - .5 * uR) / uR.y;
  float L = felineL(p / (1. + .05 * uH)) * .9;
  if (e < 1.3) L = .72;
  return vec4(dith(L, fc), 1.);
}
vec4 paperPanel(vec2 fc){
  // a sheet of grey card with the screenshot printed on it, edges torn
  // the card hugs the print (uRect2), whatever the shape of the box around it
  vec4 c = uRect2.z > 0. ? uRect2 : vec4(0., 0., uR);
  float e = min(min(fc.x - c.x, c.z - fc.x), min(fc.y - c.y, c.w - fc.y)) - tornN(fc) * .8;
  if (e < 0.) return vec4(0.);
  // light card stock, a fine grain, a little darker towards the torn edge
  float L = .66 + .06 * fbm(fc * .03 + uSeed * 7.) + .03 * vn(fc * .45 + 3.) - .14 * (1. - sst(0., 5., e));
  float cut = 0.;
  L = paper(fc, uRect, L, cut);
  if (cut > .5) return vec4(0.);
  if (e < 1.6) L = .93;
  return vec4(dith(L, fc), 1.);
}
vec4 shotPanel(vec2 fc){
  float e = edgeD(fc) - tornN(fc);
  if (e < 0.) return vec4(0.);
  // the puma eye stays, small and dim, peeking out below the prints
  float es = min(uR.x * .42, uR.y * .44);
  float L = felineL((fc - vec2(es * .62)) / es) * .5;
  float cut = 0.;
  L = paper(fc, uRect, L, cut);
  L = paper(fc, uRect2, L, cut);
  // inside the prints the canvas stays clear: the screenshots underneath show in full colour
  // the colour screenshot is printed in: an ordered dissolve from blank paper
  if (cut > .5) return vec4(0.);
  if (e < 1.3) L = .72;
  return vec4(dith(L, fc), 1.);
}
void main(){
  vec2 fc = gl_FragCoord.xy;
  vec2 Rs = uR;
  float asp = Rs.x / Rs.y;
  float mode = uK;
  if (mode > 3.5) { gl_FragColor = paperPanel(fc); return; }
  if (mode > 2.5) { gl_FragColor = shotPanel(fc); return; }
  if (mode > 1.5) { gl_FragColor = feline(fc); return; }
  // home hero: the whole scene lives inside uRect, a print with torn edges; uRect2.x says how torn (0 once it fills the screen)
  float fe = 1e3, tear = 0.;
  if (mode < .5 && uRect.z > 0.) {
    vec2 a0 = uRect.xy, sz = uRect.zw - uRect.xy, lf = fc - a0;
    tear = uRect2.x;
    fe = min(min(lf.x, sz.x - lf.x), min(lf.y, sz.y - lf.y)) - tornN(lf) * tear;
    if (fe < 0.) {
      vec2 so = lf - vec2(5., -7.) * tear;
      float es = min(min(so.x, sz.x - so.x), min(so.y, sz.y - so.y)) - tornN(so) * tear;
      gl_FragColor = (es > 0. && tear > .02 && bay(fc) < .6) ? vec4(0., 0., 0., 1.) : vec4(0.);
      return;
    }
    fc = lf; Rs = sz; asp = Rs.x / Rs.y;
  }
  vec2 p = (fc - .5 * Rs) / Rs.y;
  float S = uS, I = uI;
  float tq = floor(uT * 14.);
  float bandH = 2. + floor(h21(vec2(tq, 1.)) * 6.);
  float band = floor(fc.y / bandH);
  float gOn = step(1. - .42 * uG, h21(vec2(band, tq)));
  p.x += gOn * (h21(vec2(band, tq + 7.)) - .5) * .24 * uG;
  vec2 blk = floor(fc / 9.);
  float bOn = step(1. - .06 * uG, h21(blk + tq));
  p += bOn * (vec2(h21(blk + tq + 2.), h21(blk + tq + 5.)) - .5) * .12;
  vec3 g = normalize(vec3(uM.x * .62, uM.y * .48, 1.));
  g = normalize(mix(g, vec3(0., 0., 1.), sst(.05, .4, S)));
  float Re = mode > .5 ? .37 : min(.34, .41 * asp);
  vec2 C = vec2(mode > .5 ? 0. : clamp((asp - 1.15) * .36, 0., .2), 0.);
  float zs = sst(0., 1., S);
  float zoom = exp(log(28.) * pow(zs, 2.4));
  vec2 Q = C + Re * g.xy * .96;
  vec2 Qs = mix(Q, vec2(0.), sst(0., .55, zs));
  vec2 ps = Q + (p - Qs) / zoom;
  if (mode > .5) ps = p;
  float v = 0.;
  float a = 1.;
  float ringG = max(uH, 1. - I) * (1. - sst(.62, .8, S));
  vec2 d = (ps - C) / Re;
  float rr = length(d);
  if (mode < .5) {
    v = collage(ps, asp);
    vec2 gA = vec2(-.5 * asp + .1, -.36), gB = vec2(-.5 * asp + .4, -.5), gC = vec2(.5 * asp - .08, .4);
    float aA = uT * .12 + S * 4., aB = -uT * .3 - S * 9., aC = uT * .09 - S * 3.;
    vec2 so = vec2(.014, -.02);
    v *= 1. - .65 * gearAt(ps - so, gA, .3, aA).a;
    vec4 gg = gearAt(ps, gA, .3, aA); v = mix(v, gg.r * .66, gg.a);
    v *= 1. - .65 * gearAt(ps - so, gB, .15, aB).a;
    gg = gearAt(ps, gB, .15, aB); v = mix(v, gg.r * .6, gg.a);
    v *= 1. - .6 * gearAt(ps - so, gC, .2, aC).a;
    gg = gearAt(ps, gC, .2, aC); v = mix(v, gg.r * .55, gg.a);
    v *= 1. - .78 * (1. - sst(1.15, 1.4, length((ps - so * 1.5 - C) / Re)));
  }
  if (rr < 1.17) {
    float an = atan(d.y, d.x);
    float s = .08 + .05 * vnp(vec2(an / TAU * 60., rr * 30.), 60.) + .03 * vnp(vec2(an / TAU * 200., rr * 80.), 200.);
    float lit = .5 + .5 * dot(d / max(rr, 1e-3), normalize(vec2(-.6, .75)));
    float rim = sst(1.1, 1.14, rr) * (1. - sst(1.155, 1.17, rr));
    s += rim * (.18 + .5 * lit);
    float lip = sst(1., 1.025, rr) * (1. - sst(1.035, 1.06, rr));
    s += lip * .2 * (1. - lit);
    float ba = mod(an + TAU / 16., TAU / 8.) - TAU / 16.;
    vec2 bp = rr * vec2(cos(ba), sin(ba)) - vec2(1.09, 0.);
    float bd = length(bp);
    float bl = .45 + .35 * dot(bp / max(bd, 1e-3), normalize(vec2(-.6, .75)));
    s = mix(s, bl, 1. - sst(.026, .034, bd));
    s = mix(s, .04, 1. - sst(.008, .013, bd));
    v = s;
  } else if (mode > .5) { a = 0.; }
  float inP = 0.;
  if (rr < 1.) {
    vec3 n = vec3(d, sqrt(1. - rr * rr));
    vec3 t1 = normalize(cross(vec3(0., 1., 0.), g));
    vec3 b1 = cross(g, t1);
    float ci = dot(n, g);
    vec2 q = vec2(dot(n, t1), dot(n, b1));
    float IR = .43;
    float ir = length(q) / IR;
    float an = atan(q.y, q.x);
    float tg = floor(uT * 7.);
    float kb = floor(ir * 6.);
    float pr = .4 + .03 * sin(uT * .9) + .28 * sst(.3, .82, S);
    float outP = step(pr + .02, ir);
    float on = step(.45, h21(vec2(kb, tg + uSeed))) * outP;
    float r1 = (h21(vec2(kb, tg + 11.)) - .5) * TAU * .5 * ringG * on + uT * .05 * (mod(kb, 2.) * 2. - 1.) * (.3 + ringG);
    float a2 = an + r1;
    float sec = floor(fract(a2 / TAU) * 6.);
    float ir2 = ir + (h21(vec2(kb * 9. + sec, tg)) - .5) * .16 * ringG * outP * step(.62, h21(vec2(sec + kb, tg + 5.)));
    float gap = outP * step(fract(a2 / TAU + h21(vec2(kb, 7.))), .28 * ringG * step(.55, h21(vec2(kb, tg + 9.))));
    vec3 Ld = normalize(vec3(-.5, .6, .65));
    float dif = max(dot(n, Ld), 0.);
    float sh = (.42 + .58 * dif) * mix(.2, 1., sst(0., .62, n.z));
    float L;
    if (ci > 0. && ir2 < 1. && gap < .5) {
      if (ir2 < pr) { L = .03 + .05 * vn(q * 40.); inP = 1.; }
      else L = irisL(ir2, a2, pr);
      L *= mix(.55, 1., sh);
      vec2 hq = q / IR - vec2(-.25, .3);
      L += (1. - sst(.07, .12, length(hq))) * 1.3 * (1. - sst(.5, .7, S));
      L += .18 * (1. - sst(0., .3, length(q / IR - vec2(.32, -.36))));
    } else {
      L = scl(n, ci) * sh;
      L *= mix(1., .72, (1. - sst(1., 1.25, ir)) * step(0., ci));
      vec3 hh = normalize(Ld + vec3(0., 0., 1.));
      L += pow(max(dot(n, hh), 0.), 60.) * .45;
    }
    v = L;
  }
  float fy = Rs.y - 1. - floor(fc.y);
  float dots = (1. - step(1., mod(floor(fc.x), uSp))) * (1. - step(1., mod(fy, uSp)));
  if (mode < .5) {
    float portal = sst(.4, .78, S);
    if (inP > .5) v = mix(v, .5 * dots, portal);
    v = mix(v, .5 * dots, sst(.9, .97, S));
    float sh2 = sst(-.58, -.06, p.y + .22 * p.x);
    v *= mix(.36, 1., mix(sh2, 1., sst(.05, .3, S)));
  }
  if (fe < 1.4 * tear) v = .74;
  v *= step(bay(fc) * .8 + h21(floor(fc / 6.)) * .2, I * 1.15);
  if (mode > .5 && a < .5) { gl_FragColor = vec4(0.); return; }
  gl_FragColor = vec4(dith(v, fc), 1.);
}
`;

const OBJ = `
mat3 OR;
float GT;
vec2 FC;
mat3 rX(float a){ float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 rY(float a){ float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 rZ(float a){ float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float sdRB(vec3 p, vec3 b, float r){ return sdBox(p, b - vec3(r)) - r; }
float sdB2(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
float sdCap(vec3 p, vec3 a, vec3 b, float r){ vec3 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h) - r; }
float ext(float d, float z, float h, float r){ vec2 w = vec2(d + r, abs(z) - h + r); return min(max(w.x, w.y), 0.) + length(max(w, 0.)) - r; }
float cyl(vec2 rz, float r, float h, float rr){ vec2 d = vec2(rz.x - r + rr, abs(rz.y) - h + rr); return min(max(d.x, d.y), 0.) + length(max(d, 0.)) - rr; }
float gly(vec2 uv, float k){ uv = clamp(uv, 0., 1.); return texture2D(uGly, vec2((k + uv.x) / 8., 1. - uv.y)).r; }
float key(vec3 p){ float ty = clamp((p.y + .32) / .64, 0., 1.); float tp = 1. - .16 * ty; vec3 s = vec3(p.x / tp, p.y, p.z / tp); float d = sdRB(s, vec3(.48, .32, .48), .11) * tp; float dish = length(p - vec3(0., 2.32, 0.)) - 2.05; return max(d, -dish); }

#if OBJ == 0
#define CAMZ 4.
void setup(){ OR = rY(uS * .9 + uSeed * 6.28 + uM.x * .5) * rX(.35 * sin(GT * .6 + uSeed * 3.) - uM.y * .4) * rZ(.3 * sin(GT * .4)); }
vec2 map(vec3 p){
  vec3 q = OR * p;
  float r = length(q.xy);
  float g = gly(vec2(q.z > 0. ? q.x : -q.x, q.y) * .62 + .5, uK) * (1. - step(.78, r));
  float h = .075 + max(.03 * sst(.8, .86, r), .032 * g);
  vec2 w = vec2(r - .95, abs(q.z) - h);
  return vec2((min(max(w.x, w.y), 0.) + length(max(w, 0.)) - .025) * .8, 1.);
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = length(q.xy) > .92 ? .62 : .8; me = .82; gl = .75; em = 0.; }
#elif OBJ == 1
#define CAMZ 4.
void setup(){ OR = rZ(uS * .7 + uSeed * 6.) * rY(uS * .5 + uM.x * .5) * rX(.5 - uM.y * .4); }
vec2 map(vec3 p){ vec3 q = OR * p; float d = sdCap(q, vec3(-.62, 0., 0.), vec3(.62, 0., 0.), .42); d += .014 * (1. - sst(0., .03, abs(q.x))); return vec2(d, q.x > 0. ? 2. : 3.); }
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = m < 2.5 ? .92 : .3; me = 0.; gl = .9; em = 0.; }
#elif OBJ == 2
#define CAMZ 5.7
float press(float i){ return pow(max(0., sin(GT * 3. - i * 1.1)), 12.) * (.35 + .65 * uH); }
void setup(){ OR = rX(-.62 + uM.y * .15) * rY(.35 * sin(GT * .35) + uM.x * .35); }
vec2 map(vec3 p){
  vec3 q = OR * p;
  float best = 1e9, id = 0.;
  for (int i = 0; i < 3; i++) { float fi = float(i); vec3 lp = q - vec3((fi - 1.) * 1.08, -press(fi) * .14, 0.); float d = key(lp); if (d < best) { best = d; id = fi; } }
  return vec2(best, 10. + id);
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){
  float fi = m - 10.;
  vec3 lp = q - vec3((fi - 1.) * 1.08, -press(fi) * .14, 0.);
  bool dk = fi > .5 && fi < 1.5;
  al = dk ? .2 : .82; me = 0.; gl = .35; em = 0.;
  if (lp.y > .17) { float g = gly(vec2(lp.x, -lp.z) * .95 + .5, fi + 1.); al = mix(al, dk ? .92 : .08, sst(.35, .6, g)); }
}
#elif OBJ == 3
#define CAMZ 4.2
void edg(vec2 p, vec2 a, vec2 b, inout float d, inout float s){ vec2 e = b - a, w = p - a; vec2 q = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.); d = min(d, dot(q, q)); bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s *= -1.; }
float arrow(vec2 p){ float d = dot(p, p), s = 1.;
  edg(p, vec2(0., 0.), vec2(0., -1.45), d, s); edg(p, vec2(0., -1.45), vec2(.34, -1.12), d, s); edg(p, vec2(.34, -1.12), vec2(.58, -1.62), d, s);
  edg(p, vec2(.58, -1.62), vec2(.8, -1.52), d, s); edg(p, vec2(.8, -1.52), vec2(.56, -1.03), d, s); edg(p, vec2(.56, -1.03), vec2(1., -1.03), d, s); edg(p, vec2(1., -1.03), vec2(0., 0.), d, s);
  return s * sqrt(d); }
void setup(){ OR = rY(.55 * sin(GT * .7 + uSeed * 4.) + uM.x * .4) * rX(.25 * sin(GT * .5) + uM.y * .3) * rZ(.12 * sin(GT * .3)); }
vec2 map(vec3 p){ vec3 q = OR * p; float d2 = arrow(q.xy * 1.08 + vec2(.5, -.8)) / 1.08; return vec2(ext(d2, q.z, .13, .05), 20.); }
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ float d2 = arrow(q.xy * 1.08 + vec2(.5, -.8)) / 1.08; al = d2 > -.075 ? .06 : .95; me = 0.; gl = .55; em = d2 > -.075 ? 0. : .14; }
#elif OBJ == 4
#define CAMZ 4.5
void setup(){ OR = rZ(.35 + .12 * sin(GT * .5)) * rY(.5 * sin(GT * .6 + uSeed * 3.) + uM.x * .4) * rX(.2 * sin(GT * .45) + uM.y * .3); }
vec2 map(vec3 p){
  vec3 q = OR * p;
  float rim = length(vec2(length(q.xy) - .66, q.z)) - .08;
  vec3 hd = vec3(.7071, -.7071, 0.);
  float han = sdCap(q, hd * .8, hd * 1.62, .105);
  float col = sdCap(q, hd * .72, hd * .9, .13);
  float gl = max(length(q.xy) - .64, abs(q.z) - .022);
  vec2 r = vec2(rim, 30.);
  if (han < r.x) r = vec2(han, 31.);
  if (col < r.x) r = vec2(col, 30.);
  if (gl < r.x) r = vec2(gl, 32.);
  return r;
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = m < 30.5 ? .8 : .22; me = m < 30.5 ? .9 : 0.; gl = m < 30.5 ? .8 : .5; em = 0.; }
#elif OBJ == 5
#define CAMZ 4.7
float gear2(vec2 p, float R, float n){ float l = length(p); float sg = TAU / n; float an = atan(p.y, p.x); float k = floor(an / sg + .5); vec2 q = rot(-k * sg) * p; float tooth = sdB2(q - vec2(R * 1.02, 0.), vec2(R * .12, R * sg * .26)) - R * .02; return min(l - R * .93, tooth); }
void setup(){ OR = rX(-.3 + uM.y * .15) * rY(-.24 + .2 * sin(GT * .3) + uM.x * .25); }
vec2 map(vec3 p){
  vec3 q = OR * p;
  float a1 = uS * .55;
  float n1 = 16., n2 = 10., th = -.45, sg2 = TAU / n2;
  vec2 c1 = vec2(-.42, .2), c2 = c1 + vec2(cos(th), sin(th)) * 1.03;
  float a2 = -a1 * n1 / n2 + th + 3.14159265 - .5 * sg2 + th * n1 / n2;
  vec2 p1 = rot(-a1) * (q.xy - c1), p2 = rot(-a2) * (q.xy - c2);
  float g1 = gear2(p1, .62, n1);
  float sg5 = TAU / 5.; float k5 = floor(atan(p1.y, p1.x) / sg5 + .5); vec2 h5 = rot(-k5 * sg5) * p1;
  g1 = max(g1, -(length(h5 - vec2(.35, 0.)) - .11));
  g1 = max(g1, -(length(p1) - .085));
  float g2 = max(gear2(p2, .3875, n2), -(length(p2) - .07));
  float w1 = length(p1) / .62, w2 = length(p2) / .3875;
  float d1 = ext(g1, q.z, .14 - .05 * sst(.3, .34, w1) * (1. - sst(.76, .8, w1)), .02) * .85, d2 = ext(g2, q.z, .14 - .04 * sst(.32, .36, w2) * (1. - sst(.74, .78, w2)), .02) * .85;
  float x1 = cyl(vec2(length(q.xy - c1), q.z), .07, .34, .015), x2 = cyl(vec2(length(q.xy - c2), q.z), .06, .34, .015);
  vec2 r = vec2(d1, 40.);
  if (d2 < r.x) r = vec2(d2, 41.);
  if (x1 < r.x) r = vec2(x1, 42.);
  if (x2 < r.x) r = vec2(x2, 42.);
  return r;
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = m < 40.5 ? .9 : m < 41.5 ? .62 : 1.; me = .55; gl = .62; em = 0.; }
#elif OBJ == 6
#define CAMZ 4.9
void setup(){ OR = rX(-.5 + uM.y * .12) * rY(-.62 + .2 * sin(GT * .25) + uM.x * .2); }
float card(vec3 q, float k, float sp){ float a0 = k * (TAU / 28.) + sp; vec2 yz = rot(-a0) * q.yz; return sdRB(vec3(q.x, yz.x, yz.y) - vec3(0., .43, 0.), vec3(.8, .3, .014), .012); }
vec2 map(vec3 p){
  vec3 q = OR * p;
  float sp = uS * .35, sg = TAU / 28.;
  float k = floor((atan(q.z, q.y) - sp) / sg + .5);
  float cd = min(card(q, k, sp), min(card(q, k - 1., sp), card(q, k + 1., sp)));
  float base = sdRB(q - vec3(0., -.8, 0.), vec3(1.08, .07, .52), .05);
  float rod = cyl(vec2(length(q.yz), q.x), .045, 1.05, .01);
  vec3 sq = vec3(abs(q.x) - .99, q.y, q.z);
  float wh = cyl(vec2(length(sq.yz), sq.x), .5, .035, .015);
  float kn = cyl(vec2(length(sq.yz), sq.x - .09), .12, .05, .02);
  float br = sdRB(sq - vec3(0., -.42, 0.), vec3(.035, .38, .1), .02);
  float mt = min(min(base, rod), min(min(wh, kn), br));
  return cd < mt ? vec2(cd, 51.) : vec2(mt, 50.);
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){
  em = 0.;
  if (m > 50.5) {
    float sp = uS * .35, sg = TAU / 28.;
    float k = floor((atan(q.z, q.y) - sp) / sg + .5);
    float y = (rot(-(k * sg + sp)) * q.yz).x;
    al = .95; me = 0.; gl = .25;
    if (abs(q.x) < .62 && y > .22 && y < .66 && fract((y - .22) * 14.) < .16) al = .42;
  } else { al = .5; me = .75; gl = .6; }
}
#elif OBJ == 7
#define CAMZ 4.9
float price(float i){ return .5 + .2 * sin(i * .45) + .1 * sin(i * 1.3 + 1.) + .1 * (h21(vec2(i, 7.)) - .5); }
float chart(vec2 uv){
  float x = (uv.x * .5 + .5) * 11. + GT * .5;
  float i = floor(x), fx = fract(x);
  float o = price(i - 1.), c = price(i);
  float hi = max(o, c) + .04 + .06 * h21(vec2(i, 1.)), lo = min(o, c) - .04 - .06 * h21(vec2(i, 2.));
  float y = uv.y * .42 + .5;
  float body = step(abs(fx - .5), .27) * step(min(o, c), y) * step(y, max(o, c));
  float hol = (1. - step(o, c)) * step(abs(fx - .5), .17) * step(min(o, c) + .03, y) * step(y, max(o, c) - .03);
  float wick = step(abs(fx - .5), .05) * step(lo, y) * step(y, hi);
  float L = max(body - hol, wick);
  float pm = price(i - 1.), pp = price(i + 1.);
  float isMin = step(c, pm) * step(c, pp), isMax = step(pm, c) * step(pp, c);
  vec2 ap = vec2(fx - .5, y - (lo - .09));
  float upA = isMin * step(-.04, ap.y) * step(ap.y, .035) * step(abs(ap.x), (.035 - ap.y) * .9);
  vec2 bp = vec2(fx - .5, y - (hi + .09));
  float dnA = isMax * step(-.035, bp.y) * step(bp.y, .04) * step(abs(bp.x), (bp.y + .035) * .9);
  float grd = step(fract(y * 6.), .03) * .3;
  return max(max(L, max(upA, dnA)), grd);
}
void setup(){ OR = rY(-.38 + .16 * sin(GT * .3) + uM.x * .3) * rX(-.16 + uM.y * .15); }
vec2 map(vec3 p){
  vec3 q = OR * p; q.y -= .05;
  float body = min(sdRB(q - vec3(0., .1, .05), vec3(1.08, .86, .52), .12), sdRB(q - vec3(0., .12, -.62), vec3(.78, .62, .42), .22));
  body = max(body, -sdRB(q - vec3(0., .16, .62), vec3(.84, .64, .17), .1));
  float scr = max(length(q - vec3(0., .16, -5.44)) - 6., sdRB(q - vec3(0., .16, .5), vec3(.82, .62, .2), .1));
  float stand = min(sdRB(q - vec3(0., -.93, -.15), vec3(.62, .06, .5), .04), sdRB(q - vec3(0., -.8, -.15), vec3(.32, .1, .26), .05));
  float kn = cyl(vec2(length(vec2(abs(q.x - .66) - .1, q.y + .66)), q.z - .57), .045, .04, .01);
  vec2 r = vec2(body, 60.);
  if (scr < r.x) r = vec2(scr, 61.);
  if (stand < r.x) r = vec2(stand, 62.);
  if (kn < r.x) r = vec2(kn, 62.);
  return r;
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){
  q.y -= .05; em = 0.; me = 0.;
  if (m > 61.5) { al = .3; gl = .4; }
  else if (m > 60.5) {
    vec2 uv = (q.xy - vec2(0., .16)) / vec2(.8, .6);
    al = .05; gl = .95;
    em = (.06 + .9 * chart(uv)) * (.78 + .22 * step(.5, fract(FC.y * .5)));
    em *= 1. - sst(.88, 1.02, max(abs(uv.x), abs(uv.y)));
  } else {
    al = .78; gl = .35;
    if (q.y > .9 && abs(q.z) < .3 && abs(q.x) < .7) al *= .55 + .45 * step(.5, fract(q.x * 9.));
  }
}
#elif OBJ == 8
#define CAMZ 4.7
float gapv(){ return .07 + .18 * uH; }
void setup(){ OR = rX(-.45 + uM.y * .2) * rY(uS * .25 + uSeed * 6. + uM.x * .4); }
vec2 map(vec3 p){
  vec3 q = OR * p; float g = gapv();
  float d = 1e9, id = 0.;
  for (int i = 0; i < 3; i++) { float fi = float(i); float di = cyl(vec2(length(q.xz), q.y - (fi - 1.) * (.36 + g)), .88, .17, .06); if (di < d) { d = di; id = fi; } }
  return vec2(d, 70. + id);
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){
  float fi = m - 70.; float y = q.y - (fi - 1.) * (.36 + gapv()); float r = length(q.xz);
  al = .55; me = .55; gl = .65; em = 0.;
  if (y > .15 && abs(r - .6) < .025) al = .22;
  float ang = atan(q.x, q.z);
  if (abs(y) < .04 && r > .8) { float sl = floor(ang * 5. + .5); if (abs(fract(ang * 5. + .5) - .5) < .2 && abs(sl) < 2.5) { al = .08; em = step(.45, h21(vec2(sl + fi * 7., floor(GT * 3. + fi)))) * .95; } }
}
#elif OBJ == 9
#define CAMZ 5.7
float sdR(vec2 p){
  float stem = sdB2(p - vec2(-.4, 0.), vec2(.16, .8));
  vec2 c = vec2(.02, .36);
  float ring = max(abs(length(p - c) - .28) - .15, -(p.x - c.x));
  float bars = min(sdB2(p - vec2(-.2, c.y + .28), vec2(.22, .15)), sdB2(p - vec2(-.2, c.y - .28), vec2(.22, .15)));
  float leg = sdSeg2(p, vec2(-.05, .02), vec2(.36, -.66)) - .16;
  return min(min(stem, min(ring, bars)), leg);
}
float sdM(vec2 p){
  float l = sdB2(p - vec2(-.64, 0.), vec2(.17, .8)), r = sdB2(p - vec2(.64, 0.), vec2(.17, .8));
  float d1 = sdSeg2(p, vec2(-.58, .64), vec2(0., -.12)) - .16, d2 = sdSeg2(p, vec2(.58, .64), vec2(0., -.12)) - .16;
  return min(min(l, r), min(d1, d2));
}
void setup(){ OR = rY(.55 * sin(uS * .4 + uSeed * 6.) + uM.x * .4) * rX(.18 * sin(GT * .4) + uM.y * .25); }
vec2 map(vec3 p){
  vec3 q = OR * p;
  float d = min(sdR(q.xy + vec2(.92, 0.)), sdM(q.xy - vec2(.68, 0.)));
  return vec2(ext(d, q.z, .22, .05), 80.);
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = .92; me = 1.; gl = .92; em = 0.; }
#elif OBJ == 10
#define CAMZ 4.
void setup(){ OR = rX(-.8 + .22 * sin(GT * .5 + uSeed * 4.) + uM.y * .2) * rY(uS * .6 + uSeed * 6. + uM.x * .3) * rZ(.2 * sin(GT * .4)); }
vec2 map(vec3 p){ vec3 q = OR * p * 1.05; return vec2(key(q) / 1.05, 90.); }
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ vec3 lp = q * 1.05; al = .84; me = 0.; gl = .4; em = 0.; if (lp.y > .17) al = mix(al, .08, sst(.35, .6, gly(vec2(lp.x, -lp.z) * .95 + .5, uK))); }
#elif OBJ == 11
#define CAMZ 4.6
// a paper shopping bag: open at the top, two rope handles, a small label on the front
void setup(){ OR = rX(-.28 + .1 * sin(GT * .5) + uM.y * .25) * rY(-.6 + .4 * sin(GT * .35 + uSeed * 3.) + uM.x * .4 + uS * .3) * rZ(.07 * sin(GT * .4)); }
float bagT(float y){ return 1. - .07 * clamp((y + .55) / 1.1, 0., 1.); }
vec2 map(vec3 p){
  vec3 q = OR * p + vec3(0., .13, 0.);
  float tp = bagT(q.y);
  float outer = sdRB(vec3(q.x / tp, q.y, q.z / tp), vec3(.62, .55, .3), .025) * tp;
  float inner = sdBox(vec3(q.x / tp, q.y - .12, q.z / tp), vec3(.585, .55, .265)) * tp;
  float body = max(outer, -inner);
  vec3 hq = vec3(q.x, q.y - .5, abs(q.z) - .25);
  float han = max(length(vec2(length(hq.xy) - .25, hq.z)) - .042, -hq.y);
  return han < body ? vec2(han, 111.) : vec2(body, 110.);
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){
  em = 0.; me = 0.;
  if (m > 110.5) { al = .75; gl = .55; }
  else {
    float tp = bagT(q.y);
    al = .9; gl = .3;
    if (abs(q.x) < .23 && abs(q.y + .04) < .13 && q.z > .2 * tp) al = .32;
    if (q.y > .5 && abs(q.z) < .2) al = .55;
  }
}
#else
#define CAMZ 4.
void setup(){ OR = rX(uS * .6 + uSeed * 5.) * rY(uS * .4 + uM.x * .4); }
vec2 map(vec3 p){ vec3 q = OR * p; return vec2(length(vec2(length(q.xy) - .7, q.z)) - .22, 95.); }
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = .36; me = 0.; gl = .88; em = 0.; }
#endif

vec3 calcN(vec3 p){ vec2 e = vec2(.0015, -.0015); return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x); }
float calcAO(vec3 p, vec3 n){ float o = 0., s = 1.; for (int i = 0; i < 5; i++) { float h = .02 + .11 * float(i) / 4.; o += (h - map(p + n * h).x) * s; s *= .85; } return clamp(1. - 2.2 * o, 0., 1.); }
float softSh(vec3 ro, vec3 rd){ float res = 1., t = .02; for (int i = 0; i < 24; i++) { float h = map(ro + rd * t).x; res = min(res, 9. * h / t); t += clamp(h, .02, .3); if (res < .02 || t > 4.) break; } return clamp(res, 0., 1.); }
float env(vec3 r){ return .06 + .55 * sst(-.2, .9, r.y) + .9 * sst(.82, .97, dot(r, normalize(vec3(-.5, .6, .6)))) + .5 * sst(.95, .99, dot(r, normalize(vec3(.85, .2, .45)))) + .38 * sst(.2, 1., r.z); }
void main(){
  vec2 fc = gl_FragCoord.xy; FC = fc; GT = uT;
  float tq = floor(uT * 16.), band = floor(fc.y / 2.);
  float gs = step(1. - .45 * uG, h21(vec2(band, tq))) * (h21(vec2(band, tq + 3.)) - .5) * uR.x * .3 * uG;
  float mn = min(uR.x, uR.y);
  vec2 p = (vec2(fc.x + gs, fc.y) - .5 * uR) / mn;
  float a = 0., v = 0., e = 1e3;
  if (uB > .5) {
    e = edgeD(fc) - tornN(fc);
    if (e < 0.) { gl_FragColor = vec4(0.); return; }
    vec2 tu = (fc / uR - .5) * vec2(uR.x / uR.y, 1.) * .5;
    vec2 uv = vec2(.5 + tu.x / 1.6 + (fract(uSeed * 3.7) - .5) * .5, .5 - tu.y + (fract(uSeed * 7.1) - .5) * .4);
    v = pow(texture2D(uCol, clamp(uv, .001, .999)).r, 1.25) * .5;
    v *= .55 + .45 * sst(.15, .75, length((fc - .5 * uR) / mn));
    a = 1.;
  }
  bool pm = uRect.z > 0.;
  if (pm) p = (p - vec2(.5 * uR.x / mn - .22, -.5 * uR.y / mn + .2)) * 2.;
  setup();
  vec3 ro = vec3(0., 0., CAMZ * (uB > .5 ? 1.12 : 1.));
  vec3 rd = normalize(vec3(p, -1.6));
  float t = 0.; vec2 h = vec2(1.); bool hit = false;
  for (int i = 0; i < 96; i++) { h = map(ro + rd * t); if (h.x < .0012 * t) { hit = true; break; } t += h.x; if (t > 12.) break; }
  if (hit) {
    vec3 pos = ro + rd * t; vec3 n = calcN(pos); vec3 q = OR * pos;
    float al, me, gl, em; mats(h.y, q, al, me, gl, em);
    vec3 L = normalize(vec3(-.55, .65, .55));
    float dif = max(dot(n, L), 0.);
    float sh = dif > 0. ? softSh(pos + n * .01, L) : 0.;
    float ao = calcAO(pos, n);
    vec3 rf = reflect(rd, n);
    float spe = pow(max(dot(rf, L), 0.), mix(10., 90., gl)) * sh;
    float fre = pow(1. - clamp(dot(n, -rd), 0., 1.), 4.);
    float bou = max(dot(n, normalize(vec3(.4, -.7, .3))), 0.) * .12;
    float dl = al * (.16 * ao + .84 * dif * sh + bou);
    float rl = env(rf) * ao * (.35 + .65 * al);
    float L1 = mix(dl, rl, me) + spe * (.3 + .7 * gl) + fre * .16 * (1. - me) * ao + em;
#if OBJ == 4
    if (h.y > 31.5) {
      vec2 sc = vec2(uOff.x + floor(fc.x), uOff.y + uR.y - 1. - floor(fc.y));
      vec2 m2 = (sc - (uOff + .5 * uR)) / 1.9 + uOff + .5 * uR;
      float dots = (1. - step(1., mod(m2.x, uSp))) * (1. - step(1., mod(m2.y, uSp)));
      L1 = .04 + .5 * dots + fre * .3 + pow(max(dot(rf, L), 0.), 60.) * 1.2 + .7 * sst(.96, .99, dot(rf, normalize(vec3(-.4, .7, .6))));
    }
#endif
    v = L1 * uX; a = 1.;
  }
  if (pm) {
    // screenshots pasted over the panel: paper edge and shadow dithered, the prints themselves left clear for the colour images underneath
    float cut = 0.;
    v = paper(fc, uRect, v, cut);
    if (uRect2.z > 0.) v = paper(fc, uRect2, v, cut);
    if (cut > .5) { gl_FragColor = vec4(0.); return; }
  }
  if (a < .5) { gl_FragColor = vec4(0.); return; }
  if (e < 1.3) v = .72;
  gl_FragColor = vec4(dith(v, fc), 1.);
}
`;

/* ---------------- WebGL engine: one context, many pixel views ---------------- */
const WAIT = 'wait';
const E = (() => {
  const cv = D.createElement('canvas'); cv.width = 64; cv.height = 64;
  let gl = null;
  try { gl = cv.getContext('webgl', { alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: true }); } catch (e) { gl = null; }
  if (!gl) return null;
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const NAMES = ['uR', 'uM', 'uOff', 'uT', 'uS', 'uH', 'uG', 'uI', 'uK', 'uSeed', 'uB', 'uSp', 'uX', 'uRect', 'uRect2', 'uCol', 'uGear', 'uGly', 'uShot', 'uShot2'];
  const progs = {};
  // where the browser can, shaders compile in the background: a view whose program is not ready yet waits a frame instead of freezing the page
  const PSC = gl.getExtension('KHR_parallel_shader_compile');
  function begin(key) {
    const src = key === 'eye' ? COMMON + EYE : '#define OBJ ' + key.slice(1) + '\n' + COMMON + OBJ;
    const v = gl.createShader(gl.VERTEX_SHADER), f = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(v, VS); gl.compileShader(v); gl.shaderSource(f, src); gl.compileShader(f);
    const pr = gl.createProgram(); gl.attachShader(pr, v); gl.attachShader(pr, f); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
    return { wait: true, pr, v, f };
  }
  function finish(p) {
    if (!gl.getProgramParameter(p.pr, gl.LINK_STATUS)) { console.error(gl.getShaderInfoLog(p.f) || gl.getProgramInfoLog(p.pr)); return null; }
    const pr = p.pr, u = {}; for (const n of NAMES) u[n] = gl.getUniformLocation(pr, n);
    gl.useProgram(pr); gl.uniform1i(u.uCol, 0); gl.uniform1i(u.uGear, 1); gl.uniform1i(u.uGly, 2); gl.uniform1i(u.uShot, 3); gl.uniform1i(u.uShot2, 4);
    return { pr, u };
  }
  function prog(key) {
    let p = progs[key];
    if (p === undefined) p = progs[key] = begin(key);
    if (p && p.wait) {
      if (PSC && !gl.getProgramParameter(p.pr, PSC.COMPLETION_STATUS_KHR)) return WAIT;
      p = progs[key] = finish(p);
    }
    return p;
  }
  // start compiling ahead, only where it does not block
  function warm(keys) { if (PSC) for (const k of keys) if (progs[k] === undefined) progs[k] = begin(k); }
  function tex(unit, src) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  // 1x1 placeholders so nothing samples an empty unit
  const blank = new Uint8Array([0, 0, 0, 0]);
  for (let i = 0; i < 5; i++) { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, blank); }
  function draw(v, M, off) {
    const p = prog(v.prog); if (!p) return false; if (p === WAIT) return WAIT;
    if (cv.width < v.w || cv.height < v.h) { cv.width = Math.max(cv.width, v.w); cv.height = Math.max(cv.height, v.h); }
    gl.useProgram(p.pr); gl.viewport(0, 0, v.w, v.h);
    const u = p.u, o = v.o;
    gl.uniform2f(u.uR, v.w, v.h); gl.uniform2f(u.uM, M[0], M[1]); gl.uniform2f(u.uOff, off[0], off[1]);
    gl.uniform1f(u.uT, T + o.seed * 97); gl.uniform1f(u.uS, v.u.S); gl.uniform1f(u.uH, v.u.H); gl.uniform1f(u.uG, v.u.G);
    gl.uniform1f(u.uI, v.u.I); gl.uniform1f(u.uK, o.k); gl.uniform1f(u.uSeed, o.seed); gl.uniform1f(u.uB, o.bg); gl.uniform1f(u.uSp, SP); gl.uniform1f(u.uX, o.x);
    const rc = v.rect || [0, 0, 0, 0], r2 = v.rect2 || [0, 0, 0, 0]; gl.uniform4f(u.uRect, rc[0], rc[1], rc[2], rc[3]); gl.uniform4f(u.uRect2, r2[0], r2[1], r2[2], r2[3]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    v.ctx.clearRect(0, 0, v.w, v.h);
    v.ctx.drawImage(cv, 0, cv.height - v.h, v.w, v.h, 0, 0, v.w, v.h);
    return true;
  }
  return { gl, prog, tex, draw, warm };
})();
if (!E) RT.classList.add('nogl');

/* ---------------- views ---------------- */
const views = [];
const vio = new IntersectionObserver(es => { for (const e of es) { const v = e.target.__view; if (v) { v.vis = e.isIntersecting; v.dirty = true; } } }, { rootMargin: '160px 0px' });
class View {
  constructor(box, prog, o = {}) {
    this.box = box; this.el = $('canvas', box); this.ctx = this.el.getContext('2d');
    this.prog = prog; this.o = Object.assign({ k: 0, seed: Math.random(), bg: 0, x: 1 }, o);
    this.u = { S: 0, H: 0, G: 0, I: 1 }; this.vis = false; this.dirty = true; this.w = this.h = 0;
    this.mx = 0; this.my = 0; this.hv = 0; this.hover = 0; this.spin = Math.random() * 9;
    box.__view = this; views.push(this); vio.observe(box); this.fit();
    if (o.hoverable !== false) { box.addEventListener('pointerenter', () => { this.hover = 1; }); box.addEventListener('pointerleave', () => { this.hover = 0; }); }
  }
  fit() {
    const r = this.box.getBoundingClientRect();
    const w = Math.max(2, Math.floor((this.o.full ? VW : r.width) / P)), h = Math.max(2, Math.floor((this.o.full ? VH : r.height) / P));
    if (w !== this.w || h !== this.h) { this.w = w; this.h = h; this.el.width = w; this.el.height = h; this.el.style.width = w * P + 'px'; this.el.style.height = h * P + 'px'; this.dirty = true; if (this.o.onfit) this.o.onfit(this); }
  }
  render(dt) {
    if (!E) return;
    const r = this.box.getBoundingClientRect();
    const F = this.o.focus;
    const cx = F ? F[0] : this.o.full ? VW / 2 : r.left + r.width / 2, cy = F ? F[1] : this.o.full ? VH / 2 : r.top + r.height / 2;
    const sx = F ? F[2] : this.o.full ? VW / 2 : Math.max(r.width, 260) * .5, sy = F ? F[3] : this.o.full ? VH / 2 : Math.max(r.height, 260) * .5;
    let tx = clamp((mouse.x - cx) / sx, -1, 1), ty = clamp(-(mouse.y - cy) / sy, -1, 1);
    // the lost eye on the 404 looks around on its own while nobody moves the mouse
    if (this.o.search && T - mouse.t > 1.6) { const q = Math.floor(T / 1.4); tx = [-.8, .7, 0, .5, -.4][q % 5]; ty = [.1, -.2, .3, .4, -.3][q % 5]; }
    const k = 1 - Math.exp(-dt * 5);
    this.mx += (tx - this.mx) * k; this.my += (ty - this.my) * k;
    this.hv += (this.hover - this.hv) * (1 - Math.exp(-dt * 6));
    // prints come out of the printer the first time they scroll into view
    if (this.o.reveal && !this.rv && r.top < VH && r.bottom > 0 && r.left < VW && r.right > 0) { this.rv = true; this.box.classList.add('dev'); }
    if (this.prog !== 'eye') { this.spin += dt * (1 + 1.6 * this.hv) + Math.abs(vel) * .004; this.u.S = this.spin; this.u.H = this.hv; }
    else if (this.o.k > 0) this.u.H = Math.max(this.hv, this.u.G);
    return E.draw(this, [this.mx, this.my], [Math.round((this.o.full ? 0 : r.left) / P), Math.round((this.o.full ? 0 : r.top) / P)]);
  }
}

/* ---------------- pixel type ---------------- */
const texts = [];
const tio = new IntersectionObserver(es => {
  for (const e of es) { const t = e.target.__pt; if (!t) continue; t.vis = e.isIntersecting; if (t.o.manual) continue; if (t.vis && !t.el.classList.contains('rv')) t.el.classList.add('rv'); }
}, { rootMargin: '0px 0px -6% 0px' });
const toCanvas = id => { const c = D.createElement('canvas'); c.width = id.width; c.height = id.height; c.getContext('2d').putImageData(id, 0, 0); return c; };
class PixelText {
  constructor(el, o = {}) {
    this.el = el; this.o = o;
    this.text0 = (el.dataset.text || el.textContent).trim();
    this.c = D.createElement('canvas'); this.c.className = 'pix'; this.c.setAttribute('aria-hidden', 'true');
    el.appendChild(this.c); this.x = this.c.getContext('2d');
    this.g = 0; this.dim = false; if (o.dim) el.classList.add('is-dim'); this.shown = true; this.vis = false; this.W = 0;
    if (o.instant || RM) el.classList.add('rv');
    el.__pt = this; texts.push(this); tio.observe(el);
    this.layout(); el.classList.add('ok');
    el.addEventListener('pointerenter', () => this.burst(o.hoverG || .55));
  }
  font(m, fs) { m.font = `${this.o.w || 800} ${fs}px Archivo, "Arial Black", sans-serif`; if ('fontStretch' in m) m.fontStretch = this.o.stretch || 'expanded'; }
  layout() {
    const cs = getComputedStyle(this.el);
    // smaller titles get a finer grid, so the dot of an i keeps its own cell
    const s = this.o.scale || (parseFloat(cs.fontSize) < 56 ? Math.min(P, 2) : P);
    this.text = (VW < 700 && this.el.dataset.narrow) || this.text0;
    let fs = Math.max(6, Math.round(parseFloat(cs.fontSize) / s));
    const m = this.x;
    this.font(m, fs);
    // the drawing never gets wider than its box: the box of the parent for one-line titles
    const room = Math.max(24, Math.floor((this.o.nowrap ? this.el.parentElement.clientWidth : this.el.clientWidth) / s) - 8);
    const maxW = this.o.nowrap ? 1e9 : room;
    if (this.o.fit) { const w0 = Math.max(...this.text.split('|').map(l => m.measureText(l).width)); fs = Math.max(6, fs * room / w0 * .996); this.font(m, fs); }
    if (this.o.shrink || this.o.nowrap) { const w0 = Math.max(...this.text.split('|').map(l => m.measureText(l).width)); if (w0 > room) { fs = Math.max(6, fs * room / w0); this.font(m, fs); } }
    // a single long word must fit too
    if (!this.o.nowrap) { const ww = Math.max(...this.text.split(/[ |]/).map(w => m.measureText(w).width)); if (ww > room) { fs = Math.max(6, fs * room / ww); this.font(m, fs); } }
    const wrap = lim => { const out = []; for (const para of this.text.split('|')) { let line = ''; for (const w of para.split(' ')) { const tt = line ? line + ' ' + w : w; if (line && m.measureText(tt).width > lim) { out.push(line); line = w; } else line = tt; } out.push(line); } return out; };
    let lines = wrap(maxW);
    // balanced lines: the narrowest width that keeps the same number of lines, so no word is left alone
    if (!this.o.nowrap && !this.o.fit && lines.length > 1) {
      let lo = maxW * .4, hi = maxW;
      for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (wrap(mid).length > lines.length) lo = mid; else hi = mid; }
      lines = wrap(hi);
    }
    const mt = m.measureText('ÀÉMgjpq');
    const asc = Math.ceil(mt.actualBoundingBoxAscent || fs * .92), dsc = Math.ceil(mt.actualBoundingBoxDescent || fs * .24);
    const lh = Math.round(fs * (this.o.lh || 1.04));
    const pad = 3;
    let W = 0; for (const l of lines) W = Math.max(W, Math.ceil(m.measureText(l).width));
    W += pad * 2 + 2;
    const H = (lines.length - 1) * lh + asc + dsc + pad * 2;
    const b = D.createElement('canvas'); b.width = W; b.height = H; const bx = b.getContext('2d');
    this.font(bx, fs); bx.fillStyle = '#fff'; bx.textBaseline = 'alphabetic';
    lines.forEach((l, i) => { const lw = bx.measureText(l).width; bx.fillText(l, Math.round(this.o.center ? (W - lw) / 2 : pad), pad + asc + i * lh); });
    const d = bx.getImageData(0, 0, W, H).data;
    const mk = map => { const o = new ImageData(W, H), od = o.data; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; const l = a > .7 ? 2 : a > .42 ? 1 : a > .18 ? 0 : -1; if (l >= 0) { const c = PALV[map[l]]; od[i] = c[0]; od[i + 1] = c[1]; od[i + 2] = c[2]; od[i + 3] = 255; } } return o; };
    this.b = toCanvas(mk([2, 3, 4])); this.gh = toCanvas(mk([1, 1, 2])); this.bD = toCanvas(mk([1, 2, 2])); this.gD = toCanvas(mk([1, 1, 1]));
    this.W = W; this.H = H;
    this.c.width = W; this.c.height = H; this.c.style.width = W * s + 'px'; this.c.style.height = H * s + 'px';
    this.c.style.marginLeft = this.o.center ? 'auto' : -pad * s + 'px';
    if (this.o.center) this.c.style.marginRight = 'auto';
    // tight: the box ends where the letters end, so an underline is as long as the word
    else if (this.o.tight) this.c.style.marginRight = -(pad + 2) * s + 'px';
    this.c.style.marginTop = this.c.style.marginBottom = -pad * s + 'px';
    this.draw();
  }
  draw() {
    const x = this.x, W = this.W, H = this.H; if (!W) return;
    x.clearRect(0, 0, W, H);
    if (!this.shown) return;
    const src = this.b, gh = this.gh, g = this.g;
    if (g < .01) { if (this.o.ghost) x.drawImage(gh, -1, 0); x.drawImage(src, 0, 0); return; }
    for (let y = 0; y < H;) {
      const bh = 1 + ((Math.random() * Math.max(2, H * .14)) | 0), r = Math.random();
      if (r < g * .22) { y += bh; continue; }
      const off = r < g * .8 ? Math.round((Math.random() - .5) * g * Math.min(W, 170) * .35) : 0;
      if (Math.random() < g * .6) x.drawImage(gh, 0, y, W, bh, off + Math.round((Math.random() - .5) * 8 * g), y, W, bh);
      x.drawImage(src, 0, y, W, bh, off, y, W, bh);
      y += bh;
    }
  }
  burst(a = .6) { if (RM || !this.shown) return; this.g = Math.max(this.g, a); }
  tick(dt) {
    if (this.g > 0) { this.g = Math.max(0, this.g - dt * (this.o.decay || 1.5)); this.draw(); }
    else if (this.o.idle && this.vis && this.shown && !RM && Math.random() < dt * this.o.idle) { this.g = .22 + Math.random() * .2; }
  }
  setDim(dm) { this.el.classList.toggle('is-dim', !!dm); }
}

/* ---------------- preloader: the dotted eye from the reference ---------------- */
const loader = (() => {
  const el = $('#loader');
  if (!el || RT.classList.contains('seen')) { if (el) el.remove(); return { fit() {}, frame() {}, target: { v: 0 }, set onDone(f) { f.start(); f.end(); }, done: true }; }
  const cv = $('canvas', el), x = cv.getContext('2d');
  let w = 1, h = 1, pts = [], prog = 0, t = 0, out = 0, phase = 0, done = false, cb = null, pats = [];
  const target = { v: 0 };
  function fit() {
    w = Math.ceil(VW / P); h = Math.ceil(VH / P); cv.width = w; cv.height = h; cv.style.width = w * P + 'px'; cv.style.height = h * P + 'px';
    pts = []; const rnd = mulberry(11); const R = Math.min(w, h) * .34;
    const N1 = Math.round(R * 20);
    for (let i = 0; i < N1; i++) { const a = rnd() * Math.PI * 2; const th = .055 + .045 * Math.sin(a * 3 + 1) + .03 * Math.sin(a * 7); const rr = 1 + (rnd() - .5) * th * 2 + .02 * Math.sin(a * 11); pts.push({ a, r: rr, k: 0, ph: rnd() * 6.28, s: rnd() }); }
    for (let i = 0; i < N1 * .22; i++) pts.push({ a: rnd() * Math.PI * 2, r: 1.12 + rnd() * .28, k: 2, ph: rnd() * 6.28, s: rnd() * .5 });
    const N2 = Math.round(R * 8);
    for (let i = 0; i < N2; i++) { const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * .3; const bx = Math.cos(a) * rr - .02, by = Math.sin(a) * rr + .03; if (Math.hypot(bx + .1, by - .11) < .08) continue; pts.push({ x: bx, y: by, k: 1, ph: rnd() * 6.28, s: rnd() }); }
    pats = []; for (let l = 0; l <= 16; l++) { const c = D.createElement('canvas'); c.width = c.height = 4; const cx = c.getContext('2d'); cx.fillStyle = '#000'; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (BAY[j * 4 + i] < l) cx.fillRect(i, j, 1, 1); pats.push(c); }
  }
  function frame(dt) {
    if (done) return;
    t += dt; prog += (target.v - prog) * (1 - Math.exp(-dt * 5));
    if (phase === 0 && target.v >= 1 && prog > .97 && t > .7) phase = 1;
    if (phase === 1) { out += dt / .95; if (cb && !cb.started) { cb.started = true; el.style.background = 'transparent'; cb.start(); } }
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) * .34, rot = t * .4 + ss(0, .45, out) * 2.2;
    const arc = phase === 0 ? .04 + prog * .82 : .86 + .14 * ss(0, .3, out);
    const col = [[], [], []], coll = ss(.28, .62, out);
    for (const p of pts) {
      let px, py;
      if (p.k !== 1) {
        const rel = (((p.a + .45) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2);
        if (rel > arc) continue;
        const a = p.a + rot * (p.k === 2 ? .55 : 1), rr = p.r * R * (1 + Math.sin(t * 2 + p.ph) * .012);
        px = cx + Math.cos(a) * rr; py = cy + Math.sin(a) * rr;
      } else {
        if (phase === 0 && prog < .2) continue;
        px = cx + p.x * R + Math.sin(t * 1.3 + p.ph) * .7; py = cy + p.y * R + Math.cos(t * 1.1 + p.ph) * .7;
      }
      if (coll) { px = cx + (px - cx) * (1 - coll); py = cy + (py - cy) * (1 - coll); }
      let l = p.s > .72 ? 2 : p.s > .34 ? 1 : 0;
      if (Math.sin(t * 8 + p.ph * 9) > .7) l = Math.min(2, l + 1);
      col[l].push(px | 0, py | 0);
    }
    const cs = ['#5f5f5f', '#b4b4b4', '#fdfdfd'];
    for (let k = 0; k < 3; k++) { x.fillStyle = cs[k]; const a = col[k]; for (let i = 0; i < a.length; i += 2) x.fillRect(a[i], a[i + 1], 1, 1); }
    if (out > .12) {
      const lv = Math.round(clamp((out - .12) / .88, 0, 1) * 16);
      x.globalCompositeOperation = 'destination-out';
      x.fillStyle = x.createPattern(pats[lv], 'repeat'); x.fillRect(0, 0, w, h);
      x.globalCompositeOperation = 'source-over';
    }
    if (out >= 1) { done = true; el.remove(); if (cb) cb.end(); }
  }
  return { fit, frame, target, set onDone(f) { cb = f; }, get done() { return done; } };
})();

/* ---------------- page state ---------------- */
const PAGE = D.body.className.replace('pg-', '');
let pV = -1, snapArm = true, wDone = true, wTexts = [];
let vel = 0, lastY = scrollY, hero = null, stageView = null, introT = 0, introOn = false, act = -1, worksMax = 0, ready = false;
const burstS = { t: 2, a: 0 };
const introSec = $('#top'), heroEl = $('#hero'), frameEl = $('#frame'), stage = $('#stage'), nav = $('#nav');
const svcItems = $$('#svc-list li');
const worksSec = $('section.works'), track = $('#track');
const stepsEl = $('#steps'), fuse = $('#fuse'), stepLis = $$('#steps li');
const mq = $('#mq');
const wprog = $('#wprog'), wmarks = $$('.wmarks i'); let wprogW = 0;
const floaters = [];
let svcTexts = [], logoT = null, mqX = 0, mqDir = 1, eyeMini = null;
const lenis = (!RM && window.Lenis) ? new window.Lenis({ lerp: .09, smoothWheel: true, wheelMultiplier: .95 }) : null;
const hold = !!$('#loader') && !RT.classList.contains('seen');
if (hold) { if (lenis) lenis.stop(); else RT.style.overflow = 'hidden'; }

function layoutWorks() {
  if (!worksSec || !track) return;
  const row = VW <= 900;
  // on phones the row scrolls sideways by itself: the wheel and the trackpad go to it, not to the smooth page scroll
  track.toggleAttribute('data-lenis-prevent-wheel', row);
  if (row || RM) { worksSec.style.height = ''; worksMax = 0; track.style.transform = ''; rowFit(); return; }
  rowSnaps = [];
  worksMax = Math.max(0, track.scrollWidth - VW);
  if (wprog) wprogW = wprog.parentElement.clientWidth;
  worksSec.style.height = (worksMax * .62 + VH) + 'px';
}

// phones and tablets: the works are a row to swipe through; the dotted bar follows the row, and a tap on the bar jumps to a work
let rowSnaps = [];
function rowFit() {
  if (VW > 900) { rowSnaps = []; return; }
  const pad = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0, max = track.scrollWidth - track.clientWidth;
  rowSnaps = $$('.work', track).map(c => clamp(c.offsetLeft - pad, 0, Math.max(0, max)));
  if (wprog) wprogW = wprog.parentElement.clientWidth;
  rowBar();
}
function rowBar() {
  if (rowSnaps.length < 2 || !wprog) return;
  const x = track.scrollLeft, n = rowSnaps.length; let f = 0;
  for (let i = 1; i < n; i++) {
    const a = rowSnaps[i - 1], b = rowSnaps[i];
    if (x >= b - 1) { f = i; continue; }
    f = i - 1 + clamp((x - a) / Math.max(1, b - a), 0, 1); break;
  }
  wprog.style.width = Math.round(f / (n - 1) * wprogW / 12) * 12 + 'px';
  wmarks.forEach((m, i) => m.classList.toggle('on', f >= i - .04));
}
if (track) track.addEventListener('scroll', () => { if (rowSnaps.length) rowBar(); }, { passive: true });
const wbarEl = $('.wbar');
if (wbarEl && track) wbarEl.addEventListener('click', e => {
  if (rowSnaps.length < 2) return;
  const r = wbarEl.getBoundingClientRect(), i = Math.round(clamp((e.clientX - r.left) / r.width, 0, 1) * (rowSnaps.length - 1));
  track.scrollTo({ left: rowSnaps[i], behavior: RM ? 'auto' : 'smooth' });
});

// the eye sits in its frame until the dive: frame rect in canvas pixels, origin at the bottom left
function frameRect() {
  const r = frameEl.getBoundingClientRect();
  return [r.left / P, (VH - r.bottom) / P, r.right / P, (VH - r.top) / P];
}
const lerp = (a, b, t) => a + (b - a) * t;

// the works wait hidden inside the pupil; when the dive ends they arrive: a ring of dots opens, the title decodes, the prints are pasted down one after another
function worksIn(instant) {
  wDone = true;
  worksSec.classList.remove('pre');
  if (instant || RM) { wTexts.forEach(t => t.el.classList.add('rv')); return; }
  worksSec.classList.add('go');
  grid.pulse(VW / 2, VH / 2);
  const cards = $$('.work', worksSec).filter(c => { const r = c.getBoundingClientRect(); return r.left < VW && r.top < VH * 1.4; });
  const head = $('.works-head .px', worksSec);
  if (head && head.__pt) { head.classList.add('rv'); head.__pt.burst(1.2); }
  cards.forEach((c, i) => {
    c.style.setProperty('--i', i);
    const t = $('.work-txt .px', c);
    if (t && t.__pt) setTimeout(() => { t.classList.add('rv'); t.__pt.burst(.9); }, 520 + i * 160);
  });
  wTexts.forEach(t => { if (!cards.some(c => c.contains(t.el)) && t.el !== head) t.el.classList.add('rv'); });
  clearTimeout(worksIn.t); worksIn.t = setTimeout(() => worksSec.classList.remove('go'), 2600);
}
function worksOut() {
  wDone = false; snapArm = true;
  worksSec.classList.remove('go'); worksSec.classList.add('pre');
  wTexts.forEach(t => t.el.classList.remove('rv'));
}

function update(dt) {
  const y = scrollY, dy = y - lastY; lastY = y; vel = vel * .82 + dy * .18;
  if (hero) {
    const r = introSec.getBoundingClientRect();
    const pT = RM ? 0 : clamp(-r.top / Math.max(1, r.height - VH), 0, 1);
    // the dive follows the scroll with a short lag and a speed limit: a fast flick still plays the whole zoom, at least 2.4 s from start to end
    if (pV < 0 || (pT >= 1 && r.bottom <= 0)) pV = pT;  // first frame, or jumped far past the intro: nothing to watch, no catch-up
    else { const lim = dt / 2.4, d = (pT - pV) * (1 - Math.exp(-dt * 4)); pV += clamp(d, -lim * 1.6, lim); if (Math.abs(pT - pV) < .0004) pV = pT; }
    const p = pV;
    // with a mouse, once the dive is under way the page carries you through the pupil and stops on the works
    if (lenis && FINE && !RM && worksSec) {
      if (pT < .1) snapArm = true;
      if (snapArm && dy > 0 && pT > .3 && pT < .97) {
        snapArm = false;
        lenis.scrollTo(worksSec.offsetTop, { duration: 1.8, lock: true, easing: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2 });
      }
    }
    if (worksSec) {
      const tall = VH > 2400;  // a window taller than any screen (a renderer that stretches the page): nothing to scroll through, the works are simply shown
      if (!wDone && (tall || (pV >= .76 && worksSec.getBoundingClientRect().top <= VH * .2))) worksIn(tall || frameN < 3 || r.bottom <= 0);  // the pupil has swallowed the screen and the page has arrived: no dead black frames
      else if (wDone && !tall && pV < .7 && !RM) worksOut();
    }
    // the print grows to fill the screen, then the eye pulls us into the pupil and opens on the dot grid
    const ex = ss(.1, .5, p), S = clamp((p - .14) / .62, 0, 1);
    hero.u.S = S;
    const fr = frameRect(), W = hero.w, H = hero.h;
    hero.rect = [lerp(fr[0], 0, ex), lerp(fr[1], 0, ex), lerp(fr[2], W, ex), lerp(fr[3], H, ex)].map(Math.round);
    hero.rect2 = [1 - ex, 0, 0, 0];
    const fx = (hero.rect[0] + hero.rect[2]) / 2 * P, fy = VH - (hero.rect[1] + hero.rect[3]) / 2 * P;
    hero.o.focus = [fx, fy, Math.max(260, (hero.rect[2] - hero.rect[0]) * P * .5), Math.max(260, (hero.rect[3] - hero.rect[1]) * P * .5)];
    burstS.t -= dt; if (burstS.t < 0 && !RM && introT >= 1) { burstS.t = 3 + Math.random() * 5; burstS.a = .7; }
    burstS.a *= Math.exp(-dt * 3.2);
    hero.u.G = RM ? 0 : burstS.a * .3 * (1 - ex);
    hero.u.H = RM ? 0 : Math.max(burstS.a * (1 - ex), ss(.12, .6, S));
    const fade = 1 - ss(.14, .38, p);
    heroEl.style.opacity = fade.toFixed(3);
    heroEl.style.transform = `translate3d(0,${(-ss(.1, .5, p) * 90).toFixed(1)}px,0)`;
    heroEl.style.visibility = fade < .01 ? 'hidden' : 'visible';
    // once the pupil fills the screen the eye steps out in six dither-like steps, and Lavori comes up on black
    const eo = RM ? 1 : Math.round((1 - clamp((S - .8) / .17, 0, 1)) * 6) / 6;
    const hide = !RM && (eo <= 0 || r.bottom <= 0);
    stage.style.opacity = String(eo);
    stage.style.visibility = hide ? 'hidden' : 'visible';
    hero.gate = !hide;
    for (const f of floaters) {
      const k = f.on ? 1 - Math.pow(1 - clamp(f.t, 0, 1), 3) : 0;
      if (f.on) f.t += dt / 1.2;
      const yy = ((1 - k) * .06 - p * f.sp * .55 + Math.sin(T * .55 + f.i * 1.9) * .012) * VH;
      f.box.style.transform = RM ? '' : `translate3d(0,${yy.toFixed(1)}px,0)`;
      const o = k * (1 - ss(.25, .55, p));
      f.box.style.opacity = o.toFixed(3); f.v.gate = o > 0;
    }
    nav.classList.toggle('solid', scrollY > 10);
  } else if (nav) nav.classList.toggle('solid', scrollY > 8);
  if (introOn && introT < 1) { introT = Math.min(1, introT + dt / 1.4); if (hero) hero.u.I = ss(0, 1, introT); }
  // services: the item at the centre of the screen drives the big object
  if (svcItems.length && stageView) {
    let best = 0, bd = 1e9;
    svcItems.forEach((li, i) => { const r = li.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - VH * .5); if (d < bd) { bd = d; best = i; } });
    if (best !== act) {
      act = best; stageView.prog = 'o' + svcItems[best].dataset.obj; stageView.o.k = +(svcItems[best].dataset.k || 0); stageView.u.G = 1;
      const wide = VW > 820;
      svcItems.forEach((li, i) => li.classList.toggle('dim', wide && i !== best));
      svcTexts.forEach((t, i) => { t.setDim(wide && i !== best); if (i === best) t.burst(.5); });
    }
    stageView.u.G *= Math.exp(-dt * 4);
  }
  if (eyeMini && eyeMini.u.G > .01) { eyeMini.u.G *= Math.exp(-dt * 3); eyeMini.dirty = true; }
  // works: vertical scroll becomes horizontal travel
  if (worksMax) {
    const r = worksSec.getBoundingClientRect(); const p = clamp(-r.top / Math.max(1, r.height - VH), 0, 1);
    track.style.transform = `translate3d(${(-p * worksMax).toFixed(1)}px,0,0)`;
    if (wprog) { wprog.style.width = Math.round(p * wprogW / 12) * 12 + 'px'; wmarks.forEach((m, i) => m.classList.toggle('on', p >= i / Math.max(1, wmarks.length - 1) - .02)); }
  }
  // method fuse
  if (stepsEl) {
    const sr = stepsEl.getBoundingClientRect();
    const fp = clamp((VH * .8 - sr.top) / (VH * .62), 0, 1);
    if (VW > 900) fuse.style.width = Math.round(fp * sr.width / 12) * 12 + 'px';
    else fuse.style.height = Math.round(fp * sr.height / 12) * 12 + 'px';
    stepLis.forEach((li, i) => li.classList.toggle('on', fp >= i / (stepLis.length - 1) - .02 && fp > 0));
  }
  // marquee reacts to scroll speed and direction
  if (mq && !RM) {
    if (vel > .5) mqDir = 1; else if (vel < -.5) mqDir = -1;
    mqX -= (55 + Math.min(900, Math.abs(vel) * 9)) * dt * mqDir;
    const half = mq.scrollWidth / 2;
    if (half > 0) { if (mqX < -half) mqX += half; if (mqX > 0) mqX -= half; }
    mq.style.transform = `translate3d(${Math.round(mqX / P) * P}px,0,0)`;
  }
}

const ci = $('#cur-i'), cb = $('#cur-b'); let bx = mouse.x, by = mouse.y;
let hovEl = null, cw = 36, chh = 36;
function cursor(dt) {
  if (!FINE) return;
  const k = 1 - Math.exp(-dt * 14);
  let tx = mouse.x - 18, ty = mouse.y - 18, w = 36, h = 36, off = false;
  // over a link or a button the square steps aside: the element shows its own hover, the dot stays
  if (hovEl && hovEl.isConnected) { const r = hovEl.getBoundingClientRect(); tx = r.left; ty = r.top; w = r.width; h = r.height; off = true; }
  bx += (tx - bx) * k; by += (ty - by) * k; cw += (w - cw) * k; chh += (h - chh) * k;
  ci.style.transform = `translate3d(${mouse.x}px,${mouse.y}px,0)`;
  cb.style.transform = `translate3d(${Math.round(bx / P) * P}px,${Math.round(by / P) * P}px,0)`;
  cb.style.width = Math.round(cw) + 'px'; cb.style.height = Math.max(3, Math.round(chh)) + 'px';
  cb.classList.toggle('off', off);
}
D.addEventListener('pointerover', e => { hovEl = e.target.closest('a,button,summary'); RT.classList.toggle('hov', !!hovEl); });

/* ---------------- main loop ---------------- */
let tPrev = performance.now(), frameN = 0;
function loop(now) {
  const dt = Math.min(.05, Math.max(0, (now - tPrev) / 1000)); tPrev = now; T += dt;
  if (lenis) lenis.raf(now);
  if (!loader.done) loader.frame(dt);
  if (ready) {
    update(dt);
    grid.step(dt);
    if (mouse.moved) { grid.draw(false); mouse.moved = false; }
    frameN++;
    for (const v of views) {
      if (!v.vis || v.gate === false) continue;
      if (RM && !v.dirty) continue;
      // small 3D views run at half rate: cheaper, and the stepped motion suits the dither
      if (v.prog !== 'eye' && !v.dirty && v.hover < .5 && (frameN & 1)) { v.acc = (v.acc || 0) + dt; continue; }
      v.dirty = v.render(dt + (v.acc || 0)) === WAIT; v.acc = 0;
    }
    for (const t of texts) t.tick(dt);
  }
  cursor(dt);
  if (veil) veil.step(dt);
  requestAnimationFrame(loop);
}

/* ---------------- boot ---------------- */
async function loadImg(src) { const img = new Image(); img.src = src; await img.decode(); return img; }
function glyphAtlas() {
  const c = D.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 512, 64); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  ['RM', '<', '/', '>', '@', '#', '{', '}'].forEach((ch, i) => { x.font = `800 ${i ? 46 : 27}px Archivo, "Arial Black", sans-serif`; x.fillText(ch, 32 + i * 64, 35); });
  return c;
}
const SHOT_AR = 1568 / 714, SHOT2_AR = 1896 / 890;
function shotFit(v) {
  // two prints pasted on the fur: the home page up left, the free-trial page overlapping it down right
  const W = v.w, H = v.h;
  let aw = Math.round(W * .7), ah = Math.round(aw / SHOT_AR);
  if (ah > H * .5) { ah = Math.round(H * .5); aw = Math.round(ah * SHOT_AR); }
  let bw = Math.round(W * .6), bh = Math.round(bw / SHOT2_AR);
  if (bh > H * .44) { bh = Math.round(H * .44); bw = Math.round(bh * SHOT2_AR); }
  const ax = Math.round(W * .05), at = Math.round(H * .1);
  const bx = W - bw - Math.round(W * .05), bt = Math.min(H - bh - Math.round(H * .08), at + ah - Math.round(ah * .3));
  v.rect = [ax, H - at - ah, ax + aw, H - at];
  v.rect2 = [bx, H - bt - bh, bx + bw, H - bt];
  const put = (img, x, y, w, h) => { if (img) Object.assign(img.style, { left: x * P + 'px', top: y * P + 'px', width: w * P + 'px', height: h * P + 'px' }); };
  put($('.shot', v.box), ax, at, aw, ah);
  put($('.shot2', v.box), bx, bt, bw, bh);
}
function printFit(v) {
  // one print pasted on the panel, the object peeking from the bottom right corner
  const W = v.w, H = v.h, ar = +v.box.dataset.ar1 || 16 / 9, big = v.box.classList.contains('w-print');
  let rw = Math.round(W * .74), rh = Math.round(rw / ar);
  const maxH = H * (big ? .72 : .66);
  if (rh > maxH) { rh = Math.round(maxH); rw = Math.round(rh * ar); }
  const x0 = Math.round(W * .06), top = Math.round((H - rh) * (big ? .36 : .3));
  v.rect = [x0, H - top - rh, x0 + rw, H - top];
  const img = $('.shot', v.box);
  if (img) Object.assign(img.style, { left: x0 * P + 'px', top: top * P + 'px', width: rw * P + 'px', height: rh * P + 'px' });
}
function pairFit(v) {
  // two prints over an object panel: the home page up right, the second page overlapping it down left, the object peeking from the bottom right corner
  const W = v.w, H = v.h, ar1 = +v.box.dataset.ar1, ar2 = +v.box.dataset.ar2, tall = H > W * .9;
  let aw, ah, bw, bh;
  {
    // the pair grows until it fills most of the paper, so no corner is left empty; the object only peeks through the gaps
    const a0 = W * (tall ? .88 : .74), b0 = W * (tall ? .84 : .64), dr = tall ? .66 : .62, g0 = a0 / ar1 * dr + b0 / ar2;
    const k = Math.min(H * (tall ? .88 : .86) / g0, W * .92 / a0);
    aw = Math.round(a0 * k); ah = Math.round(aw / ar1); bw = Math.round(b0 * k); bh = Math.round(bw / ar2);
  }
  const drop = Math.round(ah * (tall ? .66 : .62)), gh = Math.max(ah, drop + bh), mx = Math.round(W * .04);
  const ax = W - aw - mx, at = Math.max(Math.round(H * .04), Math.round((H - gh) / 2));
  const bx = mx, bt = Math.min(H - bh - Math.round(H * .04), at + drop);
  v.rect = [ax, H - at - ah, ax + aw, H - at];
  v.rect2 = [bx, H - bt - bh, bx + bw, H - bt];
  const put = (img, x, y, w, h) => { if (img) Object.assign(img.style, { left: x * P + 'px', top: y * P + 'px', width: w * P + 'px', height: h * P + 'px' }); };
  put($('.shot', v.box), ax, at, aw, ah);
  put($('.shot2', v.box), bx, bt, bw, bh);
}
function paperFit(v) {
  // the card hugs the screenshot: a thin even margin all round
  const W = v.w, H = v.h, ar = +v.box.dataset.ar1 || 16 / 9, m = Math.max(8, Math.round(Math.min(W, H) * .05));
  let rw = W - 2 * m, rh = Math.round(rw / ar);
  if (rh > H - 2 * m) { rh = H - 2 * m; rw = Math.round(rh * ar); }
  const x0 = Math.round((W - rw) / 2), top = Math.round((H - rh) / 2);
  v.rect = [x0, H - top - rh, x0 + rw, H - top];
  v.rect2 = [x0 - m, H - top - rh - m, x0 + rw + m, H - top + m];
  const img = $('.shot', v.box);
  if (img) Object.assign(img.style, { left: x0 * P + 'px', top: top * P + 'px', width: rw * P + 'px', height: rh * P + 'px' });
}
function viewFor(box, extra = {}) {
  const d = box.dataset, seed = +(d.seed || Math.random());
  let v;
  if (d.paper) v = new View(box, 'eye', { k: 4, seed, onfit: paperFit, reveal: true });
  else if (d.eye) v = new View(box, 'eye', { k: +d.eye, seed, onfit: shotFit, reveal: true });
  else if (d.print) v = new View(box, 'o' + d.obj, Object.assign({ bg: 1, seed, x: .9, k: +(d.k || 0), reveal: true, onfit: $('.shot2', box) ? pairFit : printFit }, extra));
  if (v) return v;
  return new View(box, 'o' + d.obj, Object.assign({ bg: 1, seed, k: +(d.k || 0) }, extra));
}
function build() {
  // pixel headings
  logoT = new PixelText($('.logo'), { scale: 2, instant: true, hoverG: .5, nowrap: true, lh: .98 });
  const fl = $('.foot-logo'); if (fl) new PixelText(fl, { scale: 2, hoverG: .5, nowrap: true, lh: .98 });
  if (heroEl) {
    new PixelText($('.wordmark', heroEl), { fit: true, instant: true, decay: .9, hoverG: .6, scale: P * 2 });
    new PixelText($('.role', heroEl), { instant: true, hoverG: .5 });
  }
  $$('main h1.px, main .w-h1>.px, main h2.px, .works h3.px, .rel h3.px, .w-next-n').forEach(el => { if (!el.closest('.hero')) new PixelText(el, el.closest('h1') ? { instant: true } : {}); });
  // the works stay hidden in the pupil until the dive ends; their titles are revealed by worksIn, not by scrolling
  if (worksSec && !RM) {
    wTexts = $$('.px', worksSec).map(el => el.__pt).filter(Boolean);
    wTexts.forEach(t => { t.o.manual = true; t.el.classList.remove('rv'); });
    wDone = false; worksSec.classList.add('pre');
    // keyboard: tabbing into the hidden works shows them at once
    worksSec.addEventListener('focusin', () => { if (!wDone) { pV = 1; worksIn(true); } });
  }
  svcTexts = $$('.svc-list h3').map(el => new PixelText(el, { dim: VW > 820 }));
  $$('.mq .px').forEach(el => new PixelText(el, { nowrap: true, instant: true }));
  const mail = $('#mail'); if (mail) new PixelText(mail, { shrink: true, nowrap: true, tight: true, hoverG: .7 });
  // views
  if (stage) { hero = new View(stage, 'eye', { k: 0, seed: .37, full: true, hoverable: false }); hero.u.I = 0; }
  const ss0 = $('#svc-stage'); if (ss0) stageView = new View(ss0, 'o2', { seed: .5, hoverable: false });
  svcItems.forEach((li, i) => new View($('.svc-obj', li), 'o' + li.dataset.obj, { seed: i * .13 + .2, k: +(li.dataset.k || 0) }));
  $$('.fl').forEach((box, i) => { const v = new View(box, 'o' + box.dataset.obj, { k: +(box.dataset.k || 0), x: +(box.dataset.x || 1.02), hoverable: false }); floaters.push({ box, sp: +box.dataset.sp, v, i, t: 0, on: false }); });
  $$('.work-art, .w-print').forEach(box => viewFor(box));
  $$('.p-hero-art[data-obj], .about-art').forEach(box => viewFor(box, { bg: 0 }));
  $$('.p-hero-art[data-eye]').forEach(box => new View(box, 'eye', { k: +box.dataset.eye, seed: +box.dataset.seed || .5 }));
  const em = $('#eye-mini'); if (em) eyeMini = new View(em, 'eye', { k: 1, seed: .71 });
  const nf = $('#nf-eye'); if (nf) new View(nf, 'eye', { k: 1, seed: .71, search: true });
  layoutWorks();
  ready = true;
}
function start() {
  introOn = true;
  if (hero) hero.dirty = true;
  if (heroEl) heroEl.classList.add('in');
  floaters.forEach(f => { f.on = true; f.t = -f.i * .08; });
  logoT.burst(.6);
  try { sessionStorage.setItem('rm-intro', '1'); } catch (e) { /* storage off: the loader just shows again */ }
}
async function boot() {
  grid.fit(); loader.fit(); requestAnimationFrame(loop);
  // every shader the page will need starts compiling now, while fonts and textures load
  if (E) E.warm(['eye', ...new Set($$('[data-obj]').map(e => 'o' + e.dataset.obj))]);
  const st = { f: 0, c: 0, g: 0 };
  const setT = () => { loader.target.v = st.f * .3 + st.c * .55 + st.g * .15; };
  const fontsP = (D.fonts ? Promise.race([Promise.all([D.fonts.load('800 40px Archivo'), D.fonts.load('400 16px Archivo')]), sleep(2500)]) : Promise.resolve()).then(() => { st.f = 1; setT(); });
  // textures load on their own: the page does not wait for them, the eye picks them up when they land (at most ~1.2 s of loader)
  const T0 = Object.assign({}, window.TEX || {});
  // texture paths are written from the site root: resolve them against where tex.js itself was loaded from
  const ts = $('script[src*="assets/js/tex.js"]');
  if (ts) { const root = ts.src.replace(/assets\/js\/tex\.js.*$/, ''); for (const k in T0) if (!/^data:/.test(T0[k])) T0[k] = new URL(T0[k], root).href; }
  const texP = (E && (stage || $('.work-art, .w-print'))) ? Promise.all(['col', 'gear'].map((k, n) => T0[k] && (stage || k === 'col') ? loadImg(T0[k]).then(im => { try { E.tex(n, im); } catch (e) { /* refused: the eye draws without it */ } if (hero) hero.dirty = true; views.forEach(v => { v.dirty = true; }); st[k === 'col' ? 'c' : 'g'] = 1; setT(); }).catch(() => {}) : null)) : Promise.resolve();
  if (!stage) { st.c = st.g = 1; }
  await Promise.race([Promise.all([fontsP, texP]), sleep(1200)]);
  await fontsP; st.f = st.c = st.g = 1; setT();
  if (E) E.tex(2, glyphAtlas());
  build();
  RT.classList.add('ready');
  if (veil) veil.reveal();
  loader.onDone = {
    start() { start(); },
    end() { if (hold) { if (lenis) lenis.start(); else RT.style.overflow = ''; } }
  };
  if (RM) { introT = 1; if (hero) hero.u.I = 1; }
}
boot();

/* ---------------- page transition: a Bayer dissolve between pages ---------------- */
const veil = (() => {
  if (RM) return null;
  const cv = D.createElement('canvas'); cv.className = 'veil pix'; cv.setAttribute('aria-hidden', 'true'); D.body.appendChild(cv);
  const x = cv.getContext('2d'); let w = 1, h = 1, lv = 0, tgt = 0, t = 0, cb = null;
  const pats = [];
  for (let l = 0; l <= 16; l++) { const c = D.createElement('canvas'); c.width = c.height = 4; const cx = c.getContext('2d'); cx.fillStyle = '#000'; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (BAY[j * 4 + i] < l) cx.fillRect(i, j, 1, 1); pats.push(c); }
  function fit() { w = Math.ceil(VW / P); h = Math.ceil(VH / P); cv.width = w; cv.height = h; cv.style.width = w * P + 'px'; cv.style.height = h * P + 'px'; draw(); }
  function draw() { x.clearRect(0, 0, w, h); const l = Math.round(lv); if (l <= 0) { cv.style.visibility = 'hidden'; return; } cv.style.visibility = 'visible'; x.fillStyle = x.createPattern(pats[Math.min(16, l)], 'repeat'); x.fillRect(0, 0, w, h); }
  function step(dt) {
    if (lv === tgt) return;
    t += dt; if (t < 1 / 30) return; const k = t * (tgt > lv ? 48 : 36); t = 0;
    lv = tgt > lv ? Math.min(tgt, lv + k) : Math.max(tgt, lv - k); draw();
    if (lv === tgt && cb) { const f = cb; cb = null; f(); }
  }
  let came = false; try { came = sessionStorage.getItem('rm-veil') === '1'; sessionStorage.removeItem('rm-veil'); } catch (e) { /* no storage: no entry veil */ }
  fit(); if (came) { lv = 16; draw(); }
  return { fit, step, reveal() { tgt = 0; }, cover(f) { tgt = 16; cb = f; try { sessionStorage.setItem('rm-veil', '1'); } catch (e) { /* fine */ } }, reset() { lv = tgt = 0; cb = null; draw(); } };
})();
addEventListener('pageshow', e => { if (e.persisted && veil) veil.reset(); });
// links to another page of the site close with the dissolve, the new page opens with it
D.addEventListener('click', e => {
  if (!veil || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href]'); if (!a || a.target || a.hasAttribute('download')) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
  if (!/\.html$|\/$/.test(url.pathname)) return;
  e.preventDefault(); veil.cover(() => { location.href = url.href; });
});

/* ---------------- links, menu, copy, resize ---------------- */
const menuBtn = $('#menu-btn');
function setMenu(open) {
  if (!menuBtn) return;
  nav.classList.toggle('open', open); menuBtn.setAttribute('aria-expanded', String(open));
  if (lenis) { if (open) lenis.stop(); else lenis.start(); }
  RT.style.overflow = open ? 'hidden' : '';
}
if (menuBtn) {
  menuBtn.addEventListener('click', () => setMenu(menuBtn.getAttribute('aria-expanded') !== 'true'));
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menuBtn.focus(); } });
  $$('#nav-links a').forEach(a => a.addEventListener('click', () => setMenu(false)));
}
// services dropdown: opens on hover with a mouse, and on click or keyboard everywhere
const sub = $('#nav-sub'), subBtn = $('#nav-sub-btn');
if (sub && subBtn) {
  let tClose = 0, pinned = false;
  const setSub = open => { sub.classList.toggle('open', open); subBtn.setAttribute('aria-expanded', String(open)); if (!open) pinned = false; };
  const desk = () => FINE && innerWidth > 860;
  // a click on a panel opened by hover keeps it open; a second click closes it
  subBtn.addEventListener('click', () => {
    const open = subBtn.getAttribute('aria-expanded') === 'true';
    if (open && desk() && !pinned) { pinned = true; return; }
    setSub(!open); pinned = !open;
  });
  sub.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && desk()) { clearTimeout(tClose); setSub(true); } });
  sub.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && desk() && !pinned) tClose = setTimeout(() => setSub(false), 220); });
  sub.addEventListener('focusout', e => { if (desk() && !sub.contains(e.relatedTarget)) setSub(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && sub.classList.contains('open')) { setSub(false); subBtn.focus(); e.stopImmediatePropagation(); } }, true);
  D.addEventListener('pointerdown', e => { if (desk() && !sub.contains(e.target)) setSub(false); });
}

// in-page anchors glide with Lenis; links to another page's section are left to the browser
D.addEventListener('click', e => {
  const a = e.target.closest('a[href*="#"]'); if (!a) return;
  const url = new URL(a.href, location.href);
  if (url.pathname !== location.pathname || !url.hash) return;
  const tg = url.hash === '#main' || url.hash === '#top' ? 0 : $(url.hash); if (tg === null) return;
  e.preventDefault();
  let y = typeof tg === 'number' ? 0 : tg.getBoundingClientRect().top + scrollY - (VW > 860 ? 76 : 64) + 2;
  if (tg && tg === worksSec && worksSec && VW > 900 && !RM) y = worksSec.offsetTop;
  if (lenis) lenis.scrollTo(y, { duration: 1.4 }); else scrollTo({ top: y, behavior: RM ? 'auto' : 'smooth' });
  if (url.hash !== '#main') history.replaceState(null, '', url.hash);
  if (typeof tg !== 'number') { tg.setAttribute('tabindex', '-1'); tg.focus({ preventScroll: true }); }
});
// keyboard: a focused card in the sideways track is brought into view
if (track) track.addEventListener('focusin', e => {
  if (!worksMax) return;
  const card = e.target.closest('.work'); if (!card) return;
  const pin = track.parentElement; pin.scrollLeft = 0; pin.scrollTop = 0;  // the browser scrolls the clipped box itself: undo it
  const x = card.offsetLeft - (VW - card.offsetWidth) / 2;
  const p = clamp(x / worksMax, 0, 1), y = worksSec.offsetTop + p * (worksSec.offsetHeight - VH);
  if (lenis) lenis.scrollTo(y, { immediate: true }); else scrollTo(0, y);
});
const copyBtn = $('#copy');
if (copyBtn) {
  const label = copyBtn.textContent;
  copyBtn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(MAIL); copyBtn.textContent = copyBtn.dataset.done || 'Indirizzo copiato'; if (eyeMini && !RM) { eyeMini.u.G = 1; eyeMini.u.H = 1; eyeMini.dirty = true; } }
    catch (e) { copyBtn.textContent = copyBtn.dataset.fail || 'Copy failed'; }
    setTimeout(() => { copyBtn.textContent = label; }, 2400);
  });
}
// arriving from another page on a #section: wait for layout, then go there
if (location.hash && location.hash.length > 1) addEventListener('load', () => setTimeout(() => {
  const tg = $(location.hash); if (!tg) return;
  let y = tg.getBoundingClientRect().top + scrollY - (VW > 860 ? 76 : 64) + 2;
  if (tg.id === 'lavori' && worksSec && VW > 900 && !RM) y = worksSec.offsetTop;
  if (lenis) lenis.scrollTo(y, { immediate: true }); else scrollTo(0, y);
}, 60));
let rzT = 0, lastW = VW;
addEventListener('resize', () => {
  clearTimeout(rzT);
  rzT = setTimeout(() => {
    VW = innerWidth; VH = innerHeight; P = pick(); RT.style.setProperty('--px', P + 'px');
    grid.fit(); if (!loader.done) loader.fit(); if (veil) veil.fit();
    views.forEach(v => v.fit());
    if (Math.abs(VW - lastW) > 2) { texts.forEach(t => t.layout()); lastW = VW; }
    layoutWorks();
  }, 140);
});
}
