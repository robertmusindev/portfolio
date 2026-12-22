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
/* moves things to their new place in a few steps: measure, change, play back the difference */
function slide(els, change, skip) {
  const was = new Map(els.map(e => [e, e.getBoundingClientRect()])); change(); if (RM) return;
  els.forEach(e => { const a = was.get(e), b = e.getBoundingClientRect(); if (e === skip || !a.width || !b.width) return; const sx = a.width / b.width, sy = a.height / b.height, dx = a.left - b.left, dy = a.top - b.top; if (Math.abs(dx) + Math.abs(dy) > .5 || Math.abs(sx - 1) > .01) e.animate([{ transformOrigin: '0 0', transform: `translate(${dx}px,${dy}px) scale(${sx},${sy})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: 360, easing: 'steps(9)' }); });
}

/* sports clubs: a family books, the front desk answers */
function trial(f) {
  const t = JSON.parse(f.dataset.t), left = t.courses.map(c => c.left), rad = $$('[name=course]', f), who = $('[name=who]', f), ok = $('.tr-ok', f), list = $('.tr-l', f), n = $('.kan-n', f), go0 = $('[type=submit]', f); let k = 0; const say = (s, bad) => { ok.textContent = s; ok.classList.toggle('bad', !!bad); };
  const label = i => { $('i', rad[i].parentElement).textContent = left[i] ? `${left[i]} ${left[i] === 1 ? t.seat : t.seats}` : t.full; rad[i].parentElement.classList.toggle('full', !left[i]); };
  f.addEventListener('submit', e => {
    e.preventDefault(); const i = rad.findIndex(r => r.checked), name = who.value.trim(); if (!name) { say(t.noname, true); who.focus(); return; } if (!left[i]) { say(t.sold, true); return; } left[i]--; label(i);
    const li = mk('li', 'tr-i paper new'), b = mk('b'), s = mk('span'), go = mk('button', 'btn btn-fill'); b.textContent = name; s.textContent = t.courses[i].n; go.type = 'button'; go.textContent = t.ok; go.setAttribute('aria-label', `${t.ok}: ${name}`); li.append(b, s, go);
    go.addEventListener('click', () => { const em = mk('em'); em.textContent = t.done; go.replaceWith(em); li.classList.remove('new'); say(`${name}: ${t.mail}`); if (!RM) f.firstElementChild.animate([{ transform: 'rotate(-.8deg)' }, { transform: 'rotate(.7deg)' }, { transform: 'none' }], { duration: 300, easing: 'steps(6)' }); });
    // the request flies over to the front desk, the others make room
    const a = go0.getBoundingClientRect(); slide([...list.children], () => { if (list.children.length > 4) list.lastElementChild.remove(); list.prepend(li); }); n.textContent = list.children.length; say(t.sent);
    if (!RM) { const r = li.getBoundingClientRect(), dx = a.left - r.left, dy = a.top - r.top; li.animate([{ transform: `translate(${dx}px,${dy}px) rotate(-7deg) scale(.6)` }, { transform: `translate(${dx * .4}px,${dy * .4 - 70}px) rotate(5deg) scale(.9)`, offset: .55 }, { transform: 'none' }], { duration: 640, easing: 'steps(15)' }); }
    who.value = t.names[++k % t.names.length];
  });
}

/* builders: three answers make a complete request, and the floor grows one tile per square metre */
function quote(f) {
  const t = JSON.parse(f.dataset.t), val = n => +new FormData(f).get(n), c = $('.qt-f canvas', f), out = $('output', f), msg = $('.qt-b', f), rng = $('[name=m]', f), cp = $('[data-copy-msg]', f), x = c.getContext('2d'), tiles = []; let W = 0, H = 0, tw = 60, live = false, kind = 0, wall = 0, moving = true, visible = false;
  const text = () => t.msg.replace('{work}', t.works[val('work')].p).replace('{m}', rng.value).replace('{when}', t.whens[val('when')].p);
  const layout = snap => {
    const N = +rng.value, cols = Math.ceil(Math.sqrt(N * 1.2)); while (tiles.length > N) tiles.pop(); for (let i = 0; i < N; i++) { const gx = i % cols, gy = (i / cols) | 0; if (!tiles[i]) tiles[i] = { x: gx, y: gy, z: snap ? 0 : -3.4 - Math.random() * 2.6, v: 0, t: snap ? 0 : (i % 24) * .018 }; tiles[i].gx = gx; tiles[i].gy = gy; } moving = true;
  };
  const upd = () => { out.textContent = rng.value; msg.textContent = text(); kind = val('work'); layout(RM); }; f.addEventListener('input', upd); f.addEventListener('submit', e => e.preventDefault()); layout(true); new IntersectionObserver(e => { visible = e[0].isIntersecting; moving = true; }, { rootMargin: '60px' }).observe(c);
  cp.addEventListener('click', async () => { const l = t.copy; let ok = true; try { await navigator.clipboard.writeText(text()); } catch (e) { ok = false; } cp.textContent = ok ? t.copied : l; setTimeout(() => { cp.textContent = l; }, 2200); });
  const poly = (p, col) => { x.fillStyle = col; x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fill(); };
  // a hatched face: lines that follow the side of the shape
  const hatch = (a, b, cc, d, n, col, w) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); for (let i = 1; i < n; i++) { const k = i / n; x.moveTo(lerp(a[0], b[0], k), lerp(a[1], b[1], k)); x.lineTo(lerp(d[0], cc[0], k), lerp(d[1], cc[1], k)); } x.stroke(); };
  pageT.push(dt => {
    if (!visible) return; if (W !== c.clientWidth || H !== c.clientHeight) { W = c.clientWidth; H = c.clientHeight; const d = DPR(); c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0); moving = true; if (!live) { live = true; tw = 0; } } if (!moving || !W) return; moving = false;
    const N = tiles.length, cols = Math.ceil(Math.sqrt(N * 1.2)), rows = Math.ceil(N / cols), house = kind === 3 ? 1 : 0, room = house * 1.5, want = Math.min(W * .96 / ((cols + rows) / 2), (H * .9) / ((cols + rows) / 4 + .3 + room * .5), 168); if (!tw) tw = want; if (Math.abs(want - tw) > .1) { tw = RM ? want : damp(tw, want, 9, dt); moving = true; } if (Math.abs(house - wall) > .004) { wall = RM ? house : damp(wall, house, 7, dt); moving = true; }
    const th = tw / 2, hh = tw * .13, up = tw * 1.5 * .5 * wall * Math.min(1, 3 / Math.max(2, rows) + .35), ox = W / 2 + (rows - cols) * tw / 4, oy = (H - ((cols + rows) * th / 2 + hh + up)) / 2 + up, P2 = (gx, gy, z) => [ox + (gx - gy) * tw / 2, oy + (gx + gy) * th / 2 + z * tw * .5]; x.clearRect(0, 0, W, H);
    if (wall > .02) { // the two back walls, with windows
      const h = up / (tw * .5), a = P2(0, 0, 0), b = P2(cols, 0, 0), e = P2(0, rows, 0), a2 = P2(0, 0, -h), b2 = P2(cols, 0, -h), e2 = P2(0, rows, -h); poly([a, b, b2, a2], '#fdfdfb'); poly([a, e, e2, a2], '#b9b9b4');
      for (let i = 0; i + 1 <= cols; i += 2) { const q = [P2(i + .3, 0, -h * .35), P2(i + .95, 0, -h * .35), P2(i + .95, 0, -h * .8), P2(i + .3, 0, -h * .8)]; if (i + .95 < cols) poly(q, '#14264a'); } for (let i = 0; i + 1 <= rows; i += 2) { const q = [P2(0, i + .3, -h * .35), P2(0, i + .95, -h * .35), P2(0, i + .95, -h * .8), P2(0, i + .3, -h * .8)]; if (i + .95 < rows) poly(q, '#14264a'); }
    }
    for (const o of tiles) { // back to front: row by row is already the right order
      if (o.t > 0) { o.t -= dt; moving = true; continue; } if (Math.abs(o.x - o.gx) + Math.abs(o.y - o.gy) > .004) { o.x = damp(o.x, o.gx, 11, dt); o.y = damp(o.y, o.gy, 11, dt); moving = true; } else { o.x = o.gx; o.y = o.gy; }
      if (o.z < 0) { o.v += 26 * dt; o.z += o.v * dt; if (o.z >= 0) { o.z = o.v > 2.4 ? -.001 : 0; o.v = o.v > 2.4 ? -o.v * .24 : 0; } moving = true; }
      const g = .035, A = P2(o.x + g, o.y + g, o.z), B = P2(o.x + 1 - g, o.y + g, o.z), C = P2(o.x + 1 - g, o.y + 1 - g, o.z), E_ = P2(o.x + g, o.y + 1 - g, o.z), dn = p => [p[0], p[1] + hh], odd = (o.gx + o.gy) & 1;
      poly([E_, C, dn(C), dn(E_)], '#b93d12'); poly([C, B, dn(B), dn(C)], '#7d2609');
      if (kind === 0) { poly([A, B, C, E_], odd ? '#fdfdfb' : '#ef6a3a'); if (!odd && tw > 26) hatch(A, B, C, E_, 6, '#ff9a6d', Math.max(1, tw * .018)); }
      else if (kind === 1) { poly([A, B, C, E_], odd ? '#ef6a3a' : '#ff8a5a'); if (tw > 18) { if (odd) hatch(A, B, C, E_, 4, '#7d2609', Math.max(1, tw * .022)); else hatch(A, E_, C, B, 4, '#7d2609', Math.max(1, tw * .022)); } }
      else if (kind === 2) { poly([A, B, C, E_], '#d9512a'); const n = 3; for (let i = 0; i < n; i++) { const k0 = i / n, k1 = (i + .62) / n, a1 = [lerp(A[0], B[0], k0), lerp(A[1], B[1], k0)], a2 = [lerp(A[0], B[0], k1), lerp(A[1], B[1], k1)], b1 = [lerp(E_[0], C[0], k0), lerp(E_[1], C[1], k0)], b2 = [lerp(E_[0], C[0], k1), lerp(E_[1], C[1], k1)], l = tw * .055; poly([[a1[0], a1[1] - l], [a2[0], a2[1] - l], [b2[0], b2[1] - l], [b1[0], b1[1] - l]], '#ff8a5a'); } }
      else poly([A, B, C, E_], odd ? '#ef6a3a' : '#fdfdfb');
    }
  });
}

/* artists: six pieces drawn on the spot; the panel decides their order on the site */
const ART = [
  ['#ff4fc0', (x, W, H) => { const R = Math.min(W, H) * .4; halftone(x, W, H, '#0a0a0a', (u, v) => { const a = (u - .5) * W / R, b = (v - .5) * H / R, r = a * a + b * b; if (r > 1) return Math.max(0, .5 - 1.1 * Math.hypot(a - .5, (b - 1.15) * 3)); return clamp(1.12 - (Math.sqrt(1 - r) * .7 - a * .45 - b * .55), 0, 1.05); }, Math.max(3.4, W / 78)); }],
  ['#fdfdfb', (x, W, H) => { x.strokeStyle = '#2410cf'; const n = 9, s = H / n; x.lineWidth = s * .52; for (let i = -2; i < n + 3; i++) { x.beginPath(); for (let a = -20; a <= W + 20; a += 6) { const y = i * s + Math.sin(a / W * 7 + i * .5) * s * .8 + Math.sin(a / W * 3) * s; if (a < -14) x.moveTo(a, y); else x.lineTo(a, y); } x.stroke(); } }],
  ['#ffc42e', (x, W, H) => { const R = Math.min(W, H) * .47; x.save(); x.translate(W / 2, H / 2); for (let i = 0; i < 8; i++) { x.rotate(Math.PI / 4); x.fillStyle = i & 1 ? '#c4107f' : '#ff4fc0'; x.beginPath(); x.ellipse(0, -R * .58, R * .27, R * .44, 0, 0, 7); x.fill(); } x.restore(); x.save(); x.beginPath(); x.arc(W / 2, H / 2, R * .3, 0, 7); x.fillStyle = '#ffc42e'; x.fill(); x.clip(); halftone(x, W, H, '#0a0a0a', (u, v) => .25 + 1.6 * Math.hypot((u - .5) * W, (v - .5) * H) / R, Math.max(4, W / 60)); x.restore(); }],
  ['#a5ee5a', (x, W, H) => { const R = Math.hypot(W, H) * .56; x.save(); x.translate(W / 2, H / 2); for (let i = 0; i < 11; i++) { x.rotate(.13); const r = R * Math.pow(.78, i); x.fillStyle = i & 1 ? '#a5ee5a' : '#0a0a0a'; x.fillRect(-r, -r, r * 2, r * 2); } x.restore(); }],
  ['#0a0a0a', (x, W, H) => { eye2d(x, W / 2, H / 2, Math.min(W, H) * .4, .85, .35, .25, '#fdfdfd', '#0a0a0a'); }],
  ['#b894ff', (x, W, H) => { const n = 5, w = W / n, h = H / n; for (let i = 0; i < n; i++) { x.fillStyle = '#2410cf'; x.fillRect(i * w, H - (i + 1) * h, w + 1, H); x.fillStyle = '#7d4bf0'; x.fillRect(i * w, H - (i + 1) * h, w + 1, h * .3); } halftone(x, W, H, '#7d4bf0', (u, v) => 1.02 - 1.7 * Math.hypot(u * .9, v), Math.max(5, W / 40)); for (let i = 0; i < n; i++) { x.fillStyle = '#2410cf'; x.fillRect(i * w, H - (i + 1) * h, w + 1, H); x.fillStyle = '#fdfdfb'; x.fillRect(i * w, H - (i + 1) * h, w + 1, h * .16); } }]
];
function paintArt(c, i) { const W = c.clientWidth, H = c.clientHeight, d = DPR(); if (!W || (c.__w === W && c.__h === H)) return; c.__w = W; c.__h = H; c.width = W * d; c.height = H * d; const x = c.getContext('2d'); x.scale(d, d); x.fillStyle = ART[i][0]; x.fillRect(0, 0, W, H); ART[i][1](x, W, H); }
function order(box) {
  const t = JSON.parse(box.dataset.t), ol = $('.or-l', box), pv = $('.or-p', box), st = $('#d-order-s'), li = () => [...ol.children], figs = [...pv.children]; let drag = null;
  const paint = () => { li().forEach(l => paintArt($('canvas', l), +l.dataset.a)); figs.forEach(g => paintArt($('canvas', g), +g.dataset.a)); };
  const tidy = () => li().forEach((l, i, a) => { const [u, d] = $$('button', l); u.disabled = i === 0; d.disabled = i === a.length - 1; });
  function place(el, i) { const cur = li(); if (cur.indexOf(el) === i) return; slide([...cur, ...figs], () => { const rest = cur.filter(e => e !== el); ol.insertBefore(el, rest[i] || null); li().forEach(l => pv.appendChild(figs.find(g => g.dataset.a === l.dataset.a))); }, drag && drag.el); paint(); tidy(); st.textContent = `${t.art[+el.dataset.a]}, ${t.moved} ${i + 1}`; }
  box.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b) return; const el = b.closest('li'); place(el, li().indexOf(el) + +b.dataset.go); (b.disabled ? $$('button', el).find(q => !q.disabled) : b).focus({ preventScroll: true }); });
  // with the mouse from anywhere on the card, with a finger from its picture
  ol.addEventListener('pointerdown', e => { const el = e.target.closest('.or-i'); if (!el || e.target.closest('button') || e.button || (e.pointerType !== 'mouse' && e.target.tagName !== 'CANVAS')) return; e.preventDefault(); drag = { el, g: e.clientY - el.getBoundingClientRect().top, id: e.pointerId }; el.setPointerCapture(e.pointerId); el.classList.add('drag'); });
  ol.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return; const { el, g } = drag, put = () => { el.style.transform = 'none'; const r = el.getBoundingClientRect(); el.style.transform = `translateY(${e.clientY - g - r.top}px) rotate(-1.2deg)`; }; put();
    const mid = e.clientY - g + el.offsetHeight / 2, all = li(), others = all.filter(q => q !== el); let i = others.findIndex(q => { const r = q.getBoundingClientRect(); return mid < r.top + r.height / 2; }); if (i < 0) i = others.length; if (T_() > (drag.lock || 0) && all.indexOf(el) !== i) { place(el, i); drag.lock = T_() + .12; put(); }
  });
  const T_ = RMK.T, end = e => { if (!drag || e.pointerId !== drag.id) return; const { el } = drag, a = el.getBoundingClientRect(); drag = null; el.style.transform = ''; el.classList.remove('drag'); const b = el.getBoundingClientRect(); if (!RM) el.animate([{ transform: `translateY(${a.top - b.top}px) rotate(-1.2deg)` }, { transform: 'none' }], { duration: 220, easing: 'steps(6)' }); };
  ol.addEventListener('pointerup', end); ol.addEventListener('pointercancel', end); once(box, paint, '300px 0px'); addEventListener('resize', () => setTimeout(paint, 200));
  // it moves once by itself, to show what happens
  if (!RM) once(box, () => setTimeout(() => { if (!drag && li()[0].dataset.a === '0' && !box.dataset.used) place(li()[2], 0); }, 900), '0px 0px -35% 0px'); box.addEventListener('pointerdown', () => { box.dataset.used = 1; });
}
RMK.start(() => { for (const [id, f] of [['#d-weigh', weigh], ['#d-shop', shop], ['#d-ba', compare], ['#d-serp', serp], ['#d-kan', board], ['#d-flow', flow], ['#d-trial', trial], ['#d-quote', quote], ['#d-order', order]]) { const b = $(id); if (b) f(b); } });
