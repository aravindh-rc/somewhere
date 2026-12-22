// Scanner screens: camera, page editor, corner editor, save. The picture work is in scan-engine.js.
{
const { $, I, A, sheet, shut, toast, esc, pl, size, sun, actB, opt, tog, buzz, src, live, isPic, nid, free, date, render, now } = App, box = $('#scan'), wait = ms => new Promise(r => setTimeout(r, ms));
App.dl = null; (async () => { try { App.dl = await window.claude?.use?.('downloads') || null; } catch {} })();
let Z = null; // the open scan: { pages, i, view, auto, stream, demo, photo, redo }
const LOOKS = { clean: 'Clear', orig: 'Original', grey: 'Grey', ink: 'Ink' }, PLOOKS = { orig: 'Original', vivid: 'Vivid', warm: 'Warm', mono: 'Mono' };
const scene = (h, dir = 0) => Motion.scene(box, h, dir, 1); // one scanner screen to the next
const pts = q => q.map(p => p.map(v => (v * 1000).toFixed(1)).join()).join(' ');
const fresh = (blob, q) => ({ src: blob, q, rot: 0, look: 'clean', b: 0, url: '', out: null });

/* ---------- working on a page ---------- */
let flat = { p: null, key: '', c: null }, line = Promise.resolve();
async function work(p) {
  const key = JSON.stringify([p.q, p.rot]); if (flat.p !== p || flat.key !== key || flat.src !== p.src) flat = { p, key, src: p.src, c: Scan.turn(Scan.warp(await Scan.open(p.src), p.q), p.rot) };
  const o = Scan.look(flat.c, p.look, p.b), b = await Scan.jpg(o, .92); const o2 = p.url; if (o2 && o2 !== p.first) setTimeout(() => URL.revokeObjectURL(o2), 1500); p.out = b; p.w = o.width; p.h = o.height; p.url = URL.createObjectURL(b);
}
const queue = p => { p.busy = (p.busy || 0) + 1; return line = line.then(() => p.busy > 1 ? 0 : work(p)).catch(() => toast('That picture could not be read')).then(() => { p.busy--; if (Z) paint(p); }); };
function paint(p) {
  if (Z.view === 'cam') return pile(); if (Z.view !== 'pages') return;
  if (Z.pages[Z.i] === p) face(); strip();
}

/* ---------- camera ---------- */
const RING = '<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="37"/><circle class="pr" cx="40" cy="40" r="37" pathLength="1"/></svg>';
function start(o = {}) { Z = { pages: [], i: 0, auto: true, view: 'cam', t: 0, still: 0, armed: true, ...o }; box.classList.add('on'); }
async function camera(first) {
  App.bars(true); Z.view = 'cam'; Z.q = Z.show = null; Z.still = 0; Z.armed = true;
  const h = `<div class="cam"><div class="ct"><button class="ic" data-a="sclose" aria-label="Close scanner">${I.x}</button><div class="seg"><button data-a="smode" data-v="1">Auto</button><button data-a="smode" data-v="">Manual</button></div><button class="ic" id="torch" data-a="storch" aria-label="Light" hidden>${I.bulb}</button></div>
  <div class="vw2" id="vw2"><div class="vf" id="vf"><video id="vid" poster="${App.BLANK}" playsinline muted autoplay></video><canvas id="desk" hidden></canvas><svg class="edge" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><polygon id="poly" points="" opacity="0"/></svg><div class="flash" id="flash"></div></div></div>
  <div class="hint"><span style="width:30px">${sun('ok')}</span><b id="hint" role="status">Starting the camera</b></div><p class="note2" id="note"></p>
  <div class="cb">${actB('simport', 'image', 'Import')}<button class="shot" data-a="shoot" aria-label="Capture page">${RING}</button><span id="pile"></span></div></div>`; if (first) box.innerHTML = h; else scene(h, -1);
  modes(); pile(); fitBox($('#vf'), 3, 4); const z = Z; if (z.demo) return demo();
  const ask = setTimeout(() => { if (!Phone && Z === z && !z.stream && !z.demo && z.view === 'cam') note('Allow the camera when asked, or', 'sdemo', 'try sample pages'); }, 1500);
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw 0; const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1920 } }, audio: false });
    if (Z !== z || z.demo || z.view !== 'cam') return s.getTracks().forEach(t => t.stop()); z.stream = s; const v = $('#vid'); v.srcObject = s; const lit = () => v.classList.add('ok'); v.requestVideoFrameCallback?.(lit); v.addEventListener('timeupdate', lit, { once: true }); await v.play().catch(() => {}); if (Z !== z) return; note(''); setTimeout(lit, 600);
    const size = () => v.videoWidth && fitBox($('#vf'), v.videoWidth, v.videoHeight); v.onloadedmetadata = v.onresize = size; size(); const t = s.getVideoTracks()[0]; if (t.getCapabilities?.().torch) $('#torch').hidden = false; run();
  } catch { if (Z === z && z.view === 'cam' && !z.demo) { if (Phone) { say('I can’t use the camera'); note('Allow it in Android settings, or', 'sphoto', 'use the camera app'); } else demo(1); } } finally { clearTimeout(ask); }
}
const note = (t, a, b) => { const n = $('#note'); if (n) n.innerHTML = t ? `${t}${a ? ` <button class="link" data-a="${a}">${b}</button>` : ''}` : ''; };
const modes = () => box.querySelectorAll('[data-a=smode]').forEach(b => { const on = !!b.dataset.v === Z.auto; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
const pile = () => { const e = $('#pile'), l = Z.pages, p = l[l.length - 1]; if (e) Motion.swap(e, p ? `<button class="act" data-a="spages" aria-label="${pl(l.length, 'page')}, open"><span class="pile" style="background:none">${p.url ? `<img alt="" src="${p.url}">` : ''}<em>${l.length}</em></span>Next</button>` : ''); };
function fitBox(e, w, h) { if (!e) return; e.dataset.w = w; e.dataset.h = h; const r = e.parentNode, k = Math.min((r.clientWidth - 28) / w, r.clientHeight / h); e.style.width = w * k + 'px'; e.style.height = h * k + 'px'; }
// No camera here: a sample desk with a shaky hand, seen by the same page finder
async function demo(blocked) {
  Z.demo ||= { n: 0, t0: 0 }; note(blocked ? 'No camera in this view, so here is a sample desk.' : 'Sample desk.', 'sphoto', 'Use my camera app'); const z = Z;
  z.demo.im ||= await Promise.all([1, 2, 3].map(n => Scan.open(`sample/scan/doc${n}.jpg`))); if (Z !== z || z.view !== 'cam') return; const c = $('#desk'); c.width = 810; c.height = 1080; c.hidden = false; fitBox($('#vf'), 3, 4); z.demo.t0 = performance.now(); run();
}
function deskTo(c, t) { const d = Z.demo, s = (t - d.t0) / 1000, k = Math.max(0, 1 - s / 1.7), x = c.getContext('2d'), w = c.width, h = c.height, a = .05 * k + .0016; x.save(); x.fillStyle = '#4b3a2c'; x.fillRect(0, 0, w, h); x.translate(w / 2 + Math.sin(s * 2.3) * a * w + Math.max(0, .35 - s) * w * 2.4, h / 2 + Math.cos(s * 1.7) * a * h); x.rotate(Math.sin(s * 1.9) * a * .5); x.scale(1.1 + k * .06, 1.1 + k * .06); x.drawImage(d.im[d.n % 3], -w / 2, -h / 2, w, h); x.restore(); }
function run() { cancelAnimationFrame(Z.raf); Z.t = 0; const z = Z; const step = t => { if (Z !== z || z.view !== 'cam') return; if (z.demo) deskTo($('#desk'), t); if (t - z.t > Math.max(110, (z.cost || 0) * 1.6) && !z.busy) { const el = z.demo ? $('#desk') : $('#vid'), w = el.videoWidth || el.width, h = el.videoHeight || el.height; if (w && h) { const a = performance.now(); see(Scan.detect(el, w, h), t - (z.t || t)); z.cost = performance.now() - a; } z.t = t; }
  if (z.q) { z.show = z.show ? z.show.map((p, i) => [p[0] + (z.q[i][0] - p[0]) * .3, p[1] + (z.q[i][1] - p[1]) * .3]) : z.q; const p = $('#poly'); p.setAttribute('points', pts(z.show)); p.setAttribute('opacity', 1); } else { z.show = null; $('#poly').setAttribute('opacity', 0); } z.raf = requestAnimationFrame(step); }; z.raf = requestAnimationFrame(step); }
const say = t => { const h = $('#hint'); if (h && h.textContent !== t) h.textContent = t; }, ring = g => { const s = box.querySelector('.shot')?.style; s?.setProperty('--g', g); s?.setProperty('--o', g > 0 ? 1 : 0); };
// a hair inside the found edge, so none of the table shows
const snug = q => { if (!q) return q; const c = [0, 1].map(k => q.reduce((s, p) => s + p[k], 0) / 4); return q.map(p => p.map((v, k) => v + (c[k] - v) * .012)); };
function see(r, dt) {
  const z = Z, q = r.quad; z.miss = q ? 0 : (z.miss || 0) + 1;
  // ready for the next page only once this one has clearly gone, so a page is never captured twice
  if (z.last && !z.armed && !(z.demo && z.demo.n > 2)) { z.diff = r.sig.reduce((s, v, i) => s + Math.abs(v - z.last[i]), 0) / r.sig.length > 13 ? (z.diff || 0) + 1 : 0; if (z.miss > 4 || z.diff > 2) { z.armed = true; z.diff = 0; } } const move = q && z.q ? Math.max(...q.map((p, i) => Scan.dist(p, z.q[i]))) : 1; if (q) z.q = q; else if (z.miss > 2) z.q = null; z.still = q && move < .014 ? z.still + dt : 0;
  const ok = q && !r.cut && r.area > .16; ring(z.auto && z.armed && ok ? Math.min(1, z.still / 850) : 0);
  if (!q) return say(r.light < 42 ? 'It’s dark here. Try more light' : z.demo && z.demo.n > 2 && !z.armed ? 'That was the last sample' : 'Looking for a page'); if (r.cut) return say('Fit the whole page in view'); if (r.area < .16) return say('Move a little closer');
  if (!z.auto) return say('Page found. Tap to capture'); if (!z.armed) return say(z.demo && z.demo.n > 2 ? 'Those are all the samples. Tap Next' : 'Got it. Show the next page'); say(z.still > 120 ? 'Hold still' : 'Page found'); if (z.still > 850) shoot(r);
}
async function shoot(seen) {
  const z = Z; if (!z || z.busy || z.view !== 'cam') return; const v = $('#vid'), d = z.demo; if (d ? !d.im : !v.videoWidth) return; z.busy = 1; const c = Scan.mk(d ? 1080 : v.videoWidth, d ? 1440 : v.videoHeight); if (d) deskTo(c, performance.now()); else c.getContext('2d').drawImage(v, 0, 0);
  buzz(25); const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); const r = Scan.detect(c, c.width, c.height), p = fresh(await Scan.jpg(c, .94), snug(r.quad || z.q) || Scan.FULL); p.url = URL.createObjectURL(await Scan.jpg(Scan.fit(c, 420), .8)); if (Z !== z) return;
  z.last = r.sig; z.armed = false; z.still = 0; ring(0);
  if (z.redo != null) { z.pages[z.redo] = p; z.i = z.redo; z.redo = null; z.busy = 0; stop(); queue(p); return pages(); }
  z.pages.push(p); z.i = z.pages.length - 1; say('Got it'); await toPile(c); if (Z !== z) return; pile(); queue(p); Motion.run($('#pile .pile'), [{ transform: 'scale(1.14)' }, { transform: 'none' }], 220); if (d && ++d.n < 3) { await wait(500); d.t0 = performance.now(); z.armed = true; } z.busy = 0;
}
function toPile(c) { const f = $('#vf'), e = $('#pile'); if (!f || !e || Motion.off) return Promise.resolve(); const b = Motion.box(e.getBoundingClientRect()), x = b.x + b.w / 2, y = b.w ? b.y + 29 : b.y; return Motion.fly(Scan.fit(c, 700), Motion.box(f.getBoundingClientRect()), { x: x - 23, y: y - 29, w: 46, h: 58 }, 24, 8, 360, 8).then(d => d?.remove()); }
// The last camera picture stays while the screen changes, instead of going black
function freeze() { const v = $('#vid'); if (!Z?.stream || !v?.videoWidth) return; const c = Scan.mk(v.videoWidth, v.videoHeight), k = Math.min(1, 900 / Math.max(c.width, c.height)); c.width *= k; c.height *= k; try { c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); v.replaceWith(c); } catch {} }
function stop() { App.bars(); if (!Z) return; cancelAnimationFrame(Z.raf); if (Z.view === 'cam') freeze(); Z.stream?.getTracks().forEach(t => t.stop()); Z.stream = null; }
function end() { stop(); Z?.pages.forEach(p => p.url && p.url !== p.first && URL.revokeObjectURL(p.url)); Z = null; flat = { p: null }; Motion.bye(box); box.classList.remove('on'); box.innerHTML = ''; }
async function bring(list, go = 1) { // photos and files coming in
  const z = Z; let n = 0; stop(); z.view = 'find'; z.i = z.pages.length; scene(`<div class="fin"><span style="width:90px">${sun('ok')}</span><h2>Finding the pages</h2></div>`, 1);
  for (const x of list.slice(0, 40)) { try { const c = await Scan.open(x), r = Scan.detect(c, c.width, c.height); if (Z !== z) return; const p = fresh(await Scan.jpg(c, .94), snug(r.quad) || Scan.FULL); if (!r.quad) p.look = 'orig'; if (z.redo != null) { z.pages[z.redo] = p; z.i = z.redo; z.redo = null; } else z.pages.push(p); queue(p); n++; } catch {} }
  if (n < list.length) toast(n ? `${pl(list.length - n, 'picture')} could not be read` : 'Those pictures could not be read'); z.i = Math.min(z.i, Math.max(0, z.pages.length - 1)); z.pages.length ? pages(1) : camera();
}

