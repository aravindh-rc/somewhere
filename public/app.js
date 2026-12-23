{
const $ = s => document.querySelector(s), now = () => Date.now();
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const size = b => b >= 1e9 ? (b / 1073741824).toFixed(1) + ' GB' : b >= 1048576 ? (b / 1048576 < 10 ? (b / 1048576).toFixed(1) : Math.round(b / 1048576)) + ' MB' : (b ? Math.max(1, Math.round(b / 1024)) : 0) + ' KB';
const pl = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const I = {}, PATH = {
  mute: 'M4 9.500v5h3.500L12 19V5L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5', loud: 'M4 9.500v5h3.500L12 19V5L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11', slides: 'M4 4h16v11H4zM12 15v5M8 20h8', code: 'M9 7l-5 5 5 5M15 7l5 5-5 5', db: 'M5 6c0-4 14-4 14 0v12c0 4-14 4-14 0zM5 6c0 4 14 4 14 0M5 12c0 4 14 4 14 0', book: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM5 18a2 2 0 0 1 2-2h12', font: 'M5 20L12 4l7 16M8 14h8',
  deck: 'M3 5l18-1v12L3 17zM8 21h8M12 17v4', files: 'M3 6h6l2 3h10v10H3z', sweep: 'M12 3a9 9 0 1 0 9 9M12 12l7-7M12 8a4 4 0 1 0 4 4', marks: 'M4 4h8l9 9-8 8-9-9zM8.5 8.5v.01', bin: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
  image: 'M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5M16 9v.01', video: 'M3 6h12v12H3zM15 11l6-4v10l-6-4', audio: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0M20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0', doc: 'M5 3h9l5 5v13H5zM14 3v5h5M9 13h6M9 17h6', apk: 'M5 11a7 7 0 0 1 14 0v7H5zM8 5L6.500 2.500M16 5l1.500-2.500M9 12v.01M15 12v.01', zip: 'M5 3h14v18H5zM12 3v3M12 9v2M10 14h4v4h-4z', folder: 'M3 6h6l2 3h10v10H3z',
  text: 'M4 7V4h16v3M12 4v16M8.500 20h7', finger: 'M7 19.500c1.200-2 1.700-4.200 1.700-7a3.300 3.300 0 0 1 6.600 0c0 3-.4 5.600-1.300 8M4.500 16c.6-1.200.9-2.300.9-3.500a6.600 6.600 0 0 1 11-5M18.300 10.200c.3.800.4 1.500.4 2.300 0 2.200-.2 4-.6 5.700M12 12.500c0 3.400-.6 6-1.900 8.500M6 6.200A9.500 9.500 0 0 1 17.500 5', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', x: 'M5 5l14 14M19 5L5 19', check: 'M4 12l6 6L20 6', undo: 'M8 5L3 10l5 5M3 10h11a6 6 0 0 1 0 12h-3', more: 'M12 5v.01M12 12v.01M12 19v.01', search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M16 16l5 5', plus: 'M12 4v16M4 12h16', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', list: 'M4 6h16M4 12h16M4 18h16', sort: 'M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4', play: 'M8 5l11 7-11 7z', pen: 'M4 20l1-5L16 4l4 4L9 19z', move: 'M3 6h6l2 3h10v10H3zM9 14h7M13 11l3 3-3 3', copy: 'M8 8h12v12H8zM16 8V4H4v12h4', info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 11v6M12 7v.01', share: 'M18 3a2.600 2.600 0 1 0 0 5.200A2.600 2.600 0 0 0 18 3M6 9.400a2.600 2.600 0 1 0 0 5.200 2.600 2.600 0 0 0 0-5.200M18 15.800a2.600 2.600 0 1 0 0 5.200 2.600 2.600 0 0 0 0-5.200M8.300 10.700l7.400-3.800M8.300 13.300l7.400 3.800', later: 'M4 12h12M11.500 7.500L16 12l-4.500 4.500M20 6v12', edit: 'M4 8h8M17 8h3M4 16h3M12 16h8M14.500 5.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5M9.500 13.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5', scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 9h8M8 12h8M8 15h5', crop: 'M7 2v15h15M2 7h15v15', turn: 'M19 12a7 7 0 1 1-2.500-5.400M17 2.500v4.300h-4.300', cam: 'M3 8h4l2-3h6l2 3h4v11H3zM12 10a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7', bulb: 'M9 18h6M10 21h4M8.500 15a6 6 0 1 1 7 0v1h-7z', down: 'M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14', pdf: 'M5 3h9l5 5v13H5zM14 3v5h5M8.500 17v-5h1.700a1.500 1.500 0 0 1 0 3H8.500M14 17v-5h2.500M14 14.500h2', open: 'M10 5H5v14h14v-5M14 4h6v6M20 4l-9 9', lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3M12 15v1.500', eye: 'M2.500 12Q12 2.500 21.500 12 12 21.500 2.500 12M12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5', wall: 'M7 3h10v18H7zM7 16l4-4 6 6M14 8v.01', unlock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 6.500-1.800M12 15v1.500', bell: 'M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15zM10 21h4', del: 'M9 5h12v14H9l-6-7zM12 9.500l5 5M17 9.500l-5 5', clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l4 2', misc: 'M4 4h7v7H4zM17 4a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7M7.500 14L11 20.500H4zM14 14l6 6M20 14l-6 6', tmp: 'M6 3h9l4 4v5M6 3v18h5M9 9h5M14 15l6 6M20 15l-6 6', pause: 'M8 5v14M16 5v14', prevt: 'M19 5L9 12l10 7zM5 5v14', nextt: 'M5 5l10 7-10 7zM19 5v14', down2: 'M5 9l7 7 7-7', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', twin: 'M4 4h11v11H4zM9 18v2h11V9h-2', star: 'M12 3l2.700 6 6.300.600-4.800 4.300 1.500 6.300L12 17l-5.700 3.200 1.500-6.300L3 9.600 9.300 9z', boom: 'M12 2l2.500 6L21 6l-3 5 4 4-6 .5L15 22l-4-5-6 3 1.500-6L2 11l6-1z'
};
Object.entries(PATH).forEach(([k, d]) => I[k] = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`);
const ten = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/><text x="12" y="16" text-anchor="middle">10</text></svg>`; I.b10 = ten('M12 4a8.500 8.500 0 1 1-8 5.600M11.500 4l3.500-3M11.500 4l3.500 3'); I.f10 = ten('M12 4a8.500 8.500 0 1 0 8 5.600M12.500 4L9 1M12.500 4L9 7');
const TYPES = { image: ['Images', '#5cc4ff'], video: ['Videos', '#ff9d4d'], doc: ['Documents', '#ffce1f'], audio: ['Audio', '#ff9ac2'], apk: ['Apps (APK)', '#7fdc8f'], zip: ['Archives', '#c3a5ff'], misc: ['Misc', '#b9c3bd'], tmp: ['Temporary', '#8df0c8'] };
// Files without a picture show what they are: their own colour, a small sign and the ending of the name in big letters
const FAM = Object.fromEntries([['#e0655a', 'doc', 'pdf'], ['#4f93d6', 'doc', 'doc docx odt rtf pages'], ['#3fa36f', 'grid', 'xls xlsx xlsm csv ods numbers tsv'], ['#ea9240', 'slides', 'ppt pptx odp key'], ['#7f958b', 'list', 'txt md log ini cfg conf srt vtt nfo'], ['#8c78d2', 'code', 'html htm mhtml xml json js ts css py java kt c cpp h sh php sql yml yaml jsonl ipynb gradle'], ['#b07f50', 'book', 'epub mobi azw azw3 cbz cbr'], ['#dc7fa8', 'audio', 'mp3 m4a aac wav ogg opus flac amr wma mid midi 3ga'], ['#a07ccc', 'zip', 'zip rar 7z tar gz tgz bz2 xz iso'], ['#5cb77c', 'apk', 'apk apks xapk apkm aab obb'], ['#3aa6a2', 'db', 'db sqlite sqlite3 mdb crypt12 crypt14 crypt15 bak backup'], ['#6f83cf', 'font', 'ttf otf woff woff2'], ['#ec9a50', 'video', 'mp4 mkv mov avi webm 3gp m4v ts flv wmv mpg mpeg'], ['#4aaac6', 'image', 'jpg jpeg png gif webp heic heif bmp svg avif dng raw tif tiff psd ai']].flatMap(([c, i, l]) => l.split(' ').map(x => [x, [c, i]])));
const endOf = n => { const i = n.lastIndexOf('.'); return i < 0 || i === n.length - 1 || n.length - i > 16 ? '' : n.slice(i + 1); };
function ficon(n) {
  const x = endOf(n), k = x.toLowerCase(), t = { crdownload: 'PART', download: 'PART', '': 'FILE' }[k] || (x.length > 7 ? x.slice(0, 6) + '…' : x).toUpperCase(); let h = 7; for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 360;
  const [c, g] = FAM[k] || [k ? `hsl(${h} 42% 52%)` : '#8a9b93', 'tmp misc'.includes(k) || !k ? 'misc' : 'doc'], z = t.length < 4 ? 14.5 : t.length < 5 ? 13 : t.length < 6 ? 11 : 8.6;
  return `<svg class="fi" viewBox="0 0 48 48" style="--fc:${c}" aria-hidden="true"><path class="fb" d="M12 0h22l14 14v22a12 12 0 0 1-12 12H12A12 12 0 0 1 0 36V12A12 12 0 0 1 12 0z"/><path class="ff" d="M34 0l14 14H38a4 4 0 0 1-4-4z"/><svg x="8" y="6" width="18" height="18" viewBox="0 0 24 24"><path class="fg" d="${PATH[g]}"/></svg><text x="24" y="40" text-anchor="middle" font-size="${z}">${esc(t)}</text></svg>`;
}
// Long names lose their middle, never their ending
const nm = n => { if (n.length < 20) return `<b>${esc(n)}</b>`; const c = [...n], k = Math.min(12, (endOf(n).length ? endOf(n).length + 1 : 0) + 4); return `<b class="mn"><span>${esc(c.slice(0, -k).join(''))}</span><span>${esc(c.slice(-k).join(''))}</span></b>`; };
const KINDS = Object.keys(TYPES).filter(t => t !== 'tmp');
const TOTAL = 128e9, SYSTEM = 71e9, KEY = 'somewhere1';

/* ---------- state ---------- */
const fresh = () => ({ day: day0(now()), files: Phone ? [] : sampleFiles(), marks: MARKS0.map(m => ({ ...m })), folders: Phone ? [] : ['Documents/Receipts'], me: { name: Phone ? '' : 'RC', look: 'auto', sun: 'Suri' } });
let S = fresh(), ready = !Phone;
if (!Phone) try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.files) S = s.day === S.day ? s : { ...S, me: s.me, marks: s.marks, pin6: s.pin6 }; else { const o = JSON.parse(localStorage.getItem('koma2')); if (o) Object.assign(S, { me: { ...S.me, ...o.me }, marks: o.marks, pin: o.pin }); } } catch {}
// Answers that take a while to work out are kept until something changes
let V = 0; const kept = {}, memo = (k, fn) => kept[k]?.v === V ? kept[k].x : (kept[k] = { v: V, x: fn() }).x;
let noteT = 0;
function saveNotes() { clearTimeout(noteT); const files = {}; for (const f of S.files) { if (f.vault) continue; const r = f.rev === 'keep' && f.t === 'image' && now() - f.d < 12 * DAY; if (f.m.length || f.safe || r) files[f.at || (f.p ? f.p + '/' : '') + f.n] = { ...(f.m.length && { m: f.m }), ...(f.safe && { s: 1 }), ...(r && { r: 1 }) }; } Phone.P.saveNotes({ text: JSON.stringify({ me: S.me, marks: S.marks, files }) }).catch(() => {}); }
const save = () => { V++; if (Phone) { if (!ready) return; Phone.sync(); clearTimeout(noteT); noteT = setTimeout(saveNotes, 700); return; } try { localStorage.setItem(KEY, JSON.stringify({ ...S, files: S.files.filter(f => !f.url && !f.blob) })); } catch {} };
const U = { tab: 'files', stack: [], spots: {}, fold: {}, day: new Map(), qf: '', open: false, say: 0, sel: null, q: '', ring: null, n: 0 };
let moved = 0, R = null; // R: open review or viewer
const buzz = n => { try { navigator.vibrate?.(n); } catch {} };
let ix = {}; const F = id => { if (ix.l !== S.files || ix.n !== S.files.length) ix = { l: S.files, n: S.files.length, m: new Map(S.files.map(f => [f.id, f])) }; return ix.m.get(+id); }, isHid = f => ('/' + f.p + '/' + f.n).includes('/.'), vis = f => S.me.hidden !== false || !isHid(f), every = () => S.files.filter(f => !f.bin && !f.vault), live = () => memo('live', () => every().filter(f => f.t !== 'tmp' && vis(f))), src = f => Phone ? Phone.view(f) : f.url || Art(f.art[0], f.art[1], f.blur);
const isPic = f => f.t === 'image' || f.t === 'video' && !!(Phone || f.art), sum = a => a.reduce((n, f) => n + f.s, 0), M = id => S.marks.find(m => m.id === id);
const dayName = (t, long) => { const n = Math.round((day0(now()) - day0(t)) / DAY); return n === 0 ? 'Today' : n === 1 ? 'Yesterday' : new Date(t).toLocaleDateString('en-IN', long || n < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'short', year: 'numeric' }); };
const date = t => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const time = t => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
const SRC = { Phone: Phone ? 'Other' : 'Your photos', Camera: 'Camera', Screenshots: 'Screenshots', WhatsApp: 'WhatsApp' }, NAV = [['files', 'Library'], ['deck', 'Today'], ['sweep', 'Clean']];
const head = (t, p = '', back, right = '') => `<header class="head ${back ? 'sub' : ''}">${back ? `<div class="bar"><button class="ic" data-a="back" aria-label="Back">${I.back}</button><span></span>${right}</div>` : ''}<h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</header>`;
const small = f => Phone ? Phone.thumb(f) : src(f), shown = new Set(), pict = f => { const u = small(f); return `<img alt="" ${shown.has(u) ? 'class="in"' : 'loading="lazy"'} decoding="async" data-t="${esc(f.n)}" src="${esc(u)}">`; };
const thumb = f => f.pv ? `<img alt="" src="${esc(f.pv)}">` : isPic(f) ? pict(f) : Phone?.hasThumb(f) ? pict(f) + `<u class="xt">${esc(endOf(f.n).toUpperCase())}</u>` : ficon(f.n);
// photos that belong in the daily review: not hidden, and not the ones you sent yourself
const daily = f => f.t === 'image' && (!Phone || !isHid(f) && !/\/Sent(\/|$)/.test(f.p));
const newest = (l, k) => { const o = []; for (const f of l) { if (o.length === k && f.d <= o[k - 1].d) continue; let i = o.length; while (i && o[i - 1].d < f.d) i--; o.splice(i, 0, f); if (o.length > k) o.pop(); } return o; };
const room = () => Phone ? Phone.info : { total: TOTAL, free: TOTAL - SYSTEM - sum(every()) };

/* ---------- the sun ----------
   One character for the whole app. It greets you, watches the photo you drag, dozes at night and hides its eyes at the safe folder. */
const FACE = {
  ok: '<g class="ey"><circle cx="37" cy="60" r="4.600"/><circle cx="63" cy="60" r="4.600"/></g><path class="st" d="M43 71q7 6 14 0"/>',
  happy: '<path class="st" d="M30 61q6-8 13 0M57 61q6-8 13 0"/><path d="M40 69h20q-1 13-10 13t-10-13z"/>',
  sleep: '<path class="st" d="M30 60q6 5 13 0M57 60q6 5 13 0M46 74h8"/>',
  hmm: '<g class="ey"><circle cx="37" cy="61" r="4.600"/><circle cx="63" cy="61" r="4.600"/></g><path class="st" d="M45 75q5-3 10 0M30 51q4-4 9-4M70 51q-4-4-9-4"/>',
  shy: '<path class="st" d="M43 78q7 5 14 0"/><path d="M50 66Q28 74 18 56 36 44 50 66z" fill="var(--leaf)"/><path d="M50 66Q72 74 82 56 64 44 50 66z" fill="var(--leaf2)"/>' };
