/* ---------------- basics ---------------- */
const D = document, RT = D.documentElement;
const $ = (s, r = D) => r.querySelector(s), $$ = (s, r = D) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
const PAL = ['#000000', '#1c1c1c', '#5f5f5f', '#b4b4b4', '#fdfdfd'];
const PALV = [[0, 0, 0], [28, 28, 28], [95, 95, 95], [180, 180, 180], [253, 253, 253]];
const PAPER = '#fbfbf9';
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const idle = f => ('requestIdleCallback' in window ? requestIdleCallback(f, { timeout: 1200 }) : setTimeout(f, 60));
const mulberry = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const mk = (tag, cls) => { const e = D.createElement(tag); if (cls) e.className = cls; return e; };
const store = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* storage off: nothing to remember */ } }, del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* same */ } } };

let VW = innerWidth, VH = innerHeight, T = 0;
// the pixel of the drawings, in css px
const pick = () => VW < 1700 ? 2 : VW < 2600 ? 3 : 4;
let P = pick(), SP = Math.round(36 / P);
const DPR = () => Math.min(2, window.devicePixelRatio || 1);
// on an iPhone the page is seen under the address bar too, below the window: this is how much more a full-screen drawing covers
const under = () => parseFloat(getComputedStyle(RT).getPropertyValue('--under')) || 0;
clearTimeout(window.rmWait); RT.classList.add('js');  // on a very slow line the page has already gone back to plain text: from here on it is drawn again
if (FINE) RT.classList.add('fine');
RT.style.setProperty('--px', P + 'px');

const mouse = { x: VW * .5, y: VH * .42, moved: true, t: -9, real: false, sp: 0 };
addEventListener('pointermove', e => {
  mouse.sp = Math.min(60, mouse.sp * .8 + Math.hypot(e.clientX - mouse.x, e.clientY - mouse.y) * .2);
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = true; mouse.t = T; mouse.real = true;
  if (e.pointerType === 'mouse') RT.classList.add('moved');
}, { passive: true });
addEventListener('pointerdown', e => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.moved = true; mouse.t = T; mouse.real = true; }, { passive: true });
// the custom cursor hides when the mouse leaves the page, instead of staying stuck at the edge
RT.addEventListener('mouseleave', () => RT.classList.remove('moved'));
addEventListener('blur', () => RT.classList.remove('moved'));
// anything the visitor does counts as a sign of life for the eyes
let lifeT = 0; for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchmove', 'scroll']) addEventListener(ev, () => { lifeT = T; }, { passive: true });

/* tiles of the ordered screen, for 2D canvases */
const pats = {};
function bayPat(ctx, col, lv, px) {
  const k = col + '|' + lv + '|' + px; let c = pats[k];
  if (!c) { c = pats[k] = D.createElement('canvas'); c.width = c.height = 4 * px; const x = c.getContext('2d'); x.fillStyle = col; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (BAY[j * 4 + i] < lv) x.fillRect(i * px, j * px, px, px); }
  return ctx.createPattern(c, 'repeat');
}
// small jobs that pages add to the main loop
const pageT = [];
