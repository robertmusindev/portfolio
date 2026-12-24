/* ---------------- loop ---------------- */
let tPrev = performance.now(), rawDt = 0, frameN = 0, ready = false, lastY = scrollY, dirY = 0, slowT = 0, half = false;
const mods = [hero, works, svc, method, about, pages, contact, foot].filter(Boolean);
// a module that breaks is left out: the rest of the page goes on
const run = (m, dt) => { if (!m.broken) try { m.update(dt); } catch (e) { m.broken = true; console.error(e); } }, attempt = f => { try { f(); } catch (e) { console.error(e); } };
function loop(now) {
  requestAnimationFrame(loop); const raw = rawDt = (now - tPrev) / 1000, dt = Math.min(.05, Math.max(0, raw)); tPrev = now; T += dt; if (lenis) lenis.raf(now); mouse.sp *= Math.exp(-dt * 6);
  if (ready) {
    const y = scrollY, dy = y - lastY; lastY = y; if (dy) dirY = dy; vel = vel * .82 + dy * .18; if (nav) nav.classList.toggle('solid', hero ? hero.p > .12 || y - (works ? works.off : 0) > VH * (RM ? .6 : 1.2) : true);
    stepRetino(dt); for (const m of mods) run(m, dt); grid.step(dt); if (mouse.moved) { grid.draw(false); mouse.moved = false; } frameN++; let n = 0;
    for (const v of views) {
      if (!v.vis || v.gate === false || (RM && !v.dirty)) continue;
      // on a machine that is losing frames the small objects run at half rate
      if (now < v.rest || (half && !v.eye && !v.dirty && !v.drag && v.w * v.h < 60000 && v.hover < .5 && (frameN & 1))) { v.acc += dt; continue; }
      const t0 = performance.now(); v.dirty = v.render(Math.min(.2, dt + v.acc)) === WAIT; v.acc = 0; n++; const c = performance.now() - t0;
      // it starts with big dots and gets finer while there is time to spare; a drawing that costs too much goes back and takes some rest
      if (HQ) continue; if (c > 18) { v.rest = now + Math.min(800, c * 2.5); if (++v.heavy >= 2 && v.extra < 5) { v.heavy = 0; v.extra += c > 60 ? 2 : 1; v.min = v.extra; v.fit(); } } else { v.heavy = Math.max(0, v.heavy - .02); if (v.extra > v.min && now > v.next && !v.dirty) { if (c * (v.px / (v.px - 1)) ** 2 < 12) { v.extra--; v.fit(); } v.next = now + 90; } }
    }
    for (const w of woods) w.tick(dt); for (const t of texts) t.tick(dt); if (logo && (frameN & 1)) logo.draw(dt * 2);
    // a slow machine gets bigger dots instead of a slow page
    if (!HQ && n && raw < .4 && !D.hidden) { slowT = raw > .028 ? slowT + 1 : Math.max(0, slowT - 1.5); if (slowT > 20) half = true; if (slowT > 70) { slowT = -60; views.forEach(v => { if (v.vis && v.min < 2) { v.min++; v.extra = Math.max(v.extra, v.min); v.fit(); } }); } }
  }
  cursor(dt); if (lids) lids.step(dt);
}
/* ---------------- start ---------------- */
const buildWood = () => $$('.wood:not(.foot-wm):not(.nf-word):not(#wm)').forEach(el => { if (!el.__wood) new Wood(el); });
function build() {
  if (hero) attempt(hero.build); attempt(buildWood);
  $$('.px').forEach(el => attempt(() => { if (!el.__pt) new PixelText(el, { instant: (!!el.closest('h1') && !hero) || !!el.closest('.steps'), tight: el.id === 'mail', shrink: el.id === 'mail', get nowrap() { return el.id === 'mail' || this.free || (VW <= 900 && el.classList.contains('one')); }, get free() { return VW > 900 && !!el.closest('.others'); } }); }));
  for (const m of [works, svc, about, contact, foot, pages]) if (m) attempt(m.build); attempt(edges);
  $$('[data-obj].obj').forEach(b => { const v = new View(b, (b.dataset.mat || 'd') + b.dataset.obj, { seed: +(b.dataset.seed || .4), k: +(b.dataset.k || 0), zoom: +((VW < 900 && b.dataset.zoomM) || b.dataset.zoom || 1), shad: +(b.dataset.shad || .5), x: +(b.dataset.x || 1), melt: RM ? 0 : +(b.dataset.melt || 0), grab: b.dataset.grab !== '0' }); if (v.u.melt) forming(v); });
  for (const f of late) attempt(f); late = null; ready = true;
}
let late = [];
async function boot() {
  buildWood(); grid.fit(); requestAnimationFrame(loop); const keys = new Set(); if ($('#pin,#eye-big,.foot-eye')) keys.add('eye'); if (svc) $$('#svc-list li').slice(0, 2).forEach(l => keys.add('i' + l.dataset.obj)); $$('[data-obj].obj').forEach(e => keys.add((e.dataset.mat || 'd') + e.dataset.obj)); if (E) E.warm(keys);
  const fonts = D.fonts ? Promise.race([Promise.all([D.fonts.load('800 40px Archivo'), D.fonts.load('400 16px Archivo')]).catch(() => {}), sleep(2500)]) : Promise.resolve(); await fonts; if (E) E.letters(glyphAtlas());
  RT.classList.add('js'); build(); RT.classList.add('ready'); goHash(); if (lids) lids.open();
  // the eye opens as soon as its shader is ready
  if (hero) { for (let i = 0; i < 60 && E && E.prog('eye') === WAIT; i++) await sleep(30); const seen = store.get('rm-intro'); await sleep(lids && lids.came ? 160 : seen ? 60 : 420); hero.start(); store.set('rm-intro', '1'); }
  if (E) idle(() => { const more = new Set(); if (svc) $$('#svc-list li').forEach(l => more.add('i' + l.dataset.obj)); if (about) $$('#say span').forEach(p => more.add('m' + p.dataset.o)); $$('[data-poster]').forEach(e => { const o = posterOf(e).obj; if (o !== undefined) more.add('d' + o); }); E.warm(more); });
}
// what the page scripts (demos, lab) may use
window.RMK = { HQ, keep, copyText, $, $$, mk, clamp, lerp, damp, ss, mulberry, sleep, RM, FINE, Wood, View, Eye, PixelText, woodH, woodText, halftone, bayPat, tornPath, eye2d, mouse, pageT, E, DPR, BAY, ASCII, store, views, T: () => T, start: f => { if (late) late.push(f); else f(); } };
boot().catch(e => { console.error(e); RT.classList.remove('js', 'came'); if (lids) lids.reset(); });
// for whoever opens the console
try { console.log('%c' + ['      ▄▄████████▄▄', '   ▄██▀▀  ▄▄▄▄  ▀▀██▄', '  ██▀   ██▀██▀██   ▀██', '  ██▄   ██▄██▄██   ▄██', '   ▀██▄▄  ▀▀▀▀  ▄▄██▀', '      ▀▀████████▀▀'].join('\n') + '\n\n%c' + (RT.lang === 'it' ? 'Ti ho visto. Se guardi qui, forse dovremmo lavorare insieme:' : 'I can see you. If you look in here, maybe we should work together:') + '\ninfo@robertmusin.dev', 'font:12px/1.15 monospace', 'font:14px/1.5 sans-serif'); } catch (e) { /* no console, no hello */ }
// when the last pictures arrive the place asked by the address may have moved; not if the visitor is already going around
if (location.hash) { let mine = false; for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(ev, () => { mine = true; }, { once: true, passive: true }); addEventListener('load', () => setTimeout(() => { if (!mine) goHash(); }, 80)); }
let rzT = 0, lastW = VW;
addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => {
  VW = innerWidth; VH = innerHeight; P = pick(); SP = Math.round(36 / P); RT.style.setProperty('--px', P + 'px'); const wide = Math.abs(VW - lastW) > 2; lastW = VW; grid.fit(); if (lids) lids.fit();
  if (VW > 900 && nav && nav.classList.contains('open')) setMenu(false);  // a tablet turned on its side has no menu to close
  if (wide) { texts.forEach(t => t.layout()); woods.forEach(w => { if (w.el.id !== 'wm') w.layout(); }); } if (hero) hero.layout(); views.forEach(v => v.fit()); if (works) { if (wide || works.desk || works.tall !== (VH > 2400)) works.layout(); else works.measure(); } if (foot && wide) foot.layout(); if (contact) contact.refit(); if (method) method.relay(); if (svc && VW > 900) svc.relay(); if (wide) { edges(); cards.forEach(c => { if (!c.box.classList.contains('work-art')) cio.observe(c.box); }); } pages.layout();
}, 140); });
