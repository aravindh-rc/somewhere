// Looking at things: photos and videos (pinch, swipe, tap), PDFs, and what is inside a zip.
{
const { $, I, A, F, esc, size, pl, date, time, dayName, toast, buzz, src, small, actB, cap, dots } = App, Phone = App.isPhone ? globalThis.SomewherePhone : null;
const GAP = 16, MAX = 6, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), calm = matchMedia('(prefers-reduced-motion:reduce)');
const clock = s => { s = Math.max(0, Math.round(s || 0)); const h = s / 3600 | 0, m = (s % 3600) / 60 | 0; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
App.clock = clock;
const range = (id, name) => `<input type="range" id="${id}" min="0" max="1000" step="1" value="0" aria-label="${name}">`; App.range = range;
const fillRange = (e, k) => { e.value = Math.round(k * 1000) || 0; e.style.setProperty('--k', clamp(k || 0, 0, 1)); }; App.fillRange = fillRange;

/* ---------- photos and videos ----------
   One photo is `now`. s, x, y: its zoom and position. dx: how far the row of photos is pulled sideways. dy: how far it is pulled down to close. */
let V = null; const spots = new Map(); // spots: where each video stopped
const cur = () => F(V.R.ids[V.R.i]), isVid = f => f?.t === 'video', videoSrc = f => Phone ? Phone.file(f) : f.play || (f.url && f.blob ? f.url : 'sample/clip.webm');
function paint() { if (!V) return; V.tick = 0; const p = V.slides.get(V.R.ids[V.R.i])?.firstElementChild; if (p) p.style.transform = V.s === 1 && !V.x && !V.y ? '' : `translate3d(${V.x}px,${V.y}px,0) scale(${V.s})`; V.track.style.transform = `translate3d(${V.dx}px,${V.dy}px,0) scale(${1 - Math.max(0, V.dy) / 2200})`; V.back.style.opacity = V.dy > 0 ? Math.max(.2, 1 - V.dy / 500) : 1; }
const later = () => { if (V && !V.tick) V.tick = requestAnimationFrame(paint); };
// Moves smoothly to new values. A finger on the screen stops it exactly where it is.
function glide(to, ms = 260, done) {
  halt(); if (calm.matches) ms = 0; const from = {}, t0 = performance.now(), me = V; for (const k in to) from[k] = V[k]; V.w.classList.add('mv');
  const step = t => { if (V !== me) return; const k = ms ? Math.min(1, Math.max(0, (t - t0) / ms)) : 1, e = 1 - (1 - k) ** 3; for (const n in to) V[n] = from[n] + (to[n] - from[n]) * e; paint(); if (k < 1) V.anim = requestAnimationFrame(step); else { V.anim = 0; V.w.classList.remove('mv'); done?.(); } };
  if (ms) V.anim = requestAnimationFrame(step); else step(t0);
}
const halt = () => { cancelAnimationFrame(V.anim); V.anim = 0; };
// The size the picture really has on screen, so it can't be dragged out of sight
function fit() { const e = V.slides.get(V.R.ids[V.R.i])?.querySelector('.hq,.lo,video'), w = e?.naturalWidth || e?.videoWidth || V.W, h = e?.naturalHeight || e?.videoHeight || V.H, k = Math.min(V.W / w, V.H / h); return [w * k, h * k]; }
const edges = s => { const [w, h] = fit(); return [Math.max(0, (w * s - V.W) / 2), Math.max(0, (h * s - V.H) / 2)]; };
function full(on) { if (!V || V.full === on) return; V.full = on; V.w.classList.toggle('full', on); for (const q of ['.vt', '#vb', '.mid']) { const e = V.w.querySelector(q); if (e) e.inert = on; } if (Phone && V.edge) globalThis.Capacitor.Plugins.SystemBars?.[on ? 'hide' : 'show']?.({}).catch(() => {}); clearTimeout(V.hide); }
const hideSoon = () => { clearTimeout(V.hide); V.hide = setTimeout(() => { if (V?.vid && !V.vid.paused && !V.seek && !$('#veil').classList.contains('on')) full(true); }, 2600); };

function slide(id) {
  const f = F(id), e = document.createElement('div'); e.className = 'sl'; const lo = small(f), im = isVid(f) && !Phone && f.play ? '' : `<img class="lo" alt="" src="${esc(lo)}">`; e.innerHTML = `<div class="pz">${im}</div>`;
  e.querySelector('.lo')?.addEventListener('error', x => { x.stopPropagation(); x.target.remove(); if (!isVid(f) && e.dataset.bad) broken(e, f); }, true); return e;
}
function sharp(e, f) { // the full picture, shown only once it is ready so nothing flickers
  if (!e || isVid(f) || e.dataset.hi) return Promise.resolve(); e.dataset.hi = 1; const im = new Image(); im.className = 'hq'; im.alt = f.n; im.decoding = 'async'; im.src = src(f);
  return im.decode().then(() => { e.firstElementChild.append(im); requestAnimationFrame(() => requestAnimationFrame(() => e.querySelector('.lo')?.remove())); }, () => { e.dataset.bad = 1; if (!e.querySelector('.lo')) broken(e, f); });
}
const broken = (e, f) => { if (!e.querySelector('.nope')) e.insertAdjacentHTML('beforeend', `<div class="nope">${I[f.t] || I.misc}<p>This one can’t be shown here.</p><button class="btn" data-a="vother">Open with another app</button></div>`); };
// Only the photo on screen and its two neighbours exist, however many there are
function place() {
  const { R, slides, track } = V, want = [-1, 0, 1].map(k => R.ids[R.i + k]); for (const [id, e] of slides) if (!want.includes(id)) { e.remove(); slides.delete(id); }
  want.forEach((id, k) => { if (id == null) return; let e = slides.get(id); if (!e) { slides.set(id, e = slide(id)); track.append(e); } e.style.left = `calc(${k - 1} * (100% + ${GAP}px))`; if (k !== 1) e.firstElementChild.style.transform = ''; e.toggleAttribute('data-now', k === 1); e.setAttribute('aria-hidden', k !== 1); });
  const me = V, i = R.i; sharp(slides.get(want[1]), F(want[1])).then(() => { if (V === me && R.i === i) [2, 0].forEach(k => want[k] != null && sharp(slides.get(want[k]), F(want[k]))); });
}
function labels() {
  const { R } = V, f = cur(), when = `${dayName(f.d)}, ${time(f.d)}`, b = (a, i, t, c = '') => `<button class="vi ${c}" data-a="${a}" aria-label="${t}">${I[i]}</button>`, out = R.dup && App.U.pick?.has(f.id);
  $('#vt').innerHTML = `${b('closer', 'x', 'Close')}<div><b>${R.dup ? esc(f.n) : when}</b><small id="vn">${R.ids.length > 1 ? `${(R.i + 1).toLocaleString('en-IN')} of ${R.ids.length.toLocaleString('en-IN')}` : esc(f.n)}</small>${f.m.length ? `<span>${dots(f)}</span>` : ''}</div>${f.vault || f.bin ? b('vinfo', 'info', 'File info') : b('rmore', 'more', 'More')}`;
  $('#vb').innerHTML = `${R.dup ? `<div class="facts"><b>${esc(f.p || 'Phone storage')}</b><small>${size(f.s)}, ${date(f.d)}, ${time(f.d)}<span id="px"></span></small></div>` : ''}${isVid(f) ? `<div class="seekv"><small id="vat">0:00</small>${range('vseek', 'Position in the video')}<small id="vlen"></small>${Phone ? b('vturn', 'full', 'Full screen') : ''}</div>` : ''}<div class="vacts">${f.vault ? b('vout1', 'unlock', 'Move out') + b('vdel', 'bin', 'Delete') : f.bin ? `<button class="btn go" data-a="vrestore">${I.undo}Restore</button><button class="btn bad" data-a="vforever">Delete forever</button>` : R.dup ? `${b('vshare', 'share', 'Share')}<button class="btn ${out ? 'bad' : 'go'}" data-a="swap" data-v="${f.id}" aria-pressed="${!out}">${out ? I.bin : I.check}${out ? 'Going to the bin' : 'Keeping this one'}</button>${b('vinfo', 'info', 'File info')}` : b('vshare', 'share', 'Share') + b('rmark', 'marks', 'Mark') + (isVid(f) ? b('vinfo', 'info', 'File info') : b('vedit', 'edit', 'Edit')) + b('vdel', 'bin', 'Delete')}</div>`;
  V.w.querySelector('.mid').hidden = !isVid(f); if (V.vid) wire(V.vid);
}
/* videos */
function video(play) {
  const f = cur(), e = V.slides.get(f.id); if (V.vid) dropVideo(); if (!isVid(f)) return; const v = document.createElement('video'); v.playsInline = true; v.preload = 'metadata'; v.src = videoSrc(f); V.vid = v; v.dataset.id = f.id;
  v.addEventListener('loadedmetadata', () => { const t = spots.get(f.id); if (t && t < v.duration - 3) v.currentTime = t; state(); }); v.addEventListener('loadeddata', () => e.querySelector('.lo')?.remove());
  for (const n of ['play', 'pause', 'waiting', 'playing', 'timeupdate', 'ended', 'seeked', 'durationchange']) v.addEventListener(n, state); v.addEventListener('ended', () => { spots.delete(f.id); full(false); if (v.duration) v.currentTime = 0; });
  v.addEventListener('error', () => { if (V?.vid !== v) return; dropVideo(); e.dataset.bad = 1; broken(e, f); V.w.querySelector('.mid').hidden = true; full(false); }); e.firstElementChild.prepend(v); wire(v); if (play) start();
}
function start() { if (!V.vid) return video(true); App.sound.hush(); V.vid.play().then(() => { if (V) hideSoon(); }, () => {}); }
function dropVideo() { const v = V?.vid; if (!v) return; if (v.currentTime > 3 && !v.ended) spots.set(+v.dataset.id, v.currentTime); V.vid = null; v.pause(); v.removeAttribute('src'); v.load(); v.remove(); screen({ awake: false }); }
function state() {
  const v = V?.vid; if (!v) return; const b = V.w.querySelector('[data-a=vtoggle]'), on = !v.paused && !v.ended; if (b.dataset.on !== String(on)) { b.dataset.on = on; b.innerHTML = on ? I.pause : I.play; b.setAttribute('aria-label', on ? 'Pause' : 'Play'); screen({ awake: on }); } V.w.classList.toggle('wait', on && v.readyState < 3);
  if ($('#vat') && !V.seek) { $('#vat').textContent = clock(v.currentTime); $('#vlen').textContent = isFinite(v.duration) ? clock(v.duration) : ''; fillRange($('#vseek'), v.currentTime / v.duration); }
}
function wire(v) { const s = $('#vseek'); if (!s || s.dataset.on) return state(); s.dataset.on = 1; s.addEventListener('input', () => { V.seek = 1; const t = s.value / 1000 * (v.duration || 0); s.style.setProperty('--k', s.value / 1000); $('#vat').textContent = clock(t); if (!v.seeking) v.currentTime = t; }); s.addEventListener('change', () => { v.currentTime = s.value / 1000 * (v.duration || 0); V.seek = 0; hideSoon(); }); state(); }
function skip(by, side) { const v = V.vid; if (!v?.duration) return; v.currentTime = clamp(v.currentTime + by, 0, v.duration - .1); const h = V.w.querySelector('.jump'); h.textContent = by < 0 ? '10 s back' : '10 s on'; h.className = 'jump ' + (side || (by < 0 ? 'l' : 'r')); void h.offsetWidth; h.classList.add('on'); hideSoon(); }
const screen = o => Phone?.P.screen(o).catch(() => {});

/* fingers */
function gestures(r) {
  const pts = new Map(); let g = null, last = 0, lx = 0, one = 0, trail = [];
  const mid = () => { const [a, b] = [...pts.values()]; return [(a.x + b.x) / 2 - V.L - V.W / 2, (a.y + b.y) / 2 - V.T - V.H / 2, Math.hypot(a.x - b.x, a.y - b.y) || 1]; };
  const begin = mode => { const p = [...pts.values()][0], [mx] = edges(V.s); g = { mode, x: p.x, y: p.y, x0: V.x, y0: V.y, dx0: V.dx, t: performance.now(), lft: V.x >= mx - 1, rgt: V.x <= 1 - mx }; trail = []; };
  const pinch = () => { const [x, y, d] = mid(); g = { mode: 'pinch', d, s0: V.s, qx: (x - V.x) / V.s, qy: (y - V.y) / V.s }; V.dx = V.dy = 0; V.w.classList.add('mv'); clearTimeout(one); last = 0; };
  r.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button') || pts.size > 1) return; halt(); try { r.setPointerCapture(e.pointerId); } catch {} pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); pts.size === 2 ? pinch() : begin(''); });
  r.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p || !V || !g) return; p.x = e.clientX; p.y = e.clientY;
    if (g.mode === 'pinch') { const [x, y, d] = mid(); let s = g.s0 * d / g.d; s = s < 1 ? 1 - (1 - s) * .5 : s > MAX ? MAX + (s - MAX) * .25 : s; V.s = s; V.x = x - g.qx * s; V.y = y - g.qy * s; g.mx = x; g.my = y; return later(); }
    const dx = p.x - g.x, dy = p.y - g.y; trail.push([performance.now(), p.x, p.y]); if (trail.length > 8) trail.shift();
    if (!g.mode) { if (Math.hypot(dx, dy) < 7) return; const side = Math.abs(dx) > Math.abs(dy); g.mode = V.s > 1.01 && !(side && (dx > 0 ? g.lft : g.rgt) && (dx > 0 ? V.R.i : V.R.i < V.R.ids.length - 1)) ? 'pan' : side ? 'page' : 'pull'; g.x = p.x; g.y = p.y; V.w.classList.add('mv'); return; }
    if (g.mode === 'pan') { const [mx, my] = edges(V.s), soft = (v, m) => v > m ? m + (v - m) * .3 : v < -m ? -m + (v + m) * .3 : v; V.x = soft(g.x0 + dx, mx); V.y = soft(g.y0 + dy, my); }
    else if (g.mode === 'page') { const d = g.dx0 + dx; V.dx = d > 0 && !V.R.i || d < 0 && V.R.i === V.R.ids.length - 1 ? d * .3 : d; }
    else V.dy = dy > 0 ? dy : dy * .25; later();
  });
  const speed = () => { const a = trail[0], b = trail[trail.length - 1], t = b && b[0] - a[0]; return t > 0 && performance.now() - b[0] < 90 ? [(b[1] - a[1]) / Math.max(t, 12), (b[2] - a[2]) / Math.max(t, 12)] : [0, 0]; };
  const settle = (vx = 0, vy = 0) => { if (V.s <= 1.02) return glide({ s: 1, x: 0, y: 0, dx: 0, dy: 0 }); let s = V.s, x = V.x, y = V.y; if (s > MAX) { const k = MAX / s; x = (g?.mx || 0) - ((g?.mx || 0) - x) * k; y = (g?.my || 0) - ((g?.my || 0) - y) * k; s = MAX; } const [mx, my] = edges(s); glide({ s, x: clamp(x + vx * 190, -mx, mx), y: clamp(y + vy * 190, -my, my), dx: 0, dy: 0 }, vx || vy ? 480 : 240); };
  const up = e => {
    const p = pts.get(e.pointerId); if (!p) return; pts.delete(e.pointerId); if (!V || !g) return; const m = g.mode; if (m === 'pinch') { if (pts.size) { V.s > 1.02 ? begin('pan') : (begin('done')); return; } return settle(); } if (m === 'done') return settle();
    V.w.classList.remove('mv'); const [vx, vy] = speed(), dx = p.x - g.x, dy = p.y - g.y; if (e.type === 'pointercancel') return settle();
    if (m === 'pan') return settle(vx, vy); if (m === 'page') { const go = Math.abs(dx) > V.W * .24 && vx * dx >= 0 || Math.abs(vx) > .35 && vx * dx > 0 ? dx < 0 ? 1 : -1 : 0; /* judged by the finger, not by where the row is, so fast swipes all count */ return turn(go, 300 - Math.min(120, Math.abs(vx) * 60)); }
    if (m === 'pull') { if (dy > 110 || vy > .7 && dy > 30) return glide({ dy: V.H }, 200, () => App.closeR()); if (dy < -70) { glide({ dy: 0 }); return A.vinfo(); } return settle(); }
    if (performance.now() - g.t > 450) return; const x = p.x - V.L - V.W / 2, y = p.y - V.T - V.H / 2, t = performance.now();
    if (t - last < 300 && Math.abs(p.x - lx) < 60) { clearTimeout(one); last = 0; if (V.vid && V.s === 1 && Math.abs(x) > V.W * .16) return skip(x < 0 ? -10 : 10); if (V.s > 1.02) return glide({ s: 1, x: 0, y: 0 }, 280); const [w, h] = fit(), s = clamp(Math.max(V.W / w, V.H / h), 2.4, MAX), mx = Math.max(0, (w * s - V.W) / 2), my = Math.max(0, (h * s - V.H) / 2); return glide({ s, x: clamp(x - x * s, -mx, mx), y: clamp(y - y * s, -my, my) }, 280); }
    last = t; lx = p.x; one = setTimeout(() => { if (V) { full(!V.full); if (!V.full && V.vid && !V.vid.paused) hideSoon(); } }, 270);
  };
  r.addEventListener('pointerup', up); r.addEventListener('pointercancel', up);
  r.addEventListener('wheel', e => { e.preventDefault(); halt(); const x = e.clientX - V.L - V.W / 2, y = e.clientY - V.T - V.H / 2, s = clamp(V.s * Math.exp(-e.deltaY * .002), 1, MAX), k = s / V.s; V.x = x - (x - V.x) * k; V.y = y - (y - V.y) * k; V.s = s; const [mx, my] = edges(s); V.x = clamp(V.x, -mx, mx); V.y = clamp(V.y, -my, my); later(); }, { passive: false });
}
function measure() { const b = V.reel.getBoundingClientRect(); V.W = b.width; V.H = b.height; V.L = b.left; V.T = b.top; }
// Moves to the photo before or after. The row is re-centred at once, so a new swipe can start at any moment.
function turn(by, ms) { const R = V.R; if (!R.ids[R.i + by] || !by) return glide({ dx: 0 }, 240); dropVideo(); V.slides.get(R.ids[R.i]).firstElementChild.style.transform = ''; R.i += by; V.dx += by * (V.W + GAP); V.s = 1; V.x = V.y = 0; place(); paint(); labels(); glide({ dx: 0 }, ms || 280, () => { if (isVid(cur()) && !V.vid) video(false); }); }

