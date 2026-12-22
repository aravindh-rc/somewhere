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
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; App.BLANK = BLANK; // without this, Android draws its own big play button until a video has its first frame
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
function fit() { const e = V.slides.get(V.R.ids[V.R.i])?.querySelector('video.ok,.hq,.lo'), w = e?.naturalWidth || e?.videoWidth || V.W, h = e?.naturalHeight || e?.videoHeight || V.H, k = Math.min(V.W / w, V.H / h); return [w * k, h * k]; }
const edges = s => { const [w, h] = fit(); return [Math.max(0, (w * s - V.W) / 2), Math.max(0, (h * s - V.H) / 2)]; };
const quiet = on => { V.w.classList.toggle('quiet', on); V.w.querySelector('.mid').inert = on || V.full; };
function full(on) { if (!V || V.full === on) return; V.full = on; V.w.classList.toggle('full', on); for (const q of ['.vt', '#vb', '.mid']) { const e = V.w.querySelector(q); if (e) e.inert = on || q === '.mid' && V.w.classList.contains('quiet'); } if (Phone && V.edge) globalThis.Capacitor.Plugins.SystemBars?.[on ? 'hide' : 'show']?.({}).catch(() => {}); clearTimeout(V.hide); }
const hideSoon = () => { clearTimeout(V.hide); V.hide = setTimeout(() => { if (V?.vid && !V.vid.paused && !V.seek && !$('#veil').classList.contains('on')) full(true); }, 2600); };