const sun = (m = 'ok', dx = 0) => `<svg class="sun" viewBox="0 0 100 112" aria-hidden="true"><path d="M50 18Q50 8 46 5" class="stem"/><path d="M47 9Q30 12 25-2 42-6 47 9z" fill="var(--leaf)"/><path d="M48 9Q50-7 68-4 66 11 48 9z" fill="var(--leaf2)"/><circle cx="50" cy="64" r="47" fill="var(--sun)"/><g class="face" transform="translate(${dx})"><circle cx="25" cy="71" r="6" class="ck"/><circle cx="75" cy="71" r="6" class="ck"/>${FACE[m]}</g></svg>`;
const hour = () => new Date().getHours(), late = () => hour() >= 22 || hour() < 5;
const hello = () => { const h = hour(); return h < 5 ? 'Still up' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 22 ? 'Good evening' : 'Up late'; };
// What the sun says is always about your real files. Tapping it moves to the next line.
function lines() {
  const t = todo(live().filter(f => daily(f) && day0(f.d) === day0(now()))).length, c = sweepAll(), l = [];
  if (t) l.push([`${pl(t, 'new photo')} today. Shall we look?`, 'godeck', 'Review', 'ok']);
  if (sum(c) > 1e9) l.push([`I found ${size(sum(c))} you may not need.`, 'goclean', 'Clean up', 'hmm']);
  if (!l.length) l.push(['Everything is tidy. Enjoy the light.', '', '', 'happy']);
  l.push([`I’m ${esc(S.me.sun)}. I keep watch over your files.`, '', '', 'happy']); return l;
}

/* ---------- today ---------- */
const days = () => { const m = new Map(), from = day0(now()) - 4.5 * DAY; live().filter(f => daily(f) && f.d > from && f.d < now() + DAY).forEach(f => { const k = day0(f.d); m.has(k) ? m.get(k).push(f) : m.set(k, [f]); }); if (!m.has(day0(now()))) m.set(day0(now()), []); return [...m].filter(([k]) => day0(now()) - k < 4.5 * DAY).sort((a, b) => a[0] - b[0]); };
const todo = fs => fs.filter(f => !f.rev), grown = fs => fs.length ? 1 - todo(fs).length / fs.length : 0;
const curDay = () => { const d = days(); return d.find(x => x[0] === U.ring) || d[d.length - 1]; };
// The vine follows the right side of the arch. More of it grows as the day gets reviewed.
const LEAF = [[104, 138, 62], [104, 122, -4], [104, 106, 58], [104, 90, -8], [104, 73, 50], [103.5, 57, -14], [100, 38, 30], [92, 21, -44], [79, 7, 4], [64, -1.500, -74], [50, -4, -28]];
const vine = p => { const g = .22 + p * .78; return `<svg class="vine" viewBox="0 0 100 143" aria-hidden="true"><path d="M103 143V50Q103 -3 50 -4" pathLength="1" fill="none" stroke="var(--leaf)" stroke-width="1" stroke-linecap="round" stroke-dasharray="${g} 2"/>${LEAF.map(([x, y, r], i) => (i + .6) / LEAF.length < g ? `<path transform="translate(${x - .8} ${y}) rotate(${r})" d="M0 0Q-5-6 0-14 5-6 0 0z" fill="var(--leaf${i % 3 === 1 ? '2' : ''})"/>` : '').join('')}</svg>`; };
const CITY = `<svg class="city" viewBox="0 0 412 220" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="var(--far)"><path d="M0 220v-34q100-26 206-12t206-8v54z"/><path d="M14 200V104a17 17 0 0 1 34 0v96zM56 200v-52a13 13 0 0 1 26 0v52zM352 200v-66a15 15 0 0 1 30 0v66z"/><path d="M388 200V88a20 20 0 0 1 40 0v112z"/></g><g transform="translate(330 92)"><path d="M-1.200 0h2.400l1.500 104h-5.400z" fill="var(--far)"/><g class="spin" fill="var(--far)">${[0, 120, 240].map(a => `<path d="M0 0q5-14 1-40-6 24-1 40z" transform="rotate(${a})"/>`).join('')}</g></g></svg>`;
const dayHead = k => `<div><h1>${dayName(k)}</h1><p>${new Date(k).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })}${Phone || S.files.some(f => f.p === 'Your photos') ? '' : ', sample photos'}</p></div>`;
function deck() {
  const d = days(); if (!d.some(x => x[0] === U.ring)) U.ring = d[d.length - 1][0];
  return `<div class="today"><header><div id="dh">${dayHead(U.ring)}</div><button class="me" data-a="me" aria-label="Settings">${S.me.name ? esc(S.me.name.slice(0, 2)) : I.edit}</button></header>
  <div style="position:relative;display:grid">${CITY}<div class="ring" id="ring" tabindex="0" aria-label="Days, swipe sideways">${d.map(([k, fs]) => { const t = todo(fs), f = t[0] || fs[0]; return `<section class="slot" data-day="${k}"><div class="arch" style="--p:${grown(fs)}"><span class="orb">${sun(t.length ? grown(fs) ? 'happy' : 'ok' : 'happy', t.length ? -17 : -8)}</span><button class="win" data-a="${t.length ? 'review' : 'openday'}" data-v="${k}" aria-label="${dayName(k)}, ${pl(t.length, 'photo')} to review">${f ? `<img alt="" decoding="async" src="${esc(src(f))}">` : ''}</button>${vine(grown(fs))}</div></section>`; }).join('')}</div></div>
  <div class="under" id="dash">${dash()}</div></div>`;
}
function dash() {
  const [k, fs] = curDay(), t = todo(fs), by = Object.keys(SRC).map(s => [s, t.filter(f => f.src === s).length]).filter(x => x[1]);
  return `<h2>${t.length ? pl(t.length, 'new photo') : fs.length ? 'All clear' : 'No photos yet'}</h2><p class="sm">${t.length ? by.map(([s, n]) => `${n} ${s === 'Camera' ? 'camera' : s === 'Screenshots' ? (n > 1 ? 'screenshots' : 'screenshot') : s === 'Phone' ? Phone ? 'other' : 'of yours' : s}`).join(', ') : fs.length ? `${fs.length} kept` : 'New ones show up here'}</p>
  ${t.length ? `<button class="btn go" data-a="review">Review</button>` : `<button class="btn" data-a="openday" data-v="${k}" ${fs.length ? '' : 'disabled'}>See photos</button>`}
  <div class="days">${days().map(([d, l]) => `<button class="${d === k ? 'on' : ''}" data-a="goday" data-v="${d}" aria-label="${dayName(d)}, ${todo(l).length} left"><i style="--p:${grown(l)}"></i>${d === day0(now()) ? 'Today' : new Date(d).toLocaleDateString('en-IN', { weekday: 'short' })}</button>`).join('')}</div>`;
}
function bend() { const r = $('#ring'); if (!r) return; r.querySelectorAll('.slot').forEach(s => { const o = Math.min(1, Math.abs((s.offsetLeft + s.offsetWidth / 2 - r.scrollLeft - r.clientWidth / 2) / s.offsetWidth)); s.firstChild.style.transform = `scale(${1 - o * .16})`; s.firstChild.style.opacity = 1 - o * .65; }); }
// a mouse can't swipe a scroller, so on a computer dragging does the same job
function mouseDrag(r) { let x, l, on = 0; r.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; on = 1; x = e.clientX; l = r.scrollLeft; });
  r.addEventListener('pointermove', e => { if (!on) return; const d = e.clientX - x; if (Math.abs(d) > 6) { moved = 1; r.style.scrollSnapType = 'none'; r.scrollLeft = l - d; } });
  const end = e => { if (!on) return; on = 0; const d = e.clientX - x, w = r.children[0].offsetWidth; if (Math.abs(d) <= 6) return; const i = Math.max(0, Math.min(r.children.length - 1, Math.round(l / w) + (Math.abs(d) > 50 ? (d < 0 ? 1 : -1) : 0))); r.scrollTo({ left: i * w, behavior: 'smooth' }); setTimeout(() => { r.style.scrollSnapType = ''; moved = 0; }, 420); };
  r.addEventListener('pointerup', end); r.addEventListener('pointerleave', end); }
function ringInit() {
  const r = $('#ring'); if (!r) return; const to = r.querySelector(`[data-day="${U.ring}"]`); r.scrollLeft = to.offsetLeft - (r.clientWidth - to.offsetWidth) / 2; bend(); mouseDrag(r);
  r.onscroll = () => { bend(); const mid = r.scrollLeft + r.clientWidth / 2, s = [...r.children].find(s => mid >= s.offsetLeft && mid < s.offsetLeft + s.offsetWidth); if (s && +s.dataset.day !== U.ring) { U.ring = +s.dataset.day; $('#dash').innerHTML = dash(); $('#dh').innerHTML = dayHead(U.ring); } };
}

/* ---------- clean ---------- */
const old = (f, n) => now() - f.d > n * DAY;
const SW = {
  tmp: ['Temporary files', 'Caches, broken downloads, logs', f => f.t === 'tmp'],
  dup: ['Exact duplicates', 'Same content, any file type'], sim: ['Similar shots', 'Near-identical photos, pick the best'],
  large: ['Large files', 'Bigger than 100 MB', f => f.t !== 'tmp' && f.s > 100 * MB], shots: ['Old screenshots', 'Older than 2 weeks', f => f.src === 'Screenshots' && old(f, 14)],
  blur: ['Blurry shots', 'Out of focus or shaken', f => f.blur], fwd: Phone ? ['Old WhatsApp photos', 'Received over a month ago', f => f.src === 'WhatsApp' && f.t === 'image' && old(f, 30) && !f.m.length] : ['WhatsApp forwards', 'Good mornings and greetings', f => f.fwd],
  junk: ['Old installers and zips', 'Over 3 weeks in Download', f => (f.t === 'apk' || f.t === 'zip') && old(f, 21)] };
// Duplicates: same fingerprint. Similar: pictures that look nearly the same but are different files.
const print = f => f.h || Phone && 'one' + f.id || [f.t, Math.round(f.s), f.art || ''].join('|');
const bits = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) n += a[i] !== b[i]; return n; };
const alike = (a, b) => a.ph && b.ph ? bits(a.ph, b.ph) <= 7 : !a.ph && !b.ph && a.art && b.art && '' + a.art === '' + b.art;
const SETV = { date: (a, b) => b[0].d - a[0].d, size: (a, b) => sum(b) - sum(a), name: (a, b) => a[0].n.localeCompare(b[0].n), type: (a, b) => a[0].t.localeCompare(b[0].t) || a[0].n.localeCompare(b[0].n) };
const best = g => [...g].sort((a, b) => !!a.blur - !!b.blur || b.s - a.s || /\(\d+\)|copy/i.test(a.n) - /\(\d+\)|copy/i.test(b.n) || a.d - b.d);
const sets = k => memo('sets' + k, () => findSets(k));
function findSets(k) {
  const l = live().filter(f => !f.safe || k === 'dup'), m = new Map(); l.forEach(f => { const p = print(f); m.has(p) ? m.get(p).push(f) : m.set(p, [f]); });
  if (k === 'dup') return [...m.values()].filter(g => g.length > 1).map(best).sort((a, b) => b[0].s - a[0].s);
  // On a phone, look-alikes are photos taken within ten minutes of each other
  if (Phone) { const p = [...m.values()].map(g => best(g)[0]).filter(f => f.ph && !/^(.)\1*$/.test(f.ph)).sort((a, b) => a.d - b.d), out = []; let g = []; for (const f of p) { if (g.length && f.d - g[g.length - 1].d < 6e5 && f.src === g[0].src && bits(g[0].ph, f.ph) <= 6) g.push(f); else { if (g.length > 1) out.push(best(g)); g = [f]; } } if (g.length > 1) out.push(best(g)); return out.reverse(); }
  const one = [...m.values()].map(g => best(g)[0]).filter(f => f.t === 'image'), out = []; one.forEach(f => { const g = out.find(g => alike(g[0], f)); g ? g.push(f) : out.push([f]); }); return out.filter(g => g.length > 1).map(best);
}
const sweepOf = k => memo('sw' + k, () => k === 'dup' || k === 'sim' ? sets(k).flatMap(g => g.slice(1)) : every().filter(f => SW[k][2](f) && !f.safe)), sweepAll = () => memo('swall', () => [...new Set(Object.keys(SW).flatMap(sweepOf))]);
const dupSets = v => { const o = how(v), g = [...sets(v.slice(4))].sort(SETV[o.s]); return o.f ? g.reverse() : g; };
const readyPick = v => { if (U.pickFor !== v) { U.pickFor = v; U.pick = new Set(sets(v.slice(4)).flatMap(x => x.slice(1).map(f => f.id))); } };
function dupView(v) {
  const k = v.slice(4), g = dupSets(v), grid = how(v).g !== 'list'; readyPick(v); const out = g.flat().filter(f => U.pick.has(f.id));
  const tickb = (f, o) => `<button class="kb ${o ? 'out' : ''}" data-a="swap" data-v="${f.id}" aria-pressed="${!o}" aria-label="${o ? 'Going to the bin' : 'Keeping'}, ${esc(f.n)}. Tap to change"><i>${o ? I.bin : I.check}</i>${o ? 'Bin' : 'Keep'}</button>`, at = f => esc(f.p.split('/').pop() || 'Phone storage');
  return head(SW[k][0], g.length ? 'Tap a file to open it. Tap Keep or Bin to change it' : '', 1) + (g.length ? tools(v) : '') + (g.map(x => `<section class="set ${grid ? '' : 'rows'}"><small>${x.length} files, ${size(sum(x))}</small>${grid ? `<div class="row">${x.map(f => { const o = U.pick.has(f.id); return `<div class="two1 ${o ? 'out' : ''}"><button data-a="dupopen" data-v="${f.id}" aria-label="Open ${esc(f.n)}"><span class="ph">${thumb(f)}</span>${nm(f.n)}<small>${size(f.s)}, ${at(f)}</small></button>${tickb(f, o)}</div>`; }).join('')}</div>` : x.map(f => { const o = U.pick.has(f.id); return `<div class="two2 ${o ? 'out' : ''}"><button class="item" data-a="dupopen" data-v="${f.id}"><span class="th">${thumb(f)}</span><span>${nm(f.n)}<small>${at(f)}, ${date(f.d)}, ${size(f.s)}</small></span></button>${tickb(f, o)}</div>`; }).join('')}</section>`).join('') || `<div class="empty"><h2>No copies left</h2><p>Every file here is one of a kind.</p></div>`) + (g.length ? `<div class="stick"><button class="btn go" data-a="binpick" ${out.length ? '' : 'disabled'}>Bin ${pl(out.length, 'file')}, ${size(sum(out))}</button></div>` : '');
}
function sweep() {
  const all = sweepAll(), l = Object.entries(SW).map(([k, [t, d]]) => [k, t, d, sweepOf(k)]).filter(x => x[3].length).sort((a, b) => sum(b[3]) - sum(a[3]));
  return head('Clean') + `<div class="sec mood"><div>${all.length ? `<p class="big">${size(sum(all))}</p><p class="sm" style="margin-top:8px">${all.some(f => f.t === 'tmp') ? 'Start with temporary files. They’re safe to go.' : 'you may not need'}</p>` : `<h2>Nothing to clear</h2><p class="sm">I’ll look again when new files arrive.</p>`}</div>${sun(!all.length ? 'happy' : sum(all) > 3e9 ? 'hmm' : 'ok')}</div><div class="sec">${l.map(([k, t, d, f]) => `<button class="ln tall no" data-a="open" data-v="${k === 'dup' || k === 'sim' ? 'dup' : 'sweep'}:${k}"><span><b>${t}</b><small>${d}</small></span><span class="n">${size(sum(f))}</span></button>`).join('')}${Phone ? `<button class="ln tall no" data-a="caches"><span><b>App caches</b><small>Android asks you before clearing them</small></span><span>${I.next}</span></button>` : ''}</div>${Phone?.looking?.total ? `<p class="sm" style="padding:0 26px 30px">Checking photos for look-alikes and blur: ${Phone.looking.done.toLocaleString('en-IN')} of ${Phone.looking.total.toLocaleString('en-IN')}. You can keep using the app.</p>` : ''}`;
}

