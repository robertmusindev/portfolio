/* ---------------- opening: the name, the eye, the dive into the pupil ---------------- */
const lenis = (!RM && window.Lenis) ? new window.Lenis({ lerp: .09, smoothWheel: true, wheelMultiplier: .95 }) : null;
// keys and the scrollbar win over a glide that is still going
if (lenis) {
  const free = () => { if (lenis.isScrolling === 'smooth' && !lenis.isLocked) lenis.reset(); };
  addEventListener('keydown', e => { if (/^(Arrow(Up|Down)|Page(Up|Down)|Home|End| )$/.test(e.key) && !(e.target.closest && e.target.closest('input,textarea,select,button'))) free(); }, { passive: true });
  for (const ev of ['pointerdown', 'mousedown']) addEventListener(ev, e => { if (e.target === RT) free(); }, { passive: true });
}
// a jump asked by a link has its own destination: until it lands, or until the visitor takes over, nothing on the way may change it
let going = false, goY = 0, pushT = -9;
const goTo = (y, o = {}) => {
  if (lenis && !o.immediate) { going = true; goY = y; lenis.scrollTo(y, Object.assign({ duration: 1.4, onComplete: () => { going = false; } }, o)); return; }
  if (lenis) lenis.reset(); scrollTo({ top: y, behavior: RM || o.immediate ? 'instant' : 'smooth' });  // at once, without asking the glide: the browser may have moved the page on its own
};
addEventListener('wheel', e => { going = false; if (e.deltaY > 0) pushT = T; }, { passive: true });
addEventListener('touchstart', () => { going = false; }, { passive: true });
addEventListener('keydown', e => { if (/^(ArrowDown|PageDown| )$/.test(e.key)) { going = false; pushT = T; } }, { passive: true });
const topOf = el => el.getBoundingClientRect().top + scrollY;
const EIO = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