App.viewer = {
  draw(R) {
    if (!V) {
      const o = $('#over'); o.innerHTML = `<div class="vw" role="dialog" aria-label="Viewer"><div class="back"></div><div class="reel" id="reel" tabindex="0" aria-label="Swipe sideways for more, pinch to zoom"><div class="track"></div></div><span class="jump"></span><div class="mid" hidden><button class="vi" data-a="vback" aria-label="10 seconds back">${I.b10}</button><button class="vi big" data-a="vtoggle" aria-label="Play">${I.play}</button><button class="vi" data-a="vfwd" aria-label="10 seconds forward">${I.f10}</button></div><div class="vt" id="vt"></div><div class="vb" id="vb"></div></div>`;
      const w = o.firstElementChild; V = { R, w, back: w.children[0], reel: w.children[1], track: w.querySelector('.track'), slides: new Map(), s: 1, x: 0, y: 0, dx: 0, dy: 0, full: false }; const pad = parseFloat(getComputedStyle($('#vt')).paddingTop), foot = parseFloat(getComputedStyle($('#vb')).paddingBottom); V.edge = pad > 20; w.style.setProperty('--vt', pad + 'px'); w.style.setProperty('--vb', foot + 'px'); // kept, so hiding the status bar moves nothing
      measure(); gestures(V.reel); place(); labels(); App.bars(true); if (isVid(cur())) video(true); return;
    }
    V.R = R; const f = cur(); if (V.vid && +V.vid.dataset.id !== f.id) dropVideo(); place(); labels(); paint(); if (isVid(f) && !V.vid) video(false);
  },
  // The deleted photo shrinks away and the next one slides in
  drop() {
    const { R } = V, id = R.ids[R.i], e = V.slides.get(id), was = R.i; dropVideo(); halt(); V.slides.delete(id); R.ids.splice(R.i, 1); if (!R.ids.length) return App.closeR(); R.i = Math.min(R.i, R.ids.length - 1); V.s = 1; V.x = V.y = V.dy = 0; if (e) { e.classList.add('bye'); e.removeAttribute('data-now'); setTimeout(() => e.remove(), calm.matches ? 0 : 240); }
    V.dx = (R.i === was ? 1 : -1) * (V.W + GAP) * .6; place(); paint(); labels(); glide({ dx: 0 }, 300, () => { if (isVid(cur())) video(false); });
  },
  shut() { if (!V) return; if (!$('#over .vw')) { V = null; return; } dropVideo(); if (V.full) full(false); clearTimeout(V.hide); if (App.view()) { V.w.classList.remove('full'); return; } halt(); if (V.land) screen({ land: false }); V = null; App.bars(); },
  step(by) { if (V) turn(by); }, get open() { return !!V; }, get zoom() { return V && { s: V.s, x: V.x, y: V.y, dx: V.dx, full: V.full }; }
};
Object.assign(A, {
  vtoggle() { if (!V.vid) return video(true); V.vid.paused ? start() : V.vid.pause(); }, vback() { skip(-10); }, vfwd() { skip(10); },
  vturn() { V.land = !V.land; screen({ land: V.land }); if (V.land) hideSoon(); }, vother() { A.launch(cur(), true); }
});
addEventListener('resize', () => { if (V) { halt(); measure(); V.s = 1; V.x = V.y = V.dx = V.dy = 0; paint(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && V?.vid) V.vid.pause(); });

/* ---------- PDFs ---------- */
let D = null; const read = $('#read');
const page = (t, inner, foot = '') => { read.className = 'on'; read.innerHTML = `<div class="rd"><div class="et"><button class="ic" data-a="rclose" aria-label="Close">${I.x}</button><p>${esc(t)}</p><button class="ic" data-a="rmenu" aria-label="More">${I.more}</button></div>${inner}${foot}</div>`; };
App.pdf = async f => {
  const me = D = { f, z: 1 }; page(f.n, `<div class="fin"><span style="width:90px">${App.sun('ok')}</span></div>`); await Phone.settled(); let i; try { i = await Phone.P.pdf({ path: Phone.where(f) }); } catch (e) { if (D === me) page(f.n, `<div class="fin"><span style="width:90px">${App.sun('hmm')}</span><h2>${esc(e.message)}</h2><button class="btn go" data-a="rother">Open with another app</button></div>`); return; }
  if (D !== me) return; me.n = i.pages; page(f.n, `<div class="pp2" id="pp" tabindex="0" aria-label="Pages"><div class="ps">${Array.from({ length: i.pages }, (_, k) => `<div class="pg" data-n="${k}" style="aspect-ratio:${i.w}/${i.h}"></div>`).join('')}</div></div><span class="pn" id="pn">1 of ${i.pages}</span>`);
  const p = $('#pp'), inner = p.firstElementChild, all = [...inner.children]; const res = () => Math.min(2400, Math.ceil(p.clientWidth * me.z * Math.min(3, devicePixelRatio) / 400) * 400);
  const load = e => { const w = res(); if (+e.dataset.w >= w) return; e.dataset.w = w; const im = new Image(); im.alt = `Page ${+e.dataset.n + 1}`; im.src = Phone.page(f, e.dataset.n, w); im.decode().then(() => { if (!e.dataset.w) return; e.style.aspectRatio = `${im.naturalWidth}/${im.naturalHeight}`; e.replaceChildren(im); }, () => {}); };
  const near = new Set(), io = new IntersectionObserver(l => l.forEach(x => { const e = x.target; if (x.isIntersecting) { near.add(e); load(e); } else { near.delete(e); delete e.dataset.w; e.replaceChildren(); } }), { root: p, rootMargin: '120% 60%' }); all.forEach(e => io.observe(e)); me.io = io;
  let st = 0; const count = () => { const y = p.getBoundingClientRect().top + p.clientHeight * .4; let a = 0, b = all.length - 1; while (a < b) { const m = (a + b) >> 1; all[m].getBoundingClientRect().bottom < y ? a = m + 1 : b = m; } const c = $('#pn'); if (c) { c.textContent = `${a + 1} of ${all.length}`; c.classList.add('on'); clearTimeout(st); st = setTimeout(() => c.classList.remove('on'), 1400); } }; p.addEventListener('scroll', count, { passive: true }); count();
  // Pinch: the pages stretch with your fingers, then are drawn again sharply at the new size
  const zoom = (z, x, y) => { z = clamp(z, 1, 5); const k = z / me.z, l = (p.scrollLeft + x) * k - x, t = (p.scrollTop + y) * k - y; me.z = z; inner.style.width = z * 100 + '%'; p.scrollLeft = l; p.scrollTop = t; near.forEach(load); };
  let q = null; const two = e => { const b = p.getBoundingClientRect(), [a, c] = e.touches; return [(a.clientX + c.clientX) / 2 - b.left, (a.clientY + c.clientY) / 2 - b.top, Math.hypot(a.clientX - c.clientX, a.clientY - c.clientY)]; };
  p.addEventListener('touchstart', e => { if (e.touches.length === 2) { const [x, y, d] = two(e); q = { x, y, d, k: 1 }; inner.style.transformOrigin = `${p.scrollLeft + x}px ${p.scrollTop + y}px`; } }, { passive: true });
  p.addEventListener('touchmove', e => { if (!q || e.touches.length < 2) return; e.preventDefault(); q.k = clamp(two(e)[2] / q.d, .7 / me.z, 5.5 / me.z); inner.style.transform = `scale(${q.k})`; }, { passive: false });
  p.addEventListener('touchend', e => { if (!q || e.touches.length > 1) return; const { k, x, y } = q; q = null; inner.style.transform = ''; zoom(me.z * k, x, y); });
  let lt = 0; p.addEventListener('click', e => { if (e.timeStamp - lt < 320) { const b = p.getBoundingClientRect(); zoom(me.z > 1.05 ? 1 : 2.2, e.clientX - b.left, e.clientY - b.top); lt = 0; } else lt = e.timeStamp; });
};
/* ---------- zips ---------- */
App.zip = async f => {
  const me = D = { f }; let l; const wait = `<div class="fin"><span style="width:90px">${App.sun('ok')}</span></div>`; page(f.n, wait);
  try { if (Phone) { await Phone.settled(); l = (await Phone.P.zipList({ path: Phone.where(f) })).items; } else l = (f.has || []).map(x => [x.n, x.s]); } catch (e) { if (D === me) page(f.n, `<div class="fin"><span style="width:90px">${App.sun('hmm')}</span><h2>${esc(e.message)}</h2></div>`); return; }
  if (D !== me) return; const n = l.length, kind = x => Phone?.kind(x.split('/').pop()) || (App.isPhone ? 'misc' : 'doc');
  page(f.n, `<div class="pp2 zl"><p class="sm">${n ? `${pl(n, 'file')} inside, ${size(l.reduce((s, x) => s + Math.max(0, x[1]), 0))} when extracted` : App.isPhone ? 'This zip is empty.' : 'This sample zip has no contents.'}</p>${l.slice(0, 600).map(([p, s]) => { const i = p.lastIndexOf('/'); return `<div class="item"><span class="th">${I[kind(p)] || I.misc}</span><span><b>${esc(p.slice(i + 1))}</b><small>${[i > 0 ? esc(p.slice(0, i)) : '', s >= 0 ? size(s) : ''].filter(Boolean).join(', ')}</small></span></div>`; }).join('')}${n > 600 ? `<p class="sm">And ${(n - 600).toLocaleString('en-IN')} more.</p>` : ''}</div>`, n && !f.bin ? `<div class="stick"><button class="btn go" data-a="rextract">${I.zip}Extract here</button></div>` : '');
};
const closeRead = () => { D?.io?.disconnect(); D = null; read.className = ''; read.innerHTML = ''; };
Object.assign(A, { rclose: closeRead, rmenu() { const f = D.f; if (f.bin) return toast('Restore this file first'); menu(f); }, rother() { A.launch(D.f, true); }, rextract() { const f = D.f; closeRead(); A.unzip(f.id); } });
const menu = f => App.menu([f.id]);
// Anything open on top of the lists: the PDF or zip page, or the audio player
App.leaf = () => { if (D) { closeRead(); return true; } return App.sound.close(); };
App.busyLeaf = () => !!D || App.sound.showing; App.leafFile = () => D?.f; App.leafDone = () => { if (D && !F(D.f.id)) closeRead(); };
}