/* ---------- page editor (also edits a single photo) ---------- */
const cur = () => Z.pages[Z.i];
const part = (q, h) => { const e = $(q); if (e && e.dataset.h !== h) { e.dataset.h = h; Motion.swap(e, h); } };
// The editor stays put. Only what changed is drawn again, so filters, pages and tools change smoothly.
function pages(dir = 0, how) {
  Z.view = 'pages'; const p = cur(), n = Z.pages.length, ph = Z.photo, L = ph ? PLOOKS : LOOKS;
  if (!$('#pv')) {
    scene(`<div class="ed"><div class="et"><button class="ic" data-a="${ph ? 'sclose' : 'smore'}" aria-label="${ph ? 'Close' : 'Back to camera'}">${ph ? I.x : I.back}</button><p id="pt"></p><button class="btn go" data-a="${ph ? 'sphsave' : 'ssave'}">${ph ? 'Save copy' : 'Save'}</button></div>
  <div class="pv" id="pv"></div>
  <div class="tools2">${ph ? '' : '<div class="row strip" id="strip"></div>'}<div class="row looks" id="looks"></div><div id="liteb"></div>
  <div class="acts">${actB('scrop', 'crop', 'Crop')}${actB('sturn', 'turn', 'Rotate')}${ph ? actB('sreset', 'undo', 'Reset') : actB('sredo', 'cam', 'Retake') + actB('sdel', 'bin', 'Delete', 'b') + actB('spmore', 'more', 'More')}</div></div></div>`, dir); how = 'now';
    // the page follows the finger and the next one slides in
    const v = $('#pv'); let x = null, d = 0; const im = () => v.querySelector('img:last-of-type'); v.onpointerdown = e => { x = e.clientX; d = 0; try { v.setPointerCapture(e.pointerId); } catch {} }; v.onpointermove = e => { if (x == null || Z.photo || Z.pages.length < 2) return; d = e.clientX - x; const j = Z.i + (d < 0 ? 1 : -1); if (im()) im().style.transform = `translateX(${Z.pages[j] ? d : d * .25}px)`; };
    v.onpointerup = v.onpointercancel = e => { if (x == null) return; x = null; const j = Z.i + (d < 0 ? 1 : -1), i = im(); if (e.type === 'pointerup' && Math.abs(d) > 50 && Z.pages[j]) { Z.i = j; return pages(0, d < 0 ? 1 : -1); } if (i?.style.transform) { Motion.run(i, [{ transform: i.style.transform }, { transform: 'none' }], 200); i.style.transform = ''; } };
  }
  $('#pt').textContent = ph ? 'Edit' : `Page ${Z.i + 1} of ${n}`; part('#looks', `${Object.entries(L).map(([k, t]) => `<button class="chip ${p.look === k ? 'on' : ''}" data-a="slook" data-v="${k}" aria-pressed="${p.look === k}">${t}</button>`).join('')}<button class="chip" data-a="slite" aria-expanded="${!!Z.lite}">${I.bulb}Light</button>`);
  const l = $('#lite'); if (!!l !== !!Z.lite) $('#liteb').innerHTML = Z.lite ? `<label class="lite">Darker<input type="range" id="lite" min="-60" max="60" aria-label="Brightness">Lighter</label>` : ''; if ($('#lite')) { $('#lite').value = p.b; $('#lite').oninput = e => { const q = cur(); q.b = +e.target.value; clearTimeout(Z.lt); Z.lt = setTimeout(() => queue(q), 90); }; }
  face(how); strip();
}
// The page itself. how: 1 or -1 slides to another page, 'now' shows it at once, anything else fades from the old look to the new
function face(how) {
  const v = $('#pv'), p = cur(); if (!v || !p) return; v.classList.toggle('wait', !!p.busy); const old = [...v.children]; if (!p.url) { if (!old.length) v.innerHTML = sun('ok'); return; } const was = v.querySelector('img:last-of-type'); if (was?.dataset.u === p.url) return;
  const im = new Image(), z = Z, i = Z.i; im.alt = `Page ${i + 1}`; im.dataset.u = p.url; im.src = p.url; v.dataset.want = p.url;
  const show = () => { if (Z !== z || v.dataset.want !== p.url || cur() !== p) return; const o = [...v.children], tr = was?.style.transform || 'none'; v.append(im); const W = v.clientWidth + 40;
    if (how === 1 || how === -1) { Motion.run(im, [{ transform: `translateX(${how * W}px)` }, { transform: 'none' }], 280); Promise.all(o.map(e => Motion.run(e, [{ transform: tr }, { transform: `translateX(${-how * W}px)` }], 280, { fill: 'forwards' }))).then(() => o.forEach(e => e.remove())); }
    else if (how === 'now' || !was || was.dataset.turn) o.forEach(e => e.remove()); else Motion.run(im, [{ opacity: 0 }, { opacity: 1 }], 200).then(() => o.forEach(e => e.remove())); };
  how === 'now' && !Motion.off ? (show(), im.decode().catch(() => {})) : im.decode().then(show, () => {});
}
const strip = () => { const s = $('#strip'); if (!s) return; $('#pt').textContent = `Page ${Z.i + 1} of ${Z.pages.length}`; const x = s.scrollLeft; Motion.swap(s, Z.pages.map((p, i) => `<button class="${i === Z.i ? 'on' : ''}" data-a="sgo" data-v="${i}" aria-label="Page ${i + 1}">${p.url ? `<img alt="" src="${p.url}">` : ''}</button>`).join('') + `<button data-a="smore" aria-label="Add pages">${I.plus}</button>`); s.scrollLeft = x; };
const redo = () => { $('#pv')?.classList.add('wait'); return queue(cur()); };
// Turns the picture on screen right away; the sharp version follows
function spin() { const v = $('#pv'), i = v?.querySelector('img:last-of-type'); if (!i || Motion.off) return; const n = +(i.dataset.turn || 0), fit = t => { const w = i.offsetWidth, h = i.offsetHeight; return t % 2 ? Math.min(v.clientWidth / h, v.clientHeight / w) : 1; }, T = t => `rotate(${t * 90}deg) scale(${fit(t)})`; i.dataset.turn = n + 1; Motion.run(i, [{ transform: T(n) }, { transform: T(n + 1) }], 260, { fill: 'forwards' }); }

