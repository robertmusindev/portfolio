/* the lab: any picture through six screens, in the browser */
const { HQ, keep, $, $$, mk, clamp, damp, RM, FINE, mouse, E, DPR, pageT } = RMK;
const FS = `#version 300 es
precision highp float; uniform sampler2D uI, uG; uniform vec2 uR; uniform float uT, uC, uK, uL, uA, uN, uW; uniform vec3 uInk, uPap; out vec4 o;
float h21(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float b2(vec2 a){ a = floor(a); return fract(a.x * .5 + a.y * a.y * .75); }
float bay(vec2 a){ return (b2(.25 * a) * .25 + b2(.5 * a)) * .25 + b2(a) + .0078; }
// the light of the picture around a point, averaged over a cell of the screen
float ink(vec2 p, float cell){ vec2 uv = clamp(p / uR, .001, .999); vec3 c = textureLod(uI, uv, max(0., log2(cell * uW))).rgb; float l = (dot(c, vec3(.299, .587, .114)) - .5) * uK + .5 + uL; l = clamp(l, 0., 1.); return uN > .5 ? l : 1. - l; }
void main(){
  vec2 p = vec2(gl_FragCoord.x, uR.y - gl_FragCoord.y); float d = 0., a = radians(uA), ca = cos(a), sa = sin(a); mat2 M = mat2(ca, sa, -sa, ca);
  if (uT < .5) { float b = max(1., floor(uC / 4. + .5)); vec2 q = floor(p / b); d = step(bay(q), ink((q + .5) * b, b)); }
  else if (uT < 1.5) { vec2 g = M * p / uC, c = transpose(M) * (floor(g) + .5) * uC, f = fract(g) - .5; float v = ink(c, uC), w = fwidth(g.x) * .9; if (v < .6) { float r = sqrt(v / 3.14159) * 1.03; d = 1. - smoothstep(r - w, r + w, length(f)); } else { float r = sqrt((1. - v) / 3.14159) * 1.03; d = smoothstep(r - w, r + w, length(.5 - abs(f))); } if (v < .012) d = 0.; if (v > .985) d = 1.; }
  else if (uT < 2.5) { vec2 g = M * p / uC; float y = floor(g.y) + .5, v = ink(transpose(M) * vec2(g.x, y) * uC, uC * .7), w = fwidth(g.y) * .9, r = v * .54; d = 1. - smoothstep(r - w, r + w, abs(fract(g.y) - .5)); if (v < .02) d = 0.; if (v > .97) d = 1.; }
  else if (uT < 3.5) { float b = max(1., floor(uC / 5. + .5)); vec2 q = floor(p / b); float n = fract(52.9829189 * fract(dot(q, vec2(.06711056, .00583715)))); n = mix(n, h21(q), .55); d = step(n * .98 + .01, ink((q + .5) * b, b)); }
  else if (uT < 4.5) { vec2 s = vec2(uC * .8, uC * 1.25), q = floor(p / s), f = fract(p / s); float i = floor(ink((q + .5) * s, uC) * 11.99); d = texture(uG, vec2((i + clamp(f.x, .02, .98)) / 12., f.y)).r; d = smoothstep(.35, .65, d); }
  else d = 1. - step(.5, texture(uI, p / uR).r);
  o = vec4(mix(uPap, uInk, d), 1.);
}`;
const lab = () => {
  const root = $('#lab'), t = JSON.parse(root.dataset.t), box = $('#lab-view'), msg = $('.lab-msg'), val = n => $(`[name=${n}]:checked`, root).value, num = id => +$('#lab-' + id).value, src = mk('canvas'), sx = src.getContext('2d', { willReadFrequently: true });
  let cv = $('#lab-cv'), gl = null, mode = 'sample', ar = 1.32, dirty = true, stream = null, video = null, name = t.file, live = false, W = 0, H = 0;
  const say = s => { msg.textContent = s; };
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  // twelve signs, from nothing to a full one
  const glyphs = (() => { const c = mk('canvas'), n = 12, S = 64; c.width = n * S; c.height = 100; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, 100); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; [...' .:-=+x%#8@'].forEach((ch, i) => { x.font = '900 84px Archivo, "Arial Black", sans-serif'; const w = x.measureText(ch).width; x.save(); x.translate((i + .5) * S, 52); x.scale(Math.min(1, 62 / Math.max(1, w)), 1); x.fillText(ch, 0, 0); x.restore(); }); x.fillRect(11 * S, 0, S, 100); return c; })();
  function make(canvas) {
    const g = canvas.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true }); if (!g) return null;
    const sh = (k, s) => { const q = g.createShader(k); g.shaderSource(q, s); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(q)); return q; }, p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }')); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.bindAttribLocation(p, 0, 'a'); g.linkProgram(p); g.useProgram(p);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); const u = {}; for (const n of ['uI', 'uG', 'uR', 'uT', 'uC', 'uK', 'uL', 'uA', 'uN', 'uW', 'uInk', 'uPap']) u[n] = g.getUniformLocation(p, n); g.uniform1i(u.uI, 0); g.uniform1i(u.uG, 1);
    const tex = (unit, near) => { const q = g.createTexture(); g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, q); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return q; }; tex(1); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, glyphs); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); tex(0);
    return { g, u, draw(from, type, cell, w, h) {
      g.canvas.width = w; g.canvas.height = h; g.viewport(0, 0, w, h); g.activeTexture(g.TEXTURE0); const near = type === 5; g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, from); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, near ? g.NEAREST : g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, near ? g.NEAREST : g.LINEAR_MIPMAP_LINEAR); if (!near) g.generateMipmap(g.TEXTURE_2D);
      g.uniform2f(u.uR, w, h); g.uniform1f(u.uT, type); g.uniform1f(u.uC, cell); g.uniform1f(u.uK, num('con')); g.uniform1f(u.uL, num('lig')); g.uniform1f(u.uA, num('ang')); g.uniform1f(u.uN, $('#lab-inv').checked ? 1 : 0); g.uniform1f(u.uW, from.width / w); g.uniform3fv(u.uInk, hex(val('ink'))); g.uniform3fv(u.uPap, hex(val('paper'))); g.drawArrays(g.TRIANGLES, 0, 3);
    } };
  }
  // without a graphics card there is nothing to print with: the page says it and the controls step aside
  gl = make(cv); if (!gl) { say(t.nogl); box.classList.add('empty'); $('.lab-ctl', root).inert = true; return; }
  const hold = c => keep(c, () => {}, () => { if (cv === c && (gl = make(c))) dirty = true; }, () => { if (cv !== c) return true; const n = c.cloneNode(false), g = make(n); if (!g) return false; c.replaceWith(n); cv = n; gl = g; hold(n); dirty = true; return true; }); hold(cv);
  const tone = (d, i) => { let l = ((d[i] * .299 + d[i + 1] * .587 + d[i + 2] * .114) / 255 - .5) * num('con') + .5 + num('lig'); l = clamp(l, 0, 1); return $('#lab-inv').checked ? 1 - l : l; };
  // Floyd and Steinberg: each point hands its error to the neighbours still to come
  const small = mk('canvas'), mx = small.getContext('2d', { willReadFrequently: true });
  function diffuse(w, h) {
    small.width = w; small.height = h; mx.imageSmoothingQuality = 'high'; mx.drawImage(src, 0, 0, w, h); const id = mx.getImageData(0, 0, w, h), d = id.data, a = new Float32Array(w * h); for (let i = 0; i < a.length; i++) a[i] = tone(d, i * 4);
    for (let y = 0; y < h; y++) { const back = y & 1; for (let q = 0; q < w; q++) { const x = back ? w - 1 - q : q, i = y * w + x, v = a[i] > .5 ? 1 : 0, e = a[i] - v, s = back ? -1 : 1; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v * 255; if (x + s >= 0 && x + s < w) a[i + s] += e * 7 / 16; if (y + 1 < h) { if (x - s >= 0 && x - s < w) a[i + w - s] += e * 3 / 16; a[i + w] += e * 5 / 16; if (x + s >= 0 && x + s < w) a[i + w + s] += e / 16; } } }
    mx.putImageData(id, 0, 0); return small;
  }
  function print(r, w, h, k) { const type = +val('screen'), cell = num('size') * k; if (type === 5) { const b = Math.max(1, Math.round(cell / 4)); r.draw(diffuse(Math.max(2, Math.round(w / b)), Math.max(2, Math.round(h / b))), 5, cell, w, h); } else r.draw(src, type, cell, w, h); }
  /* the test pictures come from the engine of the site, without its screen */
  const probe = { prog: 'eye', w: 2, h: 2, px: 1, ctx: mk('canvas').getContext('2d'), seed: .3, k: 0, scr: 9, eye: { x: 0, y: 0, r: 1, open: 0, pup: .42 }, u: { S: 0, H: 0, G: 0, X: 1, zoom: 1.1, melt: 0, shad: 0, rx: .3, ry: 0 } }; let op = 0, gx = 0, gy = 0, bl = 2, spin = 0, q = HQ ? 1 : .4, rest = 0;
  function sample(dt) {
    if (!E) { src.width = src.height = 200; sx.fillStyle = '#777'; sx.fillRect(0, 0, 200, 200); return true; }
    const k = +val('sample'), w = Math.round(660 * q), h = Math.round(500 * q), r = cv.getBoundingClientRect(); if (src.width !== w || src.height !== h || probe.w !== w) { src.width = w; src.height = h; probe.w = w; probe.h = h; probe.ctx.canvas.width = w; probe.ctx.canvas.height = h; } probe.prog = ['eye', 'd12', 'd5'][k]; if (k !== 0) probe.eye = null; else if (!probe.eye) probe.eye = { x: 0, y: 0, r: 1, open: op, pup: .42 };
    const px = mouse.real && FINE ? clamp((mouse.x - r.left - r.width / 2) / 520, -1, 1) : Math.sin(RMK.T() * .6) * .6, py = mouse.real && FINE ? clamp(-(mouse.y - r.top - r.height / 2) / 420, -1, 1) : Math.sin(RMK.T() * .43) * .3; gx = damp(gx, px, 7, dt); gy = damp(gy, py, 7, dt); spin += dt; probe.u.S = spin; probe.u.rx = k === 1 ? .4 + gx * .7 : gx * .5; probe.u.ry = gy * .25;
    if (k === 0) { bl -= dt; if (bl < 0) bl = 2.4 + Math.random() * 4; op = damp(op, .74, 5, dt); const shut = bl < .24 && !RM ? Math.sin(bl / .24 * Math.PI) : 0; probe.u.S = 0; Object.assign(probe.eye, { x: w / 2, y: h / 2, r: h * .43, open: op * (1 - shut), pup: .42 }); }
    if (E.draw(probe, [gx, gy], [0, 0]) !== true) return false; const g = sx.createLinearGradient(0, 0, w, h); if (k === 0) { g.addColorStop(0, '#2b2b2b'); g.addColorStop(1, '#8f8f8f'); } else { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#c4c4c4'); } sx.fillStyle = g; sx.fillRect(0, 0, w, h); sx.drawImage(probe.ctx.canvas, 0, 0); return true;
  }
  function size() { const mw = box.clientWidth, mh = Math.max(260, Math.min(innerHeight * .78, 860)); let w = mw, h = mw / ar; if (h > mh) { h = mh; w = h * ar; } cv.style.width = Math.round(w) + 'px'; cv.style.height = Math.round(h) + 'px'; W = Math.round(w * DPR()); H = Math.round(h * DPR()); dirty = true; }
  function use(img, w, h, mirror) { const k = Math.min(1, 2400 / Math.max(w, h)); src.width = Math.round(w * k); src.height = Math.round(h * k); sx.save(); sx.fillStyle = '#fff'; sx.fillRect(0, 0, src.width, src.height); if (mirror) { sx.translate(src.width, 0); sx.scale(-1, 1); } sx.imageSmoothingQuality = 'high'; sx.drawImage(img, 0, 0, src.width, src.height); sx.restore(); const a = src.width / src.height; if (Math.abs(a - ar) > .002) { ar = a; size(); } dirty = true; }
  function open(file) { if (!file) return; stop(); const url = URL.createObjectURL(file), im = new Image(); im.onload = () => { mode = 'photo'; name = file.name.replace(/\.[^.]+$/, '') + '-' + t.file; use(im, im.naturalWidth || 1200, im.naturalHeight || 900); URL.revokeObjectURL(url); say(''); $$('[name=sample]', root).forEach(r => { r.checked = false; }); }; im.onerror = () => { URL.revokeObjectURL(url); say(t.badfile); }; im.src = url; }
  // the browser may take its time to ask for the camera: only the last request counts, whoever comes late is switched off
  const camB = $('#lab-cam'), snap = $('#lab-snap'); let ask = 0;
  function stop() { ask++; if (stream) stream.getTracks().forEach(k => k.stop()); stream = null; live = false; camB.textContent = t.cam; camB.setAttribute('aria-pressed', 'false'); snap.hidden = true; }
  camB.addEventListener('click', async () => {
    if (stream) { stop(); mode = 'photo'; return; } const me = ++ask;
    try { const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } }, audio: false }); if (me !== ask) { s.getTracks().forEach(k => k.stop()); return; } stream = s; video = video || mk('video'); video.playsInline = true; video.muted = true; video.srcObject = stream; await video.play(); if (me !== ask) return; mode = 'cam'; live = true; name = t.file; camB.textContent = t.stop; camB.setAttribute('aria-pressed', 'true'); snap.hidden = false; say(''); $$('[name=sample]', root).forEach(r => { r.checked = false; }); } catch (e) { if (me === ask) { stop(); say(t.nocam); } }
  });
  snap.addEventListener('click', () => { use(video, video.videoWidth, video.videoHeight, true); stop(); mode = 'photo'; });
  $('#lab-file').addEventListener('change', e => { open(e.target.files[0]); e.target.value = ''; });
  for (const ev of ['dragenter', 'dragover']) root.addEventListener(ev, e => { e.preventDefault(); box.classList.add('over'); }); for (const ev of ['dragleave', 'drop']) root.addEventListener(ev, e => { e.preventDefault(); if (ev === 'drop' || !root.contains(e.relatedTarget)) box.classList.remove('over'); }); root.addEventListener('drop', e => open(e.dataTransfer.files[0]));
  addEventListener('paste', e => { const f = e.clipboardData && [...e.clipboardData.files].find(q => q.type.startsWith('image/')); if (f) open(f); });
  const svgB = $('#lab-svg'), ang = $('#lab-ang');
  function sync() { const k = +val('screen'); ang.disabled = k !== 1 && k !== 2; ang.parentElement.classList.toggle('dis', ang.disabled); svgB.hidden = k !== 1; dirty = true; }
  root.addEventListener('input', e => { if (e.target.name === 'sample') { stop(); still = false; bad = 0; mode = 'sample'; name = t.file; ar = 1.32; size(); say(''); } sync(); });
  const down = (blob, ext) => { const a = mk('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name + '.' + ext; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
  // the file is printed again at 2400 px, not copied from the screen
  $('#lab-png').addEventListener('click', () => { const k = 2400 / Math.max(W, H), c = mk('canvas'), r = make(c); if (!r) return; print(r, Math.round(W * k), Math.round(H * k), k * DPR()); c.toBlob(b => { if (b) down(b, 'png'); const x = r.g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }, 'image/png'); });
  // dots as real circles, to open in Illustrator or Figma
  svgB.addEventListener('click', () => {
    const w = 1200, h = Math.round(1200 / ar), cell = num('size') * DPR() * 1200 / W, a = num('ang') * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), n = Math.ceil(Math.hypot(w, h) / cell) + 2, gw = Math.max(2, Math.round(w / cell * 1.5)), gh = Math.max(2, Math.round(h / cell * 1.5)), g = mk('canvas'); g.width = gw; g.height = gh; const gx2 = g.getContext('2d'); gx2.imageSmoothingQuality = 'high'; gx2.drawImage(src, 0, 0, gw, gh); const d = gx2.getImageData(0, 0, gw, gh).data; let p = '';
    for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) { const X = (i + .5) * cell, Y = (j + .5) * cell, x = X * ca + Y * sa, y = -X * sa + Y * ca; if (x < -cell || y < -cell || x > w + cell || y > h + cell) continue; const q = (clamp(Math.floor(y / h * gh), 0, gh - 1) * gw + clamp(Math.floor(x / w * gw), 0, gw - 1)) * 4, v = 1 - tone(d, q); if (v < .012) continue; const r = Math.min(cell * .74, Math.sqrt(v / Math.PI) * cell * (v > .6 ? 1.1 : 1.03)); p += `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0`; }
    down(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><path fill="${val('paper')}" d="M0 0h${w}v${h}H0z"/><path fill="${val('ink')}" d="${p}"/></svg>`], { type: 'image/svg+xml' }), 'svg');
  });
  let vis = true; new IntersectionObserver(es => { vis = es[es.length - 1].isIntersecting; }).observe(box); let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(size, 160); }); size(); sync(); let first = true, fr = 0, late = 0, bad = 0, still = false, lastT = 0;
  pageT.push(dt => { if (!vis || !W) return; fr++; if (mode === 'sample') { if (dirty) lastT = RMK.T(); if (!first && !dirty && (RM || still || (!FINE && RMK.T() - lastT > 2.2))) return; if (fr & (FINE ? 1 : 3) && !first && !dirty) return; const now = performance.now(); if (now < rest) return; if (!sample(Math.min(.2, dt * 2 + late))) return; late = 0; first = false; dirty = false; print(gl, W, H, DPR()); const c = HQ ? 6 : performance.now() - now; if (c > 19 && !first && ++bad > 4) still = true;  // a machine without a graphics card keeps the picture still
      if (c > 9) { rest = now + c * 4; late = c * 4 / 1000; q = Math.max(.25, q * .8); } else if (c < 4.5 && q < 1) q = Math.min(1, q + .1); return; } else if (mode === 'cam') { if (!live || video.readyState < 2 || fr & 1) return; use(video, video.videoWidth, video.videoHeight, true); } else if (!dirty) return; dirty = false; print(gl, W, H, DPR()); });
};
RMK.start(lab);
