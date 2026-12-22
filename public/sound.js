// Playing audio. On the phone a small Android service plays it, so it goes on with the screen off. In a browser an <audio> does.
{
const { $, I, A, F, esc, toast, clock, range, fillRange } = App, Phone = App.isPhone ? globalThis.SomewherePhone : null, box = $('#snd'), mini = $('#mini');
const RATES = [1, 1.25, 1.5, 2, .75]; let web = !Phone; // audio from the safe folder plays inside the page: no notification with its name
let Q = [], s = null, t0 = 0, open = false, hold = 0, el = null, timer = 0; // s: { i, playing, at, dur, rate, title, artist }
const file = () => s && F(Q[s.i]) || s?.path && App.state().files.find(f => f.at === s.path), at = () => !s ? 0 : Math.min(s.dur || 1e9, s.at + (s.playing ? (performance.now() - t0) / 1000 * (s.rate || 1) : 0));
const name = () => { const f = file(); return s.title || (f ? f.n.replace(/\.[^.]+$/, '') : 'Audio'); };
function hear(n) { // news from the player
  if (!n || n.end) { s = null; Q = []; close(); return draw(); } if (n.error) toast(n.error); const was = s && [s.i, s.title, s.path].join(); s = n; t0 = performance.now(); if (was !== [s.i, s.title, s.path].join()) draw(); else small(); clearInterval(timer); if (s.playing) timer = setInterval(line, 250); line();
}
/* browser side */
const tell = x => hear({ i: s?.i || 0, playing: !el.paused, at: el.currentTime, dur: isFinite(el.duration) ? el.duration : 0, rate: el.playbackRate, title: '', artist: '', ...x });
function load(i) { const f = F(Q[i]); if (!el) { el = new Audio(); for (const n of ['play', 'pause', 'loadedmetadata', 'seeked', 'ratechange']) el.addEventListener(n, () => s && tell()); el.addEventListener('ended', () => tell({ playing: false, at: 0 })); el.addEventListener('error', () => s && el.getAttribute('src') && toast('This audio can’t be played here')); } const r = s?.rate || 1; s = { ...(s || {}), i, at: 0, dur: 0, playing: true }; el.src = Phone ? Phone.file(f) : f.blob && f.url || 'sample/tone.webm'; el.playbackRate = r; el.play().catch(() => {}); tell({ i, playing: true }); draw(); }
const cmd = (what, v) => { if (!web) return Phone.P.soundDo({ what, v: v ?? 0 }).catch(() => {}); if (!el || !s) return; if (what === 'toggle') el.paused ? el.play() : el.pause(); if (what === 'pause') el.pause(); if (what === 'seek') el.currentTime = v; if (what === 'rate') el.playbackRate = v; if (what === 'next' && s.i < Q.length - 1) load(s.i + 1); if (what === 'prev') el.currentTime > 4 || !s.i ? el.currentTime = 0 : load(s.i - 1); if (what === 'stop') { el.pause(); el.removeAttribute('src'); hear(null); } };

const btn = (a, i, t, c = '') => `<button class="ic ${c}" data-a="${a}" aria-label="${t}">${I[i]}</button>`;
function draw() {
  mini.hidden = !s; $('#app').classList.toggle('hasmini', !!s); if (s) { mini.innerHTML = `<button class="mt" data-a="sopen" aria-label="Open the player"><span class="th">${I.audio}</span><b>${esc(name())}</b></button><button class="ic" data-a="stoggle" id="mplay"></button>${btn('sstop', 'x', 'Stop playing')}<i id="mline"></i>`; }
  if (!open || !s) return small(); const f = file(), sub = [s.artist, f?.p.split('/').pop()].filter(Boolean).join(', ') || 'Audio';
  box.innerHTML = `<div class="snd"><div class="et">${btn('sdown', 'down2', 'Close the player. It keeps playing')}<p>${Q.length > 1 ? `${s.i + 1} of ${Q.length}` : ''}</p>${f && !f.bin ? btn('smenu', 'more', 'More') : '<span></span>'}</div><div class="cov"><div class="win">${App.sun('happy')}${f && Phone ? `<img alt="" src="${esc(Phone.thumb(f))}">` : ''}</div></div><div class="nm"><h2>${esc(name())}</h2><p>${esc(sub)}</p></div><div class="seeks">${range('sseek', 'Position')}<div><small id="sat"></small><small id="slen"></small></div></div><div class="tr">${btn('sprev', 'prevt', 'Previous')}${btn('sb10', 'b10', '10 seconds back')}<button class="pbig" data-a="stoggle" id="splay"></button>${btn('sf10', 'f10', '10 seconds forward')}${btn('snext', 'nextt', 'Next')}</div><button class="chip" data-a="srate" id="srate" aria-label="Speed"></button></div>`;
  const im = box.querySelector('img'); if (im) { im.addEventListener('error', e => { e.stopPropagation(); im.remove(); }); im.addEventListener('load', () => im.classList.add('ok')); }
  const k = $('#sseek'); k.addEventListener('input', () => { hold = 1; k.style.setProperty('--k', k.value / 1000); $('#sat').textContent = clock(k.value / 1000 * s.dur); }); k.addEventListener('change', () => { hold = 0; const v = k.value / 1000 * s.dur; s.at = v; t0 = performance.now(); cmd('seek', v); }); small();
}
function small() { if (!s) return; for (const e of [$('#mplay'), $('#splay')]) if (e && e.dataset.on !== String(!!s.playing)) { e.dataset.on = !!s.playing; e.innerHTML = s.playing ? I.pause : I.play; e.setAttribute('aria-label', s.playing ? 'Pause' : 'Play'); } if ($('#srate')) $('#srate').textContent = `${s.rate || 1}× speed`; const n = box.querySelector('[data-a=snext]'); if (n) n.disabled = s.i >= Q.length - 1; box.firstElementChild?.classList.toggle('on', !!s.playing); line(); }
function line() { if (!s) return; const a = at(), k = s.dur ? a / s.dur : 0; $('#mline')?.style.setProperty('--k', k); if (open && !hold && $('#sseek')) { fillRange($('#sseek'), k); $('#sat').textContent = clock(a); $('#slen').textContent = s.dur ? clock(s.dur) : ''; } }
const close = () => { if (!open) return false; open = false; Motion.bye(box); box.className = ''; box.innerHTML = ''; return true; }, show = () => { const was = open; open = true; box.className = 'on'; draw(); if (!was) Motion.rise(box); };

App.sound = {
  async play(f, list) {
    if (s && file()?.id === f.id) { show(); if (!s.playing) cmd('toggle'); return; } let l = (list || [f]).filter(x => x && x.t === 'audio'), i = l.indexOf(f); if (l.length > 400) { const a = Math.max(0, i - 200); l = l.slice(a, a + 400); i = l.indexOf(f); }
    if (Phone && !web && s) { web = true; Phone.P.soundDo({ what: 'stop', v: 0 }).catch(() => {}); } else if (Phone && web && s && !f.vault) cmd('stop'); web = !Phone || !!f.vault; if (web) { Q = l.map(x => x.id); load(i); return show(); } await Phone.settled(); l = l.filter(x => Phone.where(x)); i = Math.max(0, l.indexOf(f)); Q = l.map(x => x.id); s = { i, playing: false, at: 0, dur: 0, rate: s?.rate || 1 }; show();
    try { await Phone.P.soundPlay({ paths: l.map(x => Phone.where(x)), i, rate: s.rate }); } catch (e) { s = null; close(); draw(); toast(e.message); }
  },
  lock() { if (Phone && web && s) cmd('stop'); }, hush() { if (s?.playing) cmd('pause'); }, close, get showing() { return open; }, get now() { return s && { ...s, at: at(), n: Q.length }; }, get file() { return file(); }, hear,
  gone(ids) { const f = file(); if (f && ids.includes(f.id)) cmd('stop'); }
};
Object.assign(A, { sopen: show, sdown: close, stoggle() { cmd('toggle'); }, sstop() { cmd('stop'); }, sprev() { cmd('prev'); }, snext() { cmd('next'); }, sb10() { cmd('seek', Math.max(0, at() - 10)); }, sf10() { cmd('seek', Math.min(s.dur - 1, at() + 10)); }, srate() { s.rate = RATES[(RATES.indexOf(s.rate || 1) + 1) % RATES.length]; cmd('rate', s.rate); small(); }, smenu() { App.menu([file().id]); } });
if (Phone) { Phone.P.addListener('sound', n => { if (!web) hear(n); }); Phone.P.soundState().then(n => { if (n.path) { s = null; hear(n); } }, () => {}); }
}
