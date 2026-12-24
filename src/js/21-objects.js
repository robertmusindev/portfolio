/* the objects: signed distance functions, one per program */
const OBJS = {
0: `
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
`,
1: `
#define CAMZ 4.
void setup(){ OR = rZ(uS * .7 + uSeed * 6.) * rY(uS * .5 + uM.x * .5) * rX(.5 - uM.y * .4); }
vec2 map(vec3 p){ vec3 q = OR * p; float d = sdCap(q, vec3(-.62, 0., 0.), vec3(.62, 0., 0.), .42); d += .014 * (1. - sst(0., .03, abs(q.x))); return vec2(d, q.x > 0. ? 2. : 3.); }
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = m < 2.5 ? .92 : .3; me = 0.; gl = .9; em = 0.; }
`,
2: `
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
`,
3: `
#define CAMZ 4.2
#define ARROW
void setup(){ OR = rY(.55 * sin(GT * .7 + uSeed * 4.) + uM.x * .4) * rX(.25 * sin(GT * .5) + uM.y * .3) * rZ(.12 * sin(GT * .3)); }
vec2 map(vec3 p){ vec3 q = OR * p; float d2 = arrow(q.xy * 1.08 + vec2(.5, -.8)) / 1.08; return vec2(ext(d2, q.z, .13, .05), 20.); }
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ float d2 = arrow(q.xy * 1.08 + vec2(.5, -.8)) / 1.08; al = d2 > -.075 ? .06 : .95; me = 0.; gl = .55; em = d2 > -.075 ? 0. : .14; }
`,
4: `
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
`,
5: `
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
`,
6: `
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
`,
7: `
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
`,
9: `
#define CAMZ 5.7
float sdR(vec2 p){
  float stem = sdB2(p - vec2(-.4, 0.), vec2(.16, .8));
  // the bowl is one bent stroke: two straight runs and half a turn
  vec2 c = p - vec2(.02, .36); float bowl = (c.x > 0. ? abs(length(c) - .28) : length(vec2(max(-c.x - .42, 0.), abs(c.y) - .28))) - .15;
  float leg = sdSeg2(p, vec2(-.05, .02), vec2(.36, -.66)) - .16;
  return min(min(stem, bowl), leg);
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
  // blown up like a balloon: round edges, a slightly flat front
  float r = .155; vec2 w = vec2(max(d + r, 0.), max(abs(q.z) - .07, 0.) * .8);
  return vec2((length(w) - r) * .92, 80.);
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = .92; me = 1.; gl = .92; em = 0.; }
`,
10: `
#define CAMZ 4.
void setup(){ OR = rX(-.8 + .22 * sin(GT * .5 + uSeed * 4.) + uM.y * .2) * rY(uS * .6 + uSeed * 6. + uM.x * .3) * rZ(.2 * sin(GT * .4)); }
vec2 map(vec3 p){ vec3 q = OR * p * 1.05; return vec2(key(q) / 1.05, 90.); }
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ vec3 lp = q * 1.05; al = .84; me = 0.; gl = .4; em = 0.; if (lp.y > .17) al = mix(al, .08, sst(.35, .6, gly(vec2(lp.x, -lp.z) * .95 + .5, uK))); }
`,
11: `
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
`,
14: `
#define CAMZ 4.4
// an envelope full of news: a cushion with the flap folded over the front, the lower folds are two shallow grooves
void setup(){ OR = rX(-.1 + .12 * sin(GT * .5) + uM.y * .3) * rY(.42 * sin(uS * .4 + uSeed * 6.) + uM.x * .5) * rZ(.1 + .05 * sin(GT * .4)); }
float flap(vec2 p){ return max(p.y - .64, dot(vec2(abs(p.x), -p.y - .14), vec2(.6, .8))); }
vec2 map(vec3 p){
  vec3 q = OR * p; vec2 k = clamp(q.xy / vec2(1.1, .72), -1., 1.); float puff = .2 * (1. - k.x * k.x) * (1. - k.y * k.y), sz = sign(q.z), az = abs(q.z) - puff;
  float b = sdRB(vec3(q.xy, az), vec3(1.1, .72, .1), .09), g = abs(dot(vec2(abs(q.x), q.y - .02), vec2(.55, .835)));
  b += .035 * (1. - sst(0., .045, g)) * step(q.y, -.05) * step(0., q.z);
  float f = ext(flap(q.xy), q.z - puff - .1, .05, .04); vec2 r = f < b ? vec2(f, 141.) : vec2(b, 140.); r.x *= .78; return r;
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = 1.; me = 1.; gl = .9; em = 0.; }
`,
15: `
#define CAMZ 5.5
// the three signs that open and close a tag, bent out of the same tube
void setup(){ OR = rY(.6 * sin(uS * .4 + uSeed * 6.) + uM.x * .5) * rX(.16 * sin(GT * .45) + uM.y * .3) * rZ(.06 * sin(GT * .3)); }
vec2 map(vec3 p){
  vec3 q = OR * p; vec3 a = vec3(abs(q.x), q.yz); float d = min(sdCap(a, vec3(.74, .54, 0.), vec3(1.3, .0, 0.), .17), sdCap(a, vec3(.74, -.54, 0.), vec3(1.3, 0., 0.), .17));
  return vec2(min(d, sdCap(q, vec3(-.24, -.72, 0.), vec3(.24, .72, 0.), .17)), 150.);
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = 1.; me = 1.; gl = .9; em = 0.; }
`,
16: `
#define CAMZ 4.2
// the pointer, blown up like a balloon
#define ARROW
void setup(){ OR = rY(.5 * sin(uS * .4 + uSeed * 6.) + uM.x * .5) * rX(.2 * sin(GT * .5) + uM.y * .3) * rZ(.12 * sin(GT * .3)); }
vec2 map(vec3 p){ vec3 q = OR * p; float d = arrow(q.xy * 1.02 + vec2(.42, -.78)) / 1.02, r = .3; vec2 w = vec2(max(d + r, 0.), q.z * .92); return vec2((length(w) - r) * .9, 160.); }
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = 1.; me = 1.; gl = .9; em = 0.; }
`,
17: `
#define CAMZ 4.7
// a referee's whistle: round chamber, flat mouthpiece, the slot on top with the pea inside, a ring behind
void setup(){ OR = rX(-.46 + .1 * sin(GT * .5) + uM.y * .3) * rY(-.9 + .24 * sin(GT * .4 + uSeed * 6.) + uM.x * .45) * rZ(.1 + .05 * sin(GT * .33)); }
vec2 map(vec3 p){
  vec3 q = OR * p + vec3(.22, .16, 0.); float ch = cyl(vec2(length(q.xy - vec2(.42, 0.)), q.z), .68, .36, .07), mo = sdRB(q - vec3(-.48, .47, 0.), vec3(.82, .21, .36), .06);
  float tip = sdRB(q - vec3(-1.12, .47, 0.), vec3(.2, .15, .3), .05), body = min(min(ch, mo), tip);
  float slot = sdBox(q - vec3(-.12, .62, 0.), vec3(.17, .42, .27)), bore = sdBox(q - vec3(-1.2, .47, 0.), vec3(.42, .06, .2)), in_ = cyl(vec2(length(q.xy - vec2(.42, 0.)), q.z), .56, .26, .04);
  body = max(max(body, -slot), max(-bore, -in_)); float pea = length(q - vec3(.36 + .07 * sin(GT * 2.), -.2 + .05 * sin(GT * 3.1), 0.)) - .26, lug = cyl(vec2(length(q.xy - vec2(1.12, .34)), q.z), .13, .09, .03), ring = length(vec2(length(q.yz - vec2(.52, 0.)) - .24, q.x - 1.2)) - .045;
  vec2 r = vec2(min(body, lug), 170.); if (ring < r.x) r = vec2(ring, 171.); if (pea < r.x) r = vec2(pea, 172.); r.x *= .9; return r;
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = m > 171.5 ? .5 : .95; me = 0.; gl = .8; em = 0.; }
`,
18: `
#define CAMZ 4.7
// a builder's helmet: the shell, three ribs, the brim that comes out in front
void setup(){ OR = rX(-.3 + .08 * sin(GT * .5) + uM.y * .3) * rY(.62 + .26 * sin(GT * .35 + uSeed * 6.) + uM.x * .45) * rZ(.05 * sin(GT * .4)); }
vec2 map(vec3 p){
  vec3 q = OR * p + vec3(0., .34, .08); vec3 k = q / vec3(.92, .88, 1.08); float s = (length(k) - 1.) * .86, r0 = s;
  float w = .085, rib = max(abs(q.x) - w, s - .085), r2 = max(abs(abs(q.x) - .34) - w * .62, s - .055); float sh = min(s, min(rib, r2) + .0); sh = max(sh, -q.y); sh = max(sh, -((length(k * 1.09) - 1.) * .8));
  float br = length(q.xz / vec2(1.04, 1.22 + .22 * sst(.0, 1., q.z))) - 1.; float brim = max(max(br * .9, abs(q.y - .02 + .1 * sst(.7, 1.5, q.z)) - .045), -(length(q.xz / vec2(.86, 1.)) - 1.) * .8) - .012;
  vec2 r = vec2(sh, 180.); if (brim < r.x) r = vec2(brim, 181.); r.x *= .8; return r;
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = .95; me = 0.; gl = .85; em = 0.; }
`,
19: `
#define CAMZ 5.1
// a spray can: body, rolled rim, shoulder, nozzle; the label is only a lighter band
void setup(){ OR = rZ(-.28 + .06 * sin(GT * .5)) * rX(.12 + .1 * sin(GT * .4) + uM.y * .3) * rY(uS * .35 + uSeed * 6. + uM.x * .5); }
vec2 map(vec3 p){
  vec3 q = OR * p + vec3(0., .1, 0.); float l = length(q.xz), b = cyl(vec2(l, q.y + .28), .5, .92, .05), rim = min(length(vec2(l - .49, q.y - .64)) - .045, length(vec2(l - .49, q.y + 1.2)) - .045);
  float sh = max((length(vec3(q.x, (q.y - .62) * 1.45, q.z)) - .47) * .72, -(q.y - .6)), neck = cyl(vec2(l, q.y - .99), .17, .06, .02), cap = cyl(vec2(l, q.y - 1.15), .14, .12, .035), hole = length(q - vec3(0., 1.18, .15)) - .045;
  cap = max(cap, -hole); vec2 r = vec2(b, 190.); if (rim < r.x) r = vec2(rim, 191.); if (sh < r.x) r = vec2(sh, 191.); if (min(neck, cap) < r.x) r = vec2(min(neck, cap), 192.); r.x *= .92; return r;
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ float an = atan(q.x, q.z); al = m > 191.5 ? 1. : .9; me = 0.; gl = .8; em = 0.; if (m < 190.5) { float y = q.y + .38; em = step(abs(y), .46) * (.5 + .5 * step(.0, sin(an * 2. + y * 5.))) * .9; } }
`,
20: `
#define CAMZ 4.9
// a browser window: a thick slab with a page printed on it, three lights and an address
void setup(){ OR = rY(-.38 + .42 * sin(GT * .45 + uSeed * 4.) + uM.x * .4) * rX(.2 + .12 * sin(GT * .4) + uM.y * .3) * rZ(-.06 + .05 * sin(GT * .3)); }
vec2 map(vec3 p){ vec3 q = OR * p; float s = sdRB(q, vec3(1.2, .94, .17), .07); s = max(s, -sdRB(q - vec3(0., -.17, .2), vec3(1.09, .67, .07), .02)); return vec2(s, 200.); }
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){
  al = 1.; me = 0.; gl = .8; em = 0.; if (q.z < .06) return; vec2 u = q.xy;
  if (abs(u.x) < 1.08 && u.y < .495 && u.y > -.83 && q.z < .16) {
    float w = .97;
    if (u.x > -.95 && (u.x < .0 && abs(u.y - .27) < .095 || u.x < -.3 && abs(u.y - .02) < .095)) w = .02;
    if (u.x > -.95 && u.x < -.42 && abs(u.y + .3) < .11) w = .36;
    if (u.x > .14 && u.x < .95 && u.y < .37 && u.y > -.41) { w = .62; if (length(u - vec2(.72, .17)) < .125) w = 1.; if (u.y < -.13 + .15 * sin(u.x * 6.2)) w = .02; }
    if (u.y < -.52 && u.y > -.73 && u.x > -.95 && u.x < .95 && mod(u.x + .95, .665) < .565) w = .02;
    em = w;
  } else if (u.y > .56 && q.z > .12) { for (int i = 0; i < 3; i++) if (length(u - vec2(-1. + .18 * float(i), .705)) < .058) em = .95; if (abs(u.y - .705) < .075 && u.x > -.42 && u.x < 1.04) em = .4; }
}
`,
21: `
#define CAMZ 4.7
// a camera seen from the front: body, prism, the lens with its rings, a button on top
void setup(){ OR = rY(-.42 + .4 * sin(GT * .42 + uSeed * 4.) + uM.x * .4) * rX(.24 + .1 * sin(GT * .5) + uM.y * .3) * rZ(.05 * sin(GT * .35)); }
vec2 map(vec3 p){
  vec3 q = OR * p + vec3(0., .06, 0.); vec3 l = q - vec3(.08, -.06, 0.); float r = length(l.xy);
  float b = min(sdRB(q, vec3(1.16, .68, .3), .13), sdRB(q - vec3(.08, .72, 0.), vec3(.42, .2, .26), .1));
  float gr = sdRB(q - vec3(-.92, -.02, .3), vec3(.2, .56, .14), .09), bt = cyl(vec2(length(q.xz - vec2(-.82, 0.)), q.y - .74), .15, .08, .03), dl = cyl(vec2(length(q.xz - vec2(.86, 0.)), q.y - .72), .2, .09, .03);
  float ln = min(cyl(vec2(r, l.z - .42), .62, .2, .04), cyl(vec2(r, l.z - .7), .54, .2, .04)); ln = max(ln, -cyl(vec2(r, l.z - .92), .42, .16, .02));
  vec2 h = vec2(min(b, gr), 210.); if (ln < h.x) h = vec2(ln, 211.); if (min(bt, dl) < h.x) h = vec2(min(bt, dl), 212.); return h;
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){
  al = 1.; me = 0.; gl = .85; em = 0.; q += vec3(0., .06, 0.); vec2 l = q.xy - vec2(.08, -.06); float r = length(l);
  if (m < 210.5) { if (q.z > .24 && abs(q.x - .08) < .3 && abs(q.y - .74) < .1) em = .95; if (q.z > .2 && length(q.xy - vec2(.88, .4)) < .09) em = .95; if (abs(q.y - .47) < .022 && abs(q.x) < 1.2) em = .95; }
  else if (m < 211.5) { if (abs(r - .56) < .018 && q.z > .6) em = .95; if (r < .43) { em = .05 + .5 * step(length(l - vec2(-.14, .15)), .1); if (abs(r - .3) < .02) em = .4; } float an = atan(l.y, l.x); if (r > .59 && q.z < .56) em = .85 * step(.5, fract(an * 6.4)) * step(.3, q.z); }
}
`,
22: `
#define CAMZ 4.4
// a heart full of air
void setup(){ OR = rY(-.18 + .42 * sin(GT * .5 + uSeed * 4.) + uM.x * .4) * rX(.1 * sin(GT * .6) + uM.y * .3) * rZ(-.16 + .05 * sin(GT * .4)); }
vec2 map(vec3 p){
  vec3 q = OR * p / (.93 + .05 * pow(max(0., sin(GT * 2.6)), 8.)); q.y += .1; float far = length(q); if (far > 1.7) return vec2(far - 1.45, 220.);
  float f = q.x * q.x + 2.25 * q.z * q.z + q.y * q.y - 1. - q.y * pow(q.x * q.x + .1125 * q.z * q.z + .0006, .3333);
  return vec2(f / (length(vec3(2. * q.x, 4.5 * q.z, 2. * q.y)) + 1.) * .8, 220.);
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){ al = 1.; me = 0.; gl = .95; em = 0.; }
`,
23: `
#define CAMZ 5.1
// an alarm clock: face, ring, two bells, the hammer, two feet
void setup(){ float sh = .05 * sin(GT * 34.) * step(.86, sin(GT * .9 + uSeed * 5.)); OR = rZ(sh) * rY(-.4 + .45 * sin(GT * .45 + uSeed * 4.) + uM.x * .4) * rX(.12 + .08 * sin(GT * .4) + uM.y * .3); }
vec2 map(vec3 p){
  vec3 q = OR * p + vec3(0., .12, 0.); float r = length(q.xy); vec3 a = vec3(abs(q.x), q.yz);
  float b = cyl(vec2(r, q.z), 1., .3, .08); b = max(b, -cyl(vec2(r, q.z - .32), .86, .08, .01));
  float ft = sdCap(a, vec3(.52, -.72, 0.), vec3(.82, -1.16, 0.), .11), hd = length(vec2(length(q.xy - vec2(0., 1.08)) - .26, q.z)) - .05; hd = max(hd, -(q.y - 1.05));
  vec3 bl = a - vec3(.62, .94, 0.); bl.xy = rot(.62) * bl.xy; float be = max(length(bl * vec3(1., 1.12, 1.)) - .4, -(bl.y + .02)) * .85, st = sdCap(a, vec3(.45, .7, 0.), vec3(.62, .96, 0.), .06), hm = min(sdCap(q, vec3(0., .95, 0.), vec3(0., 1.22, 0.), .05), length(q - vec3(0., 1.24, 0.)) - .11);
  vec2 h = vec2(min(b, ft), 230.); float u = min(min(be, st), min(hd, hm)); if (u < h.x) h = vec2(u, 231.); return h;
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){
  al = 1.; me = 0.; gl = .9; em = 0.; q += vec3(0., .12, 0.); float r = length(q.xy);
  if (m < 230.5 && q.z > .2 && r < .865) { em = .97; float an = atan(q.x, q.y); if (r > .66 && r < .78 && abs(fract(an / TAU * 12. + .5) - .5) < .075) em = .02; if (sdSeg2(q.xy, vec2(0.), vec2(-.26, .34)) < .062) em = .02; if (sdSeg2(q.xy, vec2(0.), vec2(.14, .6)) < .045) em = .02; if (r < .1) em = .02; }
}
`,
12: `
#define CAMZ 6.4
// Milano, the Duomo: a gabled front with six buttresses, a forest of spires, the lantern with the tall one
void setup(){ OR = rX(.12 + uM.y * .08) * rY(.36 + .16 * sin(GT * .22) + uM.x * .3); }
float cone(vec3 p, float r, float h){ float t = clamp(p.y / h, 0., 1.); return max((length(p.xz) - r * (1. - t)) * .82, p.y - h); }
float pin(vec3 p, float w, float h){ // a square pinnacle with its needle; p.y = 0 at the base of the needle
  float b = sdBox(p + vec3(0., .09, 0.), vec3(w * 1.15, .09, w * 1.15)); float c = max(cone(p, w * 1.05, h), -p.y); return min(b, c); }
float gab(float x){ return .66 - .5 * abs(x); }
vec2 map(vec3 p){
  vec3 q = OR * p; q.y += .28; float ax = abs(q.x);
  // body: the gable carried back
  float body = max(max(ax - 1., (q.y - gab(q.x)) * .908), max(-(q.y + .95), max(q.z - .9, -q.z - 1.5)));
  // aisles step down towards the sides
  float d = body, m = 120.;
  // front buttresses
  for (int i = 0; i < 3; i++) { float x = i == 0 ? .2 : i == 1 ? .6 : 1.; float g = gab(x) + .06; float b = sdBox(vec3(ax - x, q.y - (g - .95) * .5, q.z - .95), vec3(.05, (g + .95) * .5, .075)); b = min(b, pin(vec3(ax - x, q.y - g, q.z - .95), .046, .5 - .06 * float(i))); if (b < d) { d = b; m = 121.; } }
  // the forest: two rows of spires along the sides
  float zz = q.z + 1.35, k = clamp(floor(zz / .3 + .5), 0., 7.); float rz = zz - k * .3;
  float s1 = min(sdBox(vec3(ax - 1.02, q.y + .38, rz), vec3(.05, .57, .06)), pin(vec3(ax - 1.02, q.y - .2, rz), .042, .34)); if (s1 < d) { d = s1; m = 121.; }
  float s2 = pin(vec3(ax - .58, q.y - gab(.58) - .05, rz), .036, .3); if (s2 < d) { d = s2; m = 121.; }
  // the lantern and its spire, with the statue on top
  vec3 lt = q - vec3(0., .72, -.55); float an = atan(lt.z, lt.x), oc = cos(mod(an + .3927, .7854) - .3927); float rr = length(lt.xz) * oc;
  float dr = max(rr - .24, abs(lt.y) - .2); dr = min(dr, max(cone(lt - vec3(0., .2, 0.), .2, 1.05), -(lt.y - .2))); dr = min(dr, sdCap(lt, vec3(0., 1.2, 0.), vec3(0., 1.32, 0.), .022));
  vec3 lp = vec3(abs(lt.x) - .2, lt.y, abs(lt.z) - .2); dr = min(dr, pin(lp - vec3(0., .16, 0.), .035, .36)); if (dr < d) { d = dr; m = 122.; }
  float st = sdBox(q - vec3(0., -1., 0.), vec3(1.25, .05, 1.8)); st = min(st, sdBox(q - vec3(0., -1.09, 0.), vec3(1.4, .05, 1.95))); if (st < d) { d = st; m = 123.; }
  return vec2(d * .85, m);
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){
  q.y += .28; al = .86; me = 0.; gl = .15; em = 0.; float ax = abs(q.x);
  if (m < 120.5) {
    if (q.z > .88) { // the front: five doors, windows above, fine vertical lines
      float bx = ax < .2 ? 0. : ax < .6 ? .4 : .8, w = bx < .1 ? .1 : .085; float x = abs(q.x) - bx; if (bx < .1) x = q.x;
      float hD = bx < .1 ? -.42 : -.55; float dr = max(abs(x) - w, q.y - hD - .9 * (w - abs(x))); if (dr < 0. && q.y > -.96) al = .05; else if (dr < .03 && q.y > -.96) al = .98;
      float wy = gab(bx) - (bx < .1 ? .62 : .5); float wn = max(abs(x) - w * .8, abs(q.y - wy) - .13 - .8 * (w * .8 - abs(x))); if (wn < 0.) al = .07 + .5 * step(.42, abs(fract(x * 22.) - .5)); else if (wn < .025) al = .98;
      al *= .8 + .2 * step(.3, fract(q.x * 30.));
    } else if (ax > .98) { float z = fract((q.z + 1.5) / .3) - .5; float wn = max(abs(z) - .2, abs(q.y + .3) - .28 - .5 * (.2 - abs(z))); if (wn < 0.) al = .08; }
    else al *= .72 + .28 * step(.25, fract(q.z * 14.));
  } else if (m < 121.5) al = .95; else if (m > 122.5) al = .55;
}
`,
13: `
#define CAMZ 6.2
// Zurigo, the Grossmünster: two towers with their domed caps, the nave behind
void setup(){ OR = rX(.08 + uM.y * .08) * rY(-.5 + .16 * sin(GT * .22) + uM.x * .3); }
float oct(vec2 p){ p = abs(p); return max(max(p.x, p.y), (p.x + p.y) * .7071); }
vec2 map(vec3 p){
  vec3 q = OR * p; q.y += .32; float ax = abs(q.x); vec3 t = vec3(ax - .47, q.y, q.z - .55); float d = 1e3, m = 130.;
  float tw = sdBox(t - vec3(0., -.1, 0.), vec3(.29, .95, .29)); d = tw;
  // string courses
  float yy = t.y + 1.05; float k = clamp(floor(yy / .42 + .5), 1., 4.); float sc = sdBox(t - vec3(0., -1.05 + k * .42, 0.), vec3(.315, .018, .315)); if (sc < d) { d = sc; m = 131.; }
  // gabled belfry, dome, lantern, needle
  float bf = max(oct(t.xz) - .25, abs(t.y - .98) - .14); if (bf < d) { d = bf; m = 130.; }
  vec3 dm = t - vec3(0., 1.1, 0.); float dome = (length(dm * vec3(1., .78, 1.)) - .275) * .85; dome = max(dome, -dm.y); if (dome < d) { d = dome; m = 132.; }
  float ln = max(oct(dm.xz) - .07, abs(dm.y - .42) - .1); float nd = (length(dm.xz) - .055 * clamp((.92 - dm.y) / .42, 0., 1.)) * .8; nd = max(nd, abs(dm.y - .7) - .23); ln = min(ln, nd); if (ln < d) { d = ln; m = 132.; }
  float ga = max(max(ax - .3, (q.y - .28 + .6 * ax) * .857), max(-(q.y + 1.1), abs(q.z - .4) - .34)); if (ga < d) { d = ga; m = 133.; }
  vec3 n = q - vec3(0., 0., -.75); float nv = max(max(abs(n.x) - .52, (n.y - .22 + .75 * abs(n.x)) * .8), max(-(n.y + 1.1), abs(n.z) - 1.05)); if (nv < d) { d = nv; m = 134.; }
  float ai = max(max(ax - .82, (q.y + .32 + .45 * (ax - .5)) * .9), max(-(q.y + 1.1), abs(q.z + .75) - 1.05)); if (ai < d) { d = ai; m = 134.; }
  float st = sdBox(q - vec3(0., -1.12, -.2), vec3(1.05, .05, 1.75)); if (st < d) { d = st; m = 135.; }
  return vec2(d * .88, m);
}
void mats(float m, vec3 q, out float al, out float me, out float gl, out float em){
  q.y += .32; al = .84; me = 0.; gl = .15; em = 0.; float ax = abs(q.x);
  if (m < 130.5) { vec3 t = vec3(ax - .47, q.y, q.z - .55); float s = abs(t.z) > abs(t.x) ? t.x : t.z; float yy = t.y + 1.05, k = floor(yy / .42), y = yy - k * .42;
    if (k > .5 && k < 4.5) { float n = k > 2.5 ? 2. : 1.; float x = n > 1.5 ? abs(s) - .1 : s, w = n > 1.5 ? .062 : .05; float wn = max(abs(x) - w, max(.1 - y, y - .27 - sqrt(max(0., w * w - x * x)))); if (wn < 0.) al = .05; else if (wn < .018) al = 1.; }
    if (t.y > .84) { float a = fract(atan(t.z, t.x) / .7854); if (abs(a - .5) < .22 && t.y < 1.07 && t.y > .9) al = .06; }
    al *= .86 + .14 * step(.18, fract(q.y * 16.));
  } else if (m < 131.5) al = 1.; else if (m < 132.5) { al = .34; gl = .5; } else if (m < 133.5) { float w = .11; float dr = max(abs(q.x) - w, q.y + .62 - sqrt(max(0., w * w - q.x * q.x))); if (q.z > .7) { if (dr < 0.) al = .05; else if (dr < .05) al = 1.; float rs = length(q.xy - vec2(0., -.12)); if (rs < .075) al = .06; } }
  else if (m < 134.5) { al = .8; if (q.y > -.34 && (ax < .5 ? q.y > -.2 : true)) al = .3 + .12 * step(.5, fract(q.z * 9.)); float z = fract(q.z / .36) - .5; if (ax > .8 && abs(z) < .14 && q.y > -.85 && q.y < -.55) al = .05; if (ax > .48 && ax < .56 && abs(z) < .14 && q.y > -.24 && q.y < -.02) al = .05; }
  else al = .5;
}
`,
};
const ARROW = `
void edg(vec2 p, vec2 a, vec2 b, inout float d, inout float s){ vec2 e = b - a, w = p - a; vec2 q = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.); d = min(d, dot(q, q)); bvec3 c = bvec3(p.y >= a.y, p.y < b.y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s *= -1.; }
float arrow(vec2 p){ float d = dot(p, p), s = 1.;
  edg(p, vec2(0., 0.), vec2(0., -1.45), d, s); edg(p, vec2(0., -1.45), vec2(.34, -1.12), d, s); edg(p, vec2(.34, -1.12), vec2(.58, -1.62), d, s);
  edg(p, vec2(.58, -1.62), vec2(.8, -1.52), d, s); edg(p, vec2(.8, -1.52), vec2(.56, -1.03), d, s); edg(p, vec2(.56, -1.03), vec2(1., -1.03), d, s); edg(p, vec2(1., -1.03), vec2(0., 0.), d, s);
  return s * sqrt(d); }
`;
const OBJ_HEAD = `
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
`;