const hero = (() => {
  const pin = $('#pin'); if (!pin) return null;
  const sec = $('#top'), wm = $('#wm'), txt = $('#hero'), stage = $('#stage'), hit = mk('div', 'eye-hit'); hit.setAttribute('aria-hidden', 'true'); pin.appendChild(hit);
  const eye = new Eye({ base: .6, shut: !RM }), at = { x: 0, y: 0, r: 90 }; let wood = null, view = null, pV = -1, snap = true, on = false, dead = false, cta = 0, reach = 500;
  const api = { eye, sec, get p() { return pV; }, set p(v) { pV = v; }, get t() { return pT; }, start, layout, update, build }; let pT = 0;
  function build() {
    wood = new Wood(wm, { px: P, tall: true, manual: true, always: true, amp: .6, eye: (x, y, r) => { at.x = wm.offsetLeft + x; at.y = wm.offsetTop + y; at.r = r; }, maxH: () => pin.clientHeight - wm.offsetTop - txt.offsetHeight - (pin.clientHeight - txt.offsetTop - txt.offsetHeight) - Math.max(16, pin.clientHeight * .026) });
    view = new View(stage, 'eye', { seed: .37 }); view.eye = { x: 0, y: 0, r: 1, open: 0, pup: .4 }; placeHit(); far();
    hit.addEventListener('click', () => { eye.poke(); if (navigator.vibrate) navigator.vibrate(12); });
    for (const b of $$('.btn', txt)) { b.addEventListener('pointerenter', () => { cta = 1; }); b.addEventListener('pointerleave', () => { cta = 0; }); }
  }
  function placeHit() { Object.assign(hit.style, { left: at.x - at.r + 'px', top: at.y - at.r + 'px', width: at.r * 2 + 'px', height: at.r * 2 + 'px' }); }
  function layout() { if (!wood) return; wood.layout(); placeHit(); far(); }
  // from the middle of the dive to the farthest corner: the pupil has to swallow it
  function far() { reach = Math.hypot(VW / 2, Math.max(pin.clientHeight / 2, stage.clientHeight - pin.clientHeight / 2)); }
  function start() { on = true; eye.shut = false; eye.wake = .7; eye.born = T; lifeT = T; wood.on = true; if (RM) wood.g = 1; wood.sig = ''; }
  function update(dt) {
    if (!view) return; const r = sec.getBoundingClientRect(), PH = pin.clientHeight, tun = works && works.tun, y = works ? works.road(-r.top, dt) : -r.top, over = !!works && going && goY > scrollY + works.top + works.hold, range = works ? works.base : Math.max(1, r.height - PH); pT = RM ? 0 : clamp(y / range, 0, 1);
    // the dive follows the scroll with a short lag and a speed limit: a fast flick still plays the whole zoom, a little quicker for whoever keeps pushing. A link that jumps over the works has no time for it
    if (tun && pV < 0 && pT > .44) tun.finish();  // whoever comes back, or arrives from a link, finds the works already there
    if (pV < 0 || (pT >= 1 && r.bottom <= 0)) pV = pT; else { const lim = over ? dt * 4 : dt / 2.6 * (works ? 1 + .75 * works.rush : 1), d = (pT - pV) * (1 - Math.exp(-dt * (over ? 16 : 4))); pV += clamp(d, -lim * 1.6, lim); if (Math.abs(pT - pV) < .0004) pV = pT; }
    // with the wheel or the keys, once the dive is under way the page carries you through the pupil and stops on the works
    if (lenis && FINE && worksSec) { if (pT < .08) snap = true; if (snap && !going && T - pushT < 1.6 && dirY > 0 && pT > .3 && pT < .97) { snap = false; lenis.scrollTo(scrollY + works.top, { duration: 1.9, lock: true, easing: EIO }); } }
    if (r.bottom < -40) { view.gate = false; if (works && !works.shown || tun && tun.state !== 'in') works.enter(true); return; }
    const p = pV, z = clamp((p - .03) / .79, 0, 1), Z = Math.max(4, 3.24 * reach / at.r), k = Math.exp(Math.log(Z) * Math.pow(z, 1.75)), mv = ss(.02, .5, z);
    const ex = lerp(at.x, VW / 2, mv), ey = lerp(at.y, PH / 2, mv), calm = 1 - ss(.08, .45, z);
    eye.dil = Math.max(cta, 0); eye.want = z > .001 ? lerp(eye.o.base, 1, ss(0, .2, z)) : null; eye.step(dt, at.x, r.top + at.y);
    const e = view.eye; e.x = ex; e.y = ey; e.r = at.r * k; e.open = z > .25 ? 1 : eye.open; e.pup = lerp(eye.pup, .78, ss(.45, .95, z)); view.mx = eye.gx * calm; view.my = eye.gy * calm; view.u.S = ss(.3, .6, z);
    view.u.G = damp(view.u.G, 0, 4, dt); if (on && Math.random() < dt * .16 && z < .02 && !RM) view.u.G = .5;
    if (!E) { const x = view.ctx, q = 1 / view.px; x.clearRect(0, 0, view.w, view.h); eye2d(x, ex * q, ey * q, e.r * q, e.open, view.mx, view.my, '#fdfdfd', '#000'); }
    // the letters fly outwards with the same zoom
    wm.style.transform = z > 0 ? `translate3d(${(ex - at.x * k - wm.offsetLeft * (1 - k)).toFixed(1)}px,${(ey - at.y * k - wm.offsetTop * (1 - k)).toFixed(1)}px,0) scale(${k.toFixed(4)})` : '';
    const gone = k > 9; if (gone !== dead) { dead = gone; wm.style.visibility = gone ? 'hidden' : ''; } hit.style.pointerEvents = z > .01 ? 'none' : '';
    const f = 1 - ss(.02, .22, z); txt.style.opacity = z > 0 ? f.toFixed(3) : ''; txt.style.transition = z > 0 ? 'none' : ''; txt.style.visibility = f < .01 ? 'hidden' : '';
    view.gate = r.bottom > 0 && !(works && works.shown && pV > .97);
    // the pupil has swallowed the screen: open on the works
    if (tun) { if (over && tun.state !== 'in' && (p > .6 || tun.state !== 'far')) tun.finish(); tun.step(dt, p, e.r * .486 * e.pup, y - range); }  // on a phone the pupil opens on a tunnel
    else if (works) { const tall = VH > 2400; if (!works.shown && (tall || (pV >= .8 && works.top <= PH * .2))) works.enter(tall || over || frameN < 4 || r.bottom <= 0); else if (works.shown && !tall && pV < .74 && !RM) works.leave(); }
  }
  return api;
})();