/* ---------- library ---------- */
function filesTab() {
  const l = live(), { total, free: left } = room(), used = total - left, by = memo('by', () => { const m = {}; for (const t of KINDS) m[t] = []; for (const f of l) (m[f.t] || m.misc).push(f); return m; }), bin = S.files.filter(f => f.bin), L = lines(), [say, go, btn, mood] = L[U.say % L.length], rec = newest(l.filter(f => !isHid(f) && f.d < now() + DAY), 12), h = hour(), who = S.me.name ? esc(S.me.name.slice(0, 2)) : I.edit;
  return `<div class="hero ${h < 5 || h > 18 ? 'eve' : h > 15 ? 'gold' : ''}"><div class="find"><button class="search" data-a="open" data-v="find:">${I.search}Search files</button><button class="me" data-a="me" aria-label="Settings">${who}</button></div>
  <div class="hi"><h1>${hello()}${S.me.name ? `, ${esc(S.me.name)}` : ''}</h1><p aria-live="polite">${say}</p>${btn ? `<button class="btn go" data-a="${go}">${btn}</button>` : ''}</div>
  <button class="buddy" data-a="poke" aria-label="${esc(S.me.sun)}, tap for more">${sun(late() && !U.say ? 'sleep' : mood)}</button><svg class="hill" viewBox="0 0 412 70" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40q90-34 210-12t202-14v56H0z" fill="var(--far)"/></svg><svg class="twig" viewBox="0 0 40 60" aria-hidden="true"><path d="M20 60Q22 34 18 14" fill="none" stroke="var(--leaf)" stroke-width="1.600" stroke-linecap="round"/><path d="M19 44Q4 42 3 28 18 28 19 44zM18 16Q10 6 17-3 26 6 18 16z" fill="var(--leaf)"/><path d="M20 34Q22 20 36 20 35 34 20 34z" fill="var(--leaf2)"/></svg></div>
  <div class="tiles">${KINDS.map((t, i) => { const f = by[t], p = (t === 'image' || t === 'video') && (newest(f.filter(f => isPic(f) && f.src !== 'Screenshots' && !isHid(f)), 1)[0] || f.find(isPic)); return `<button data-a="open" data-v="type:${t}" style="--h:${HUES[[1, 4, 1, 2, 3, 5, 0][i]]}"><span class="win">${p ? pict(p) : I[t]}</span><b>${t === 'apk' ? 'Apps' : t === 'doc' ? 'Docs' : TYPES[t][0]}</b><small>${f.length.toLocaleString('en-IN')}</small></button>`; }).join('')}<button data-a="safe" style="--h:${HUES[3]}"><span class="win">${I.lock}</span><b>Safe</b></button><button data-a="open" data-v="bin:" style="--h:${HUES[2]}"><span class="win">${I.bin}</span><b>Bin</b><small>${bin.length || ''}</small></button></div>
  <div class="sec"><h2>Recent</h2></div><div class="row rec">${rec.map(f => `<button data-a="recent" data-v="${f.id}" aria-label="${esc(f.n)}"><span class="ph">${thumb(f)}</span></button>`).join('')}</div>
  <div class="sec"><h2>Marks</h2><div class="wrap">${S.marks.map(m => `<button class="chip" style="--mc:${m.c}" data-a="open" data-v="mark:${m.id}"><i class="dot"></i>${esc(m.n)}<small>${l.filter(f => f.m.includes(m.id)).length}</small></button>`).join('')}<button class="chip" data-a="editmark" data-v="" aria-label="New mark">${I.plus}</button></div></div>
  <div class="sec"><h2>Phone storage</h2><div class="tank" role="img" aria-label="Storage used"><i style="width:${used / total * 100}%"></i></div><p class="sm">${size(left)} free of ${Phone ? size(total) : '128 GB'}${bin.length ? `, ${size(sum(bin))} in the bin` : ''}</p>${subdirs('').map(folderRow).join('')}<button class="ln" data-a="open" data-v="hidden:">${I.eye}<b>Hidden files</b><small>${hiddenOnes().length || 'None'}</small></button><button class="ln" data-a="newfolder" data-v="">${I.plus}<b>New folder</b><span></span></button></div>`;
}
const allDirs = () => memo('dirs', () => { const s = new Set(); [...new Set(every().map(f => f.p)), ...S.folders].filter(Boolean).filter(p => S.me.hidden !== false || !('/' + p).includes('/.')).forEach(p => p.split('/').reduce((a, b) => { const x = a ? a + '/' + b : b; s.add(x); return x; }, '')); return [...s].sort((a, b) => a.localeCompare(b)); });
const tally = () => memo('tally', () => { const m = new Map(), one = new Map(); every().forEach(f => vis(f) && one.set(f.p, (one.get(f.p) || 0) + 1)); one.forEach((n, p) => { while (p) { m.set(p, (m.get(p) || 0) + n); const i = p.lastIndexOf('/'); p = i < 0 ? '' : p.slice(0, i); } }); return m; });
// Files that were hidden by name. Android's own leftovers and hidden system folders are not among them.
const hiddenOnes = () => memo('hidden', () => every().filter(f => f.n[0] === '.' && f.t !== 'misc' && f.t !== 'tmp' && !('/' + f.p).includes('/.') && !/^\.(trashed|pending)-/.test(f.n)));
const subdirs = p => allDirs().filter(d => p ? d.startsWith(p + '/') && !d.slice(p.length + 1).includes('/') : !d.includes('/')), inDir = p => every().filter(f => vis(f)).filter(f => f.p === p || f.p.startsWith(p + '/'));
const folderRow = d => { const c = tally().get(d), n = d.split('/').pop(); return `<button class="ln ${n[0] === '.' ? 'hid' : ''}" data-a="open" data-v="path:${esc(d)}" data-dir="${esc(d)}">${I.folder}<b>${esc(n)}</b><small>${c ? c.toLocaleString('en-IN') : 'Empty'}</small></button>`; };

const dirCell = d => { const n = d.split('/').pop(); return `<button class="ph pf dirc ${n[0] === '.' ? 'hid' : ''}" data-a="open" data-v="path:${esc(d)}" data-dir="${esc(d)}">${I.folder}<b>${esc(n)}</b></button>`; };

/* ---------- lists ---------- */
function query(v) {
  const i = v.indexOf(':'), k = v.slice(0, i), a = v.slice(i + 1), l = live();
  if (k === 'type') { const t = l.filter(f => f.t === a), p = U.fold[a], o = p == null ? t : t.filter(f => f.p === p); return [TYPES[a][0], o.length ? o : t]; } if (k === 'path') return [a.split('/').pop(), every().filter(f => f.p === a && vis(f))];
  if (k === 'sweep') return [SW[a][0], sweepOf(a)]; if (k === 'mark') return [M(a)?.n || 'Mark', l.filter(f => f.m.includes(a))];
  if (k === 'hidden') return ['Hidden files', hiddenOnes()];
  if (k === 'bin') return ['Bin', S.files.filter(f => f.bin)];
  if (k === 'safe') return ['Safe folder', U.open ? S.files.filter(f => f.vault) : []];
  if (k === 'day') return [dayName(+a), l.filter(f => daily(f) && f.d >= +a && day0(f.d) === +a)];
  if (k === 'find') { const q = U.q.trim().toLowerCase(), x = U.qf; return ['Search', q || x ? l.filter(f => (U.hits?.q === q && U.hits.m.has(f.at || f.id) || nameHit(f, q)) && (!x || f.t === x || x === 'week' && now() - f.d < 7 * DAY || x === 'big' && f.s > 100 * MB || x === 'hidden' && isHid(f))) : []]; }
  return ['', []];
}
/* ---------- folders as tabs, on Images, Videos, Documents and the rest ---------- */
// One tab for every folder that holds such files, fullest first. Two folders with the same name also show the one they are in.
function folds(v) {
  if (!v?.startsWith('type:')) return []; const a = v.slice(5), n = new Map(); for (const f of live()) if (f.t === a) n.set(f.p, (n.get(f.p) || 0) + 1); if (n.size < 2) return []; const last = p => p.split('/').pop() || 'Phone storage', same = new Map(); for (const p of n.keys()) same.set(last(p), (same.get(last(p)) || 0) + 1);
  return [...n].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).map(([p, c]) => ({ p, c, n: same.get(last(p)) > 1 && p.includes('/') ? p.split('/').slice(-2).join(' / ') : last(p) }));
}
const foldNow = (v, l = folds(v)) => { const p = U.fold[v?.slice(5)]; return l.some(x => x.p === p) ? p : null; };
function foldTabs(v) { const l = folds(v), at = foldNow(v, l), b = (p, n, c, on) => `<button class="chip ${on ? 'on' : ''}" style="--mc:var(--sun)" role="tab" aria-selected="${on}" data-a="fold" data-v="${esc(p)}">${esc(n)}<small>${c.toLocaleString('en-IN')}</small></button>`; return l.length ? `<div class="row filt folds" role="tablist" aria-label="Folders">${b('*', 'All', l.reduce((s, x) => s + x.c, 0), at == null)}${l.map(x => b('/' + x.p, x.n, x.c, x.p === at)).join('')}</div>` : ''; }
// The new files come in from the side of their tab. The row of tabs stays where it is.
function toFold(v) {
  const t = top(), k = t.slice(5), l = folds(t), pos = p => p == null ? -1 : l.findIndex(x => x.p === p), was = foldNow(t, l), p = v === '*' ? null : v.slice(1), m = $('#main'); if (p === was) return m.scrollTo({ top: 0, behavior: Motion.off ? 'auto' : 'smooth' });
  U.fold[k] = p; U.sel = null; U.n = 0; const y = m.scrollTop; m.scrollTop = 0; U.still = 1; render(1); U.still = 0; const r = $('.folds'), edge = r ? r.offsetTop - (parseFloat(getComputedStyle(r).top) || 0) : 0; m.scrollTop = Math.min(y, edge); const on = r?.querySelector('.on'); if (on) r.scrollTo({ left: on.offsetLeft - (r.clientWidth - on.offsetWidth) / 2, behavior: Motion.off ? 'auto' : 'smooth' }); Motion.run($('#res'), [{ opacity: 0, transform: `translateX(${pos(p) > pos(was) ? 40 : -40}px)` }, { opacity: 1, transform: 'none' }], 240);
}
function nextFold(by) { const t = top(), l = folds(t); if (!l.length || U.sel) return; const all = [null, ...l.map(x => x.p)], n = all[all.indexOf(foldNow(t, l)) + by]; if (n !== undefined) { buzz(6); toFold(n == null ? '*' : '/' + n); } }

/* ---------- words inside files ---------- */
// The phone reads them (TextFinder.java). The preview has a few sample texts.
const nameHit = (f, q) => (f.n + ' ' + f.p + ' ' + TYPES[f.t][0] + ' ' + f.m.map(m => M(m)?.n).join(' ')).toLowerCase().includes(q);
const Words = Phone ? Phone.words : { done: 0, total: 0, on: true, async state(on) { if (on != null) { Words.on = on; } return Words; }, async find(q) { return Words.on ? live().flatMap(f => { const t = sampleWords(f), i = t.toLowerCase().indexOf(q); return i < 0 ? [] : [[f.id, 0, (i > 28 ? '…' : '') + t.slice(Math.max(0, i - 28), i + 110).replace(/\s+/g, ' ')]]; }) : []; }, async read(f) { return sampleWords(f); } };
const canRead = f => /^(jpe?g|png|webp|hei[cf]|bmp|gif|avif|pdf|docx|docm|xlsx|xlsm|pptx|ppsx|odt|ods|odp|epub|txt|text|md|csv|tsv|log|json|xml|html?|rtf|srt|vtt|ics|vcf|eml|ini|cfg|conf|ya?ml)$/i.test(f.n.split('.').pop());
let askT = 0; function askWords() {
  clearTimeout(askT); const q = U.q.trim().toLowerCase(); if (q.length < 2) { U.hits = null; return; } if (U.hits?.q === q && now() - U.hits.t < 4000) return;
  askT = setTimeout(async () => { let l; try { l = await Words.find(q); } catch { return; } if (q !== U.q.trim().toLowerCase() || top() !== 'find:') return; const old = U.hits, m = new Map(l.map(([k, page, t]) => [k, { page, t }])); U.hits = { q, m, t: now() }; if (old?.q === q && old.m.size === m.size || U.sel) return; $('#res').innerHTML = results('find:'); $('#tb').outerHTML = tools('find:'); }, 140);
}
const hitOf = f => top() === 'find:' && U.hits?.q === U.q.trim().toLowerCase() ? U.hits.m.get(f.at || f.id) : null;
const lit = t => { const w = U.q.trim().split(/\s+/).filter(x => x.length > 1).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); return w.length ? t.split(new RegExp(`(${w.join('|')})`, 'gi')).map((x, i) => i % 2 ? `<mark>${esc(x)}</mark>` : esc(x)).join('') : esc(t); };
const readNote = () => !Words.on ? 'Search looks at names only. Turn on words inside files in Settings.' : Words.total > Words.done ? `Reading the words in your files: ${Words.done.toLocaleString('en-IN')} of ${Words.total.toLocaleString('en-IN')}. You can already search.` : '';
const SORT = { date: ['Date', (a, b) => b.d - a.d, 'Newest first', 'Oldest first'], size: ['Size', (a, b) => b.s - a.s, 'Largest first', 'Smallest first'], name: ['Name', (a, b) => a.n.localeCompare(b.n), 'A to Z', 'Z to A'], type: ['Type', (a, b) => a.t.localeCompare(b.t) || a.n.localeCompare(b.n), 'Grouped by type', 'Reversed'] };
// Each place remembers its own order and look: s = sort, f = reversed, g = grid or list
const spot = v => v.startsWith('day:') ? 'day:' : v, how = v => ({ s: /^sweep:(large|junk|tmp)|^dup:/.test(v) ? 'size' : 'date', f: false, ...S.me.how?.[spot(v)] });
const setHow = (v, o) => { (S.me.how ||= {})[spot(v)] = { ...S.me.how[spot(v)], ...o }; };
const sorted = (v, fs) => { const o = how(v), l = [...fs].sort(v === 'bin:' && o.s === 'date' ? (a, b) => b.bin - a.bin : SORT[o.s][1]); if (o.f) l.reverse(); if (v.startsWith('day:')) { const k = Object.keys(SRC); l.sort((a, b) => k.indexOf(a.src) - k.indexOf(b.src)); } return l; };
const dots = f => f.m.map(m => `<i class="dot" style="--mc:${M(m)?.c}"></i>`).join('');
const cell = f => { const on = U.sel?.has(f.id), p = isPic(f) || Phone?.hasThumb(f); return `<button class="ph ${p ? '' : 'pf'} ${on ? 'sel' : ''} ${f.n[0] === '.' && top() !== 'hidden:' ? 'hid' : ''}" data-a="${f.bin ? 'binfile' : 'file'}" data-v="${f.id}" data-long="${f.id}" aria-label="${esc(f.n)}">${thumb(f)}${U.sel ? `<span class="tick">${on ? I.check : ''}</span>` : f.m.length ? `<span class="mk">${dots(f)}</span>` : ''}${f.t === 'video' ? `<em>${I.play}</em>` : f.t === 'image' ? '' : nm(f.n)}</button>`; };
const fileRow = f => { const on = U.sel?.has(f.id); return `<div class="it" data-long="${f.id}"><button class="item ${on ? 'sel' : ''} ${f.n[0] === '.' && top() !== 'hidden:' ? 'hid' : ''}" data-a="${f.bin ? 'binfile' : 'file'}" data-v="${f.id}"><span class="th">${thumb(f)}</span><span>${nm(f.n)}${hitOf(f) ? `<small class="hit">${lit(hitOf(f).t)}</small>` : `<small>${size(f.s)}, ${f.bin ? pl(Math.max(0, 30 - Math.floor((now() - f.bin) / DAY)), 'day') + ' left' : date(f.d)}</small>`}</span>${U.sel ? `<span class="tick">${on ? I.check : ''}</span>` : `<span class="rm">${dots(f)}</span>`}</button>${U.sel ? '' : `<button class="ic dm" data-a="rowmenu" data-v="${f.id}" aria-label="Options for ${esc(f.n)}">${I.more}</button>`}</div>`; };
const asGrid = (v, fs) => how(v).g || (v === 'find:' && U.hits?.m.size && fs.some(hitOf) ? 'list' : fs.length && fs.every(isPic) && v !== 'sweep:large' && v !== 'bin:' && !v.startsWith('path') ? 'grid' : 'list');
const PAGE = 150;
// Dates become headings: one for every day, so a whole day can be picked at once
let names = { d: 0 }; const dayLabel = t => { const k = day0(t), T = day0(now()); if (names.d !== T) names = { d: T }; return names[k] ||= T - k < 6.5 * DAY ? dayName(k) : new Date(k).toLocaleDateString('en-IN', new Date(k).getFullYear() === new Date().getFullYear() ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'long', year: 'numeric' }); };
const groupOf = (v, f) => v.startsWith('day:') ? SRC[f.src] : { date: () => dayLabel(v === 'bin:' ? f.bin : f.d), type: () => TYPES[f.t][0] }[how(v).s]?.() || '';
const inGroup = g => U.list.filter(f => U.day.get(f.id) === g);
const dayRow = g => { const n = U.sel && inGroup(g).every(f => U.sel.has(f.id)); return `<h2 class="day">${U.sel ? `<button data-a="selday" data-v="${esc(g)}" aria-pressed="${n}" aria-label="Select all from ${esc(g)}"><span>${esc(g)}</span><small>${n ? 'Selected' : 'Select all'}</small><span class="tick ${n ? 'on' : ''}">${n ? I.check : ''}</span></button>` : esc(g)}</h2>`; };
// Long lists are drawn a page at a time while you scroll
function chunk(v, a, b) { const l = U.list.slice(a, b); let h = '', last = a ? U.day.get(U.list[a - 1].id) : null, open = 0; for (const f of l) { const g = U.day.get(f.id); if (g !== last || !open) { h += open ? '</div>' : ''; if (g !== last && g) h += dayRow(g); h += `<div class="${U.grid ? 'grid' : 'lst'} ${g === last ? 'cont' : ''}">`; open = 1; last = g; } h += (U.grid ? cell : fileRow)(f); } return h + (open ? '</div>' : ''); }
function more() { const r = $('#res'), v = top(); if (!r || !v || !U.list || U.n >= U.list.length) return; const a = U.n; U.n = Math.min(U.list.length, a + PAGE); const t = document.createElement('div'); t.innerHTML = chunk(v, a, U.n); const c = t.firstElementChild, g = r.lastElementChild; if (c?.classList.contains('cont') && g?.matches('.grid,.lst')) { g.append(...c.children); c.remove(); } r.append(...t.childNodes); }
function results(v) {
  let [, fs] = query(v); const k = v.split(':')[0]; fs = sorted(v, fs);
  const dirs = v.startsWith('path:') ? subdirs(v.slice(5)) : []; U.list = fs; U.grid = asGrid(v, fs) === 'grid'; U.day = new Map(fs.map(f => [f.id, groupOf(v, f)])); U.n = Math.min(fs.length, Math.max(PAGE, U.n));
  if (!fs.length && !dirs.length) { const [a, b] = { safe: ['Nothing in here yet', 'Open any file’s menu and choose Move to safe folder.'], find: U.q || U.qf ? ['No match', Words.total > Words.done && U.q ? 'I’m still reading your files. It may show up a little later.' : 'Try fewer words, part of a name, a mark or a folder.'] : ['', 'Type part of a name, or any words inside a photo, screenshot, scan or document.'], sweep: ['All clear', ''], mark: ['Nothing marked yet', 'Tap Mark on any photo and it shows up here.'], path: ['Empty folder', 'Select files anywhere and move them here.'], hidden: ['Nothing hidden', 'Choose Hide in a file’s menu and it shows up here.'], bin: ['Bin is empty', 'Binned files wait here for 30 days.'] }[k] || ['Nothing here', '']; return `<div class="empty">${k === 'find' && !U.q && !U.qf ? '' : sun(k === 'safe' ? 'shy' : k === 'sweep' ? 'happy' : k === 'find' ? 'hmm' : 'sleep')}<h2>${a}</h2><p>${b}</p></div>`; }
  return (dirs.length ? U.grid ? `<div class="grid">${dirs.map(dirCell).join('')}</div>` : `<div class="sec" style="margin-bottom:14px">${dirs.map(folderRow).join('')}</div>` : '') + chunk(v, 0, U.n);
}
function tools(v) {
  const dup = v.startsWith('dup:'), k = v.split(':')[0], fs = dup ? [] : query(v)[1], g = dup ? how(v).g || 'grid' : asGrid(v, fs), T = (a, x, d = '') => `<button class="link" data-a="${a}" data-v="${d}">${x}</button>`; if (!dup && !fs.length && !(k === 'path' && subdirs(v.slice(5)).length)) return '<div id="tb"></div>';
  return `<div class="tools" id="tb">${dup || !fs.length || U.sel ? '' : T('select', 'Select')}${U.sel ? '' : k === 'bin' ? T('emptybin', 'Empty bin') : v === 'sweep:tmp' ? T('cleartmp', 'Clear all') : k === 'sweep' && fs.every(isPic) ? T('reviewlist', 'One by one') : ''}<i></i>${U.sel ? '' : T('sort', I.sort + SORT[how(v).s][0]).replace('data-a', 'aria-label="Sort by, now ' + SORT[how(v).s][0] + '" data-a') + `<button class="ic" data-a="view" data-v="${g === 'grid' ? 'list' : 'grid'}" aria-label="Show as ${g === 'grid' ? 'a list' : 'a grid'}">${I[g === 'grid' ? 'list' : 'grid']}</button>`}</div>`;
}
function listView(v) {
  if (v.startsWith('dup:')) return dupView(v);
  const [t, fs] = query(v), k = v.split(':')[0], at = foldNow(v);
  const crumb = k === 'path' && v.length > 5 ? `<span class="crumb"><button data-a="tab" data-v="files">Phone storage</button>${v.slice(5).split('/').slice(0, -1).map((x, i, a) => ` / <button data-a="crumb" data-v="${esc(a.slice(0, i + 1).join('/'))}">${esc(x)}</button>`).join('')}</span>` : '';
  return head(esc(t), (at != null ? `<span class="crumb">${esc(['Phone storage', ...at.split('/').filter(Boolean)].join(' / '))}</span><br>` : '') + (crumb && fs.length ? crumb + '<br>' : crumb) + (k !== 'find' && fs.length ? `${pl(fs.length, 'file')}, ${size(sum(fs))}` : ''), 1, k === 'mark' && v !== 'mark:fav' ? `<button class="ic" data-a="editmark" data-v="${esc(v.slice(5))}" aria-label="Edit mark">${I.pen}</button>` : k === 'path' ? `<button class="ic" data-a="newfolder" data-v="${esc(v.slice(5))}" aria-label="New folder">${I.plus}</button><button class="ic" data-a="dirmenu" data-v="${esc(v.slice(5))}" aria-label="Folder options">${I.more}</button>` : k === 'safe' ? `<button class="ic" data-a="back" aria-label="Lock">${I.lock}</button><button class="ic" data-a="safemenu" aria-label="Safe folder options">${I.more}</button>` : '') +
  (k === 'find' ? `<div class="sec" style="margin-bottom:20px"><label class="search">${I.search}<input id="q" type="text" enterkeyhint="search" autocomplete="off" aria-label="Search" placeholder="Names, or words inside files" value="${esc(U.q)}"></label></div><div class="row filt">${[['image', 'Images'], ['video', 'Videos'], ['doc', 'Documents'], ['audio', 'Audio'], ['week', 'This week'], ['big', 'Over 100 MB'], ['hidden', 'Hidden']].map(([a, b]) => `<button class="chip ${U.qf === a ? 'on' : ''}" style="--mc:var(--sun)" data-a="qf" data-v="${a}" aria-pressed="${U.qf === a}">${b}</button>`).join('')}</div><p class="sm" id="rdn">${readNote()}</p>` : '') +
  foldTabs(v) + tools(v) + `<div id="res" style="padding-bottom:${U.sel ? 170 : 24}px">${results(v)}</div>`;
}

