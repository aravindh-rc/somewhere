// The bridge between the screens and the phone's real files. In a browser `Phone` is null and the app runs on sample files.
//
// How changes reach the disk: the screens change the list of files straight away (f.p = folder, f.n = name, f.bin = binned).
// Each file also remembers where it really is (f.at, or f.box inside the bin). `sync()` compares the two and does the
// moves one after another. If a step fails, that file goes back to showing where it really is.
// Nothing here ever deletes because a file is missing from the list. Deleting only happens through `erase()`.
const Phone = (() => {
  const C = globalThis.Capacitor; if (!C?.isNativePlatform?.()) return null;
  const P = C.Plugins.Somewhere, enc = encodeURIComponent;
  const EXT = {
    image: 'jpg jpeg png gif webp heic heif bmp svg avif dng raw tif tiff', video: 'mp4 mkv mov avi webm 3gp m4v ts flv wmv mpg mpeg', audio: 'mp3 m4a aac wav ogg opus flac amr wma mid midi 3ga',
    doc: 'pdf doc docx xls xlsx ppt pptx txt rtf csv odt ods odp epub md html htm mobi pages numbers key', apk: 'apk apks xapk apkm', zip: 'zip rar 7z tar gz tgz bz2 xz'
  }, KIND = {}; for (const [t, l] of Object.entries(EXT)) l.split(' ').forEach(e => KIND[e] = t);
  const ext = n => { const i = n.lastIndexOf('.'); return i > 0 ? n.slice(i + 1).toLowerCase() : ''; };
  const sourceOf = p => /screenshots?/i.test(p) ? 'Screenshots' : /whatsapp/i.test(p) ? 'WhatsApp' : /^DCIM(\/|$)/.test(p) ? 'Camera' : 'Phone';
  // Leftovers that are safe to clear, each with the reason shown to the user
  function leftover(p, n, d) {
    const age = Date.now() - d, e = ext(n), dirs = '/' + p.toLowerCase() + '/';
    if (/^(crdownload|part|partial|download|opdownload)$/.test(e) && age > DAY) return 'A download that stopped halfway. It can’t be opened.';
    if (n.startsWith('.pending-') && age > 7 * DAY) return 'A photo or download that never finished saving.';
    if (/^(tmp|temp)$/.test(e) && age > DAY) return 'A working file an app left behind.';
    if (dirs.includes('/.thumbnails/') || dirs.includes('/.thumbs/')) return 'A small preview picture. Android makes it again when needed.';
    if ((dirs.includes('/cache/') || dirs.includes('/.cache/')) && age > DAY) return 'Saved by an app to load faster. The app makes it again.';
    if (dirs.includes('/lost.dir/')) return 'A piece of a file recovered after a storage error.';
    if (e === 'log' && age > 7 * DAY) return 'A text record an app wrote for its developer.';
  }
  const typeOf = (p, n, d) => leftover(p, n, d) ? 'tmp' : KIND[ext(n)] || 'misc';
  const cut = path => { const i = path.lastIndexOf('/'); return i < 0 ? ['', path] : [path.slice(0, i), path.slice(i + 1)]; }, join = (p, n) => p ? p + '/' + n : n;

  let out0 = new Set(), turn = 0, changes = 0, S, on = {}, info = {}, seq = 0, first = [], after = [], busy = false, again = false, disk = new Set(), idle = [], looks = null, scanned = 0;
  const me = {
    P, ext, get info() { return info; }, get busy() { return busy; }, get looking() { return looks; }, get age() { return Date.now() - scanned; },
    nid: () => ++seq, typeOf, sourceOf,
    async start(state, handlers) {
      S = state; on = handlers; P.addListener('progress', e => busy && on.progress(e)); P.addListener('words', e => { Object.assign(me.words, e); on.words?.(); }); me.words.state().catch(() => {}); P.addListener('study', e => { looks = e.end ? null : e; if (e.end || e.done) me.readLooks(); on.study(); });
      let notes = {}; try { notes = JSON.parse((await P.loadNotes()).text || '{}'); } catch {} S.memo = notes.files || {}; if (notes.marks) S.marks = notes.marks; if (notes.me) S.me = { ...S.me, ...notes.me }; return me.refreshInfo();
    },
    async refreshInfo() { info = await P.info(); return info; },
    askAccess: () => P.askAccess(),
    /** The list from last time, plus every change made since. False when there is none yet. */
    async recall() {
      try { const { count, bins } = await P.recall(); if (count < 0) return false; const raw = await (await fetch('/_sw/scan?t=' + Date.now())).json(); take(replay(raw), bins); await me.readLooks(); return true; } catch { return false; }
    },
    /** Reads the storage again. Files already on screen keep their identity. Returns true when something is different.
        Without `now`, it waits until nothing is open or selected before it changes the list. */
    async scan(now) {
      const mine = ++turn;
      for (;;) {
        await me.settled(); const at = changes, { bins } = await P.scan(); if (mine !== turn) return false;
        while (!now && !on.calm()) { await new Promise(r => setTimeout(r, 500)); if (mine !== turn) return false; }
        if (busy || at !== changes) continue; // something was changed meanwhile, so this list is already old
        const raw = await (await fetch('/_sw/scan?t=' + Date.now())).json(); if (busy || at !== changes || mine !== turn) { if (mine !== turn) return false; continue; }
        forget(); scanned = Date.now(); const diff = take(raw, bins); await me.refreshInfo(); await me.readLooks(); P.study(); return diff;
      }
    },
    async readLooks() { try { const t = await (await fetch('/_sw/looks?t=' + Date.now())).text(), m = new Map(); for (const l of t.split('\n')) { const c = l.split('\t'); if (c.length === 6) m.set(c[0], c); } for (const f of S.files) { const c = f.at && m.get(f.at); if (!c || +c[1] !== f.s || +c[2] !== f.d) continue; f.h = c[3].length > 40 ? c[3] : undefined; f.ph = c[4].length === 64 ? c[4] : undefined; f.blur = c[5] === '1' && f.src !== 'Screenshots' ? 1 : undefined; } } catch {} },
    kind: n => KIND[ext(n)], where: f => f.sid ? 'safe:' + f.sid : f.box ? `.somewhere-bin/${f.box}/file/${f.n}` : me.real(f),
    file: f => `/_sw/file?p=${enc(me.where(f) || '')}&v=${f.d}`, page: (f, n, w) => `/_sw/page?p=${enc(me.where(f))}&n=${n}&w=${w}&v=${f.d}`,
    // where a file really is, for showing it
    real(f) { return f.at || (f.box ? null : f.from?.at) || null; },
    thumb(f) { const a = f.sid ? me.where(f) : f.box ? `.somewhere-bin/${f.box}/file/${f.n}` : me.real(f); return a ? `/_sw/thumb?p=${enc(a)}&v=${f.d}` : f.url || ''; },
    view(f) { if (f.url && !f.at && !f.sid) return f.url; const a = f.sid ? me.where(f) : f.box ? `.somewhere-bin/${f.box}/file/${f.n}` : me.real(f); return a ? `/_sw/view?p=${enc(a)}&v=${f.d}` : ''; },
    hasThumb: f => f.t === 'image' || f.t === 'video' || !f.sid && f.t === 'apk' && ext(f.n) === 'apk' || f.t === 'doc' && ext(f.n) === 'pdf',

    /* ---- changes ---- */
    sync() { if (busy) { again = true; return; } if (first.length || after.length || me.pending()) pump(); },
    pending: () => S.files.some(wants) || S.folders.some(d => !disk.has(d)),
    settled: () => busy ? new Promise(r => idle.push(r)) : Promise.resolve(),
    // files on their way out: not listed again if the storage is read before they are erased
    keepOut(fs) { out0 = new Set((fs || []).map(f => f.box || f.at)); },
    /* ---- words inside files ---- */
    words: {
      done: 0, total: 0, on: true, async state(on) { Object.assign(me.words, await P.wordsState(on == null ? {} : { on })); return me.words; }, find: async q => (await P.wordsFind({ q })).items, read: async f => { await me.settled(); return (await P.wordsRead({ path: me.where(f) })).text; },
      lines: async blob => (await P.wordsLines({ data: await b64(blob) })).lines
    },
    /* ---- safe folder ---- */
    // Files inside it have f.vault, and f.sid once they are locked. They are in the list only while the folder is on screen.
    safe: {
      state: () => P.safeState(), open: (pin, make) => P.safeOpen({ pin, make: !!make }), finger: () => P.safeFinger(), setFinger: on => P.safeFingerSet({ on }), renew: pin => P.safeRenew({ pin }), ready: false, shown: false,
      async show() { await me.settled(); const { items, unreadable } = await P.safeList(); me.safe.shown = true; const m = new Map(S.files.filter(f => f.sid).map(f => [f.sid, f])); S.files = S.files.filter(f => !f.sid); for (const x of items) { const t = typeOf(x.path, x.name, x.time); S.files.push(m.get(x.id) || { id: ++seq, sid: x.id, vault: 1, p: x.path, n: x.name, s: x.size, d: x.time, t: t === 'tmp' ? KIND[ext(x.name)] || 'misc' : t, src: sourceOf(x.path), m: x.note.split(',').filter(k => S.marks.some(y => y.id === k)), rev: 'keep', bin: null }); } return unreadable; },
      clear() { S.files = S.files.filter(f => !f.sid || !f.vault); me.safe.shown = false; }, hide() { me.safe.clear(); P.safeHide(); }, lock() { me.safe.ready = false; me.safe.clear(); P.safeLock().catch(() => {}); }, async wipe() { await P.safeWipe(); me.safe.clear(); me.safe.ready = false; }
    },
    erase(fs) { first.push(async () => { const l = fs.filter(f => f.box || f.at || f.sid); if (!l.length) return; const r = await P.erase({ items: l.map(f => f.sid ? { safe: f.sid } : f.box ? { id: f.box } : { from: f.at }) }); const bad = l.filter((f, i) => !r.items[i].ok); jot(...l.filter((f, i) => r.items[i].ok && f.at).map(f => ['-', f.at])); if (bad.length) { S.files.push(...bad); on.fail(`${bad.length === 1 ? bad[0].n : bad.length + ' files'} couldn’t be deleted`, bad, r.items.find(x => !x.ok).error); } }); me.sync(); },
    renameDir(a, b) { first.push(async () => { await P.renameDir({ from: a, to: b }); jot(['r', a, b]); const m = p => p === a ? b : p.startsWith(a + '/') ? b + p.slice(a.length) : p; S.files.forEach(f => { if (f.at) f.at = m(f.at); }); disk = new Set([...disk].map(m)); }); me.sync(); },
    removeDir(d) { after.push(async () => { const { gone } = await P.removeDir({ path: d }); disk = new Set([...disk].filter(p => p !== d && !p.startsWith(d + '/'))); if (gone) jot(['x', d]); if (!gone) { on.fail('Some files in that folder couldn’t be removed', [], ''); await rescanSoon(); } }); me.sync(); },
    /** Jobs the user waits for: zip and unzip. */
    job(fn) { return new Promise((ok, no) => { first.push(async () => { try { const r = await fn(P); if (r?.time) jot(['+', r.path, r.size, r.time]); ok(r); } catch (e) { no(e); } }); me.sync(); }); }
  };
  // Builds the list the screens use from what is on the disk. Returns true when it differs from the list before.
  function take({ dirs, files }, bins) {
    const old = new Map(), box = new Map(); let same = 0, diff = false; const kept = S.files.filter(f => f.sid), had = S.files.length - kept.length; for (const f of S.files) f.box ? box.set(f.box, f) : f.at && old.set(f.at, f); const out = [];
    for (const [i, n, s, d] of files) { const p = dirs[i], at = join(p, n); if (out0.has(at)) continue; let f = old.get(at); if (f) { if (f.d !== d || f.s !== s) { f.h = f.ph = f.blur = undefined; f.v = 0; diff = true; } else same++; } else { const k = S.memo[at] || {}; f = { id: ++seq, at, p, n, m: (k.m || []).filter(x => S.marks.some(m => m.id === x)), rev: k.r ? 'keep' : null }; if (k.s) f.safe = 1; } f.s = s; f.d = d; f.t = typeOf(p, n, d); f.why = f.t === 'tmp' ? leftover(p, n, d) : ''; f.src = sourceOf(p); f.bin = null; out.push(f); }
    for (const [id, from, when, s, d] of bins) { if (out0.has(id)) continue; const [p, n] = cut(from), k = S.memo[from] || {}; if (box.has(id)) same++; const f = box.get(id) || { id: ++seq, box: id, p, n, m: k.m || [], rev: 'keep' }; Object.assign(f, { s, d, bin: when, t: typeOf(p, n, d) === 'tmp' ? KIND[ext(n)] || 'misc' : typeOf(p, n, d), src: sourceOf(p) }); out.push(f); }
    const fd = dirs.filter(Boolean); diff ||= same !== out.length || out.length !== had || fd.length !== S.folders.length; S.files = kept.length ? out.concat(kept) : out; S.folders = fd; disk = new Set(fd); return diff;
  }
  // The saved list is only as new as the last full look. Changes made since are kept in a short diary and applied on top.
  const DIARY = 'somewhere-diary'; let diary = []; try { diary = JSON.parse(localStorage.getItem(DIARY)) || []; } catch {}
  const jot = (...e) => { changes++; diary.push(...e); try { localStorage.setItem(DIARY, JSON.stringify(diary)); } catch {} }, forget = () => { diary = []; try { localStorage.removeItem(DIARY); } catch {} };
  function replay({ dirs, files }) {
    if (!diary.length) return { dirs, files }; const m = new Map(files.map(([i, n, s, d]) => [join(dirs[i], n), [s, d]])), D = new Set(dirs), under = (p, a) => p === a || p.startsWith(a + '/');
    for (const [k, a, b, c] of diary) { if (k === '-') m.delete(a); else if (k === '+') { m.set(a, [b, c]); for (let p = cut(a)[0]; p; p = cut(p)[0]) D.add(p); } else if (k === 'd') D.add(a); else if (k === 'x') { for (const p of D) if (under(p, a)) D.delete(p); }
      else if (k === 'r') { for (const [p, v] of [...m]) if (under(p, a)) { m.delete(p); m.set(b + p.slice(a.length), v); } for (const p of [...D]) if (under(p, a)) { D.delete(p); D.add(b + p.slice(a.length)); } } }
    D.add(''); const list = [...D].sort(), ix = new Map(list.map((d, i) => [d, i])); return { dirs: list, files: [...m].map(([p, [s, d]]) => { const [x, n] = cut(p); return [ix.get(x) ?? 0, n, s, d]; }) };
  }
  // f.p/f.n/f.bin say where the user wants the file; f.at/f.box say where it is
  const wants = f => f.stuck ? '' : f.sid ? (f.vault ? '' : 'unlock') : f.vault && f.at ? (f.at === join(f.p, f.n) ? 'lock' : 'move') : f.bin && f.at ? 'bin' : !f.bin && f.box ? 'restore' : !f.bin && f.at && f.at !== join(f.p, f.n) ? 'move' : !f.bin && !f.at && !f.box && (f.from || f.blob) ? (f.from ? 'copy' : 'write') : '';
  let late = 0; const rescanSoon = async () => { late = 1; };
  const settle = (f, r) => { const [p, n] = cut(r.path), a = f.was; if (f.p === a[0] && f.n === a[1]) { f.p = p; f.n = n; } f.at = r.path; if (r.size != null) f.s = r.size; if (r.time) f.d = r.time; f.box = f.sid = null; f.from = null; };
  const revert = f => { if (f.sid) f.vault = 1; else if (f.vault && f.at) f.vault = 0; else if (f.box) { f.bin = f.bin || Date.now(); } else if (f.at) { [f.p, f.n] = cut(f.at); f.bin = null; } else S.files = S.files.filter(x => x !== f); };
  const b64 = b => new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] || ''); fr.onerror = no; fr.readAsDataURL(b); });
  async function write(f) { const id = Math.random().toString(36).slice(2, 12), size = 3 * 262144; let r; for (let o = 0; o < f.blob.size || o === 0; o += size) { const b = f.blob.slice(o, o + size), data = await b64(b); r = await P.write({ id, data, first: o === 0, last: o + size >= f.blob.size, dir: f.p, name: f.n }); } return r; }
  async function pump() {
    busy = true; on.work(true);
    try {
      for (let guard = 0; guard < 500; guard++) {
        again = false;
        while (first.length) { try { await first.shift()(); } catch (e) { on.fail('That didn’t work', [], e.message); late = 1; } }
        const miss = S.folders.filter(d => !disk.has(d)); for (const d of miss) { try { await P.makeDir({ path: d }); jot(['d', d]); } catch (e) { S.folders = S.folders.filter(x => x !== d); on.fail('The folder couldn’t be made', [], e.message); } disk.add(d); }
        const by = {}; for (const f of S.files) { const w = wants(f); if (w) (by[w] ||= []).push(f); } let did = 0;
        for (const kind of ['bin', 'restore', 'move', 'copy', 'write', 'lock', 'unlock']) { const l = /lock/.test(kind) ? by[kind] : by[kind]?.slice(0, 200); if (!l) continue; did = 1; l.forEach(f => f.was = [f.p, f.n]); let res;
          if (kind === 'write') { res = []; for (const f of l) { try { res.push({ ok: true, ...await write(f) }); } catch (e) { res.push({ ok: false, error: e.message }); } } }
          else if (kind === 'lock') { try { res = (await P.safePut({ items: l.map(f => ({ from: f.at, note: f.m.join(',') })) })).items; } catch (e) { res = l.map(() => ({ ok: false, error: e.message })); } } else if (kind === 'unlock') { try { res = (await P.safeTake({ items: l.map(f => ({ id: f.sid })) })).items; } catch (e) { res = l.map(() => ({ ok: false, error: e.message })); } }
          else { const from = f => kind === 'copy' ? f.from.at || '' : f.at; try { res = (await P[kind]({ items: l.map(f => kind === 'restore' ? { id: f.box, dir: f.p, name: f.n } : { from: from(f), dir: f.p, name: f.n }) })).items; } catch (e) { res = l.map(() => ({ ok: false, error: e.message })); } }
          const bad = []; l.forEach((f, i) => { const r = res[i]; if (!r.ok) { bad.push(f); revert(f); } else if (kind === 'bin') { jot(['-', f.at]); f.box = r.id; f.at = null; } else if (kind === 'lock') { jot(['-', f.at]); f.sid = r.id; f.at = f.blob = f.url = f.from = null; } else { if (kind === 'move') jot(['-', f.at]); settle(f, r); jot(['+', f.at, f.s, f.d]); if (kind === 'write') f.v = 0; } });
          if (bad.length) on.fail(`${bad.length === 1 ? bad[0].n : bad.length + ' files'} couldn’t be ${{ bin: 'binned', restore: 'restored', move: 'moved', copy: 'copied', write: 'saved', lock: 'put in the safe folder', unlock: 'moved out' }[kind]}`, bad, res.find(r => !r.ok).error);
        }
        if (did || first.length || miss.length) continue; if (after.length) { try { await after.shift()(); } catch (e) { on.fail('That didn’t work', [], e.message); } continue; } if (!again) break;
      }
    } finally { if (!me.safe.shown && S.files.some(f => f.sid && f.vault)) me.safe.clear(); busy = false; on.work(false); idle.splice(0).forEach(r => r()); if (late) { late = 0; me.scan(1).then(on.changed, () => {}); } else on.changed(); }
  }
  return me;
})();
globalThis.SomewherePhone = Phone;