/* ---------------- works ---------------- */
const worksSec = $('section.works');
const works = (() => {
  if (!worksSec) return null; const pin = $('#wpin'), track = $('#track'), arts = $$('.work', track), N = arts.length, dots = $$('.wdots button'), card = $('.wcard'), aper = $('#aper');
  let wall = null, tun = null, desk = false, U = 1, pos = -1, last = -9, lift = 0, corner = 0, slow = 0, drew = false, fresh = 0, awake = false, held = 0, waiting = [], cur = -1, ap = -1, rest = 0, vis = false, d = 1, ver = 0, run = 0, off = 0, open = false, push = 0, feel = -9, finger = false; const S = { shown: true, enter, leave, layout, measure, update, jump, build, get desk() { return desk; }, get tun() { return desk ? null : tun; }, dive: 0, hold: 0, base: 1, rush: 0, get off() { return off; }, road, settle, get top() { return hero.sec.getBoundingClientRect().top + S.base + off; } };  // base: where they begin, from the top of the page; top: the same, seen from the window; on a phone they lie under the whole dive
  const P_ = arts.map(posterOf); dots.forEach((b, i) => { b.style.setProperty('--c', P_[i].paper); b.addEventListener('click', () => jump(i)); }); arts.forEach((a, i) => { $('.work-art', a).style.setProperty('--pa', P_[i].paper); });
  // the dive, the tunnel and the landing have their own time, a finger has no patience. While they play, the stretch where the page stands still has no end: the road rolls under
  // the visitor and nobody can run past the show. When the works are in place it closes right under his feet, where nothing on the screen can move.
  // run: road laid beyond the usual one; off: road already used, it stays above and wears out on the way back up
  function lay(px) { px = Math.max(0, Math.round(px)); if (px === run) return; run = px; for (const e of [hero.sec, worksSec]) e.style.setProperty('--run', px + 'px'); if (lenis) lenis.resize(); }
  function settle() { if (!open && run === off) return; open = false; const y = -hero.sec.getBoundingClientRect().top; if (y < S.base + S.hold + run) lay(Math.max(off, y - S.base - S.hold * .3)); off = run; note(); }
  // the browser keeps it with this step of its history: a reload, or the back button, finds the page as long as it was and goes back to the same place
  function note() { const h = history.state; if ((h && h.road || 0) !== off) try { history.replaceState(Object.assign({}, h, { road: off }), ''); } catch (e) { /* a closed frame: nothing to go back to */ } }
  function road(y, dt) {  // y: how far the page is from its top; back comes how far the show has to be
    if (RM) return y; y = Math.max(0, y); const c = S.hold * .3, touch = T - feel < .5, end = S.base + S.hold + run; push = Math.max(0, push - dt * .25); if (tun && touch) tun.make();
    if (y >= end) { open = false; off = run; }  // dragged far away by the bar, or by a search in the page: what is on the screen stays where it is
    else if (tun ? tun.done(hero.p, touch || Math.abs(vel) > .5) : S.shown) { if (open) settle(); }
    else if (!going && (tun || finger || !FINE)) {  // with a mouse, on a big screen, the page already carries you through the pupil
      const over = y - off - S.base - c; if (over > 0) { off += over; push = Math.min(3, push + over / VH); } else if (y < off) { off = y; push = 0; }
      if (y > off || touch) { if (!open || end - y < VH * 3) { open = true; lay(y + VH * 6); } } else if (run !== off && hero.p < .003 && Math.abs(vel) < .05) settle();
    }
    if (innerWidth === VW) S.at = y < end ? Math.min(1, (y - off) / S.base) : worksSec.getBoundingClientRect().bottom > VH * .6 ? 1 : -1;  // where we are in the show, 1 at the works, -1 past them
    S.rush = clamp(push / 2.2, 0, 1); if (tun) tun.rush = S.rush; return y - off;
  }
  // from scroll to sheets: each one stays whole for a while, then goes
  const sheet = s => { const i = Math.min(N, Math.floor(s)), f = s - i; return i >= N ? N : i + (f < .36 ? 0 : Math.pow((f - .36) / .64, 1.2)); };
  const yOf = i => topOf(worksSec) + (i + (i ? .16 : 0)) * U;
  function jump(i) { if (desk) goTo(i ? yOf(i) : topOf(worksSec), { duration: 1.5 }); else { const a = arts[i], pad = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0; track.scrollTo({ left: a.offsetLeft - pad, behavior: RM ? 'auto' : 'smooth' }); } }
  function build() {
    if (!RM) { S.shown = false; worksSec.classList.add('pre'); worksSec.addEventListener('focusin', e => { if (!S.shown && e.target !== worksSec) { if (S.dive) scrollTo({ top: scrollY + S.top, behavior: 'instant' }); if (hero) hero.p = 1; enter(true); } }); }
    track.addEventListener('focusin', e => { const a = e.target.closest('.work'), i = arts.indexOf(a); if (desk && i >= 0 && i !== cur) { const y = yOf(i); if (lenis) lenis.scrollTo(y, { immediate: true }); else scrollTo(0, y); } });
    track.addEventListener('scroll', () => { if (desk) return; const x = track.scrollLeft, m = track.scrollWidth - track.clientWidth; let b = 0, bd = 1e9; arts.forEach((a, i) => { const q = Math.abs(a.offsetLeft - arts[0].offsetLeft - x); if (q < bd) { bd = q; b = i; } }); if (x > m - 4) b = N - 1; mark(b); }, { passive: true });
    // the listeners sit on the frame: the canvas may be replaced
    pin.addEventListener('click', e => { if (!wall || e.target !== wall.cv) return; if (cur < N - 1) jump(cur + 1); else goTo(topOf(worksSec) + N * U + VH, { duration: 1.6 }); });
    pin.addEventListener('pointermove', e => { const D_ = DIRS[Math.min(N - 1, Math.max(0, cur)) % DIRS.length]; corner = wall && e.target === wall.cv && Math.hypot(e.clientX - (D_[0] > 0 ? VW : 0), e.clientY - (D_[1] > 0 ? VH : 0)) < 340 ? 1 : 0; }); pin.addEventListener('pointerleave', () => { corner = 0; });
    layout(); for (const ev of ['scroll', 'pointermove', 'touchstart', 'keydown']) addEventListener(ev, wakeUp, { once: true, passive: true }); setTimeout(wakeUp, 7000);
    for (const ev of ['touchstart', 'touchmove', 'wheel', 'keydown']) addEventListener(ev, () => { feel = T; finger = ev[0] === 't'; }, { passive: true });
    addEventListener('pagehide', settle); D.addEventListener('visibilitychange', () => { if (D.hidden) settle(); });
  }
  function wakeUp() { if (awake) return; awake = true; if (desk) compose(++ver); waiting.forEach(f => f()); waiting = []; }
  const later = f => { if (awake) f(); else waiting.push(f); };
  function mark(i) { if (i === cur) return; cur = i; dots.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-current', String(k === i)); }); if (desk) arts.forEach((a, k) => a.classList.toggle('on', k === i)); const t = arts[i] && $('.px', arts[i]); if (t && t.__pt && desk) { t.__pt.on = true; t.__pt.burst(.9); } }
  // on a phone: how long the dive is, and how long the works stay still after it; everywhere: where they begin
  function measure() { const cs = getComputedStyle(RT), dv = parseFloat(cs.getPropertyValue('--dive')) || 0, hl = parseFloat(cs.getPropertyValue('--hold')) || 0, len = dv ? worksSec.offsetHeight - pin.offsetHeight - run : 0; S.dive = dv ? len * dv / (dv + hl) : 0; S.hold = len - S.dive; S.base = Math.max(1, S.dive || topOf(worksSec) - topOf(hero.sec) - run); S.tall = VH > 2400; return dv; }
  function layout() {
    const turned = S.vw && S.vw !== VW, at = S.at, low = () => worksSec.getBoundingClientRect().bottom, was = low(); S.vw = VW; if (turned) { RT.style.overflowAnchor = 'none'; setTimeout(() => { RT.style.overflowAnchor = ''; }, 200); open = false; lay(0); off = 0; }
    const want = VW > 900 && !RM && !!E; if (want && !wall) { wall = new Wall($('#wall'), N, () => { if (!desk) return; wall.size(VW, pin.clientHeight, d); last = -9; if (awake) compose(++ver); }); if (!wall.gl) wall = null; }
    desk = want && !!wall; worksSec.classList.toggle('is-wall', desk); worksSec.classList.toggle('is-list', !desk); if (S.was !== desk) { S.was = desk; texts.forEach(t => { if (worksSec.contains(t.el)) t.layout(); }); } U = VH * .92; worksSec.style.height = desk ? VH * 2 + N * U + 'px' : ''; cur = -1; last = -9;
    const kept = parseFloat(RT.style.getPropertyValue('--run')) || 0; if (kept) { RT.style.removeProperty('--run'); lay(kept); off = kept; } const dv = measure();
    const phone = !desk && !RM && !!E && !!dv; if (phone && tun) { tun.hold = S.hold; tun.fit(); } else if (phone) tun = new Tunnel({ host: $('#pin'), hold: S.hold, sec: worksSec, pin, wall: card, track, arts, dots, pop: aper, onland: () => { S.shown = true; worksSec.classList.remove('pre'); }, onleave: leave }); else if (tun) { tun.finish(); tun.pin.style.transform = ''; tun.box.remove(); tun = null; } 
    if (tun && S.shown && tun.state === 'far') tun.state = 'in'; if (turned && !RM) scrollTo({ top: at < 0 ? scrollY + low() - was : at * S.base, behavior: 'instant' });  // the phone is turned: the same moment of the show, on the new screen; further down, the same place
    if (desk) { d = Math.min(1.5, DPR(), Math.sqrt(3.4e6 / (VW * pin.clientHeight))); wall.size(VW, pin.clientHeight, d); if (awake) compose(++ver); mark(clamp(Math.round(pos), 0, N - 1)); } else { arts.forEach(a => a.classList.remove('on')); mark(0); $$('.work-art', track).forEach(b => { if (!b.__card) new Card(b, { wait: later }); else { b.__card.W = 0; later(() => cio.observe(b)); } }); }
  }
  // sheets are drawn one at a time, when the page has nothing better to do
  async function compose(v) { const H = pin.clientHeight; for (let i = 0; i < N; i++) { const im = await posterImgs(arts[i], true); if (v !== ver || !wall) return; if (i > 1) await new Promise(r => idle(r)); if (v !== ver) return; const c = mk('canvas'); c.width = Math.round(VW * d); c.height = Math.round(H * d); const x = c.getContext('2d'); x.scale(d, d); drawPoster(x, VW, H, P_[i], im); wall.setTex(i, c); last = -9; } }
  function enter(now) { S.shown = true; settle(); wakeUp(); held = 0; worksSec.classList.remove('pre'); if (tun) tun.finish(); if (now || !desk || RM) { ap = -1; aper.style.display = 'none'; return; } ap = 0; aper.style.display = 'block'; const q = Math.max(4, P * 2); aper.width = Math.ceil(VW / q); aper.height = Math.ceil(pin.clientHeight / q); drawAper(0); if (cur >= 0) { arts.forEach(w => w.classList.remove('on')); card.classList.add('away'); setTimeout(() => { card.classList.remove('away'); if (!desk) return; arts.forEach((w, k) => w.classList.toggle('on', k === cur)); const t = arts[cur] && $('.px', arts[cur]); if (t && t.__pt) t.__pt.burst(1.1); }, 780); } }
  function leave() { S.shown = false; worksSec.classList.add('pre'); }
  // the pupil opens: a dithered hole that grows from the centre
  function drawAper(t) { const x = aper.getContext('2d'), w = aper.width, h = aper.height, R = Math.hypot(w, h) * .56 * t; x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-out'; for (const [k, lv] of [[14, 3], [9, 7], [5, 11], [0, 16]]) { x.fillStyle = bayPat(x, '#000', lv, 1); x.beginPath(); x.arc(w / 2, h / 2, Math.max(0, R + k), 0, 7); x.fill(); } }
  function update(dt) {
    if (!desk) return; const r = worksSec.getBoundingClientRect(); vis = S.shown && r.top < VH && r.bottom > 0; if (!vis) return; const s = clamp(-r.top / U, 0, N), i = Math.floor(s);
    const q = sheet(s), f = q - Math.floor(q); pos = q; const k = Math.min(N - 1, f > .34 ? Math.floor(q) + 1 : Math.floor(q)); mark(k); card.classList.toggle('away', q > N - .62 || ap >= 0 && ap < .5);
    // the corner lifts a little: it says that the sheet can come off
    fresh = f === 0 ? fresh + dt : 0; const hint = q < N && f === 0 && ap < 0 ? (corner ? .1 : .036 + .02 * Math.sin(fresh * 2.4) * Math.max(0, 1 - fresh / 4)) : 0; lift = damp(lift, hint, 6, dt); const show = Math.min(N, q + (f === 0 && q < N ? lift : Math.max(0, lift * (1 - f * 8))));
    // no graphics card, or a tired one: fewer pixels before fewer frames
    if (drew && !HQ && !D.hidden) { slow = rawDt > .045 && rawDt < .5 ? slow + 1 : Math.max(0, slow - 1); if (slow > 12 && wall.d > .5) { wall.res(Math.max(.5, wall.d * .6)); slow = 0; last = -9; } }
    if ((drew = Math.abs(show - last) > .0008 && wall.ready(show))) { wall.draw(show); last = show; if (!S.full && wall.tex.every(Boolean)) { S.full = true; worksSec.classList.add('drawn'); } }
    if (ap >= 0 && !wall.ready(show) && (held += dt) < 4) return; if (ap >= 0) { ap = Math.min(1, ap + dt / 1.05); drawAper(1 - Math.pow(1 - ap, 2.4)); if (ap >= 1) { ap = -1; aper.style.display = 'none'; } }
    // left half torn, the sheet finishes by itself
    if (lenis && FINE && Math.abs(vel) < .15 && f > .02 && q < N && r.bottom > VH * 1.02) { rest += dt; if (rest > .32) { rest = -1; const g = f > .3 ? i + 1 : i; lenis.scrollTo(g >= N ? topOf(worksSec) + N * U + 2 : g === i ? topOf(worksSec) + (i + .34) * U : yOf(g), { duration: g === i ? .7 : 1.1, easing: EIO }); } } else if (Math.abs(vel) > .15) rest = 0;
  }
  return S;
})();

// melts the current object, changes it while it is a drop, lets the next one form
function morph(v, key, k, dt) { if (v.prog !== key) { v.u.melt = Math.min(1, v.u.melt + dt / .42); if (v.u.melt >= 1 && (!E || E.prog(key) !== WAIT)) { v.prog = key; v.k = k; } } else if (v.u.melt > 0) v.u.melt = Math.max(0, v.u.melt - dt / .8); }
/* ---------------- services: one drop of ink for six objects, and a sheet of the colour of each one ---------------- */
const svc = (() => {
  const list = $('#svc-list'); if (!list) return null; const items = $$('li', list), box = $('#svc-stage'), sheet = $('#svc-sheet'), leaves = []; let z = 0, view = null, act = -1, over = -1, overY = 0, small = [];
  function build() {
    view = new View(box, 'i' + items[0].dataset.obj, { seed: .5, zoom: .74, shad: .5, melt: 1 }); view.u.X = .9;
    items.forEach((li, i) => { li.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { over = i; overY = scrollY; } }); li.addEventListener('focusin', () => { over = i; overY = scrollY; }); const v = new View($('.svc-obj', li), 'i' + li.dataset.obj, { seed: i * .13 + .2, k: +(li.dataset.k || 0), zoom: .86, shad: .38, melt: RM ? 0 : 1, px: () => 1 }); v.small = true; small.push(v); });
  }
  // the sheet of a service, its paper and its dots: two canvases take turns
  function draw(c, i) { const W = sheet.clientWidth, H = sheet.clientHeight, d = DPR(), x = c.getContext('2d'); c.width = W * d; c.height = H * d; x.scale(d, d); x.fillStyle = getComputedStyle(items[i]).getPropertyValue('--c'); x.fillRect(0, 0, W, H); halftone(x, W, H, items[i].dataset.ink2, (u, v) => 1.04 - 1.25 * Math.hypot((u - (i % 2 ? .02 : 1.02)) * .8, v - 1.02), Math.max(10, W / 46)); }
  // the new colour spreads over the old one from behind the object
  function turn(i) { if (!sheet.clientWidth) return; const c = leaves[z & 1] || (leaves[z & 1] = sheet.appendChild(mk('canvas'))); draw(c, i); c.style.zIndex = ++z; if (!RM && z > 1) c.animate([{ clipPath: 'circle(0% at 46% 48%)' }, { clipPath: 'circle(125% at 46% 48%)' }], { duration: 760, easing: 'cubic-bezier(.3,.1,.2,1)' }); }
  function update(dt) {
    if (!view) return; const r = list.getBoundingClientRect(); if (r.bottom < -VH * .3 || r.top > VH * 1.4) return;
    if (VW > 900) { if (over >= 0 && Math.abs(scrollY - overY) > 120) over = -1; let b = over; if (b < 0) { let bd = 1e9; items.forEach((li, i) => { const q = li.getBoundingClientRect(), dd = Math.abs(q.top + q.height / 2 - VH * .5); if (dd < bd) { bd = dd; b = i; } }); } if (b !== act) { act = b; items.forEach((li, i) => li.classList.toggle('on', i === b)); turn(b); } if (RM) { view.prog = 'i' + items[act].dataset.obj; view.u.melt = 0; view.dirty = true; } else morph(view, 'i' + items[act].dataset.obj, +(items[act].dataset.k || 0), dt); }
    else for (const v of small) if (v.vis) { const q = v.box.getBoundingClientRect(); if (q.top < VH * .82) v.u.melt = Math.max(0, v.u.melt - dt / 1.1); }
  }
  return { build, update, relay() { if (act >= 0 && z) draw(leaves[(z - 1) & 1], act); } };
})();