/* ---------- render ---------- */
const top = () => U.stack[U.stack.length - 1], actB = (a, i, t, c = '', v = '') => `<button class="act ${c}" data-a="${a}" data-v="${v}"><span>${I[i]}</span>${t}</button>`;
const dark = matchMedia('(prefers-color-scheme: dark)');
function theme() { const l = S.me.look, r = document.documentElement.dataset.theme; $('#app').dataset.look = l !== 'auto' ? l : r || (dark.matches ? 'dark' : 'light'); bars(); }
let barNow = ''; const bars = on => { if (!Phone) return; const s = (on ?? $('#app').dataset.look === 'dark') ? 'DARK' : 'LIGHT'; if (App.viewer?.open && on == null) return; const k = s + !!on; if (k !== barNow) { barNow = k; Capacitor.Plugins.SystemBars?.setStyle({ style: s }).catch(() => {}).then(() => Phone.P.screen({ black: !!on })).catch(() => {}); } };
function render(keep) {
  const G = keep ? null : U.go; U.go = null; V++; if (!keep) U.n = G?.s ? G.s.n : 0; if (!ready) return; if (Phone?.safe.shown && !inSafe()) { App.sound.lock(); Phone.safe.hide(); } theme(); if (top() !== U.pickFor) U.pickFor = null; const m = $('#main'), y = m.scrollTop, v = top(), rows = keep ? [...m.querySelectorAll('.row')].map(e => e.scrollLeft) : G?.s?.r, under = $('#over').classList.contains('on') || $('#scan').classList.contains('on');
  const html = v ? listView(v) : { deck, files: filesTab, sweep }[U.tab](); let glide; if (keep || under) glide = Motion.swap(m, html, keep && !under && !U.still && v); else Motion.scene(m, html, G?.dir || 0);
  if (rows) m.querySelectorAll('.row').forEach((e, i) => { if (rows[i]) e.scrollLeft = rows[i]; }); m.scrollTop = keep ? y : G?.s?.y || 0; glide?.(); if (!v && U.tab === 'deck') ringInit();
  const N = $('#nav'); if (!N.children.length) N.innerHTML = NAV.map(([k, n]) => `<button data-a="tab" data-v="${k}">${n}</button>`).join(''); for (const b of N.children) U.tab === b.dataset.v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); bar(); save();
}
// Where you were on each screen, so going back lands on the same spot
const where = () => U.tab + '>' + U.stack.join('>');
const leaveSpot = () => { const m = $('#main'); U.spots[where()] = { y: m.scrollTop, n: U.n, r: [...m.querySelectorAll('.row')].map(e => e.scrollLeft) }; };
function go(fn, back, dir) { leaveSpot(); const t = NAV.findIndex(x => x[0] === U.tab); fn(); const s = back && U.spots[where()], n = NAV.findIndex(x => x[0] === U.tab); if (!s) delete U.spots[where()]; U.go = { s, dir: dir ?? (n !== t ? Math.sign(n - t) : back ? -1 : 1) }; render(); }
const again = () => { const m = $('#main'); U.go = { dir: 0, s: { n: U.n, y: m.scrollTop, r: [] } }; render(); }; // the same files in another shape
// While you select, the bar on top has the count and the actions
const picked = () => U.sel.size ? `<b>${U.sel.size}</b><small>${size(sum([...U.sel].map(F)))}</small>` : '<small>Tap files to select</small>';
function bar() {
  const n = U.sel?.size, v = top(), B = $('#bar'), k = U.sel ? 'sel' + v + !!n : '', old = B.firstElementChild; if (k && k === B.dataset.k && old) { old.querySelector('.t').innerHTML = picked(); return; } B.dataset.k = k; const up = old?.matches('.selbar'), fab = old?.matches('.fab'), b = (a, i, t, c = '') => `<button class="ic ${c}" data-a="${a}" aria-label="${t}">${I[i]}</button>`;
  if (up && !k) { const g = old; app.append(g); g.inert = true; g.querySelectorAll('[data-a]').forEach(b => b.removeAttribute('data-a')); g.classList.add('leaving'); Motion.run(g, [{ transform: 'none' }, { transform: 'translateY(-100%)' }], 200, { fill: 'forwards' }).then(() => g.remove()); }
  B.innerHTML = !U.sel ? U.tab === 'files' && (!v || v.startsWith('path:') || v === 'type:doc') ? `<button class="fab" data-a="scan" aria-label="Scan a document">${I.scan}</button>` : '' : `<div class="selbar">${b('unsel', 'x', 'Stop selecting')}<div class="t" role="status">${picked()}</div><button class="link" data-a="selall">${n && n === U.list?.length ? 'Clear' : 'All'}</button>${!n ? '' : v === 'bin:' ? b('restore', 'undo', 'Restore') + b('forever', 'boom', 'Delete permanently', 'bad') : v === 'safe:' ? b('sharesel', 'share', 'Share') + b('vout', 'unlock', 'Move out') + b('moresel', 'more', 'More') : v === 'sweep:tmp' ? b('forever', 'boom', 'Delete permanently', 'bad') : b('sharesel', 'share', 'Share') + b('delsel', 'bin', 'Move to bin') + b('moresel', 'more', 'More')}</div>`;
  const e = B.firstElementChild; if (e?.matches('.selbar') && !up) Motion.run(e, [{ transform: 'translateY(-100%)' }, { transform: 'none' }], 260); else if (e?.matches('.fab') && !fab) Motion.run(e, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], 260);
}

/* ---------- messages ---------- */
let tt, tu;
function toast(t, undo) { const e = $('#toast'); tu = undo; e.innerHTML = `<span>${esc(t)}</span>${undo ? '<button data-a="toastundo">Undo</button>' : ''}`; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 4500); }

/* ---------- file operations ---------- */
const snap = ids => ids.map(id => { const f = F(id); return [id, { ...f, m: [...f.m] }]; });
const putBack = s => { s.forEach(([id, o]) => { const f = F(id); if (!f) return S.files.push(o); const { p, n, bin, m, rev, safe, vault } = o; Object.assign(f, { p, n, bin, m, rev, safe, vault }); }); V++; };
// Undo also puts a photo back into the viewer it was deleted from
const viewSpot = l => { const r = R, i = r?.i; return () => { if (r && R === r && r.mode === 'view') { r.i = Math.min(i, r.ids.length); r.ids.splice(r.i, 0, ...l); drawR(); } }; };
function toBin(ids) { App.sound.gone(ids); const s = snap(ids), again = viewSpot(ids); ids.forEach(id => F(id).bin = now()); U.sel = null; buzz(20); render(1); App.leafDone(); toast(`Moved ${pl(ids.length, 'file')} to the bin`, () => { putBack(s); render(1); again(); }); }
// Deleting for good leaves the screen at once, but the files are only erased when the Undo message is over.
// If the app is closed in between, they are simply still there.
let doomed = null;
const flush = () => { if (!doomed) return; const { gone, t } = doomed; doomed = null; clearTimeout(t); gone.forEach(f => f.url && URL.revokeObjectURL(f.url)); if (Phone) { Phone.erase(gone); Phone.keepOut(null); } };
function forever(ids) {
  flush(); const again = viewSpot(ids), set = new Set(ids), gone = S.files.filter(f => set.has(f.id)); App.sound.gone(ids); S.files = S.files.filter(f => !set.has(f.id)); Phone?.keepOut(gone); doomed = { gone, t: setTimeout(flush, 5000) }; U.sel = null; buzz(20); render(1); App.leafDone();
  const me = doomed; toast(`Deleted ${pl(gone.length, 'file')} permanently`, () => { if (doomed !== me) return; clearTimeout(me.t); doomed = null; Phone?.keepOut(null); S.files.push(...gone); render(1); again(); });
}
const nid = () => Phone ? Phone.nid() : S.files.reduce((n, f) => Math.max(n, f.id), 0) + 1;
const free = (n, p) => { let i = 1, x = n; const d = n.lastIndexOf('.'), a = d > 0 ? n.slice(0, d) : n, e = d > 0 ? n.slice(d) : ''; while (S.files.some(f => !f.bin && !f.vault && f.p === p && f.n === x)) x = `${a} (${i++})${e}`; return x; };

/* ---------- sheets ---------- */
// Menus open where your finger is: next to the button you tapped or the file you held. Only a message that comes by itself,
// such as "saved", rises from the bottom. While one is open, whatever follows stays in the same place.
let tapped = null, popAt = null, closed = 0, opened = 0;
const sheet = h => {
  const v = $('#veil'), open = v.classList.contains('on'), t = performance.now(), old = v.firstElementChild; if (!open) popAt = tapped && t - tapped.t < 700 ? tapped.r : t - closed < 150 ? popAt : null; const h0 = open && old?.offsetHeight, y0 = open && old?.offsetTop;
  Motion.swap(v, popAt ? `<div class="pop" role="dialog" aria-modal="true">${h}</div>` : `<div class="sheet" role="dialog" aria-modal="true"><i class="grab"></i>${h}</div>`); const s = v.firstElementChild; if (popAt) place(s); if (!open) { opened = t; void s.offsetWidth; v.classList.add('on'); }
  else if (h0 && Math.abs(h0 - s.offsetHeight) > 2) Motion.run(s, popAt ? [{ height: h0 + 'px', top: y0 + 'px' }, { height: s.offsetHeight + 'px', top: s.style.top }] : [{ height: h0 + 'px' }, { height: s.offsetHeight + 'px' }], 200);
  setTimeout(() => v.classList.contains('on') && $('#veil #nm')?.focus({ preventScroll: true }), open ? 60 : 220);
};
function place(s) {
  const v = $('#veil'), c = getComputedStyle(v), W = v.clientWidth, H = v.clientHeight, T = (parseFloat(c.scrollPaddingTop) || 0) + 8, B = H - (parseFloat(c.scrollPaddingBottom) || 0) - 8, a = popAt; s.style.maxHeight = B - T + 'px'; const w = s.offsetWidth, h = s.offsetHeight, mx = a.x + a.w / 2, my = a.y + a.h / 2;
  const x = Math.max(10, Math.min(W - w - 10, mx > W / 2 ? a.x + a.w - w : a.x)), below = a.y + a.h + 4, above = a.y - h - 4, y = Math.max(T, below + h <= B ? below : above >= T ? above : B - h); s.style.left = x + 'px'; s.style.top = y + 'px'; s.style.transformOrigin = `${Math.max(0, Math.min(w, mx - x))}px ${Math.max(0, Math.min(h, my - y))}px`;
}
addEventListener('resize', () => { const s = $('#veil.on .pop'); if (s) place(s); });
const shut = () => { const s = $('#veil .sheet'); if (s) s.style.transform = ''; if ($('#veil').classList.contains('on')) closed = performance.now(); $('#veil').classList.remove('on'); pad = null; };
{ let y = 0, s = null, t = 0; const v = $('#veil'), end = e => { if (!s) return; const d = e.clientY - y, q = d / Math.max(1, performance.now() - t), x = s; s = null; x.style.transition = ''; if (e.type === 'pointerup' && (d > 90 || q > .5 && d > 20)) return A.shut(); x.style.transform = ''; };
  v.addEventListener('pointerdown', e => { if (!e.target.closest('.grab')) return; s = v.firstElementChild; y = e.clientY; t = performance.now(); s.style.transition = 'none'; try { v.setPointerCapture(e.pointerId); } catch {} }); v.addEventListener('pointermove', e => { if (s) s.style.transform = `translateY(${Math.max(0, e.clientY - y)}px)`; }); v.addEventListener('pointerup', end); v.addEventListener('pointercancel', end); }