function slide(id) {
  const f = F(id), e = document.createElement('div'); e.className = 'sl'; const lo = small(f); e.innerHTML = `<div class="pz">${isVid(f) && !Phone && f.play ? '' : `<img class="lo" alt="" src="${esc(lo)}">`}</div>`;
  e.querySelector('.lo')?.addEventListener('error', x => { x.stopPropagation(); x.target.remove(); if (!isVid(f) && e.dataset.bad) broken(e, f); }, true); return e;
}
// The full picture, or a video's first frame, shown only once it is ready so nothing flickers
function sharp(e, f) {
  if (!e || !f || isVid(f) && !Phone || e.dataset.hi) return Promise.resolve(); e.dataset.hi = 1; const im = new Image(); im.className = 'hq'; im.alt = f.n; im.decoding = 'async'; im.src = src(f);
  return im.decode().then(() => { const p = e.firstElementChild, lo = p.querySelector('.lo'); lo ? lo.after(im) : p.prepend(im); if (!isVid(f)) requestAnimationFrame(() => requestAnimationFrame(() => lo?.remove())); }, () => { if (isVid(f)) return; e.dataset.bad = 1; if (!e.querySelector('.lo')) broken(e, f); });
}
const broken = (e, f) => { if (!e.querySelector('.nope')) e.insertAdjacentHTML('beforeend', `<div class="nope">${I[f.t] || I.misc}<p>This one can’t be shown here.</p><button class="btn" data-a="vother">Open with another app</button></div>`); };
// Only the photo on screen and its two neighbours exist, however many there are
function place(quick) {
  const { R, slides, track } = V, want = [-1, 0, 1].map(k => R.ids[R.i + k]); for (const [id, e] of slides) if (!want.includes(id)) { e.remove(); slides.delete(id); }
  want.forEach((id, k) => { if (id == null) return; let e = slides.get(id); if (!e) { slides.set(id, e = slide(id)); track.append(e); } e.style.left = `calc(${k - 1} * (100% + ${GAP}px))`; if (k !== 1) e.firstElementChild.style.transform = ''; e.toggleAttribute('data-now', k === 1); e.setAttribute('aria-hidden', k !== 1); });
  const me = V, i = R.i; if (quick) return void sharp(slides.get(want[1]), F(want[1])); sharp(slides.get(want[1]), F(want[1])).then(() => { if (V === me && R.i === i) [2, 0].forEach(k => want[k] != null && sharp(slides.get(want[k]), F(want[k]))); });
}
const put = (q, h) => { const e = $(q); if (e.dataset.h !== h) { e.dataset.h = h; e.innerHTML = h; } }; // buttons that stay the same are left alone
function labels() {
  const { R } = V, f = cur(), when = `${dayName(f.d)}, ${time(f.d)}`, b = (a, i, t, c = '') => `<button class="vi ${c}" data-a="${a}" aria-label="${t}">${I[i]}</button>`, out = R.dup && App.U.pick?.has(f.id);
  put('#vt', `${b('closer', 'x', 'Close')}<div><b>${R.dup ? esc(f.n) : when}</b><small id="vn">${R.ids.length > 1 ? `${(R.i + 1).toLocaleString('en-IN')} of ${R.ids.length.toLocaleString('en-IN')}` : esc(f.n)}</small>${f.m.length ? `<span>${dots(f)}</span>` : ''}</div>${f.bin ? b('vinfo', 'info', 'File info') : b('rmore', 'more', 'More')}`);
  put('#vb', `${R.dup ? `<div class="facts"><b>${esc(f.p || 'Phone storage')}</b><small>${size(f.s)}, ${date(f.d)}, ${time(f.d)}<span id="px"></span></small></div>` : ''}${isVid(f) ? `<div class="seekv"><small id="vat">0:00</small>${range('vseek', 'Position in the video')}<small id="vlen"></small>${Phone ? b('vturn', 'full', 'Full screen') : ''}</div>` : ''}<div class="vacts">${f.vault ? b('vshare', 'share', 'Share') + b('vout1', 'unlock', 'Move out') + b('vinfo', 'info', 'File info') + b('vdel', 'bin', 'Delete permanently') : f.bin ? `<button class="btn go" data-a="vrestore">${I.undo}Restore</button><button class="btn bad" data-a="vforever">Delete permanently</button>` : R.dup ? `${b('vshare', 'share', 'Share')}<button class="btn ${out ? 'bad' : 'go'}" data-a="swap" data-v="${f.id}" aria-pressed="${!out}">${out ? I.bin : I.check}${out ? 'Going to the bin' : 'Keeping this one'}</button>${b('vinfo', 'info', 'File info')}` : b('vshare', 'share', 'Share') + b('rmark', 'marks', 'Mark') + (isVid(f) ? b('vinfo', 'info', 'File info') : b('vedit', 'edit', 'Edit')) + b('vdel', 'bin', 'Delete')}</div>`);
  V.w.style.setProperty('--vbh', $('#vb').offsetHeight + 'px'); V.w.querySelector('.mid').hidden = $('#vmute').hidden = !isVid(f); if (isVid(f)) wire();
}
/* videos: each one starts by itself as soon as you land on it. Silent at first; once you turn the sound on, it stays on until you close or mute */
function video() {
  const f = cur(), e = V.slides.get(f.id); if (V.vid) rest(); if (!isVid(f) || e.dataset.bad) return; e.querySelectorAll('video').forEach(gone); const v = document.createElement('video'); v.playsInline = true; v.muted = v.defaultMuted = !V.loud; if (V.loud) App.sound.hush(); v.poster = BLANK; v.preload = 'auto'; v.src = videoSrc(f); V.vid = v; v.dataset.id = f.id;
  const show = () => { if (v.classList.contains('ok')) return; v.classList.add('ok'); setTimeout(() => { if (V?.vid !== v) return; e.querySelectorAll('.frz').forEach(x => x.remove()); e.firstElementChild.classList.add('live'); }, 250); };
  v.addEventListener('loadedmetadata', () => { const t = spots.get(f.id); if (t && t < v.duration - 3) v.currentTime = t; state(); }); v.requestVideoFrameCallback?.(show); v.addEventListener('timeupdate', () => v.currentTime > 0 && v.readyState > 1 && show()); v.addEventListener('seeked', show);
  for (const n of ['play', 'pause', 'waiting', 'playing', 'timeupdate', 'ended', 'seeked', 'durationchange', 'volumechange']) v.addEventListener(n, state); v.addEventListener('ended', () => { if (V?.vid !== v) return; spots.delete(f.id); quiet(false); full(false); if (v.duration) v.currentTime = 0; });
  v.addEventListener('error', () => { if (V?.vid !== v) return; V.vid = null; e.firstElementChild.classList.remove('live'); gone(v); e.dataset.bad = 1; broken(e, f); V.w.querySelector('.mid').hidden = $('#vmute').hidden = true; full(false); }); e.firstElementChild.append(v); quiet(true); wire(); play(v);
}
const play = v => v.play().then(() => { if (V?.vid === v) hideSoon(); }, () => { if (V?.vid !== v) return; if (!v.muted && V.loud) { v.muted = true; return play(v); } quiet(false); state(); });
// Leaving a video: it stops on its last frame and stays visible while it slides away. Its player is freed after that.
function rest() { const v = V?.vid; if (!v) return; if (v.currentTime > 3 && !v.ended) spots.set(+v.dataset.id, v.currentTime); V.vid = null; v.pause(); (V.olds ||= []).push(v); screen({ awake: false }); }
const gone = v => { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); };
const frame = v => { if (!v.videoWidth || v.readyState < 2) return null; const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas'); c.width = v.videoWidth * k; c.height = v.videoHeight * k; try { c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); } catch { return null; } c.className = 'hq frz'; return c; };
function tidy() { for (const v of V?.olds?.splice(0) || []) { const p = v.parentNode, c = p?.isConnected && v.classList.contains('ok') && frame(v); if (c) { p.querySelectorAll('.frz').forEach(x => x.remove()); p.append(c); } p?.classList.remove('live'); gone(v); } }
function dropVideo() { rest(); for (const v of V?.olds?.splice(0) || []) gone(v); }
function state() {
  const v = V?.vid, m = $('#vmute'); if (!v) { if ($('#vat')) { $('#vat').textContent = '0:00'; $('#vlen').textContent = ''; fillRange($('#vseek'), 0); } return; } const b = V.w.querySelector('[data-a=vtoggle]'), on = !v.paused && !v.ended; if (b.dataset.on !== String(on)) { b.dataset.on = on; b.innerHTML = on ? I.pause : I.play; b.setAttribute('aria-label', on ? 'Pause' : 'Play'); screen({ awake: on }); } V.w.classList.toggle('wait', on && v.readyState < 3);
  if (m.dataset.on !== String(v.muted)) { m.dataset.on = v.muted; m.innerHTML = v.muted ? I.mute : I.loud; m.setAttribute('aria-label', v.muted ? 'Turn sound on' : 'Turn sound off'); }
  if ($('#vat') && !V.seek) { $('#vat').textContent = clock(v.currentTime); $('#vlen').textContent = isFinite(v.duration) ? clock(v.duration) : ''; fillRange($('#vseek'), v.currentTime / v.duration); }
}
function wire() { const s = $('#vseek'); if (!s || s.dataset.on) return state(); s.dataset.on = 1; s.addEventListener('input', () => { const v = V.vid; if (!v) return; V.seek = 1; const t = s.value / 1000 * (v.duration || 0); s.style.setProperty('--k', s.value / 1000); $('#vat').textContent = clock(t); if (!v.seeking) v.currentTime = t; }); s.addEventListener('change', () => { const v = V.vid; V.seek = 0; if (!v) return; v.currentTime = s.value / 1000 * (v.duration || 0); hideSoon(); }); state(); }
function skip(by, side) { const v = V.vid; if (!v?.duration) return; v.currentTime = clamp(v.currentTime + by, 0, v.duration - .1); const h = V.w.querySelector('.jump'); h.textContent = by < 0 ? '10 s back' : '10 s on'; h.className = 'jump ' + (side || (by < 0 ? 'l' : 'r')); void h.offsetWidth; h.classList.add('on'); hideSoon(); }
const screen = o => Phone?.P.screen(o).catch(() => {});

/* fingers */
function gestures(r) {
  const pts = new Map(); let g = null, last = 0, lx = 0, one = 0, trail = [];
  const mid = () => { const [a, b] = [...pts.values()]; return [(a.x + b.x) / 2 - V.L - V.W / 2, (a.y + b.y) / 2 - V.T - V.H / 2, Math.hypot(a.x - b.x, a.y - b.y) || 1]; };
  const begin = (mode, at = performance.now()) => { const p = [...pts.values()][0], [mx] = edges(V.s); g = { mode, x: p.x, y: p.y, x0: V.x, y0: V.y, dx0: V.dx, t: at, lft: V.x >= mx - 1, rgt: V.x <= 1 - mx }; trail = []; };
  const pinch = () => { const [x, y, d] = mid(); g = { mode: 'pinch', d, s0: V.s, qx: (x - V.x) / V.s, qy: (y - V.y) / V.s }; V.dx = V.dy = 0; V.w.classList.add('mv'); clearTimeout(one); last = 0; };
  r.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button') || pts.size > 1) return; halt(); try { r.setPointerCapture(e.pointerId); } catch {} pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); pts.size === 2 ? pinch() : begin('', e.timeStamp); });
  r.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p || !V || !g) return; p.x = e.clientX; p.y = e.clientY;
    if (g.mode === 'pinch') { const [x, y, d] = mid(); let s = g.s0 * d / g.d; s = s < 1 ? 1 - (1 - s) * .5 : s > MAX ? MAX + (s - MAX) * .25 : s; V.s = s; V.x = x - g.qx * s; V.y = y - g.qy * s; g.mx = x; g.my = y; return later(); }
    const dx = p.x - g.x, dy = p.y - g.y; trail.push([e.timeStamp, p.x, p.y]); if (trail.length > 8) trail.shift();
    if (!g.mode) { if (Math.hypot(dx, dy) < 7) return; const side = Math.abs(dx) > Math.abs(dy); g.mode = V.s > 1.01 && !(side && (dx > 0 ? g.lft : g.rgt) && (dx > 0 ? V.R.i : V.R.i < V.R.ids.length - 1)) ? 'pan' : side ? 'page' : 'pull'; g.x = p.x; g.y = p.y; V.w.classList.add('mv'); return; }
    if (g.mode === 'pan') { const [mx, my] = edges(V.s), soft = (v, m) => v > m ? m + (v - m) * .3 : v < -m ? -m + (v + m) * .3 : v; V.x = soft(g.x0 + dx, mx); V.y = soft(g.y0 + dy, my); }
    else if (g.mode === 'page') { const d = g.dx0 + dx; V.dx = d > 0 && !V.R.i || d < 0 && V.R.i === V.R.ids.length - 1 ? d * .3 : d; }
    else V.dy = dy > 0 ? dy : dy * .25; later();
  });
  const speed = at => { const a = trail[0], b = trail[trail.length - 1], t = b && b[0] - a[0]; return t > 0 && at - b[0] < 90 ? [(b[1] - a[1]) / Math.max(t, 12), (b[2] - a[2]) / Math.max(t, 12)] : [0, 0]; };
  const settle = (vx = 0, vy = 0) => { if (V.s <= 1.02) return glide({ s: 1, x: 0, y: 0, dx: 0, dy: 0 }); let s = V.s, x = V.x, y = V.y; if (s > MAX) { const k = MAX / s; x = (g?.mx || 0) - ((g?.mx || 0) - x) * k; y = (g?.my || 0) - ((g?.my || 0) - y) * k; s = MAX; } const [mx, my] = edges(s); glide({ s, x: clamp(x + vx * 190, -mx, mx), y: clamp(y + vy * 190, -my, my), dx: 0, dy: 0 }, vx || vy ? 480 : 240); };
  const up = e => {
    const p = pts.get(e.pointerId); if (!p) return; pts.delete(e.pointerId); if (!V || !g) return; const m = g.mode; if (m === 'pinch') { if (pts.size) { V.s > 1.02 ? begin('pan') : (begin('done')); return; } return settle(); } if (m === 'done') return settle();
    V.w.classList.remove('mv'); const [vx, vy] = speed(e.timeStamp), dx = p.x - g.x, dy = p.y - g.y; if (e.type === 'pointercancel') return settle();
    if (m === 'pan') return settle(vx, vy); if (m === 'page') { const go = Math.abs(dx) > V.W * .24 && vx * dx >= 0 || Math.abs(vx) > .35 && vx * dx > 0 ? dx < 0 ? 1 : -1 : 0; /* judged by the finger, not by where the row is, so fast swipes all count */ return turn(go, 300 - Math.min(120, Math.abs(vx) * 60)); }
    if (m === 'pull') { if (dy > 110 || vy > .7 && dy > 30) return glide({ dy: V.H }, 200, () => App.closeR()); if (dy < -70) { glide({ dy: 0 }); return A.vinfo(); } return settle(); }
    if (e.timeStamp - g.t > 450) return; /* timed by the finger, so a busy moment never swallows a tap */ const x = p.x - V.L - V.W / 2, y = p.y - V.T - V.H / 2, t = e.timeStamp;
    if (t - last < 300 && Math.abs(p.x - lx) < 60) { clearTimeout(one); last = 0; if (V.vid && V.s === 1 && Math.abs(x) > V.W * .16) return skip(x < 0 ? -10 : 10); if (V.s > 1.02) return glide({ s: 1, x: 0, y: 0 }, 280); const [w, h] = fit(), s = clamp(Math.max(V.W / w, V.H / h), 2.4, MAX), mx = Math.max(0, (w * s - V.W) / 2), my = Math.max(0, (h * s - V.H) / 2); return glide({ s, x: clamp(x - x * s, -mx, mx), y: clamp(y - y * s, -my, my) }, 280); }
    last = t; lx = p.x; one = setTimeout(() => { if (!V) return; if (V.vid && V.w.classList.contains('quiet')) { quiet(false); full(false); } else full(!V.full); if (!V.full && V.vid && !V.vid.paused) hideSoon(); }, 270);
  };
  r.addEventListener('pointerup', up); r.addEventListener('pointercancel', up);
  r.addEventListener('wheel', e => { e.preventDefault(); halt(); const x = e.clientX - V.L - V.W / 2, y = e.clientY - V.T - V.H / 2, s = clamp(V.s * Math.exp(-e.deltaY * .002), 1, MAX), k = s / V.s; V.x = x - (x - V.x) * k; V.y = y - (y - V.y) * k; V.s = s; const [mx, my] = edges(s); V.x = clamp(V.x, -mx, mx); V.y = clamp(V.y, -my, my); later(); }, { passive: false });
}
function measure() { const b = V.reel.getBoundingClientRect(); V.W = b.width; V.H = b.height; V.L = b.left; V.T = b.top; }
// Moves to the photo before or after. The row is re-centred at once, so a new swipe can start at any moment.
function turn(by, ms) { const R = V.R; if (!R.ids[R.i + by] || !by) return glide({ dx: 0 }, 240); rest(); V.slides.get(R.ids[R.i]).firstElementChild.style.transform = ''; R.i += by; V.dx += by * (V.W + GAP); V.s = 1; V.x = V.y = 0; place(1); paint(); labels(); if (isVid(cur())) video(); glide({ dx: 0 }, ms || 280, () => { tidy(); place(); }); }