/* ---------- corners ---------- */
async function crop() {
  const p = cur(), z = Z; z.view = 'crop'; let q = p.q.map(a => [...a]); await p.load; const c = await Scan.open(p.src); if (Z !== z || z.view !== 'crop') return;
  scene(`<div class="ed cam crop" style="grid-template-rows:auto minmax(0,1fr) auto"><div class="et"><button class="btn" data-a="scropx">Cancel</button><p>Drag the corners</p><button class="btn go" id="cok">Done</button></div><div class="vw2"><div class="vf" id="cf"><svg class="edge" viewBox="0 0 1000 1000" preserveAspectRatio="none"><polygon id="cp"/></svg></div><canvas class="loupe" id="loupe" width="224" height="224"></canvas></div><div class="two" style="padding:18px 22px 0"><button class="btn" id="cauto">Find page</button><button class="btn" id="cfull">Whole photo</button></div></div>`, 1);
  const f = $('#cf'), L = $('#loupe'); f.prepend(c); const names = ['Top left', 'Top right', 'Bottom right', 'Bottom left'];
  const hs = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const b = document.createElement('button'); b.className = 'hd' + (i > 3 ? ' m' : ''); b.setAttribute('aria-label', i < 4 ? names[i] + ' corner, arrow keys move it' : ['Top', 'Right', 'Bottom', 'Left'][i - 4] + ' side'); f.append(b); return b; });
  const fit = () => fitBox(f, c.width, c.height), show = () => { $('#cp').setAttribute('points', pts(q)); hs.forEach((h, i) => { const a = i < 4 ? q[i] : [(q[i - 4][0] + q[(i - 3) % 4][0]) / 2, (q[i - 4][1] + q[(i - 3) % 4][1]) / 2]; h.style.left = a[0] * 100 + '%'; h.style.top = a[1] * 100 + '%'; }); };
  const convex = q => q.every((a, i) => { const b = q[(i + 1) % 4], d = q[(i + 2) % 4]; return (b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0]) > .004; });
  const move = (i, dx, dy, s) => { const n = s.map(a => [...a]), k = i < 4 ? [i] : [i - 4, (i - 3) % 4]; k.forEach(j => { n[j] = [Math.max(0, Math.min(1, s[j][0] + dx)), Math.max(0, Math.min(1, s[j][1] + dy))]; }); if (convex(n)) { q = n; show(); } };
  hs.forEach((h, i) => { let o = null; h.onpointerdown = e => { o = { x: e.clientX, y: e.clientY, s: q }; try { h.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); }; h.onpointermove = e => { if (!o) return; const r = f.getBoundingClientRect(); move(i, (e.clientX - o.x) / r.width, (e.clientY - o.y) / r.height, o.s);
      if (i < 4) { const w = L.parentNode.getBoundingClientRect(), x = L.getContext('2d'), a = q[i], z = 224 / 2.4, k = c.width / r.width * 56 / 1.2; L.style.display = 'block'; const px = r.left - w.left + a[0] * r.width, py = r.top - w.top + a[1] * r.height; L.style.left = Math.max(4, Math.min(w.width - 116, px - 56)) + 'px'; L.style.top = (py > 150 ? py - 142 : py + 40) + 'px'; x.fillStyle = '#0d1815'; x.fillRect(0, 0, 224, 224); x.drawImage(c, a[0] * c.width - k / 2, a[1] * c.height - k / 2, k, k, 0, 0, 224, 224); x.strokeStyle = '#f6bd4b'; x.lineWidth = 4; x.beginPath(); [q[(i + 3) % 4], q[(i + 1) % 4]].forEach(b => { x.moveTo(112, 112); x.lineTo(112 + (b[0] - a[0]) * c.width / k * 224, 112 + (b[1] - a[1]) * c.height / k * 224); }); x.stroke(); } };
    h.onpointerup = h.onpointercancel = () => { o = null; L.style.display = 'none'; }; h.onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d) { e.preventDefault(); move(i, d[0] * .005, d[1] * .005, q); } }; });
  $('#cauto').onclick = () => { const r = Scan.detect(c, c.width, c.height); if (r.quad) { q = snug(r.quad); show(); buzz(10); } else toast('No clear page edges here. Drag the corners'); }; $('#cfull').onclick = () => { q = Scan.FULL.map(a => [...a]); show(); };
  $('#cok').onclick = () => { p.q = q; Z.view = 'pages'; p.busy = p.busy || 0; pages(-1); redo(); }; fit(); show(); Z.refit = fit;
}