const opt = (a, v, i, t, s = '', c = '') => `<button class="opt ${c}" data-a="${a}" data-v="${esc(v)}">${i}<span>${t}${s ? `<small>${s}</small>` : ''}</span></button>`;
let pickCb = null, act = null; // what the open sheet acts on
// Delete means the bin, with one question. Deleting for good is a choice of its own in the ⋮ menu.
function delSheet(ids, done) { act = { ids, done }; const f = ids.length === 1 && F(ids[0]); sheet(`<h2>Move ${f ? { image: 'this photo', video: 'this video', audio: 'this audio' }[f.t] || 'this file' : pl(ids.length, 'file')} to the bin?</h2><p class="sm">You can restore ${f ? 'it' : 'them'} for 30 days.</p><div class="two"><button class="btn" data-a="shut">Cancel</button><button class="btn go" data-a="dobin">Move to bin</button></div>`); }
function sureSheet(ids, done) { act = { ids, done }; sheet(`<h2>Delete ${pl(ids.length, 'file')} permanently?</h2><p>This frees ${size(sum(ids.map(F)))}. You can’t get ${ids.length === 1 ? 'it' : 'them'} back.</p><div class="two"><button class="btn" data-a="shut">Cancel</button><button class="btn bad" data-a="doforever">Delete</button></div>`); }
function markSheet(ids) { act = { ids }; sheet(`<h2>${ids.length > 1 ? `Mark ${ids.length} files` : 'Mark as'}</h2><div class="wrap">${S.marks.map(m => { const on = ids.every(i => F(i).m.includes(m.id)); return `<button class="chip ${on ? 'on' : ''}" style="--mc:${m.c}" data-a="tmark" data-v="${m.id}" aria-pressed="${on}"><i class="dot"></i>${esc(m.n)}</button>`; }).join('')}<button class="chip" data-a="editmark" data-v="">${I.plus}New</button></div><button class="btn go" data-a="markdone">Done</button>`); }
function dirSheet(ids, copy, at = '', dir) {
  act = { ids, copy, at, dir }; const n = dir ? `“${esc(dir.split('/').pop())}”` : pl(ids.length, 'file'), sub = subdirs(at).filter(d => d !== dir);
  sheet(`<div class="bar" style="margin:0 -12px"><button class="ic" data-a="pickup" ${at ? '' : 'disabled'} aria-label="Up one folder">${I.back}</button><h2>${pickCb ? 'Save in' : `${copy ? 'Copy' : 'Move'} ${n} to`}</h2><span></span><button class="ic" data-a="picknew" aria-label="New folder">${I.plus}</button></div><p class="sm">${at ? 'Phone storage / ' + esc(at.replaceAll('/', ' / ')) : 'Phone storage'}</p><div class="opts pickl">${sub.map(d => `<button class="opt" data-a="pickin" data-v="${esc(d)}">${I.folder}<span>${esc(d.split('/').pop())}</span></button>`).join('') || '<p class="sm" style="padding:14px 0">No folders inside this one.</p>'}</div><div class="two"><button class="btn" data-a="shut">Cancel</button><button class="btn go" data-a="todir" ${at || dir ? '' : 'disabled'}>${pickCb ? 'Save' : copy ? 'Copy' : 'Move'} here</button></div>`);
}
const fcap = f => `<div class="fcap"><span class="th">${thumb(f)}</span><div><h2>${esc(f.n)}</h2><small>${size(f.s)}, ${date(f.d)}</small></div></div>`;
// The one menu for files: from a long press or the ⋮ button. In the viewer it leaves out what the icons below the photo already do.
function menu(ids) {
  if (F(ids[0])?.vault) return outMenu(ids);
  const l = ids.map(F), f = l.length === 1 && l[0], hid = l.every(x => x.n[0] === '.'), pics = l.every(x => x.t === 'image'), view = R?.mode === 'view'; act = { ids };
  sheet(`${f ? '' : `<h2>${l.length} files, ${size(sum(l))}</h2>`}${view ? '' : `<div class="acts">${actB('share', 'share', 'Share')}${actB('amark', 'marks', 'Mark')}${actB('amove', 'move', 'Move')}${actB('adel', 'bin', 'Bin', 'b')}</div>`}<div class="opts">${f ? opt('openw', '', I.open, 'Open with') : ''}${opt('acopy', '', I.copy, 'Copy to')}${view ? opt('amove', '', I.move, 'Move to') : ''}${f ? opt('arename', '', I.pen, 'Rename') : ''}${f && f.t === 'image' && !view ? opt('aedit', '', I.edit, 'Edit') : ''}${f && (f.t === 'image' || f.t === 'audio') ? opt('useas', '', f.t === 'audio' ? I.bell : I.wall, f.t === 'audio' ? 'Use as ringtone' : 'Use as wallpaper') : ''}${f && canRead(f) ? opt('atext', '', I.text, 'Copy text') : ''}${pics ? opt('topdf', '', I.pdf, 'Turn into a PDF') : ''}${f && f.blob && App.dl ? opt('todl', '', I.down, 'Save to this device') : ''}${f && f.t === 'zip' ? opt('unzip', f.id, I.zip, 'Extract here') : opt('azip', '', I.zip, 'Compress to zip')}${opt('tosafe', '', I.lock, 'Move to safe folder')}${opt('ahide', '', I.eye, hid ? 'Unhide' : 'Hide')}${f ? opt('info', '', I.info, 'File info') : ''}${opt('aforever', '', I.boom, 'Delete permanently', '', 'bad')}</div>`);
}
const binMenu = ids => { act = { ids }; sheet(`<div class="opts">${opt('dorestore', '', I.undo, 'Restore')}${ids.length === 1 ? opt('binopen', '', I.eye, 'Open') : ''}${opt('aforever', '', I.boom, 'Delete permanently', '', 'bad')}</div>`); }, tmpMenu = ids => { act = { ids }; sheet(`<div class="opts">${opt('aforever', '', I.boom, 'Delete permanently', '', 'bad')}</div>`); }, outMenu = ids => { act = { ids }; const view = R?.mode === 'view'; sheet(`<div class="opts">${opt('outgo', '', I.unlock, 'Move out')}${ids.length === 1 ? opt('openw', '', I.open, 'Open with') : ''}${view ? '' : opt('share', '', I.share, 'Share')}${ids.length === 1 && canRead(F(ids[0])) ? opt('atext', '', I.text, 'Copy text') : ''}${ids.length === 1 ? opt('info', '', I.info, 'File info') : ''}${opt('aforever', '', I.boom, 'Delete permanently', '', 'bad')}</div>`); };
// Holding a file only selects it. Its menu is the ⋮ at the end of a row, or the ⋮ on top once something is selected.
// Keep holding and slide over other files to select them too.
let slideFrom = null;
function longPress(id) { const had = U.sel ? new Set(U.sel) : new Set(); (U.sel ||= new Set()).add(id); buzz(20); render(1); slideFrom = { i: U.list.findIndex(f => f.id === id), last: -1, had, x: 0, y: 0, t: 0 }; }
function slideTo(x, y) {
  const s = slideFrom, m = $('#main'), b = m.getBoundingClientRect(); s.x = x; s.y = y; if (!s.t) { const step = () => { if (slideFrom !== s) return; const v = s.y < b.top + 110 ? s.y - b.top - 110 : s.y > b.bottom - 90 ? s.y - b.bottom + 90 : 0; if (v) { m.scrollTop += Math.max(-16, Math.min(16, v / 5)); reach(); } s.t = requestAnimationFrame(step); }; s.t = requestAnimationFrame(step); } reach();
  function reach() { const e = document.elementFromPoint(s.x, Math.max(b.top + 70, Math.min(b.bottom - 4, s.y)))?.closest?.('#res [data-long]'), k = e ? U.list.findIndex(f => f.id === +e.dataset.long) : -1; if (k < 0 || k === s.last) return; const was = U.sel, lo = Math.min(s.i, k), hi = Math.max(s.i, k); s.last = k; U.sel = new Set(s.had); for (let n = lo; n <= hi; n++) U.sel.add(U.list[n].id); const l = [...new Set([...was, ...U.sel])].filter(v => was.has(v) !== U.sel.has(v)); if (l.length) { buzz(5); mend(l); } }
}
const rowMenu = id => ({ 'bin:': binMenu, 'sweep:tmp': tmpMenu, 'safe:': outMenu }[top()] || menu)([id]);
const moreSheet = f => menu([f.id]);
const tog = (a, on, t, s = '') => `<button class="opt" data-a="${a}" aria-pressed="${!!on}"><span style="flex:1">${t}${s ? `<small>${s}</small>` : ''}</span><i class="tgl ${on ? 'on' : ''}"></i></button>`;
function shareSheet(ids) { const l = ids.map(F), pic = l.some(f => f.t === 'image'); act = { ids, o: act?.o || { loc: 1 } }; const o = act.o, sz = sum(l) * (o.small && pic ? .22 : 1); sheet(`<h2>Share ${l.length === 1 ? esc(l[0].n) : pl(l.length, 'file')}</h2><p class="sm">${o.small && pic ? 'About ' : ''}${size(sz)} will be sent</p><div class="opts">${pic ? tog('so:loc', o.loc, 'Remove location', 'So nobody sees where a photo was taken') + tog('so:small', o.small, 'Make photos smaller', 'Quicker to send, a little less detail') : ''}${l.length > 1 ? tog('so:zip', o.zip, 'Send as one zip') : ''}</div><button class="btn go" data-a="sharego">Choose app</button><button class="btn" data-a="shut">Cancel</button>`); }
const APPS = { image: ['Gallery', 'Photo editor', 'Browser'], video: ['Video player', 'Gallery', 'Video editor'], doc: ['Document viewer', 'Office app', 'Drive viewer'], audio: ['Music player', 'Voice recorder'], apk: ['Package installer'], zip: ['Somewhere', 'Archive app'], misc: ['Text viewer'], tmp: ['Text viewer'] };
function openSheet() { const f = one(), d = S.me.def?.[f.t]; sheet(`<h2>Open with</h2><p class="sm">Example apps. Your phone lists the ones you have.</p><div class="opts">${APPS[f.t].map(a => `<button class="opt" data-a="openin" data-v="${a}"><span class="th" style="width:40px;height:40px">${a[0]}</span><span>${a}${d === a ? '<small>Used every time</small>' : ''}</span></button>`).join('')}</div>${tog('always', act.al, 'Always use my choice')}<button class="btn" data-a="shut">Cancel</button>`); }
function useSheet() { const f = one(); sheet(f.t === 'audio' ? `<h2>Use as</h2><div class="opts">${[['bell', 'Ringtone'], ['clock', 'Alarm sound'], ['marks', 'Notification sound']].map(([i, t]) => opt('setas', t, I[i], t)).join('')}</div><button class="btn" data-a="shut">Cancel</button>` : `<h2>Use as</h2><div class="wp"><img alt="" src="${esc(src(f))}"><b>${new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: false })}</b></div><div class="opts">${[['wall', 'Home screen', 'home screen wallpaper'], ['lock', 'Lock screen', 'lock screen wallpaper'], ['copy', 'Both screens', 'wallpaper on both screens'], ['image', 'Contact photo', 'chosen contact’s photo']].map(([i, t, v]) => opt('setas', v, I[i], t)).join('')}</div><button class="btn" data-a="shut">Cancel</button>`); }
function infoSheet() { const f = one(), e = f.n.lastIndexOf('.') > 0 ? f.n.split('.').pop().toUpperCase() : 'None', px = f.px || (!Phone && f.t === 'image' ? f.src === 'Screenshots' ? '1080 × 2412' : f.src === 'WhatsApp' ? '1200 × 1600' : '3072 × 4096' : ''); sheet(`<h2>File info</h2><dl>${[['Name', f.n], ['Type', `${TYPES[f.t][0].replace(/s$/, '')}, ${e}`], ['Size', `${size(f.s)} (${Math.round(f.s).toLocaleString('en-IN')} bytes)`], px && ['Resolution', px], ['Modified', `${date(f.d)}, ${time(f.d)}`], ['Location', f.vault ? `Safe folder. Goes back to ${f.p || 'Phone storage'}` : `/storage/emulated/0${f.p ? '/' + f.p : ''}`], ['Marks', f.m.map(m => M(m)?.n).join(', ') || 'None'], !f.vault && ['Hidden', isHid(f) ? 'Yes' : 'No']].filter(Boolean).map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl><div class="two">${f.vault ? '<span></span>' : '<button class="btn" data-a="cpath">Copy path</button>'}<button class="btn go" data-a="shut">Done</button></div>`); }
function dirMenu(d) { const f = Phone ? every().filter(x => x.p === d || x.p.startsWith(d + '/')) : inDir(d), n = d.split('/').pop(); act = { dir: d, ids: f.map(x => x.id) }; sheet(`<h2>${esc(n)}</h2><p class="sm">${pl(f.length, 'file')}, ${size(sum(f))}</p><div class="opts">${opt('newfolder', d, I.plus, 'New folder inside')}${opt('drename', '', I.pen, 'Rename')}${opt('dmove', '', I.move, 'Move to')}${f.length ? opt('dzip', '', I.zip, 'Compress to zip') : ''}${opt('dhide', '', I.eye, n[0] === '.' ? 'Unhide' : 'Hide')}${opt('ddel', '', I.bin, 'Delete', '', 'bad')}</div>`); }
function reDir(a, b) { if (Phone) Phone.renameDir(a, b); const m = p => p === a ? b : p.startsWith(a + '/') ? b + p.slice(a.length) : p; S.files.forEach(f => f.p = m(f.p)); S.folders = S.folders.map(m); if (!S.folders.includes(b)) S.folders.push(b); U.stack = U.stack.map(v => v.startsWith('path:') ? 'path:' + m(v.slice(5)) : v); }
/* ---------- safe folder ---------- */
// The phone does the locking (SafeCore.java). In the browser preview it is only pretended, with a stored fingerprint of the PIN.
const N = 6; let pad = null, padT = 0;
const mix = async t => { try { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('koma' + t)))].map(x => x.toString(16)).join(''); } catch { return 'p' + t; } };
const Safe = Phone ? Phone.safe : { ready: false, state: async () => ({ exists: !!S.pin6, wait: 0, canFinger: false, finger: false }), async open(pin, make) { const h = await mix(pin); await new Promise(r => setTimeout(r, 160)); if (make) { S.pin6 = h; save(); } else if (h !== S.pin6) throw Object.assign(new Error('Not that one. Try again'), { code: 'PIN' }); }, async renew(pin) { S.pin6 = await mix(pin); save(); }, show: async () => 0, hide() {}, async wipe() { S.pin6 = null; S.files = S.files.filter(f => !f.vault); Safe.ready = false; } };
const leafOf = l => { if (l.includes(App.leafFile()?.id)) App.leaf(); }, inSafe = () => U.open && top() === 'safe:', waits = s => s > 90 ? `${Math.ceil(s / 60)} minutes` : `${s} seconds`;
function drawPad(bad) {
  const p = pad, open = p.mode === 'open', wait = p.until > now() ? Math.ceil((p.until - now()) / 1000) : 0; clearTimeout(padT); if (wait) padT = setTimeout(() => pad === p && drawPad(), 1000);
  const t = wait ? `Too many tries. Wait ${waits(wait)}` : bad || (p.busy ? open ? 'Opening' : 'Locking the door' : p.mode === 'new' ? 'Without it, nobody can open these files. Not even this app.' : p.mode === 'again' ? 'Just to be sure' : `${esc(S.me.sun)} won’t look. Enter your PIN`);
  sheet(`<div class="pad ${bad ? 'bad' : ''} ${p.busy ? 'busy' : ''}">${sun(bad || wait ? 'hmm' : 'shy')}<h2>${p.mode === 'new' ? 'Choose a 6-digit PIN' : p.mode === 'again' ? 'Type it once more' : 'Safe folder'}</h2><p class="sm" role="status">${t}</p><div class="pins" aria-label="${p.buf.length} of ${N} digits">${Array.from({ length: N }, (_, i) => `<i class="${i < p.buf.length ? 'on' : ''}"></i>`).join('')}</div><div class="kp">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-a="pk" data-v="${n}" ${wait || p.busy ? 'disabled' : ''}>${n}</button>`).join('')}${p.finger ? `<button data-a="pkf" aria-label="Use your fingerprint">${I.finger}</button>` : '<button data-a="shut" style="font-size:15px">Cancel</button>'}<button data-a="pk" data-v="0" ${wait || p.busy ? 'disabled' : ''}>0</button><button data-a="pk" data-v="x" aria-label="Delete digit">${I.del}</button></div>${open && !p.busy ? '<button class="link" data-a="forgot">Forgot your PIN?</button>' : ''}</div>`);
}
// Asks for the PIN or the fingerprint, then goes on. `fresh`: only a new PIN is asked for.
async function askPin(cb, fresh) {
  let s; try { s = await Safe.state(); } catch (e) { return toast(e.message); } pad = { mode: fresh || !s.exists ? 'new' : 'open', fresh, buf: '', cb, until: now() + (s.wait || 0) * 1000, finger: s.exists && !fresh && s.finger, can: s.canFinger }; drawPad(); if (pad.finger) A.pkf();
}
const passed = p => { pad = null; Safe.ready = true; if (p.fresh || p.mode === 'open' || !p.can) { shut(); return p.cb(); } act = { cb: p.cb }; sheet(`<div class="pad">${sun('happy')}<h2>Use your fingerprint too?</h2><p class="sm">Your PIN always works as well.</p><div class="two" style="width:100%"><button class="btn" data-a="fingerno">Not now</button><button class="btn go" data-a="fingeryes">Use fingerprint</button></div></div>`); };
async function key(v) {
  const p = pad; if (!p || p.busy || p.until > now()) return; p.buf = v === 'x' ? p.buf.slice(0, -1) : (p.buf + v).slice(0, N); buzz(6); if (p.buf.length < N) return drawPad();
  const pin = p.buf; if (p.mode === 'new') { p.first = pin; p.buf = ''; p.mode = 'again'; return drawPad(/^(\d)\1+$/.test(pin) || '01234567890 09876543210'.includes(pin) ? 'That one is easy to guess. Type it again if you’re sure' : ''); }
  if (p.mode === 'again' && pin !== p.first) { p.buf = p.first = ''; p.mode = 'new'; return drawPad('Those didn’t match. Start again'); }
  p.busy = 1; drawPad(); await new Promise(r => setTimeout(r, 60)); let err; try { p.fresh ? await Safe.renew(pin) : await Safe.open(pin, p.mode === 'again'); } catch (e) { err = e; } p.busy = 0; p.buf = p.first = ''; if (pad !== p) return; if (!err) return passed(p);
  buzz([20, 40, 20]); if (err.code === 'WAIT') p.until = now() + (err.data?.wait || 30) * 1000; if (p.mode === 'again') p.mode = 'new'; drawPad(err.code === 'WAIT' ? '' : err.message);
}
async function openSafe() { let bad = 0; try { bad = await Safe.show(); } catch (e) { return toast(e.message); } go(() => { U.sel = null; U.open = true; U.stack = ['safe:']; }); if (bad) toast(`${pl(bad, 'locked file')} couldn’t be read. Nothing was deleted`); }
async function safeMenu() { const at = tapped; let s; try { s = await Safe.state(); } catch (e) { return toast(e.message); } if (at) at.t = performance.now(); act = { finger: s.finger }; sheet(`<div class="opts">${s.canFinger ? tog('fingerset', s.finger, 'Open with fingerprint') : ''}${opt('newpin', '', I.pen, 'Change PIN')}${opt('select', '', I.check, 'Select files')}</div>`); }
function forgotSheet(sure) { pad = null; act = { sure }; sheet(`<h2>Forgot your PIN?</h2><p>Nobody can recover it. If your fingerprint opens the folder, go in and choose Change PIN in the ⋮ menu.</p><p class="sm">Otherwise you can delete the safe folder with everything in it, and start a new one.</p><div class="two"><button class="btn" data-a="shut">Cancel</button><button class="btn bad" data-a="safewipe">${sure ? 'Tap again to delete all' : 'Delete it all'}</button></div>`); }
function nameSheet(t, val, btn, fn) { act = { ...act, fn }; sheet(`<h2>${t}</h2><input class="txt" id="nm" type="text" maxlength="80" autocomplete="off" aria-label="Name" value="${esc(val)}"><div class="two"><button class="btn" data-a="shut">Cancel</button><button class="btn go" data-a="okname">${btn}</button></div>`); }
let em = null;
function editMark(id, after) { const m = M(id); em = { id, c: m?.c || HUES[S.marks.length % 6], after }; sheet(`<h2>${m ? 'Edit mark' : 'New mark'}</h2><input class="txt" id="nm" type="text" maxlength="18" autocomplete="off" aria-label="Mark name" placeholder="Receipts, Gym, Goa trip" value="${esc(m?.n || '')}"><div class="sw8" id="cols">${HUES.map(c => `<button style="--mc:${c}" class="${c === em.c ? 'on' : ''}" data-a="mcol" data-v="${c}" aria-label="Colour ${c}"></button>`).join('')}</div><div class="two"><button class="btn" data-a="shut">Cancel</button><button class="btn go" data-a="savemark">${m ? 'Save mark' : 'Add mark'}</button></div>${m ? `<button class="link" data-a="delmark" data-v="${id}">Remove this mark. Files stay where they are.</button>` : ''}`); }
function meSheet() { const p = S.me; sheet(`<h2>Settings</h2><div class="two"><label class="sm">Your name<input class="txt" id="pn" type="text" maxlength="12" autocomplete="off" value="${esc(p.name)}"></label><label class="sm">Your sun’s name<input class="txt" id="sn" type="text" maxlength="12" autocomplete="off" value="${esc(p.sun)}"></label></div><div class="seg">${[['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']].map(([k, t]) => `<button class="${p.look === k ? 'on' : ''}" data-a="look" data-v="${k}" aria-pressed="${p.look === k}">${t}</button>`).join('')}</div><div class="opts">${tog('hidden', p.hidden !== false, 'Show hidden files', 'Names that start with a dot')}${tog('words', Words.on, 'Search words inside files', 'Read on this phone only')}${Phone ? '' : opt('pick', '', I.image, 'Try with your photos', 'They stay on this device') + opt('reset', '', I.undo, 'Reset sample files')}</div><button class="btn go" data-a="meok">Done</button>${Phone ? `<p class="sm" style="text-align:center">Somewhere ${esc(Phone.info.version || '')}. Your files never leave this phone.</p>` : ''}`); }

/* ---------- review and viewer ---------- */
function openReview(ids, title, day) { if (!ids.length) return; R = { ids, i: 0, log: [], title, day, mode: 'review' }; drawR(); }
function openView(id, ids, o) { R = { ids: [...ids], i: Math.max(0, ids.indexOf(id)), mode: 'view', from: id, log: [], ...o }; drawR(); }
function closeR() {
  const r = R, o = $('#over'); R = null; const land = App.viewer.shut(); if (!land) Motion.bye(o); o.classList.remove('on'); o.innerHTML = ''; render(1);
  if (r?.mode === 'view') { const f = r.ids[r.i], e = () => $(`#main [data-long="${f}"]`) || $(`#main [data-a=recent][data-v="${f}"]`) || $(`#main [data-a=dupopen][data-v="${f}"]`); if (f !== r.from) e()?.scrollIntoView({ block: 'nearest' }); land?.(e()?.querySelector('img')); }
}
const pic = f => `<img alt="${esc(f.n)}" src="${esc(src(f))}">${f.t === 'video' ? `<span class="play">${I.play}</span>` : ''}`;
const cap = f => f.m.length ? f.m.map(m => `<span><i class="dot" style="--mc:${M(m)?.c}"></i>${esc(M(m)?.n)}</span>`).join('') : f.t === 'image' ? `${SRC[f.src] || 'Phone'}, ${now() - f.d < 7 * DAY ? dayName(f.d) : date(f.d)}` : `${esc(f.n)}, ${size(f.s)}`;
function drawR() {
  const o = $('#over'), first = !o.classList.contains('on'); o.classList.add('on'); if (R.mode === 'view') { R.ids = R.ids.filter(F); return R.ids.length ? App.viewer.draw(R) : closeR(); } if (R.i >= R.ids.length) return finish();
  const f = F(R.ids[R.i]), nx = F(R.ids[R.i + 1]), n = R.ids.length;
  Motion.swap(o, `<div class="rev"><div class="top"><button class="ic" data-a="closer" aria-label="Close">${I.x}</button><div class="line" role="img" aria-label="Photo ${R.i + 1} of ${n}"><i style="width:${R.i / n * 100}%"></i><span class="mini" style="left:${R.i / n * 100}%">${sun('ok')}</span></div><button class="ic" data-a="rundo" ${R.i ? '' : 'disabled'} aria-label="Undo">${I.undo}</button></div>
  <div class="stage">${nx ? `<div class="card nx" aria-hidden="true">${pic(nx)}</div>` : ''}<div class="card" id="card">${pic(f)}</div><b class="lab k">Keep</b><b class="lab b">Bin</b><b class="lab w">Later</b></div>
  <div class="cap" id="cap">${cap(f)}</div><div class="acts">${actB('rbin', 'bin', 'Bin', 'b')}${actB('rlater', 'later', 'Later')}${actB('rmark', 'marks', 'Mark')}${actB('rkeep', 'check', 'Keep', 'k')}</div></div>`); if (first) Motion.rise(o);
  drag($('#card'));
}
const labs = () => Object.fromEntries(['k', 'b', 'w'].map(k => [k, $(`.lab.${k}`)]));
function drag(c) {
  let x0, y0, dx = 0, dy = 0, on = 0; const L = labs(), N = $('.nx'), up = () => dy < 0 && -dy > Math.abs(dx), q = v => Math.max(0, Math.min(1, v / 80));
  c.onpointerdown = e => { if (c.dataset.out) return; on = 1; dx = dy = 0; x0 = e.clientX; y0 = e.clientY; try { c.setPointerCapture(e.pointerId); } catch {} c.style.transition = 'none'; };
  c.onpointermove = e => { if (!on) return; dx = e.clientX - x0; dy = e.clientY - y0; const u = up(); c.style.transform = u ? `translateY(${dy}px)` : `translateX(${dx}px) rotate(${dx / 40}deg)`; $('.mini')?.style.setProperty('--ex', Math.max(-7, Math.min(7, dx / 12))); $('.mini')?.style.setProperty('--ey', Math.max(-6, Math.min(8, 5 + dy / 14))); L.k.style.opacity = u ? 0 : q(dx); L.b.style.opacity = u ? 0 : q(-dx); L.w.style.opacity = u ? q(-dy) : 0; if (N) N.style.opacity = q(Math.max(Math.abs(dx), -dy)) * .6; };
  c.onpointerup = c.onpointercancel = e => { if (!on) return; on = 0; c.style.transition = 'transform .25s'; if (e.type === 'pointerup') { if (up() && dy < -90) return decide('w'); if (!up() && Math.abs(dx) > 90) return decide(dx > 0 ? 'k' : 'b'); } c.style.transform = ''; Object.values(L).forEach(l => l.style.opacity = 0); if (N) N.style.opacity = 0; };
}
function decide(a) {
  const c = $('#card'); if (!R || !c || c.dataset.out) return; c.dataset.out = 1; const f = F(R.ids[R.i]), N = $('.nx');
  R.log[R.i] = { a, was: { rev: f.rev, bin: f.bin, safe: f.safe } };
  if (a === 'k') { f.rev = 'keep'; if (!R.day) f.safe = 1; } else if (a === 'b') f.bin = now(); // 'w' (later) changes nothing: the photo waits here for next time
  buzz(a === 'b' ? 22 : 10); save(); Object.entries(labs()).forEach(([k, l]) => l.style.opacity = +(k === a)); c.style.transition = 'transform .28s ease-in,opacity .28s'; c.style.opacity = 0; c.style.transform = a === 'w' ? 'translateY(-70%)' : `translateX(${a === 'k' ? 110 : -110}%)`; if (N) { N.style.transition = 'transform .28s,opacity .28s'; N.style.transform = 'none'; N.style.opacity = 1; }
  const r = R; setTimeout(() => { if (R === r) { R.i++; drawR(); } }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 280);
}
function finish() {
  const n = a => R.log.filter(l => l?.a === a).length, bin = R.ids.map(F).filter((f, i) => f && R.log[i]?.a === 'b'); R.fin = 1;
  Motion.scene($('#over'), `<div class="fin"><div class="rise">${sun('happy')}</div><h1>${n('w') ? 'Good progress' : R.day ? `${esc(R.title)} is clear` : 'All done'}</h1><p>${n('w') ? 'The rest can wait.' : n('b') > n('k') ? 'That’s a lot lighter.' : 'A lovely set to keep.'}</p><p>${[n('k') && `${n('k')} kept`, n('w') && `${n('w')} for later`, n('b') && `${n('b')} in the bin, ${size(sum(bin))}`].filter(Boolean).join('<br>')}</p><button class="btn go" data-a="closer">Done</button><button class="link" data-a="rundo">Undo last</button></div>`, 0, 1);
}
function dropCurrent() { if (R.mode === 'view') return App.viewer.drop(); R.ids.splice(R.i, 1); R.log.splice(R.i, 1); if (!R.ids.length) closeR(); else drawR(); }

