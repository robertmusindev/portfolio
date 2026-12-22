/* the small tools on the service pages: everything here runs for real, with made-up data */
const { $, $$, mk, clamp, lerp, damp, ss, mulberry, RM, FINE, Wood, View, woodH, halftone, mouse, pageT, E, DPR, eye2d } = RMK, lang = document.documentElement.lang;
const once = (el, f, m = '0px 0px -25% 0px') => { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); f(); } }, { rootMargin: m }); io.observe(el); };

/* websites: the page weighs itself */
function weigh(box) {
  const rows = $$('.dw', box), dec = box.dataset.dec, woods = rows.map(el => el.__wood), st = $('[role=status]', box);
  const read = () => {
    const nav = performance.getEntriesByType('navigation')[0], res = performance.getEntriesByType('resource').filter(r => new URL(r.name, location.href).origin === location.origin);
    const kb = ((nav ? nav.encodedBodySize : 0) + res.reduce((a, r) => a + r.encodedBodySize, 0)) / 1024, fcp = performance.getEntriesByName('first-contentful-paint')[0], t = (fcp ? fcp.startTime : nav ? nav.domContentLoadedEventEnd : 0) / 1000, ck = document.cookie ? document.cookie.split(';').length : 0;
    return { kb: Math.round(kb), t, ck };
  };
  once(box, () => {
    const v = read(), n = Math.max(3, String(v.kb).length), end = [String(v.kb).padStart(n, '0') + ' KB', v.t.toFixed(2).replace('.', dec) + ' S', v.ck + ' ' + box.dataset.cookie.toUpperCase()]; st.textContent = `${v.kb} KB, ${v.t.toFixed(2).replace('.', dec)} s, ${v.ck} ${box.dataset.cookie}`;
    // the height of each line is the one of its final text: digits roll, nothing jumps
    woods.forEach((w, i) => { w.o.fixed = () => Math.min(woodH([...end[i]], w.el.clientWidth, w.o.gap), innerHeight * .175); }); const set = (i, s) => { if (rows[i].dataset.wood !== s) { rows[i].dataset.wood = s; woods[i].layout(); } };
    if (RM) { end.forEach((s, i) => set(i, s)); return; } let t = 0; set(2, end[2]);
    pageT.push(dt => { if (t >= 1) return; t = Math.min(1, t + dt / 1.7); const e = 1 - Math.pow(1 - t, 4); set(0, String(Math.round(v.kb * e)).padStart(n, '0') + ' KB'); set(1, (v.t * e).toFixed(2).replace('.', dec) + ' S'); });
  });
  $('#d-again').addEventListener('click', () => location.reload());
}

