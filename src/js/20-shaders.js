/* ---------------- shaders: everything ends up in one of five tones through a screen ("retino") ---------------- */
const COMMON = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uR, uM, uOff, uWc, uRot;
uniform float uT, uS, uH, uG, uK, uSeed, uX, uZoom, uMelt, uShad;
uniform vec4 uScr;
uniform sampler2D uGly, uAsc;
#define TAU 6.2831853
#define PI 3.14159265
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float vnp(vec2 p, float per){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float i0 = mod(i.x, per), i1 = mod(i.x + 1., per);
  return mix(mix(h21(vec2(i0, i.y)), h21(vec2(i1, i.y)), f.x), mix(h21(vec2(i0, i.y + 1.)), h21(vec2(i1, i.y + 1.)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1; a *= .5; } return s * 1.07; }
float b2(vec2 a){ a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
float bay(vec2 a){ return b2(.5 * a) * .25 + b2(a) + .03125; }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float sst(float a, float b, float x){ return smoothstep(a, b, x); }
float sdSeg2(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
// the real pixel, and which screen it is printed with: a new screen spreads as a circle over the old one
vec2 PX; float SCR;
vec2 begin(){
  PX = floor(gl_FragCoord.xy); vec2 sp = vec2(uOff.x + PX.x, uOff.y + uR.y - 1. - PX.y);
  SCR = distance(sp, uWc) < uScr.z ? uScr.y : uScr.x;
  return SCR > 3.5 && SCR < 4.5 ? (floor(PX / vec2(6., 8.)) + .5) * vec2(6., 8.) : gl_FragCoord.xy;
}
float thr(){
  if (SCR < .5) return bay(PX);
  vec2 g = vec2(uOff.x + PX.x, uOff.y + uR.y - PX.y);
  if (SCR < 1.5) { vec2 q = rot(.7854) * g / 5.4 * TAU; return clamp(.5 + .25 * (cos(q.x) + cos(q.y)), .03, .97); }
  if (SCR < 2.5) return clamp(abs(fract((g.y + 1.8 * sin(g.x * .05)) / 5.) - .5) * 2., .04, .96);
  return clamp(fract(52.9829189 * fract(dot(g, vec2(.06711056, .00583715)))), .03, .97);
}
float lvl(float i){ return i < .5 ? 0. : i < 1.5 ? .1098 : i < 2.5 ? .3725 : i < 3.5 ? .7059 : .9922; }
float glyph(float i){ vec2 q = mod(PX, vec2(6., 8.)); return texture2D(uAsc, vec2((i * 6. + q.x + .5) / 60., (7. - q.y + .5) / 8.)).r; }
vec4 tone(float v){
  if (SCR > 8.) return vec4(vec3(clamp(v, 0., 1.)), 1.);  // no screen: plain greys, for the lab
  if (SCR > 3.5) return vec4(vec3(glyph(floor(clamp(v, 0., .999) * 10.)) * (v > .55 ? .9922 : v > .25 ? .7059 : .3725)), 1.);
  v = clamp(v, 0., 1.) * 4.; float i = floor(v); return vec4(vec3(lvl(min(i + step(thr(), fract(v)), 4.))), 1.);
}
`;

const EYE_FS = COMMON + `
uniform vec4 uEye; uniform float uOpen, uPup;
float scl(vec3 n, float ci){
  vec2 sp = n.xy * 2.3 + n.z * .7; float L = .97;
  float v1 = 1. - abs(fbm(sp * 2.6 + 11.) * 2. - 1.), v2 = 1. - abs(fbm(sp * 5.2 + 2.7) * 2. - 1.), per = 1. - sst(.15, .9, ci);
  L -= (sst(.86, .97, v1) * .62 + sst(.9, .98, v2) * .36) * per;
  return L - .18 * sst(.5, .82, vn(n.xy * 5. + 5.)) * (.4 + .6 * per);
}
float irisL(float ir, float a, float pr){
  float u = a / TAU + .5, near = sst(90., 420., uEye.z);
  float w = ir + .012 * sin(a * 9.) ;
  float fib = vnp(vec2(u * 24., w * 2.6), 24.) * .3 + vnp(vec2(u * 64., w * 4.), 64.) * .4 + vnp(vec2(u * 150., w * 9.), 150.) * .3;
  // close up the fibres split into finer ones
  fib = mix(fib, fib * .55 + .45 * (vnp(vec2(u * 260., w * 7.), 260.) * .6 + vnp(vec2(u * 520., w * 16.), 520.) * .4), near * .8);
  float L = .46 + (fib - .5) * mix(.8, 1.1, near);
  L += .24 * sst(pr + .06, pr + .2, ir) * (1. - sst(.6, .68, ir));
  L -= .17 * sst(.69, .72, ir) * (1. - sst(.78, .82, ir));
  L -= .5 * sst(.82, .99, ir);
  float zz = .64 + .022 * sin(a * 15.); L += .24 * exp(-pow((ir - zz) * 42., 2.));
  L -= .24 * sst(.6, .8, vnp(vec2(u * 18., ir * 5. + 3.), 18.)) * sst(.7, .74, ir) * (1. - sst(.86, .9, ir));
  // crypts: small dark almonds near the collarette
  L -= .3 * near * sst(.72, .86, vnp(vec2(u * 40., ir * 7. + 9.), 40.)) * sst(pr + .1, pr + .2, ir) * (1. - sst(.66, .74, ir));
  return L - .34 * (1. - sst(pr, pr + .07, ir));
}
void main(){
  vec2 fc = begin();
  // a burst: a few bands slip sideways
  float tq = floor(uT * 14.), band = floor(fc.y / (2. + floor(h21(vec2(tq, 1.)) * 5.)));
  fc.x += step(1. - .45 * uG, h21(vec2(band, tq))) * (h21(vec2(band, tq + 7.)) - .5) * .5 * uG * uEye.z;
  vec2 d = (fc - uEye.xy) / uEye.z; float rr = length(d), px = 1. / uEye.z;
  if (rr > 1.) { gl_FragColor = vec4(0.); return; }
  float o = clamp(uOpen, 0., 1.);
  // the opening: an almond that rounds out as the eye opens wide
  float c = mix(.86, .875, o), k = mix(1.25, .5, sst(.15, 1., o)), sh = pow(clamp(1. - d.x * d.x / (c * c), 0., 1.), k), sag = -.16 * (1. - o);
  float yu = mix(sag, .875, o) * sh, yl = mix(sag, -.875, o) * sh, du = yu - d.y, dl = d.y - yl, ins = min(du, dl) * step(abs(d.x), c), L;
  if (ins > 0.) {
    vec3 g = normalize(vec3(uM.x * .72, uM.y * .58, 1.)); vec2 e = d / .9; float er = dot(e, e);
    if (er > 1.) L = .03;
    else {
      vec3 n = vec3(e, sqrt(1. - er)), t1 = normalize(cross(vec3(0., 1., 0.), g)), b1 = cross(g, t1), Ld = normalize(vec3(-.5, .6, .65));
      float ci = dot(n, g); vec2 q = vec2(dot(n, t1), dot(n, b1)); float ir = length(q) / .54, dif = max(dot(n, Ld), 0.), sha = (.42 + .58 * dif) * mix(.2, 1., sst(0., .62, n.z));
      if (ci > 0. && ir < 1.) {
        L = ir < uPup ? .02 : irisL(ir, atan(q.y, q.x), uPup);
        L *= mix(.6, 1., sha); vec2 hq = q / .54;
        L += (1. - sst(.09, .14, length(hq - vec2(-.26, .32)))) * 1.4 * (1. - uS);
        L += .22 * (1. - sst(0., .3, length(hq - vec2(.34, -.38)))) * (1. - uS);
      } else {
        L = scl(n, ci) * sha; L *= mix(1., .66, (1. - sst(1., 1.22, ir)) * step(0., ci));
        L += pow(max(dot(n, normalize(Ld + vec3(0., 0., 1.))), 0.), 60.) * .45;
      }
      L *= mix(mix(.22, 1., sst(0., .26, du)) * mix(.55, 1., sst(0., .1, dl)), 1., uS); // the lids throw a shadow on the ball
    }
    if (ins < 1.6 * px + .012) L = .06;
  } else {
    // the lids: white like the letters, with a little volume towards the rim
    L = 1.; float cre = d.y - (yu + mix(.12, .05, o) + .1 * sh), lw = .011 + px * .9;
    L -= .95 * (1. - sst(lw, lw + .012 + px * .5, abs(cre))) * step(abs(d.x), c * .92) * (1. - sst(.55, .9, o));
    // lashes, only when the eye is closing: strokes that fan out from the lid line
    float la = 1. - sst(.12, .34, o);
    if (la > 0.) { float t = (yl - d.y), len = .2 * la * (.7 + .3 * sh), x = d.x - t * d.x * 1.1, s = abs(fract(x * 7.5 + .5) - .5) / 7.5; if (t > -.01 && t < len && abs(x) < c * .9) L = min(L, mix(1., .02, 1. - sst(.0, .012 + px, s - .02 * (1. - t / len)))); if (abs(t) < .016 + px && abs(d.x) < c * .97) L = .02; }
    L -= .3 * sst(.72, 1.02, rr) * sst(-.2, .9, dot(d, normalize(vec2(.6, -.8))));
  }
  gl_FragColor = tone(L);
}`;

/* what the two materials share: the march, the light */
const OBJ_LIB = `
vec2 scene(vec3 p);
vec3 calcN(vec3 p){ vec2 e = vec2(.0018, -.0018); return normalize(e.xyy * scene(p + e.xyy).x + e.yyx * scene(p + e.yyx).x + e.yxy * scene(p + e.yxy).x + e.xxx * scene(p + e.xxx).x); }
float calcAO(vec3 p, vec3 n){ float o = 0., s = 1.; for (int i = 0; i < 4; i++) { float h = .02 + .13 * float(i) / 3.; o += (h - scene(p + n * h).x) * s; s *= .85; } return clamp(1. - 2.1 * o, 0., 1.); }
float softSh(vec3 ro, vec3 rd, float k){ float res = 1., t = .025; for (int i = 0; i < 26; i++) { float h = scene(ro + rd * t).x; res = min(res, k * h / t); t += clamp(h, .025, .3); if (res < .02 || t > 4.5) break; } return clamp(res, 0., 1.); }
bool march(vec3 ro, vec3 rd, out float t, out vec2 h){ t = 0.; h = vec2(1.); for (int i = 0; i < 104; i++) { h = scene(ro + rd * t); if (h.x < .0013 * t) return true; t += h.x; if (t > 13.) return false; } return false; }
void turn(){ setup(); OR = OR * rX(uRot.y) * rY(uRot.x); }
`;

/* an object can melt into a drop and come back as something else; the drop keeps its size whatever the camera of the object */
const MELT = `
float smin(float a, float b, float k){ float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float blob(vec3 p){
  float z = CAMZ / 4.7; p /= z;
  float t = uT * .9, d = length(p * vec3(1., 1. - .06 * sin(t), 1.)) - .84 - .05 * sin(t * 1.3);
  d += .11 * sin(3.1 * p.x + t * 1.4) * sin(2.7 * p.y - t) * sin(3.3 * p.z + t * .8);
  for (int i = 0; i < 5; i++) { float f = float(i); vec3 c = vec3(sin(t * (.6 + f * .13) + f * 2.4), cos(t * (.5 + f * .11) + f * 1.7), sin(t * .7 + f * 4.1) * .6) * (1.02 + .24 * sin(t * .8 + f)); d = smin(d, length(p - c) - (.13 + .05 * sin(f * 3.)), .32); }
  return d * .8 * z;
}
float meltAt(vec3 p){ return sst(0., 1., uMelt * 1.7 - .7 * (1. - (p.y * .42 + .5)) + .54 * sin(p.x * 4. + 1.) * sin(p.z * 3. + uT) * uMelt * (1. - uMelt)); }
vec2 scene(vec3 p){ if (uMelt < .001) return map(p); if (uMelt > .999) return vec2(blob(p), 1.); vec2 h = map(p); return vec2(mix(h.x, blob(p), meltAt(p)) * .82, h.y); }
`;

/* chrome and plastic, on black */
const DARK_FS = `
vec2 scene(vec3 p){ return map(p); }
float env(vec3 r){ return .06 + .55 * sst(-.2, .9, r.y) + .9 * sst(.82, .97, dot(r, normalize(vec3(-.5, .6, .6)))) + .5 * sst(.95, .99, dot(r, normalize(vec3(.85, .2, .45)))) + .38 * sst(.2, 1., r.z); }
void main(){
  vec2 fc = begin(); FC = fc; GT = uT; float mn = min(uR.x, uR.y), tq = floor(uT * 16.), band = floor(fc.y / 2.);
  fc.x += step(1. - .45 * uG, h21(vec2(band, tq))) * (h21(vec2(band, tq + 3.)) - .5) * uR.x * .3 * uG;
  vec2 p = (fc - .5 * uR) / mn / uZoom; turn(); vec3 ro = vec3(0., 0., CAMZ), rd = normalize(vec3(p, -1.6)); float t; vec2 h;
  if (!march(ro, rd, t, h)) { gl_FragColor = vec4(0.); return; }
  vec3 pos = ro + rd * t, n = calcN(pos), q = OR * pos, L = normalize(vec3(-.55, .65, .55)); float al, me, gl, em; mats(h.y, q, al, me, gl, em);
  float dif = max(dot(n, L), 0.), sh = dif > 0. ? softSh(pos + n * .01, L, 9.) : 0., ao = calcAO(pos, n); vec3 rf = reflect(rd, n);
  float spe = pow(max(dot(rf, L), 0.), mix(10., 90., gl)) * sh, fre = pow(1. - clamp(dot(n, -rd), 0., 1.), 4.), bou = max(dot(n, normalize(vec3(.4, -.7, .3))), 0.) * .12;
  float dl = al * (.16 * ao + .84 * dif * sh + bou), rl = env(rf) * ao * (.35 + .65 * al), v = mix(dl, rl, me) + spe * (.3 + .7 * gl) + fre * .16 * (1. - me) * ao + em;
  gl_FragColor = tone(v * uX);
}`;

/* liquid metal, on black: bright sky, black horizon, grey floor, like chrome lettering */
const METAL_FS = MELT + `
float env(vec3 r){
  float y = r.y + .05 * sin(r.x * 3. + uT * .3), up = mix(1.02, .2, sst(.02, .85, y)), dn = mix(.02, .5, sst(.0, .95, -y));
  float v = mix(dn, up, sst(-.015, .03, y));
  return v + .9 * sst(.86, .95, dot(r, normalize(vec3(-.55, .62, .56)))) + .55 * sst(.93, .97, dot(r, normalize(vec3(.8, .3, .52))));
}
void main(){
  vec2 fc = begin(); FC = fc; GT = uT; float mn = min(uR.x, uR.y), tq = floor(uT * 16.), band = floor(fc.y / 2.);
  fc.x += step(1. - .45 * uG, h21(vec2(band, tq))) * (h21(vec2(band, tq + 3.)) - .5) * uR.x * .3 * uG;
  vec2 p = (fc - .5 * uR) / mn / uZoom; turn(); vec3 ro = vec3(0., 0., CAMZ), rd = normalize(vec3(p, -1.6)); float t; vec2 h;
  if (!march(ro, rd, t, h)) { gl_FragColor = vec4(0.); return; }
  vec3 pos = ro + rd * t, n = calcN(pos), q = OR * pos; float al, me, gl, em; mats(h.y, q, al, me, gl, em);
  float m = uMelt < .001 ? 0. : meltAt(pos), ao = calcAO(pos, n); al = mix(al, 1., m); vec3 rf = reflect(rd, n); float fre = pow(1. - clamp(dot(n, -rd), 0., 1.), 4.);
  float v = env(rf) * mix(ao, 1., .35) * (.12 + .88 * al) + .35 * fre * ao + .1 * al * max(dot(n, normalize(vec3(-.55, .65, .55))), 0.);
  gl_FragColor = tone(v * uX);
}`;

/* black ink on white paper: the object can melt into a drop and come back as something else */
const INK_FS = MELT + `
// a dark studio with two softboxes: ink stays black, the lights draw its shape
float env(vec3 r){ return sst(.5, .6, dot(r, normalize(vec3(-.62, .62, .48)))) * (.85 + .3 * sst(-.2, .3, sin(r.x * 9.))) + .8 * sst(.9, .93, dot(r, normalize(vec3(.92, .1, .36)))) + .16 * sst(.55, 1., -r.y) + .04; }
void main(){
  vec2 fc = begin(); FC = fc; GT = uT; float mn = min(uR.x, uR.y), tq = floor(uT * 16.), band = floor(fc.y / 2.);
  fc.x += step(1. - .45 * uG, h21(vec2(band, tq))) * (h21(vec2(band, tq + 3.)) - .5) * uR.x * .3 * uG;
  vec2 p = (fc - .5 * uR) / mn / uZoom; turn(); vec3 ro = vec3(0., 0., CAMZ), rd = normalize(vec3(p, -1.6)); float t; vec2 h;
  if (!march(ro, rd, t, h)) {
    // the paper behind: only the shadow is printed on it
    if (uShad < .02) { gl_FragColor = vec4(0.); return; }
    vec3 q = ro + rd * ((ro.z + 1.05) / -rd.z); float dn = (1. - softSh(q, normalize(vec3(-.42, .5, .95)), 4.)) * uShad;
    if (SCR > 3.5) { float g = glyph(floor(clamp(dn, 0., .999) * 10.)); gl_FragColor = vec4(vec3(.1098), 1.) * g; return; }
    gl_FragColor = thr() < dn ? vec4(0., 0., 0., 1.) : vec4(0.); return;
  }
  vec3 pos = ro + rd * t, n = calcN(pos), q = OR * pos; float al, me, gl, em; mats(h.y, q, al, me, gl, em);
  float m = uMelt < .001 ? 0. : meltAt(pos), ao = calcAO(pos, n), dif = max(dot(n, normalize(vec3(-.55, .65, .75))), 0.); vec3 rf = reflect(rd, n); float fre = pow(1. - clamp(dot(n, -rd), 0., 1.), 3.);
  float v = env(rf) * mix(ao, 1., m * .6) * (.62 + .38 * fre) + .05 * dif + (1. - m) * (sst(.3, .75, em) + uX * al * (.1 + .9 * dif) * .3 * ao);
  gl_FragColor = tone(v);
}`;
const FS = key => key === 'eye' ? EYE_FS : COMMON + OBJ_HEAD + OBJS[key.slice(1)].replace('#define ARROW', ARROW) + OBJ_LIB + (key[0] === 'i' ? INK_FS : key[0] === 'm' ? METAL_FS : DARK_FS);