// A tap opens. Photos, videos, audio, PDFs and zips open here; everything else opens in the app the phone uses for it.
function openFile(f, list) {
  const x = Phone?.ext(f.n) || f.n.split('.').pop().toLowerCase(), l = list || [f];
  if (isPic(f)) return openView(f.id, l.filter(isPic).map(f => f.id)); if (f.t === 'audio') return App.sound.play(f, l.filter(f => f.t === 'audio')); if (f.pages) return App.read(f);
  if (Phone && x === 'pdf') return App.pdf(f, hitOf(f)?.page); if (x === 'zip') return App.zip(f); if (Phone) return A.launch(f, false); toast(x === 'pdf' ? 'In the phone app, this PDF opens here' : 'In the phone app, this opens in your phone’s app for it');
}

/* ---------- actions ---------- */
const ids = () => act.ids, one = () => F(act.ids[0]);
const refresh = () => { render(1); if (R && !R.fin) drawR(); };
// Selecting redraws one file, not the whole list
const mend = l => { l.forEach(v => { const e = $(`#res [data-long="${v}"]`); if (e) e.outerHTML = (U.grid ? cell : fileRow)(F(v)); }); const g = new Set(l.map(v => U.day.get(v))); document.querySelectorAll('#res [data-a=selday]').forEach(b => { if (g.has(b.dataset.v)) b.parentNode.outerHTML = dayRow(b.dataset.v); }); const a = $('[data-a=selall]'); if (a) a.textContent = U.sel.size === U.list.length ? 'Clear' : 'All'; bar(); };
const tick = v => { U.sel.has(v) ? U.sel.delete(v) : U.sel.add(v); mend([v]); };
const cur = () => [R.ids[R.i]], leave = () => { U.sel = null; shut(); if (R) { dropCurrent(); save(); } else render(1); };
const A = {
  sharefile(l) { act = null; shareSheet(l); }, filemenu(v) { menu([v]); },
  poke() { U.say++; buzz(8); render(1); $('.buddy')?.classList.add('hop'); }, godeck() { A.tab('deck'); }, goclean() { A.tab('sweep'); },
  rowmenu(v) { rowMenu(+v); }, fold(v) { toFold(v); },
  selday(v) { const l = inGroup(v).map(f => f.id), all = l.every(i => U.sel.has(i)); l.forEach(i => all ? U.sel.delete(i) : U.sel.add(i)); buzz(8); mend(l); }, caches() { Phone.P.clearCaches().catch(() => {}); },
  grant() { S.me.name = ($('#gn')?.value || '').trim().slice(0, 12); Phone.askAccess(); },
  recent(v) { v = +v; const f = F(v); if (!isPic(f)) return openFile(f, live().filter(x => x.t === f.t).sort((a, b) => b.d - a.d)); openView(v, live().filter(isPic).sort((a, b) => b.d - a.d).map(f => f.id)); },
  crumb(v) { const p = v.split('/'); go(() => { U.sel = null; U.stack = p.map((_, i) => 'path:' + p.slice(0, i + 1).join('/')); }, 1); },
  qf(v) { U.qf = U.qf === v ? '' : v; U.sel = null; render(1); },
  sharesel() { act = null; shareSheet([...U.sel]); }, moresel() { menu([...U.sel]); }, share() { const l = ids(); act = null; shareSheet(l); }, vshare() { act = null; shareSheet(cur()); }, vinfo() { act = { ids: cur() }; infoSheet(); },
  'so:loc'() { act.o.loc = !act.o.loc; shareSheet(act.ids); }, 'so:small'() { act.o.small = !act.o.small; shareSheet(act.ids); }, 'so:zip'() { act.o.zip = !act.o.zip; shareSheet(act.ids); },
  async sharego() { if (Phone) { const l = ids().map(F), o = act.o; U.sel = null; shut(); render(1); await Phone.settled(); return Phone.P.share({ paths: l.map(Phone.where).filter(Boolean), hidePlace: !!o.loc, small: !!o.small, zip: !!o.zip }).catch(e => toast(e.message)); } U.sel = null; shut(); render(1); toast('In the phone app, Android’s share screen opens here'); },
  async launch(f, choose) { shut(); if (U.sel) A.unsel(); await Phone.settled(); Phone.P.open({ path: Phone.where(f), choose }).catch(e => toast(e.message)); },
  openw() { if (Phone) return A.launch(one(), true); act.al = 0; openSheet(); }, always() { act.al = !act.al; openSheet(); }, openin(v) { const f = one(); if (act.al) (S.me.def ||= {})[f.t] = v; save(); shut(); toast(`In the phone app, this opens in ${v}`); },
  openf() { const f = one(); shut(); openFile(f); },
  useas() { const f = one(); if (Phone && f.t === 'image') { shut(); return Phone.settled().then(() => Phone.P.useAs({ path: f.at })).catch(e => toast(e.message)); } useSheet(); }, setas(v) { const f = one(); shut(); if (Phone) return Phone.settled().then(() => Phone.P.useSound({ path: f.at, kind: /alarm/i.test(v) ? 'alarm' : /notif/i.test(v) ? 'notification' : 'ringtone' })).then(() => toast(`${v} changed`), e => toast(e.message)); toast(`In the phone app, this becomes your ${v.toLowerCase()}`); }, info() { infoSheet(); },
  async cpath() { const f = one(); if (Phone) { await Phone.P.clip({ text: `${Phone.info.root}/${f.at || f.p + '/' + f.n}` }); shut(); return toast('Path copied'); } try { await navigator.clipboard.writeText(`/storage/emulated/0/${f.p}/${f.n}`); shut(); toast('Path copied'); } catch { toast('Copying is blocked here'); } },
  ahide() { const l = ids().map(F), h = l.every(f => f.n[0] === '.'), s = snap(ids()); l.forEach(f => { if (h) f.n = free(f.n.replace(/^\.+/, '') || 'file', f.p); else if (f.n[0] !== '.') f.n = free('.' + f.n, f.p); }); U.sel = null; shut(); refresh(); toast(h ? `${pl(l.length, 'file')} visible again` : `${pl(l.length, 'file')} hidden. Find ${l.length > 1 ? 'them' : 'it'} in Library, Hidden files`, () => { putBack(s); refresh(); }); },
  atext() { const f = one(); shut(); if (U.sel) A.unsel(); App.text(f); }, async words() { const on = !Words.on; keepName(); Words.on = on; U.hits = null; meSheet(); try { await Words.state(on); } catch (e) { Words.on = !on; return toast(e.message); } toast(on ? 'I’ll start reading your files' : 'The words I had read are deleted'); },
  hidden() { S.me.hidden = S.me.hidden === false; keepName(); meSheet(); render(1); },
  dirmenu(v) { dirMenu(v); }, drename() { const d = act.dir, i = d.lastIndexOf('/') + 1; nameSheet('Rename folder', d.slice(i), 'Rename', n => { const b = d.slice(0, i) + n.replaceAll('/', '-'); if (b !== d && allDirs().includes(b)) return toast('That name is taken'); reDir(d, b); toast('Renamed'); }); },
  dhide() { const d = act.dir, i = d.lastIndexOf('/') + 1, n = d.slice(i); reDir(d, d.slice(0, i) + (n[0] === '.' ? n.replace(/^\.+/, '') : '.' + n)); shut(); render(1); toast(n[0] === '.' ? 'Folder is visible' : 'Folder is hidden'); },
  dmove() { dirSheet([], 0, '', act.dir); }, dzip() { A.azip(); },
  ddel() { const d = act.dir, l = ids(), gone = () => { S.folders = S.folders.filter(p => p !== d && !p.startsWith(d + '/')); if (Phone) Phone.removeDir(d); while (top() === 'path:' + d || top()?.startsWith('path:' + d + '/')) U.stack.pop(); render(); }; if (l.length) return delSheet(l, gone); shut(); gone(); toast('Folder deleted'); },
  pickin(v) { dirSheet(act.ids, act.copy, v, act.dir); }, pickup() { dirSheet(act.ids, act.copy, act.at.includes('/') ? act.at.slice(0, act.at.lastIndexOf('/')) : '', act.dir); },
  picknew() { const a = act; nameSheet('New folder', '', 'Create folder', n => { const p = (a.at ? a.at + '/' : '') + n.replaceAll('/', '-'); if (!allDirs().includes(p)) S.folders.push(p); dirSheet(a.ids, a.copy, p, a.dir); }); },
  pk(v) { key(v); }, safe() { askPin(openSafe); }, safemenu() { safeMenu(); }, forgot() { forgotSheet(0); }, newpin() { askPin(() => toast('PIN changed'), 1); },
  async pkf() { const p = pad; if (!p?.finger || p.busy) return; try { await Safe.finger(); if (pad === p) passed(p); } catch (e) { if (pad !== p) return; if (e.code === 'GONE') p.finger = false; if (e.message) drawPad(e.message); else if (e.code === 'GONE') drawPad(); } },
  fingerno() { const c = act.cb; shut(); c(); }, async fingeryes() { const c = act.cb; try { await Safe.setFinger(true); } catch (e) { if (e.message) toast(e.message); } shut(); c(); },
  async fingerset() { const on = !act.finger; try { await Safe.setFinger(on); toast(on ? 'Your fingerprint opens the safe folder' : 'Only your PIN opens it now'); } catch (e) { if (e.message) toast(e.message); } shut(); },
  async safewipe() { if (!act.sure) return forgotSheet(1); try { await Safe.wipe(); shut(); render(1); toast('The safe folder is empty. You can start a new one'); } catch (e) { shut(); toast(e.message); } },
  tosafe() { const l = ids(), put = () => { const fs = l.map(F).filter(Boolean); App.sound.gone(l); fs.forEach(f => { f.vault = 1; f.rev = 'keep'; }); leafOf(l); leave(); toast(Phone ? `Locking ${pl(fs.length, 'file')} in the safe folder` : `${pl(fs.length, 'file')} in the safe folder`); if (Phone) Phone.settled().then(() => { const n = fs.filter(f => f.vault).length; if (n) toast(`${pl(n, 'file')} in the safe folder`); }); }; Safe.ready ? put() : askPin(put); },
  vout() { act = { ids: [...U.sel] }; A.outgo(); }, vout1() { act = { ids: cur() }; A.outgo(); }, outgo() { const l = ids(), fs = l.map(F); App.sound.gone(l); fs.forEach(f => f.vault = 0); leafOf(l); leave(); toast(`Moved ${pl(l.length, 'file')} back to ${fs.every(f => f.p === fs[0].p) && fs[0].p ? fs[0].p.split('/').pop() : 'the library'}`); },
  tab(v) { const same = v === U.tab && !top(); go(() => { U.sel = null; U.open = false; U.stack = []; U.tab = v; }, !same); },
  open(v) { go(() => { U.sel = null; if (v === 'find:') { U.q = U.qf = ''; U.hits = null; } if (v.startsWith('type:')) delete U.fold[v.slice(5)]; U.stack.push(v); }); if (v === 'find:') $('#q')?.focus(); }, back() { go(() => { U.sel = null; if (top() === 'safe:') U.open = false; U.stack.pop(); }, 1); },
  openday(v) { go(() => U.stack.push('day:' + v)); },
  goday(v) { const r = $('#ring'), s = r.querySelector(`[data-day="${v}"]`); r.scrollTo({ left: s.offsetLeft - (r.clientWidth - s.offsetWidth) / 2, behavior: 'smooth' }); },
  dupopen(v) { v = +v; const g = sets(top().slice(4)).find(g => g.some(f => f.id === v)), f = F(v); if (isPic(f)) openView(v, g.filter(isPic).map(f => f.id), { dup: 1 }); else openFile(f); },
  swap(v) { v = +v; const g = sets(top().slice(4)).find(g => g.some(f => f.id === v)); if (U.pick.has(v)) U.pick.delete(v); else { const stay = g.filter(f => !U.pick.has(f.id)); if (stay.length === 1) { return toast('One copy has to stay. Choose Keep on another one first'); } U.pick.add(v); } buzz(8); render(1); if (R) drawR(); },
  binpick() { const l = sets(top().slice(4)).flat().filter(f => U.pick.has(f.id)).map(f => f.id); U.pickFor = null; toBin(l); },
  cleartmp() { sureSheet(sweepOf('tmp').map(f => f.id)); },
  rlater() { decide('w'); }, aedit() { const f = one(); shut(); U.sel = null; App.viewer.shut(); App.edit(f); }, vedit() { App.viewer.shut(); App.edit(F(cur()[0])); },
  review(v) { const d = v && days().find(x => x[0] === +v), [k, fs] = d || curDay(); openReview(todo(fs).map(f => f.id), dayName(k), 1); },
  reviewlist() { const v = top(); openReview(sorted(v, query(v)[1]).map(f => f.id), query(v)[0]); },
  pick() { shut(); $('#pick').click(); }, me() { meSheet(); },
  file(v) { v = +v; if (U.sel) return tick(v); const f = F(v); if (f.t === 'tmp' && !/^(image|video)$/.test(Phone?.kind(f.n))) { act = { ids: [v] }; return sheet(`<h2>${esc(f.n)}</h2><p>${esc(f.why)}</p><p class="sm">${size(f.s)} in ${esc(f.p)}</p><div class="opts">${opt('aforever', '', I.boom, 'Delete permanently', '', 'bad')}</div>`); } openFile(f, U.list); },
  binfile(v) { v = +v; if (U.sel) return tick(v); const f = F(v); if (isPic(f)) return openView(v, U.list.filter(isPic).map(f => f.id), { bin: 1 }); binMenu([v]); }, binopen() { const f = one(); shut(); openFile(f); },
  vrestore() { const l = cur(), s = snap(l); l.forEach(i => F(i).bin = null); dropCurrent(); save(); toast('Restored', () => { putBack(s); refresh(); }); }, vforever() { act = { ids: cur() }; A.aforever(); },
  select() { U.sel = new Set(); render(1); }, unsel() { U.sel = null; render(1); }, selall() { const l = query(top())[1]; U.sel = U.sel.size === l.length ? new Set() : new Set(l.map(f => f.id)); render(1); },
  view(v) { setHow(top(), { g: v }); again(); }, sort() { const v = top(), o = how(v); sheet(`<div class="opts">${Object.entries(SORT).map(([k, [t]]) => opt('dosort', k, o.s === k ? I.check : '<svg class="i"></svg>', t, o.s === k ? SORT[k][o.f ? 3 : 2] + '. Tap to reverse' : '')).join('')}</div>`); }, dosort(k) { const v = top(), o = how(v); setHow(v, { s: k, f: o.s === k && !o.f }); shut(); render(); },
  marksel() { markSheet([...U.sel]); }, movesel() { dirSheet([...U.sel]); }, copysel() { dirSheet([...U.sel], 1); }, delsel() { delSheet([...U.sel]); },
  zipsel() { act = { ids: [...U.sel] }; A.azip(); },
  azip() { const l = ids(); nameSheet('Zip ' + pl(l.length, 'file'), 'Archive', 'Create zip', async n => { if (Phone) { const d = act?.dir, top = d ? d.slice(0, d.lastIndexOf('/') + 1).length : 0, p = d ? d.slice(0, Math.max(0, top - 1)) : F(l[0]).p, fs = l.map(F); U.sel = null; toast('Making the zip'); await Phone.settled(); try { const r = await Phone.job(P => P.zip({ items: fs.map(f => ({ from: f.at, as: d ? f.at.slice(top) : f.n })), dir: p, name: n.replace(/\.zip$/i, '') + '.zip' })), i = r.path.lastIndexOf('/'); S.files.push({ id: nid(), at: r.path, p: r.path.slice(0, Math.max(0, i)), n: r.path.slice(i + 1), t: 'zip', s: r.size, d: r.time, src: 'Phone', m: [], rev: 'keep' }); render(1); toast('Created ' + r.path.slice(i + 1)); } catch (e) { toast(e.message); } return; } const p = F(l[0]).p, nn = free(n.replace(/\.zip$/i, '') + '.zip', p); S.files.push({ id: nid(), n: nn, t: 'zip', s: sum(l.map(F)) * .93, d: now(), p, src: p, m: [], rev: 'keep', has: l.map(i => { const { url, ...f } = F(i); return f; }) }); U.sel = null; toast('Created ' + nn); }); },
  async unzip(v) { const z = F(v); shut(); if (U.sel) A.unsel(); if (Phone) { if (Phone.ext(z.n) !== 'zip') return A.launch(z, false); toast('Extracting'); await Phone.settled(); try { const r = await Phone.job(P => P.unzip({ from: z.at })); await Phone.scan(1); render(1); toast('Extracted to ' + r.path.split('/').pop()); } catch (e) { toast(e.message); } return; } if (!z.has) return toast('This sample zip has no contents to extract'); const p = free(z.n.replace(/\.zip$/i, ''), z.p); z.has.forEach(f => S.files.push({ ...f, id: nid(), p: z.p + '/' + p, m: [...f.m] })); refresh(); toast('Extracted to ' + p); },
  amark() { markSheet(ids()); }, amove() { dirSheet(ids()); }, acopy() { dirSheet(ids(), 1); }, adel() { const l = ids(); delSheet(l, R ? dropCurrent : 0); },
  arename() { const f = one(), d = f.n.lastIndexOf('.'), e = d > 0 ? f.n.slice(d) : ''; nameSheet('Rename', d > 0 ? f.n.slice(0, d) : f.n, 'Rename', n => { f.n = free(n.replaceAll('/', '-') + e, f.p); toast('Renamed'); }); },
  newfolder(v) { nameSheet('New folder', '', 'Create folder', n => { const p = (v ? v + '/' : '') + n.replaceAll('/', '-'); if (allDirs().includes(p)) return toast('That folder already exists'); S.folders.push(p); toast('Created ' + n); }); },
  okname() { const n = $('#nm').value.trim(); if (!n) return $('#nm').focus(); shut(); const fn = act.fn; U.sel = null; refresh(); fn(n); save(); if (!$('#veil').classList.contains('on')) refresh(); },
  todir() { const v = act.at; if (pickCb) { const c = pickCb; pickCb = null; return c(v); } if (act.dir) { const d = act.dir, n = (v ? v + '/' : '') + d.split('/').pop(); if (n === d) { shut(); return; } if (v === d || v.startsWith(d + '/')) return toast('A folder can’t go inside itself'); if (allDirs().includes(n)) return toast('A folder with that name is already there'); reDir(d, n); shut(); render(1); return toast('Folder moved'); } const l = ids(), s = snap(l); let made = []; l.forEach(i => { const f = F(i); if (act.copy) { const c = { ...f, id: nid(), p: v, n: free(f.n, v), m: [...f.m], dup: undefined, at: null, box: null, from: Phone ? f : undefined }; S.files.push(c); made.push(c.id); } else if (f.p !== v) { f.n = free(f.n, v); f.p = v; } }); const c = act.copy; U.sel = null; shut(); refresh(); toast(`${c ? 'Copied' : 'Moved'} ${pl(l.length, 'file')} to ${v.split('/').pop()}`, () => { if (c) { const x = made.map(F).filter(Boolean); S.files = S.files.filter(f => !made.includes(f.id)); if (Phone) Phone.erase(x); } else putBack(s); refresh(); }); },
  tmark(v) { const l = ids(), on = l.every(i => F(i).m.includes(v)); l.forEach(i => { const f = F(i); f.m = on ? f.m.filter(x => x !== v) : [...new Set([...f.m, v])]; }); markSheet(l); save(); }, markdone() { U.sel = null; shut(); buzz(10); refresh(); },
  editmark(v) { const l = $('#veil').classList.contains('on') && act?.ids; editMark(v, l ? id => { l.forEach(i => F(i).m.push(id)); markSheet(l); } : null); },
  rmark() { if ($('#card')?.dataset.out) return; markSheet([R.ids[R.i]]); },
  mcol(v) { em.c = v; document.querySelectorAll('#cols button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); },
  savemark() { const n = $('#nm').value.trim(); if (!n) return $('#nm').focus(); let m = M(em.id); if (m) { m.n = n; m.c = em.c; } else S.marks.push(m = { id: 'm' + now(), n, c: em.c }); shut(); em.after?.(m.id); refresh(); },
  delmark(v) { const i = S.marks.findIndex(m => m.id === v), m = S.marks[i], fs = S.files.filter(f => f.m.includes(v)); S.marks.splice(i, 1); fs.forEach(f => f.m = f.m.filter(x => x !== v)); U.stack = []; shut(); render(); toast(`Removed ${m.n}`, () => { S.marks.splice(i, 0, m); fs.forEach(f => f.m.push(v)); render(); }); },
  dobin() { const { ids: l, done } = act; shut(); toBin(l); done && done(); }, aforever() { const l = ids(), done = R ? dropCurrent : act.done; if (l.length > 1) return sureSheet(l, done); shut(); forever(l); done && done(); }, askforever() { sureSheet(act.ids, act.done); }, doforever() { const { ids: l, done } = act; shut(); forever(l); done && done(); },
  restore() { act = { ids: [...U.sel] }; A.dorestore(); }, dorestore() { const l = ids(), s = snap(l); l.forEach(i => F(i).bin = null); U.sel = null; shut(); render(1); toast(`Restored ${pl(l.length, 'file')}`, () => { putBack(s); render(1); }); }, forever() { act = { ids: [...U.sel] }; A.aforever(); }, emptybin() { sureSheet(S.files.filter(f => f.bin).map(f => f.id)); },
  shut() { if (pickCb) { const c = pickCb; pickCb = null; return c(); } shut(); }, toastundo() { $('#toast').classList.remove('on'); tu?.(); },
  closer: closeR, gobin() { R = null; $('#over').classList.remove('on'); U.tab = 'files'; U.stack = ['bin:']; render(); }, rkeep() { decide('k'); }, rbin() { decide('b'); },
  rundo() { if (!R.i || $('#card')?.dataset.out) return; R.i--; R.fin = 0; const f = F(R.ids[R.i]); if (f && R.log[R.i]) Object.assign(f, R.log[R.i].was); R.log.length = R.i; save(); drawR(); },
  rmore() { if (!$('#card')?.dataset.out) moreSheet(F(R.ids[R.i])); }, vdel() { const l = cur(); F(l[0]).vault ? sureSheet(l, dropCurrent) : delSheet(l, dropCurrent); },
  look(v) { S.me.look = v; keepName(); meSheet(); render(1); }, meok() { keepName(); shut(); render(1); },
  reset() { const p = S.me; S = fresh(); S.me = p; U.open = false; U.ring = null; U.stack = []; shut(); render(); toast('Sample files are back'); }
};
globalThis.App = { Words, flush, ficon, nm, small, dayName, time, actB, cap, dots, how, readyPick, sum, menu, openFile, closeR, isPhone: !!Phone, $, I, A, U, F, sheet, shut, toast, esc, pl, size, sun, opt, tog, buzz, src, live, isPic, nid, free, date, render, ids, one, bar, day0, now, bars, state: () => S, view: () => R, closeView: closeR, redraw: () => { if (R) drawR(); }, pick: (cb, at) => { pickCb = cb; dirSheet([], 0, at); } };
const keepName = () => { S.me.name = $('#pn')?.value.trim() || ''; S.me.sun = $('#sn')?.value.trim() || 'Suri'; };

/* ---------- events ---------- */
let lp, held = 0;
const app = $('#app');
app.addEventListener('click', e => { if (moved) return; if (held) { held = 0; e.preventDefault(); return; } const V = $('#veil'), inV = e.target.closest('#veil'); if (!inV && V.classList.contains('on')) A.shut(); if (e.target.id === 'veil') return A.shut(); const b = e.target.closest('[data-a]'); if (b && !inV) tapped = { t: performance.now(), r: Motion.box(b.getBoundingClientRect()) }; if (b && !b.disabled) { if (b.dataset.a !== 'toastundo') $('#toast').classList.remove('on'); A[b.dataset.a](b.dataset.v); } });
app.addEventListener('pointerdown', e => {
  held = 0; clearTimeout(lp); if (e.target.closest('#veil')) return; const a = Motion.box({ left: e.clientX, top: e.clientY, width: 0, height: 0 }), fd = e.target.closest('[data-dir]'), b = e.target.closest('[data-long]');
  if (fd && !U.sel) lp = setTimeout(() => { held = 1; buzz(20); tapped = { t: performance.now(), r: { x: a.x - 14, y: a.y - 14, w: 28, h: 28 } }; dirMenu(fd.dataset.dir); }, 460); else if (b && !fd && !e.target.closest('.dm')) lp = setTimeout(() => { held = 1; longPress(+b.dataset.long); }, 460);
});
['pointerup', 'pointercancel', 'pointerleave'].forEach(t => app.addEventListener(t, () => { clearTimeout(lp); if (held && t !== 'pointerleave') setTimeout(() => { held = 0; }, 60); })); $('#main').addEventListener('scroll', () => { clearTimeout(lp); const r = $('.folds'); r?.classList.toggle('stuck', r.getBoundingClientRect().top - $('#main').getBoundingClientRect().top <= (parseFloat(getComputedStyle(r).top) || 0) + 1); });
// Slide on after a long press to select more; swipe sideways to the next folder. The finger's own element is listened to,
// because the list may be drawn again under it.
$('#main').addEventListener('touchstart', e => {
  if (e.touches.length > 1) return; const n = e.target, { clientX: x0, clientY: y0 } = e.touches[0], t0 = performance.now(), W = app.clientWidth, side = x0 > 24 && x0 < W - 24 && !n.closest('.row,input') && !!top()?.startsWith('type:'); let dx = 0, dy = 0, many = 0; slideFrom = null;
  const mv = e => { if (e.touches.length > 1) many = 1; const t = e.touches[0]; dx = t.clientX - x0; dy = t.clientY - y0; if (slideFrom) { if (e.cancelable) e.preventDefault(); if (slideFrom.t || Math.hypot(dx, dy) > 12) slideTo(t.clientX, t.clientY); } else if (Math.hypot(dx, dy) > 12) clearTimeout(lp); };
  const end = e => { n.removeEventListener('touchmove', mv); n.removeEventListener('touchend', end); n.removeEventListener('touchcancel', end); const s = slideFrom; slideFrom = null; if (s) { cancelAnimationFrame(s.t); setTimeout(() => { held = 0; }, 60); return; } if (e.type === 'touchend' && side && !many && !U.sel && !R && Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.8 && performance.now() - t0 < 700) nextFold(dx < 0 ? 1 : -1); };
  n.addEventListener('touchmove', mv, { passive: false }); n.addEventListener('touchend', end); n.addEventListener('touchcancel', end);
}, { passive: true });
// Pull down at the top to look for new files. The sun comes up while you pull.
{
  const m = $('#main'), p = $('#pull'); let x0 = 0, y0 = 0, on = 0, d = 0, busy = 0; const FULL = 64, set = (v, ms) => { d = v; const t = ms ? `transform ${ms}ms cubic-bezier(.2,.8,.2,1)` : 'none'; m.style.transition = p.style.transition = t; m.style.transform = v ? `translateY(${v}px)` : ''; p.style.transform = `translateY(${v - 74}px)`; p.style.setProperty('--p', Math.min(1, v / FULL)); };
  const done = () => { busy = 0; p.classList.remove('go'); set(0, 280); setTimeout(() => { if (!on && !busy) { p.innerHTML = ''; m.style.transition = ''; } }, 300); };
  m.addEventListener('touchstart', e => { on = e.touches.length === 1 && m.scrollTop <= 0 && !busy && ready && !U.sel && !R && !$('#veil').classList.contains('on') ? 1 : 0; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  m.addEventListener('touchmove', e => { if (!on) return; const dx = e.touches[0].clientX - x0, dy = e.touches[0].clientY - y0; if (on === 1) { if (dy <= 0 || Math.abs(dx) > dy) { if (Math.hypot(dx, dy) > 6) on = 0; return; } if (e.cancelable) e.preventDefault(); if (dy < 8) return; on = 2; clearTimeout(lp); p.innerHTML = sun('ok'); } if (e.cancelable) e.preventDefault(); const was = d >= FULL; set(Math.max(0, 120 * (1 - Math.exp(-(dy - 8) / 150)))); if (!was && d >= FULL) { buzz(8); p.innerHTML = sun('happy'); } }, { passive: false });
  const end = async e => { if (on !== 2) { on = 0; return; } on = 0; if (e.type === 'touchcancel' || d < FULL) return done(); busy = 1; p.classList.add('go'); set(FULL, 220); const had = new Set(S.files.map(f => f.id)); let msg;
    try { await Promise.all([Phone ? Phone.scan(1) : 0, new Promise(r => setTimeout(r, 900))]); V++; if (U.sel) U.sel = new Set([...U.sel].filter(F)); const n = every().filter(f => !had.has(f.id)).length; render(1); msg = n ? `Found ${pl(n, 'new file')}` : 'Everything is up to date'; } catch { msg = 'I couldn’t read the storage. Try again'; } done(); toast(msg); };
  m.addEventListener('touchend', end); m.addEventListener('touchcancel', end);
}
app.addEventListener('contextmenu', e => { if (e.target.closest('[data-long],[data-dir],#card')) e.preventDefault(); });
app.addEventListener('dragstart', e => e.preventDefault());
app.addEventListener('input', e => { if (e.target.id === 'q') { U.q = e.target.value; U.sel = null; askWords(); $('#res').innerHTML = results('find:'); $('#tb').outerHTML = tools('find:'); } });
addEventListener('keydown', e => {
  const typing = e.target.tagName === 'INPUT';
  if (e.key === 'Enter' && e.target.id === 'nm') return $('#veil .go')?.click();
  if (pad && $('#veil').classList.contains('on') && (/^\d$/.test(e.key) || e.key === 'Backspace')) { e.preventDefault(); return void key(e.key === 'Backspace' ? 'x' : e.key); }
  if (e.key === 'Escape') return $('#veil').classList.contains('on') ? A.shut() : App.esc?.() || App.leaf?.() ? 0 : R ? closeR() : U.sel ? A.unsel() : top() ? A.back() : 0;
  if (typing || !R || R.fin || $('#veil').classList.contains('on')) return; const v = R.mode === 'view', step = App.viewer.step;
  if (e.key === 'ArrowRight') v ? (e.preventDefault(), step(1)) : decide('k'); if (e.key === 'ArrowLeft') v ? (e.preventDefault(), step(-1)) : decide('b'); if (e.key === 'ArrowUp' && !v) decide('w'); if (e.key === 'z' && !v) A.rundo();
});
// Reads each chosen photo here in the page: content fingerprint, look-alike fingerprint and sharpness.
async function study(f, file) {
  try { const b = await crypto.subtle.digest('SHA-256', await file.arrayBuffer()); f.h = [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch {}
  try {
    const im = await createImageBitmap(file), grey = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; return [...Array(w * h)].map((_, i) => d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11); };
    const W = 240, H = Math.round(W * im.height / im.width), px = f.px = `${im.width} × ${im.height}`, p = grey(W, H), g = Array(72).fill(0), c = Array(72).fill(0); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * 8 / H | 0) * 9 + (x * 9 / W | 0); g[k] += p[y * W + x]; c[k]++; }
    f.ph = ''; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const k = y * 9 + x; f.ph += g[k] / c[k] > g[k + 1] / c[k + 1] ? 1 : 0; }
    let s = 0, q = 0, n = 0; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, v = 4 * p[i] - p[i - 1] - p[i + 1] - p[i - W] - p[i + W]; s += v; q += v * v; n++; }
    if (f.src !== 'Screenshots' && q / n - (s / n) ** 2 < 28) f.blur = 1; im.close();
  } catch {}
}
$('#pick').addEventListener('change', async e => {
  const fs = [...e.target.files].filter(f => f.type.startsWith('image/')).slice(0, 60); e.target.value = ''; if (!fs.length) return;
  const T = day0(now()), mine = []; S.files = S.files.filter(f => f.url || day0(f.d) !== T || f.t !== 'image');
  fs.forEach((f, i) => { const o = { id: nid(), n: f.name, t: 'image', s: f.size, d: T + 6e4 + i, src: /screen/i.test(f.name) ? 'Screenshots' : /-WA\d/i.test(f.name) ? 'WhatsApp' : 'Phone', p: 'Your photos', url: URL.createObjectURL(f), m: [] }; S.files.push(o); mine.push([o, f]); });
  U.tab = 'deck'; U.stack = []; U.ring = T; render(); toast(`Checking ${pl(fs.length, 'photo')} for copies and blur`);
  for (const [o, f] of mine) await study(o, f);
  const c = k => sweepOf(k).filter(f => f.url).length, n = [[c('dup'), 'duplicate'], [c('sim'), 'similar shot'], [c('blur'), 'blurry shot']].filter(x => x[0]).map(x => pl(...x)); if (!R && !U.sel) render(1); toast(n.length ? `Sweep found ${n.join(', ')}` : 'No copies or blurry shots found');
});
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); if (document.hidden) { if (pad) shut(); const had = Safe.ready; if (Phone && had) Phone.safe.lock(); Safe.ready = false; if (U.open) { U.open = false; U.sel = null; shut(); if (R) closeR(); App.leaf(); App.sound.lock(); if (top() === 'safe:') U.stack.pop(); render(); } } });
addEventListener('resize', bend); dark.addEventListener('change', theme); new MutationObserver(theme).observe(document.documentElement, { attributeFilter: ['data-theme'] });
document.addEventListener('error', e => { const t = e.target; if (t.tagName === 'IMG' && t.dataset.t) t.outerHTML = ficon(t.dataset.t); }, true);
// A new picture fades in where its grey tile was
document.addEventListener('load', e => { const t = e.target; if (t.tagName === 'IMG' && t.dataset.t) { t.classList.add('in'); if (shown.size > 4000) shown.clear(); shown.add(t.getAttribute('src')); } }, true);
$('#main').addEventListener('scroll', e => { const m = e.currentTarget; if (m.scrollTop + m.clientHeight > m.scrollHeight - 900) more(); }, { passive: true });
// Back gesture. Returns true when there was something to close.
App.back = () => { if ($('#veil').classList.contains('on')) { A.shut(); return true; } if (App.esc?.() || App.leaf?.()) return true; if (R) { closeR(); return true; } if (U.sel) { A.unsel(); return true; } if (!ready) return false; if (top()) { A.back(); return true; } if (U.tab !== 'files') { A.tab('files'); return true; } return false; };