/* e-commerce: a test shop with a product, two countries, a cart */
function shop(form) {
  const t = JSON.parse(form.dataset.t), PR = { it: [29, 49, 79], ch: [32, 54, 86] }, CUR = { it: 'EUR', ch: 'CHF' }, SZ = ['30×40 cm', '50×70 cm', '70×100 cm'], val = n => new FormData(form).get(n), money = (v, c) => new Intl.NumberFormat(lang + '-' + (c === 'ch' ? 'CH' : 'IT'), { style: 'currency', currency: CUR[c] }).format(v);
  const names = $$('.opts-s span', form).map(s => s.textContent), box = $('.shop-frame', form), list = $('.r-list', form), view = new View(box, 'eye', { seed: .44, px: () => 2 }); view.eye = { x: 0, y: 0, r: 1, open: .72, pup: .42 }; view.scr = 1; let cart = [], pop = 0, bl = 3, op = .72;
  const q = s => $(s, form), price = () => { q('#d-price').textContent = money(PR[val('ship')][+val('size')], val('ship')); };
  function draw() {
    const c = val('ship'), has = cart.length > 0; q('.r-empty').hidden = has; q('.r-tot').hidden = !has; q('.r-pay').hidden = !has; q('.r-ok').hidden = true; q('#d-tot').textContent = money(cart.reduce((a, i) => a + PR[c][i.size] * i.n, 0), c); q('[data-ch]').hidden = c !== 'ch'; list.textContent = '';
    cart.forEach((it, i) => { const li = mk('li'), a = mk('span'), b = mk('b'), x = mk('button'); a.textContent = `${it.n > 1 ? it.n + ' × ' : ''}${t.product}, ${names[it.screen].toLowerCase()}, ${SZ[it.size]}`; b.textContent = money(PR[c][it.size] * it.n, c); x.type = 'button'; x.textContent = t.remove; x.setAttribute('aria-label', `${t.remove}: ${a.textContent}`); x.addEventListener('click', () => { cart.splice(i, 1); draw(); }); li.append(a, b, x); if (it.fresh) { li.className = 'fresh'; it.fresh = false; } list.appendChild(li); });
  }
  form.addEventListener('change', e => { price(); if (e.target.name === 'screen') { view.scr = +e.target.value; view.dirty = true; pop = 1; } if (e.target.name === 'ship') draw(); box.style.setProperty('--z', [.8, .9, 1][+val('size')]); });
  form.addEventListener('submit', e => { e.preventDefault(); const it = { screen: +val('screen'), size: +val('size'), n: 1, fresh: true }, same = cart.find(c => c.screen === it.screen && c.size === it.size); if (same) { same.n++; same.fresh = true; } else cart.push(it); pop = 1; draw(); });
  $$('[data-pay]', form).forEach(b => b.addEventListener('click', () => { cart = []; draw(); q('.r-empty').hidden = true; q('.r-ok').hidden = false; pop = 1; })); q('[data-again]').addEventListener('click', draw); price(); draw(); box.style.setProperty('--z', .9);
  pageT.push(dt => {
    if (!view.vis) return; const r = box.getBoundingClientRect(), gx = mouse.real ? clamp((mouse.x - r.left - r.width / 2) / 420, -1, 1) : Math.sin(RMK.T() * .7) * .5, gy = mouse.real ? clamp(-(mouse.y - r.top - r.height / 2) / 380, -1, 1) : 0; pop = Math.max(0, pop - dt * 2.4); bl -= dt; if (bl < 0) bl = 2.5 + Math.random() * 4; const shut = bl < .24 && !RM ? Math.sin(bl / .24 * Math.PI) : 0;
    view.mx = damp(view.mx, gx, 8, dt); view.my = damp(view.my, gy, 8, dt); Object.assign(view.eye, { x: r.width / 2, y: r.height / 2, r: Math.min(r.width, r.height) * .42, open: (op = damp(op, lerp(.72, .98, pop), 12, dt)) * (1 - shut), pup: damp(view.eye.pup, .42 + .3 * pop, 9, dt) }); if (RM) view.dirty = true; if (!E) { const k = 1 / view.px, e = view.eye; view.ctx.clearRect(0, 0, view.w, view.h); eye2d(view.ctx, e.x * k, e.y * k, e.r * k, e.open, view.mx, view.my, '#fdfdfd', '#000'); }
  });
}

/* web design: the same words in two designs */
function compare(box) {
  const r = $('input', box), set = () => box.style.setProperty('--x', r.value + '%'), c = $('.ba-loaf', box); r.addEventListener('input', () => { set(); box.classList.add('used'); }); set();
  function loaf() {  // a round loaf in halftone: its light is computed, its cuts too
    const W = c.clientWidth, H = c.clientHeight, d = DPR(), x = c.getContext('2d'); if (!W) return; c.width = W * d; c.height = H * d; x.scale(d, d); x.beginPath(); const R = Math.min(W, H) * .47; x.ellipse(W / 2, H / 2, R * 1.06, R * .86, -.16, 0, 7); x.fillStyle = '#f2902a'; x.fill(); x.save(); x.clip();
    halftone(x, W, H, '#5a1a06', (u, v) => { const X = (u - .5) * W / R / 1.06, Y = (v - .5) * H / R / .86, a = X * .987 - Y * .16, b = X * .16 + Y * .987, rr = a * a + b * b; if (rr > 1) return 0; const z = Math.sqrt(1 - rr), l = clamp(-a * .45 - b * .55 + z * .72, 0, 1); let k = Math.pow(1 - l, 1.5) * 1.05; for (const o of [-.42, 0, .42]) { const q = Math.abs(a - o - b * .35 - .06 * Math.sin(b * 5)); if (Math.abs(b) < .62 - Math.abs(o) * .5) k = q < .05 ? 0 : q < .085 ? .95 : k; } return k; }, Math.max(6, W / 74)); x.restore();
  }
  loaf(); addEventListener('resize', () => setTimeout(loaf, 200));
  // the line moves once by itself, to say that it can be moved
  if (!RM) once(box, () => { let t = 0; pageT.push(dt => { if (t >= 1 || box.classList.contains('used')) return; t = Math.min(1, t + dt / 2.2); r.value = 50 + 26 * Math.sin(t * Math.PI * 2) * (1 - t * .4); set(); if (t >= 1) { r.value = 50; set(); } }); });
}