/* ---------------- method: a site printed one ink at a time ---------------- */
const method = (() => {
  const sec = $('.method'); if (!sec) return null; const pin = $('.method-pin', sec), head = $('.method-txt', sec), drum = $('#drum'), li = $$('#steps li'), inks = $$('.inks i', sec), N = li.length;
  if (RM) sec.classList.add('flat'); let pr = null, want = RM, s = -.45, q = -1, up = 0, mx = 0, my = 0, last = '', d = 0, slow = 0, drew = false, m = null;
  function load() { want = true; pr = new Press($('#press'), () => { last = ''; }); if (!pr.gl) { pr = null; sec.classList.add('flat'); texts.forEach(t => { if (sec.contains(t.el)) t.layout(); }); return; } loadImg(sec.dataset.img + (VW * DPR() > 1100 ? '-1540.webp' : '-1024.webp')).then(i => { pr.image(i); last = ''; }).catch(() => {}); }
  // where things are: read once, not at every frame
  function measure() {
    const W = VW, H = pin.clientHeight, wide = W > 900 || W > H * 1.3, ar = pr && pr.ar || 1.18, top = head.offsetTop + head.offsetHeight, bot = drum.offsetTop, room = bot - top; d = d || Math.min(DPR(), Math.sqrt(3.4e6 / (W * H)));
    m = { W, H, wide, un: under(), sv: bot + drum.offsetHeight + parseFloat(getComputedStyle(drum).getPropertyValue('--gap') || 14), v: wide
      ? { cx: W * .705, cy: H * .55, w: Math.min(W * .53, H * .98), ex: W * .68, ey: H * .53, ew: Math.min(W * .52, H * .74 * ar), pitch: .97, yaw: .15, f: 1.5, cell: Math.min(W * .53, H * .98) / 165, grid: 3.4, top: 0, fade: H * .14 }
      : { cx: W * .5, cy: top + room * .56, w: W * 1.1, ex: W * .5, ey: top + room * .5, ew: Math.min(W * .9, (room - 26) * ar), pitch: .93, yaw: .09, f: 1.12, cell: W / 96, grid: 3.2, top: top - 4, fade: 74 } };
  }
  function update(dt) {
    if (RM || (want && !pr)) return; const r = sec.getBoundingClientRect(); if (r.top > VH * 5 || r.bottom < 0) return; if (!want) load(); if (r.top > VH * 1.05) return; if (!m) measure();
    const room = r.height - m.H - m.un, t = r.top > 0 ? -.45 * Math.min(1, r.top / (VH * .8)) : room > 60 ? Math.min(5, -r.top / room * 5.2) : 5; s = Math.abs(t - s) > 2.5 ? t : damp(s, t, 9, dt); if (Math.abs(t - s) < .0005) s = t;
    // the words turn on their own roller, one step at a time: they rest while the ink is passing
    const k = clamp(Math.floor(s), 0, N - 1), w = Math.min(N - 1, k + (s > 0 ? ss(.7, .98, s - k) : 0)); if (w !== q) { q = w; li.forEach((l, i) => { const a = i - w, on = Math.abs(a) < .98; l.style.visibility = on ? '' : 'hidden'; if (on) l.style.transform = `rotateX(${(-a * 78).toFixed(2)}deg)`; }); }
    inks.forEach((el, i) => { const f = clamp(s - i, 0, 1).toFixed(2); if (el.f !== f) { el.f = f; el.style.setProperty('--f', f); } });
    // on a phone the bar at the bottom comes and goes: the label follows it, slowly
    if (!m.wide) { const u = clamp((innerHeight - m.sv) * .6, 0, 90); if (Math.abs(u - up) > .2) { up = damp(up, u, 5, dt); drum.style.transform = `translate3d(0,${up.toFixed(1)}px,0)`; } }
    if (!pr || !pr.ar || !pr.ready()) return; mx = damp(mx, FINE ? clamp(mouse.x / VW * 2 - 1, -1, 1) : 0, 4, dt); my = damp(my, FINE ? clamp(mouse.y / VH * 2 - 1, -1, 1) : 0, 4, dt);
    if (drew && !HQ && !D.hidden) { slow = rawDt > .034 && rawDt < .5 ? slow + 1 : Math.max(0, slow - .5); if (slow > 14 && d > .6) { d *= .78; slow = 0; last = ''; } }   // a tired card gets fewer pixels, not fewer frames
    const sig = [s.toFixed(4), mx.toFixed(2), my.toFixed(2), m.W, m.H, d, up.toFixed(0)].join(); if ((drew = sig !== last)) { last = sig; const v = Object.assign({ un: m.un }, m.v, { mx, my }); if (!m.wide) { v.cy += up * .4; v.ey += up * .5; } pr.draw(m.W, m.H, d, s, v); }
  }
  return { update, relay() { m = null; last = ''; } };
})();
/* ---------------- about: what I do, one thing at a time, in the same liquid metal ---------------- */
const about = (() => {
  const box = $('#about-art'); if (!box) return null; const say = $('#say'), ps = $$('span', say), objs = ps.map(p => +p.dataset.o), END = objs.length - 1; let view = null, step = -1, t = 0, over = -1, off = 0, now = -1;
  function build() {
    view = new View(box, 'm' + (RM ? objs[END] : objs[0]), { seed: .31, melt: RM ? 0 : 1, x: 1.08, grab: true }); view.big = true; if (RM || !E) { step = END + 1; return; } say.classList.add('seq');
    ps.forEach((p, i) => { p.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') over = i; }); p.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { over = -1; off = T; } }); p.addEventListener('click', () => { over = i; off = T; step = END + 1; }); });
  }
  function update(dt) {
    if (!view || RM || !E) return; const r = box.getBoundingClientRect(); if (r.bottom < -60 || r.top > VH) return;
    if (step < 0 && r.top + r.height * .4 < VH * .82) { step = 0; t = 0; }
    if (step >= 0 && step < END && view.u.melt <= 0 && (t += dt) > .85) { step++; t = 0; }
    if (step === END && view.u.melt <= 0) step++;
    if (over >= 0 && !FINE && T - off > 3.4) over = -1;
    const w = step < 0 ? 0 : over >= 0 ? over : step <= END ? step : END, busy = step <= END || over >= 0;
    if (w !== now || say.busy !== busy) { now = w; say.busy = busy; say.classList.toggle('seq', busy); ps.forEach((p, i) => p.classList.toggle('on', i === w)); }
    if (step >= 0) morph(view, 'm' + objs[w], 0, dt);
  }
  return { build, update };
})();
function edges() {  // the torn edge of a white page over the black one
  $$('.edge').forEach((el, n) => { const c = $('canvas', el), W = el.clientWidth, H = el.clientHeight, d = DPR(), x = c.getContext('2d'); if (!W) return; c.width = W * d; c.height = H * d; x.scale(d, d); const col = el.dataset.c || PAPER, rnd = mulberry(7 + n); let v = 0, y0 = H * .42; const pts = []; for (let a = -10; a <= W + 10; a += 5) { v = v * .9 + (rnd() - .5) * 11; pts.push([a, y0 + v * 1.6 + Math.sin(a / 140 + n) * 13 + (rnd() - .5) * 4]); } const shape = o => { x.beginPath(); x.moveTo(-10, -2); for (const [a, b] of pts) x.lineTo(a, b + o + (o ? (rnd() - .5) * 5 : 0)); x.lineTo(W + 10, -2); x.closePath(); x.fill(); }; x.fillStyle = '#fdfdfd'; shape(9); x.fillStyle = col; shape(0); });
}