/* ---------- starting on a phone ---------- */
const plain = h => { $('#app').classList.add('gate'); $('#main').innerHTML = `<div class="fin">${h}</div>`; $('#bar').innerHTML = ''; };
const gate = () => plain(`<span style="width:120px">${sun('happy')}</span><h1>Hello, I’m Suri</h1><p>I’ll help you find, tidy and keep your files. For that, Android needs you to turn on <b>All files access</b>.</p><input class="txt" id="gn" type="text" maxlength="12" autocomplete="off" placeholder="What should I call you?" aria-label="Your name" value="${esc(S.me.name)}" style="margin-top:14px"><button class="btn go" data-a="grant">Allow access</button><p class="sm">Your files never leave this phone.</p>`);
const LOOKING = () => plain(`<span style="width:120px">${sun('ok')}</span><h2>Looking through your files</h2><p class="sm">Only the first time. Next time they show up straight away.</p>`);
function open1() { ready = true; $('#app').classList.remove('gate'); const gone = S.files.filter(f => f.bin && now() - f.bin > 30 * DAY); if (gone.length) { S.files = S.files.filter(f => !gone.includes(f)); Phone.erase(gone); } render(); }
async function look() {
  if (await Phone.recall()) { open1(); return void fresh1(); } // the list from last time, then a quiet check for what changed
  LOOKING(); try { await Phone.scan(1); } catch (e) { return plain(`<span style="width:120px">${sun('hmm')}</span><h2>I couldn’t read the storage</h2><p>${esc(e.message)}</p><button class="btn go" data-a="again">Try again</button>`); } open1();
}
const fresh1 = () => Phone.scan().then(c => { if (c) { V++; if (U.sel) U.sel = new Set([...U.sel].filter(F)); render(1); } }, () => {});
A.again = () => look();
async function boot() {
  let show = 0; const w = $('#work'), calm = () => !R && !U.sel && !$('#veil').classList.contains('on') && !App.scanning?.() && !App.busyLeaf?.() && document.activeElement?.id !== 'q';
  await Phone.start(S, {
    calm,
    changed: () => { V++; if (ready && !U.sel) render(1); }, study: () => { V++; if (ready && calm() && (U.tab === 'sweep' || !Phone.looking)) render(1); },
    fail: (t, fs, why) => { V++; buzz([20, 40, 20]); toast(why ? `${t}. ${why}` : t); }, work: on => { clearTimeout(show); if (on) show = setTimeout(() => { w.textContent = 'Working'; w.classList.add('on'); }, 600); else w.classList.remove('on'); },
    words: () => { const e = $('#rdn'); if (e) e.textContent = readNote(); if (top() === 'find:' && U.q) askWords(); },
    progress: e => { if (e.total > 1) w.textContent = `Working, ${Math.min(100, Math.round(e.done / e.total * 100))}%`; }
  });
  theme(); Phone.info.granted ? look() : gate(); let at = 0;
  document.addEventListener('visibilitychange', async () => { if (document.hidden) { if (ready) saveNotes(); return; } if (now() - at < 800) return; at = now(); await Phone.refreshInfo(); if (!Phone.info.granted) { ready = false; return gate(); } if (!ready) return look(); if (Phone.age > 4000) fresh1(); });
}
App.start = () => Phone ? boot() : render();
}