/* seo: the result as Google would show it */
function serp(box) {
  const t = JSON.parse(box.dataset.t), i = n => $(`[name=${n}]`, box), m = mk('canvas').getContext('2d'), rule = $('.serp-rule canvas', box), MAX = 580, st = $('.serp-rule b', box); let w = 0, shown = 0;
  const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 26) || 'iltuosito', cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  function cut(s, max) { if (m.measureText(s).width <= max) return s; let e = s.length; while (e > 4 && m.measureText(s.slice(0, e) + ' ...').width > max) e--; return s.slice(0, e).replace(/[\s,|]+\S*$/, '') + ' ...'; }
  function draw() {
    const what = cap(i('what').value.trim()) || '…', where = i('where').value.trim(), name = i('name').value.trim() || '…', title = `${what}${where ? ` ${t.at} ${where}` : ''} | ${name}`; m.font = '20px Arial, sans-serif'; w = m.measureText(title).width; const ok = w <= MAX;
    $('.g-site b', box).textContent = name; $('.g-site small', box).textContent = `https://${slug(name)}.${lang === 'it' ? 'it' : 'ch'}`; $('.g-t', box).textContent = cut(title, MAX); $('.g-d', box).textContent = t.dsc.replace('{what}', what).replace('{at} {where}', where ? `${t.at} ${where}` : '').replace(' :', ':'); if (st.textContent !== (ok ? t.ok : t.no)) st.textContent = ok ? t.ok : t.no; box.classList.toggle('long', !ok);
  }
  $$('input', box).forEach(x => x.addEventListener('input', draw)); draw(); const x = rule.getContext('2d'); let W = 0;
  // a ruler that fills up as the title grows
  pageT.push(dt => { const target = w / MAX; if (W === rule.clientWidth && Math.abs(target - shown) < .001) return; W = rule.clientWidth; shown = RM ? target : damp(shown, target, 10, dt); const H = rule.clientHeight, d = DPR(); if (!W) return; rule.width = W * d; rule.height = H * d; x.scale(d, d); const full = W / 1.35, s = 8; x.fillStyle = '#5f5f5f'; for (let a = 0; a <= 58; a++) x.fillRect(a / 58 * full, H - (a % 10 ? 7 : 14), 1.5, a % 10 ? 7 : 14); for (let a = 0; a < Math.min(W, shown * full) - s; a += s) { x.fillStyle = a + s > full ? '#ff4fc0' : '#fdfdfd'; x.fillRect(a, 0, s - 2, H - 20); } x.fillStyle = '#fdfdfd'; x.fillRect(full, 0, 2, H); });
}