/* ---------- saving ---------- */
const QN = { s: ['Small', 1240, .6], m: ['Standard', 1754, .78], b: ['Best', 2400, .9] };
function saveSheet() {
  const v = Z.sv ||= { name: `Scan ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }).replace(':', '.')}`, type: 'pdf', size: 'fit', q: 'm', dir: 'Documents/Scans' }, n = Z.pages.length, est = Z.pages.reduce((s, p) => s + (p.out?.size || 4e5) * { s: .16, m: .42, b: .9 }[v.q], 0);
  const seg = (k, o) => `<div class="seg ${o.length === 2 ? 't2' : ''}">${o.map(([a, t]) => `<button class="${v[k] === a ? 'on' : ''}" data-a="sv" data-v="${k}:${a}" aria-pressed="${v[k] === a}">${t}</button>`).join('')}</div>`;
  sheet(`<h2>Save ${pl(n, 'page')}</h2><input class="txt" id="svn" type="text" maxlength="80" autocomplete="off" aria-label="File name" value="${esc(v.name)}">${seg('type', [['pdf', 'PDF'], ['jpg', 'Images']])}${v.type === 'pdf' ? `<div><p class="sm" style="margin-bottom:6px">Page size</p>${seg('size', [['fit', 'Fit to page'], ['a4', 'A4'], ['letter', 'Letter']])}</div>` : n > 1 ? `<div class="opts">${tog('svlong', v.long, 'Join into one long image')}</div>` : ''}<div><p class="sm" style="margin-bottom:6px">Quality, about ${size(est)}</p>${seg('q', Object.entries(QN).map(([k, a]) => [k, a[0]]))}</div>${`<button class="opt" data-a="svdir">${I.folder}<span>${esc(v.dir.replaceAll('/', ' / '))}<small>Tap to change folder</small></span></button>`}<button class="btn go" data-a="svgo">Save ${v.type === 'pdf' ? 'PDF' : n > 1 && !v.long ? pl(n, 'image') : 'image'}</button>`);
}
const keep = () => { const i = $('#svn'); if (i) Z.sv.name = i.value.trim() || Z.sv.name; };
function put(x) { const S = App.state(), f = { id: nid(), d: now(), src: x.p.split('/')[0], m: [], rev: 'keep', ...x }; S.files.push(f); if (!S.folders.includes(f.p)) S.folders.push(f.p); return f; }
async function doSave() {
  const z = Z, v = z.sv, clean = v.name.replace(/[\\/:*?"<>|]/g, '-').replace(/\.(pdf|jpe?g)$/i, ''); shut(); scene(`<div class="fin"><span style="width:110px">${sun('happy')}</span><h2>Saving</h2></div>`, 1); z.view = 'save'; await line; let made = [];
  try {
    const [, m, q] = QN[v.q], cs = []; for (const p of z.pages) { if (!p.out) continue; cs.push(Scan.fit(await Scan.open(p.out), m)); } if (!cs.length) throw 0; const pv = async c => URL.createObjectURL(await Scan.jpg(Scan.fit(c, 260), .8));
    if (v.type === 'pdf') { const words = []; if (App.isPhone) for (const c of cs) { try { words.push(await App.Words.lines(await Scan.jpg(Scan.fit(c, 2400), .9))); } catch { words.push([]); } } const b = await Scan.pdf(cs, v.size, q, clean, words), urls = []; for (const c of cs) urls.push(URL.createObjectURL(await Scan.jpg(Scan.fit(c, 1400), .82))); made.push(put({ n: free(clean + '.pdf', v.dir), t: 'doc', s: b.size, p: v.dir, blob: b, pages: urls, pv: await pv(cs[0]) })); }
    else { let l = cs; if (v.long && cs.length > 1) { const sm = cs.reduce((s, c) => s + c.height / c.width, 0), w = Math.floor(Math.min(...cs.map(c => c.width), (3e7 / sm) ** .5, 15000 / sm)), hs = cs.map(c => Math.round(c.height * w / c.width)), o = Scan.mk(w, hs.reduce((a, b) => a + b, 0)), x = o.getContext('2d'); let y = 0; cs.forEach((c, i) => { x.drawImage(c, 0, y, w, hs[i]); y += hs[i]; }); l = [o]; } for (const [i, c] of l.entries()) { const b = await Scan.jpg(c, q); made.push(put({ n: free(clean + (l.length > 1 ? ` ${i + 1}` : '') + '.jpg', v.dir), t: 'image', s: b.size, p: v.dir, blob: b, url: URL.createObjectURL(b), px: `${c.width} × ${c.height}`, art: ['scan' + now(), i] })); } }
  } catch { toast('Saving didn’t work. Your pages are still here'); z.i = 0; return pages(-1); }
  end(); render(1); done(made);
}
let last = [];
function done(l) { last = l; const f = l[0]; sheet(`<div class="fcap"><span class="th"><img alt="" src="${esc(f.pv || f.url)}"></span><div><h2>${l.length > 1 ? pl(l.length, 'image') + ' saved' : esc(f.n)}</h2><small>${size(l.reduce((s, x) => s + x.s, 0))}, in ${esc(f.p.replaceAll('/', ' / '))}</small></div></div><div class="acts" style="padding:4px 0">${actB('dnopen', 'eye', 'Open')}${App.dl ? actB('dnsave', 'down', 'Download') : ''}${actB('dnshare', 'share', 'Share')}${actB('dnscan', 'scan', 'Scan more')}</div><button class="btn go" data-a="shut">Done</button>`); }
async function download(l) { for (const f of l) { try { await App.dl.save({ filename: f.n, data: f.blob }); } catch { return toast('The download was not finished'); } } toast('Saved to this device'); }

/* ---------- reading a saved scan ---------- */
App.read = f => { Z = { view: 'read', pages: [], file: f }; box.classList.add('on'); box.innerHTML = `<div class="readv ed" style="padding-bottom:0"><div class="et"><button class="ic" data-a="sclose" aria-label="Close">${I.x}</button><p>${esc(f.n)}</p><button class="ic" data-a="rdmore" aria-label="More">${I.more}</button></div><div class="pp">${f.pages.map((u, i) => `<img alt="Page ${i + 1} of ${f.pages.length}" src="${esc(u)}">`).join('')}</div></div>`; Motion.rise(box); };
// Editing opens with the photo you were looking at, already in place. The full-size copy loads behind it.
App.edit = f => {
  const from = App.viewer.rect(); start({ view: 'pages', photo: f }); const z = Z, p = fresh(null, Scan.FULL); p.look = 'orig'; p.url = src(f); p.first = p.url; z.pages = [p]; box.innerHTML = ''; pages();
  const im = $('#pv img'); if (from && im) { const go = () => { const b = Motion.box(im.getBoundingClientRect()); if (!b.w) return; Motion.fade(box, 160); Motion.run(im, [{ transform: `translate(${from.r.x + from.r.w / 2 - b.x - b.w / 2}px,${from.r.y + from.r.h / 2 - b.y - b.h / 2}px) scale(${from.r.w / b.w})` }, { transform: 'none' }], 300); }; im.complete && im.naturalWidth ? go() : im.decode().then(go, () => {}); } else Motion.rise(box);
  p.load = line = line.then(async () => { p.src = await Scan.jpg(await Scan.open(src(f)), .95); }).catch(() => { if (Z === z) { end(); toast('This picture could not be opened'); } });
};
App.scanning = () => !!Z;
App.esc = () => { if (!Z) return false; if (Z.view === 'crop') A.scropx(); else A.sclose(); return true; };

Object.assign(A, {
  scan() { const b = $('.fab')?.getBoundingClientRect(), r = b && Motion.box(b); App.U.sel = null; start(); camera(1); r ? Motion.open(box, r.x + r.w / 2, r.y + r.h / 2) : Motion.rise(box); }, smode(v) { Z.auto = !!v; Z.still = 0; Z.armed = true; modes(); }, shoot() { shoot(); }, sdemo() { Z.demo = { n: 0 }; demo(); },
  async storch() { const t = Z.stream?.getVideoTracks()[0]; Z.lamp = !Z.lamp; try { await t.applyConstraints({ advanced: [{ torch: Z.lamp }] }); $('#torch').style.color = Z.lamp ? '#f6bd4b' : ''; } catch {} },
  sclose() { const n = Z.pages.length, dirty = Z.photo ? Z.pages[0] && (Z.pages[0].look !== 'orig' || Z.pages[0].b || Z.pages[0].rot || Z.pages[0].q !== Scan.FULL) : n; if (!dirty || Z.view === 'read') { end(); return; } sheet(`<h2>${Z.photo ? 'Leave without saving?' : `Throw away ${pl(n, 'page')}?`}</h2><div class="two"><button class="btn" data-a="shut">Stay</button><button class="btn bad" data-a="sdrop">${Z.photo ? 'Leave' : 'Throw away'}</button></div>`); }, sdrop() { shut(); end(); },
  spages() { stop(); Z.i = Z.pages.length - 1; pages(1); }, smore() { Z.redo = null; camera(); }, sgo(v) { const d = Math.sign(+v - Z.i); Z.i = +v; pages(0, d); },
  slook(v) { cur().look = v; pages(); redo(); }, slite() { Z.lite = !Z.lite; pages(); }, sturn() { cur().rot = (cur().rot + 1) % 4; buzz(8); spin(); redo(); }, scrop() { crop(); }, scropx() { pages(-1); }, sreset() { Object.assign(cur(), { q: Scan.FULL, rot: 0, look: 'orig', b: 0 }); pages(); redo(); },
  sredo() { const i = Z.i; Z.redo = i; if (Z.demo) { Z.demo.n = i % 3; } camera(); }, sdel() { const i = Z.i, p = Z.pages.splice(i, 1)[0], z = Z; Z.i = Math.max(0, i - 1); Z.pages.length ? pages(0, i ? -1 : 1) : camera(); toast('Page removed', () => { if (Z !== z) return; stop(); z.pages.splice(i, 0, p); z.i = i; pages(0, 1); }); },
  spmore() { const n = Z.pages.length, i = Z.i; sheet(`<h2>Page ${i + 1}</h2><div class="opts">${i ? opt('smv', -1, I.back, 'Move earlier') : ''}${i < n - 1 ? opt('smv', 1, I.next, 'Move later') : ''}${n > 1 ? opt('sall', '', I.copy, `Use “${LOOKS[cur().look]}” on every page`) : ''}${opt('simport', '', I.image, 'Add from photos')}${opt('sclose', '', I.bin, 'Throw away this scan', '', 'bad')}</div><button class="btn" data-a="shut">Close</button>`); },
  smv(v) { const i = Z.i, j = i + +v, l = Z.pages; [l[i], l[j]] = [l[j], l[i]]; Z.i = j; shut(); pages(); }, sall() { const p = cur(); Z.pages.forEach(o => { if (o !== p) { o.look = p.look; o.b = p.b; queue(o); } }); shut(); toast('Applied to every page'); },
  simport() { Z.pickd = new Set(); A.sgrid(); }, sgrid(v) { const s = Z.pickd; if (v) s.has(+v) ? s.delete(+v) : s.add(+v); const y = $('.pgrid')?.scrollTop || 0; sheet(`<h2>Add photos</h2><div class="pgrid">${live().filter(f => f.t === 'image').sort((a, b) => b.d - a.d).slice(0, 40).map(f => `<button class="ph ${s.has(f.id) ? 'sel' : ''}" data-a="sgrid" data-v="${f.id}" aria-label="${esc(f.n)}" aria-pressed="${s.has(f.id)}"><img alt="" loading="lazy" src="${esc(src(f))}">${s.has(f.id) ? `<span class="tick">${I.check}</span>` : ''}</button>`).join('')}</div>${s.size ? `<button class="btn go" data-a="simgo">Add ${pl(s.size, 'photo')}</button>` : ''}<button class="btn" data-a="sfile">Choose from this device</button>`); const g = $('.pgrid'); if (g) g.scrollTop = y; },
  simgo() { const l = [...Z.pickd].map(i => src(App.F(i))); shut(); bring(l); }, sfile() { $('#pick2').click(); }, sphoto() { $('#cam2').click(); },
  topdf() { const l = App.ids().map(i => src(App.F(i))); App.U.sel = null; shut(); if (App.view()) App.closeView(); else render(1); start({ view: 'find' }); Motion.rise(box); bring(l).then(() => { if (Z?.pages.length > 1) { Z.i = 0; pages(0, -1); } }); },
  ssave() { saveSheet(); }, sv(v) { keep(); const [k, a] = v.split(':'); Z.sv[k] = a; saveSheet(); }, svlong() { keep(); Z.sv.long = !Z.sv.long; saveSheet(); }, svdir() { keep(); App.pick(d => { if (d) Z.sv.dir = d; saveSheet(); }, Z.sv.dir.includes('/') && App.state().folders.includes(Z.sv.dir) ? Z.sv.dir : 'Documents'); }, svgo() { keep(); doSave(); },
  async sphsave() { const f = Z.photo, p = cur(), z = Z; if (z.saving) return; z.saving = 1; await line; if (Z !== z) return; if (!p.out) await queue(p); if (Z !== z || !p.out) return; const i = f.n.lastIndexOf('.'), g = put({ n: free((i > 0 ? f.n.slice(0, i) : f.n) + ' edited.jpg', f.p), t: 'image', s: p.out.size, p: f.p, src: f.src, blob: p.out, url: URL.createObjectURL(p.out), px: `${p.w} × ${p.h}`, m: [...f.m], art: ['edit' + now(), 0] }), v = App.view(); end(); if (v?.mode === 'view') { v.ids.splice(v.i, 0, g.id); App.redraw(); } render(1); toast('Saved a copy. The original is unchanged'); },
  dnopen() { const f = last[0]; shut(); f.pages ? App.read(f) : (App.U.tab = 'files', App.U.stack = ['path:' + f.p], render()); }, dnsave() { download(last); }, dnshare() { App.A.sharefile(last.map(f => f.id)); }, dnscan() { shut(); A.scan(); }, todl() { const f = App.one(); shut(); download([f]); }, rdmore() { const f = Z.file; end(); App.A.filemenu(f.id); }
});
for (const id of ['pick2', 'cam2']) $('#' + id).addEventListener('change', e => { const l = [...e.target.files].filter(f => f.type.startsWith('image/')); e.target.value = ''; if (!l.length || !Z) return; shut(); bring(l); });
addEventListener('resize', () => { if (!Z) return; if (Z.view === 'crop') Z.refit?.(); const f = $('#vf'); if (f) fitBox(f, +f.dataset.w, +f.dataset.h); });
document.addEventListener('visibilitychange', () => { if (document.hidden && Z?.view === 'cam' && Z.stream) { stop(); Z.off = 1; } else if (!document.hidden && Z?.off) { Z.off = 0; camera(); } });
}
App.start();