// The picture on screen and the exact place it takes up
function held(only) { const e = V.slides.get(V.R.ids[V.R.i]), p = e?.firstElementChild; if (!p) return null; const v = p.querySelector('video.ok'), n = only ? 1 : v && frame(v) || p.querySelector('.frz') || p.querySelector('.hq') || p.querySelector('.lo'); if (!n) return null; const [w, h] = fit(), r = Motion.box(p.getBoundingClientRect()), k = r.w / V.W; return { n, r: { x: r.x + (r.w - w * k) / 2, y: r.y + (r.h - h * k) / 2, w: w * k, h: h * k } }; }
const onScreen = (im, m = $('#main').getBoundingClientRect()) => { const r = im?.isConnected && im.getBoundingClientRect(); return r && r.width > 8 && r.bottom > m.top + 8 && r.top < m.bottom - 8 ? r : null; };
// Opening: the thumbnail you tapped grows into the photo
function arrive() {
  const f = cur(), im = Motion.off ? null : [`[data-long="${f.id}"]`, `[data-a=recent][data-v="${f.id}"]`, `[data-a=dupopen][data-v="${f.id}"]`].map(q => $(`#main ${q} img`)).find(x => onScreen(x)), r = onScreen(im); if (!r || !im.naturalWidth) return; const me = V, home = im.parentNode, k = Math.min(V.W / im.naturalWidth, V.H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k, a = Motion.box(V.reel.getBoundingClientRect());
  V.w.classList.add('coming'); Motion.fly(im, Motion.box(r), { x: a.x + (V.W - w) / 2, y: a.y + (V.H - h) / 2, w, h }, 14, 0, 270).then(d => { me.w.classList.remove('coming'); requestAnimationFrame(() => { if (home.isConnected && !home.querySelector('img')) home.prepend(im); d?.remove(); }); });
}
// Closing: it shrinks back to where it lives in the list
function leaveTo(g, back, pic, at) {
  Motion.run(back, [{ opacity: getComputedStyle(back).opacity }, { opacity: 0 }], 240, { fill: 'forwards' }).then(() => g.remove()); g.classList.add('going'); if (!pic) return; const r = onScreen(at); if (r) { at.style.visibility = 'hidden'; const n = pic.n; n.removeAttribute('style'); Motion.fly(n, pic.r, Motion.box(r), 0, 14, 260, 7).then(d => { at.style.visibility = ''; d?.remove(); }); setTimeout(() => { at.style.visibility = ''; }, 500); }
  else Motion.fly(pic.n, pic.r, { x: pic.r.x + pic.r.w * .08, y: pic.r.y + pic.r.h * .08 + 30, w: pic.r.w * .84, h: pic.r.h * .84 }, 0, 20, 200, 7).then(d => d?.remove()), Motion.run(document.querySelector('.fly:last-child'), [{ opacity: 1 }, { opacity: 0 }], 190);
}

App.viewer = {
  draw(R) {
    if (!V) {
      const o = $('#over'); o.innerHTML = `<div class="vw" role="dialog" aria-label="Viewer"><div class="back"></div><div class="reel" id="reel" tabindex="0" aria-label="Swipe sideways for more, pinch to zoom"><div class="track"></div></div><span class="jump"></span><button class="vi" id="vmute" data-a="vmute" hidden></button><div class="mid" hidden><button class="vi" data-a="vback" aria-label="10 seconds back">${I.b10}</button><button class="vi big" data-a="vtoggle" aria-label="Play">${I.play}</button><button class="vi" data-a="vfwd" aria-label="10 seconds forward">${I.f10}</button></div><div class="vt" id="vt"></div><div class="vb" id="vb"></div></div>`;
      const w = o.firstElementChild; V = { R, w, back: w.children[0], reel: w.children[1], track: w.querySelector('.track'), slides: new Map(), s: 1, x: 0, y: 0, dx: 0, dy: 0, full: false }; const pad = parseFloat(getComputedStyle($('#vt')).paddingTop), foot = parseFloat(getComputedStyle($('#vb')).paddingBottom); V.edge = pad > 20; w.style.setProperty('--vt', pad + 'px'); w.style.setProperty('--vb', foot + 'px'); // kept, so hiding the status bar moves nothing
      measure(); gestures(V.reel); place(); labels(); App.bars(true); if (isVid(cur())) video(); arrive(); return;
    }
    V.R = R; const f = cur(); if (V.vid && +V.vid.dataset.id !== f.id) dropVideo(); place(); labels(); paint(); if (isVid(f) && !V.vid) video();
  },
  // The deleted photo shrinks away and the next one slides in
  drop() {
    const { R } = V, id = R.ids[R.i], e = V.slides.get(id), was = R.i; dropVideo(); halt(); V.slides.delete(id); R.ids.splice(R.i, 1); if (!R.ids.length) return App.closeR(); R.i = Math.min(R.i, R.ids.length - 1); V.s = 1; V.x = V.y = V.dy = 0; if (e) { e.classList.add('bye'); e.removeAttribute('data-now'); setTimeout(() => e.remove(), calm.matches ? 0 : 240); }
    V.dx = (R.i === was ? 1 : -1) * (V.W + GAP) * .6; place(); paint(); labels(); if (isVid(cur())) video(); glide({ dx: 0 }, 300, tidy);
  },
  // Closes. Gives back a step that lets the photo shrink into its place in the list, once that list is drawn.
  shut() { if (!V) return; if (!$('#over .vw')) { V = null; return; } const pic = !App.view() && !Motion.off && held(); dropVideo(); if (V.full) full(false); clearTimeout(V.hide); if (App.view()) { V.w.classList.remove('full'); return; } halt(); if (V.land) screen({ land: false }); const { w, back } = V; w.style.animation = 'none'; V = null; App.bars(); if (Motion.off) return () => {}; const g = document.createElement('div'); g.className = 'ghost full2'; g.inert = true; g.append(w); $('#app').append(g); w.querySelectorAll('[id]').forEach(x => x.removeAttribute('id')); return at => leaveTo(g, back, pic, at); }, rect: () => V && held(1),
  step(by) { if (V) turn(by); }, get open() { return !!V; }, get zoom() { return V && { s: V.s, x: V.x, y: V.y, dx: V.dx, full: V.full }; }
};
Object.assign(A, {
  vtoggle() { const v = V.vid; if (!v) return video(); if (v.paused) { if (!v.muted) App.sound.hush(); play(v); } else v.pause(); }, vmute() { const v = V.vid; if (!v) return; v.muted = !v.muted; V.loud = !v.muted; /* stays this way for the videos you swipe to */ if (!v.muted) App.sound.hush(); buzz(8); state(); if (!v.paused) hideSoon(); }, vback() { skip(-10); }, vfwd() { skip(10); },
  vturn() { V.land = !V.land; screen({ land: V.land }); if (V.land) hideSoon(); }, vother() { A.launch(cur(), true); }
});
addEventListener('resize', () => { if (V) { halt(); measure(); V.s = 1; V.x = V.y = V.dx = V.dy = 0; paint(); } });
document.addEventListener('visibilitychange', () => { const v = V?.vid; if (!v) return; if (document.hidden) { V.was = !v.paused; v.pause(); } else if (V.was) { V.was = 0; if (!v.muted) App.sound.hush(); play(v); } });

/* ---------- PDFs ---------- */
let D = null; const read = $('#read');
const page = (t, inner, foot = '') => { const was = read.className === 'on', h = `<div class="rd"><div class="et"><button class="ic" data-a="rclose" aria-label="Close">${I.x}</button><p>${esc(t)}</p><button class="ic" data-a="rmenu" aria-label="More">${I.more}</button></div>${inner}${foot}</div>`; read.className = 'on'; if (was) Motion.scene(read, h, 0, 1); else { read.innerHTML = h; Motion.rise(read); } };
App.pdf = async (f, at = 0) => {
  const me = D = { f, z: 1 }; page(f.n, `<div class="fin"><span style="width:90px">${App.sun('ok')}</span></div>`); await Phone.settled(); let i; try { i = await Phone.P.pdf({ path: Phone.where(f) }); } catch (e) { if (D === me) page(f.n, `<div class="fin"><span style="width:90px">${App.sun('hmm')}</span><h2>${esc(e.message)}</h2><button class="btn go" data-a="rother">Open with another app</button></div>`); return; }
  if (D !== me) return; me.n = i.pages; page(f.n, `<div class="pp2" id="pp" tabindex="0" aria-label="Pages"><div class="ps">${Array.from({ length: i.pages }, (_, k) => `<div class="pg" data-n="${k}" style="aspect-ratio:${i.w}/${i.h}"></div>`).join('')}</div></div><span class="pn" id="pn">1 of ${i.pages}</span>`);
  const p = $('#pp'), inner = p.firstElementChild, all = [...inner.children]; const res = () => Math.min(2400, Math.ceil(p.clientWidth * me.z * Math.min(3, devicePixelRatio) / 400) * 400);
  const load = e => { const w = res(); if (+e.dataset.w >= w) return; e.dataset.w = w; const im = new Image(); im.alt = `Page ${+e.dataset.n + 1}`; im.src = Phone.page(f, e.dataset.n, w); im.decode().then(() => { if (!e.dataset.w) return; e.style.aspectRatio = `${im.naturalWidth}/${im.naturalHeight}`; e.replaceChildren(im); }, () => {}); };
  const near = new Set(), io = new IntersectionObserver(l => l.forEach(x => { const e = x.target; if (x.isIntersecting) { near.add(e); load(e); } else { near.delete(e); delete e.dataset.w; e.replaceChildren(); } }), { root: p, rootMargin: '120% 60%' }); all.forEach(e => io.observe(e)); me.io = io;
  let st = 0; const count = () => { const y = p.getBoundingClientRect().top + p.clientHeight * .4; let a = 0, b = all.length - 1; while (a < b) { const m = (a + b) >> 1; all[m].getBoundingClientRect().bottom < y ? a = m + 1 : b = m; } const c = $('#pn'); if (c) { c.textContent = `${a + 1} of ${all.length}`; c.classList.add('on'); clearTimeout(st); st = setTimeout(() => c.classList.remove('on'), 1400); } }; p.addEventListener('scroll', count, { passive: true }); if (at > 0 && all[at]) p.scrollTop = all[at].offsetTop - inner.offsetTop; count();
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
  if (D !== me) return; const n = l.length;
  page(f.n, `<div class="pp2 zl"><p class="sm">${n ? `${pl(n, 'file')} inside, ${size(l.reduce((s, x) => s + Math.max(0, x[1]), 0))} when extracted` : App.isPhone ? 'This zip is empty.' : 'This sample zip has no contents.'}</p>${l.slice(0, 600).map(([p, s]) => { const i = p.lastIndexOf('/'); return `<div class="item"><span class="th">${App.ficon(p.slice(i + 1))}</span><span><b>${esc(p.slice(i + 1))}</b><small>${[i > 0 ? esc(p.slice(0, i)) : '', s >= 0 ? size(s) : ''].filter(Boolean).join(', ')}</small></span></div>`; }).join('')}${n > 600 ? `<p class="sm">And ${(n - 600).toLocaleString('en-IN')} more.</p>` : ''}</div>`, n && !f.bin && !f.vault ? `<div class="stick"><button class="btn go" data-a="rextract">${I.zip}Extract here</button></div>` : '');
};
/* ---------- the words in a file, to copy ---------- */
App.text = async f => {
  const back = D && D.f === f && !D.text && Phone ? f : null; D?.io?.disconnect(); const me = D = { f, text: 1, back }, say = (face, t, more = '') => page(f.n, `<div class="fin"><span style="width:90px">${App.sun(face)}</span><h2>${t}</h2>${more}</div>`); say('ok', 'Reading');
  let t; try { t = await App.Words.read(f); } catch (e) { if (D === me) say('hmm', esc(e.message)); return; } if (D !== me) return; if (!t) return say('hmm', 'I found no words in it', '<p class="sm">I read printed English best. Handwriting and Tamil don’t work yet.</p>');
  me.t = t.replaceAll('\f', '\n\n'); const l = t.split('\f'); page(f.n, `<div class="pp2 tx" tabindex="0">${l.map((x, i) => (l.length > 1 ? `<h2>${i + 1}</h2>` : '') + `<p>${esc(x)}</p>`).join('')}</div>`, `<div class="stick"><button class="btn go" data-a="tcopy">${I.copy}Copy all</button></div>`);
};
const closeRead = () => { D?.io?.disconnect(); D = null; Motion.bye(read); read.className = ''; read.innerHTML = ''; };
Object.assign(A, { rclose() { const b = D?.back; b ? App.pdf(b) : closeRead(); }, async tcopy() { try { Phone ? await Phone.P.clip({ text: D.t }) : await navigator.clipboard.writeText(D.t); toast('Text copied'); } catch { toast('Copying is blocked here'); } }, rmenu() { const f = D.f; if (f.bin) return toast('Restore this file first'); menu(f); }, rother() { A.launch(D.f, true); }, rextract() { const f = D.f; closeRead(); A.unzip(f.id); } });
const menu = f => App.menu([f.id]);
// Anything open on top of the lists: the PDF or zip page, or the audio player
App.leaf = () => { if (D) { A.rclose(); return true; } return App.sound.close(); };
App.busyLeaf = () => !!D || App.sound.showing; App.leafFile = () => D?.f; App.leafDone = () => { if (D && !F(D.f.id)) closeRead(); };
}