/* business software: a small board */
function board(box) {
  const t = JSON.parse(box.dataset.t), cols = $$('ul', box), st = $('#d-kan-s'), more = [...t.more]; let k = 0;
  const tidy = () => cols.forEach((u, i) => { $('.kan-n', u.parentElement).textContent = u.children.length; [...u.children].forEach(li => { const [a, b] = $$('button', li); a.disabled = i === 0; b.disabled = i === cols.length - 1; }); });
  function move(li, to, before) {  // the cards slide to their new places in a few steps
    const all = $$('.kan-k', box), was = new Map(all.map(e => [e, e.getBoundingClientRect()])); cols[to].insertBefore(li, before || null); tidy(); st.textContent = `${$('span', li).textContent}: ${t.cols[to]}`;
    if (!RM) all.forEach(e => { const a = was.get(e), b = e.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top; if (dx || dy) e.animate([{ transform: `translate(${dx}px,${dy}px) rotate(${dx ? 2 : 0}deg)` }, { transform: 'none' }], { duration: 380, easing: 'steps(9)' }); });
  }
  box.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b) return; const li = b.closest('li'), to = cols.indexOf(li.parentElement) + +b.dataset.go; if (to < 0 || to >= cols.length) return; move(li, to, cols[to].firstElementChild); (b.disabled ? $$('button', li).find(x => !x.disabled) : b).focus({ preventScroll: true }); });
  // drag with the mouse or a finger held on the card
  let drag = null;
  box.addEventListener('pointerdown', e => { const li = e.target.closest('.kan-k'); if (!li || e.target.closest('button') || e.button) return; if (e.pointerType !== 'mouse') return; e.preventDefault(); drag = { li, x: e.clientX, y: e.clientY }; li.classList.add('drag'); li.setPointerCapture(e.pointerId); });
  box.addEventListener('pointermove', e => { if (!drag) return; drag.li.style.transform = `translate(${e.clientX - drag.x}px,${e.clientY - drag.y}px) rotate(${clamp((e.clientX - drag.x) * .02, -5, 5)}deg)`; const i = cols.findIndex(u => { const r = u.parentElement.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right; }); cols.forEach((u, n) => u.parentElement.classList.toggle('over', n === i)); drag.to = i; });
  const end = e => { if (!drag) return; const { li, to } = drag; drag = null; const y = e.clientY, tr = li.style.transform; if (to >= 0) { const next = [...cols[to].children].find(c => c !== li && y < c.getBoundingClientRect().top + c.offsetHeight / 2); li.style.transform = tr; move(li, to, next); } li.style.transform = ''; li.classList.remove('drag'); cols.forEach(u => u.parentElement.classList.remove('over')); };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
  $('#d-new').addEventListener('click', () => {
    const n = more[k++ % more.length], li = mk('li', 'kan-k paper'), s = mk('span'), g = mk('span', 'kan-b'); s.textContent = n; for (const [v, l] of [[-1, t.prev], [1, t.next]]) { const b = mk('button'); b.type = 'button'; b.dataset.go = v; b.setAttribute('aria-label', `${l}: ${n}`); g.appendChild(b); } li.append(s, g); if (cols[0].children.length > 4) cols[0].lastElementChild.remove(); move(li, 0, cols[0].firstElementChild);
    if (!RM) li.animate([{ transform: 'translateY(-70px) rotate(-7deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'steps(9)' });
  });
}

/* automation: one click, five things happen */
function flow(box) {
  const t = JSON.parse(box.dataset.t), li = $$('li', box), go = $('button', box), end = $('.flow-end'), view = new View($('#flow-obj', box), 'd5', { seed: .2, zoom: 1.4, x: 1.25, grab: true }); let run = false, push = 0; const say = s => { end.textContent = s; };
  say(''); pageT.push(dt => { push = damp(push, run ? 1 : 0, 3, dt); view.spin += dt * push * 9; });
  go.addEventListener('click', async () => {
    if (run) return; run = true; go.setAttribute('aria-disabled', 'true'); go.textContent = t.running; say(''); li.forEach(l => { l.classList.remove('on'); $('i', l).textContent = ''; }); const t0 = performance.now();
    for (const [n, l] of li.entries()) { await new Promise(r => setTimeout(r, RM ? 120 : n ? 620 : 380)); l.classList.add('on'); $('i', l).textContent = ((performance.now() - t0) / 1000).toFixed(1).replace('.', lang === 'it' ? ',' : '.') + ' ' + t.sec; }
    await new Promise(r => setTimeout(r, 700)); say(t.end); run = false; go.removeAttribute('aria-disabled'); go.textContent = t.again;
  });
}
RMK.start(() => { for (const [id, f] of [['#d-weigh', weigh], ['#d-shop', shop], ['#d-ba', compare], ['#d-serp', serp], ['#d-kan', board], ['#d-flow', flow]]) { const b = $(id); if (b) f(b); } });
