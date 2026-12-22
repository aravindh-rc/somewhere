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

  let S, on = {}, info = {}, seq = 0, first = [], after = [], busy = false, again = false, disk = new Set(), idle = [], looks = null, scanned = 0;
  const me = {
    P, ext, get info() { return info; }, get busy() { return busy; }, get looking() { return looks; }, get age() { return Date.now() - scanned; },
    nid: () => ++seq, typeOf, sourceOf,
    async start(state, handlers) {
      S = state; on = handlers; P.addListener('progress', e => busy && on.progress(e)); P.addListener('study', e => { looks = e.end ? null : e; if (e.end || e.done) me.readLooks(); on.study(); });
      let notes = {}; try { notes = JSON.parse((await P.loadNotes()).text || '{}'); } catch {} S.memo = notes.files || {}; if (notes.marks) S.marks = notes.marks; if (notes.me) S.me = { ...S.me, ...notes.me }; return me.refreshInfo();
    },
    async refreshInfo() { info = await P.info(); return info; },
    askAccess: () => P.askAccess(),
    /** Reads the storage again. Files already on screen keep their identity. */
    async scan() {
      if (busy) await me.settled(); const { bins } = await P.scan(), { dirs, files } = await (await fetch('/_sw/scan?t=' + Date.now())).json(); if (busy) return me.scan(); scanned = Date.now(); await me.refreshInfo();
      const old = new Map(), box = new Map(); for (const f of S.files) f.box ? box.set(f.box, f) : f.at && old.set(f.at, f); const out = [];
      for (const [i, n, s, d] of files) { const p = dirs[i], at = join(p, n); let f = old.get(at); if (f) { if (f.d !== d || f.s !== s) { f.h = f.ph = f.blur = undefined; f.v = 0; } } else { const k = S.memo[at] || {}; f = { id: ++seq, at, p, n, m: (k.m || []).filter(x => S.marks.some(m => m.id === x)), rev: k.r ? 'keep' : null }; if (k.s) f.safe = 1; } f.s = s; f.d = d; f.t = typeOf(p, n, d); f.why = f.t === 'tmp' ? leftover(p, n, d) : ''; f.src = sourceOf(p); f.bin = null; out.push(f); }
      for (const [id, from, when, s, d] of bins) { const [p, n] = cut(from), k = S.memo[from] || {}; const f = box.get(id) || { id: ++seq, box: id, p, n, m: k.m || [], rev: 'keep' }; Object.assign(f, { s, d, bin: when, t: typeOf(p, n, d) === 'tmp' ? KIND[ext(n)] || 'misc' : typeOf(p, n, d), src: sourceOf(p) }); out.push(f); }
      S.files = out; S.folders = dirs.filter(Boolean); disk = new Set(S.folders); await me.readLooks(); P.study();
    },
    async readLooks() { try { const t = await (await fetch('/_sw/looks?t=' + Date.now())).text(), m = new Map(); for (const l of t.split('\n')) { const c = l.split('\t'); if (c.length === 6) m.set(c[0], c); } for (const f of S.files) { const c = f.at && m.get(f.at); if (!c || +c[1] !== f.s || +c[2] !== f.d) continue; f.h = c[3].length > 40 ? c[3] : undefined; f.ph = c[4].length === 64 ? c[4] : undefined; f.blur = c[5] === '1' && f.src !== 'Screenshots' ? 1 : undefined; } } catch {} },
    // where a file really is, for showing it
    real(f) { return f.at || (f.box ? null : f.from?.at) || null; },
    thumb(f) { const a = f.box ? `.somewhere-bin/${f.box}/file/${f.n}` : me.real(f); return a ? `/_sw/thumb?p=${enc(a)}&v=${f.d}` : f.url || ''; },
    view(f) { if (f.url && !f.at) return f.url; const a = f.box ? `.somewhere-bin/${f.box}/file/${f.n}` : me.real(f); return a ? `/_sw/view?p=${enc(a)}&v=${f.d}` : ''; },
    hasThumb: f => f.t === 'image' || f.t === 'video' || f.t === 'apk' && ext(f.n) === 'apk' || f.t === 'doc' && ext(f.n) === 'pdf',

    /* ---- changes ---- */
    sync() { if (busy) { again = true; return; } if (first.length || after.length || me.pending()) pump(); },
    pending: () => S.files.some(wants) || S.folders.some(d => !disk.has(d)),
    settled: () => busy ? new Promise(r => idle.push(r)) : Promise.resolve(),
    erase(fs) { first.push(async () => { const l = fs.filter(f => f.box || f.at); if (!l.length) return; const r = await P.erase({ items: l.map(f => f.box ? { id: f.box } : { from: f.at }) }); const bad = l.filter((f, i) => !r.items[i].ok); if (bad.length) { S.files.push(...bad); on.fail(`${bad.length === 1 ? bad[0].n : bad.length + ' files'} couldn’t be deleted`, bad, r.items.find(x => !x.ok).error); } }); me.sync(); },
    renameDir(a, b) { first.push(async () => { await P.renameDir({ from: a, to: b }); const m = p => p === a ? b : p.startsWith(a + '/') ? b + p.slice(a.length) : p; S.files.forEach(f => { if (f.at) f.at = m(f.at); }); disk = new Set([...disk].map(m)); }); me.sync(); },
    removeDir(d) { after.push(async () => { const { gone } = await P.removeDir({ path: d }); disk = new Set([...disk].filter(p => p !== d && !p.startsWith(d + '/'))); if (!gone) { on.fail('Some files in that folder couldn’t be removed', [], ''); await rescanSoon(); } }); me.sync(); },
    /** Jobs the user waits for: zip and unzip. */
    job(fn) { return new Promise((ok, no) => { first.push(async () => { try { ok(await fn(P)); } catch (e) { no(e); } }); me.sync(); }); }
  };
  // f.p/f.n/f.bin say where the user wants the file; f.at/f.box say where it is
  const wants = f => f.stuck ? '' : f.bin && f.at ? 'bin' : !f.bin && f.box ? 'restore' : !f.bin && f.at && f.at !== join(f.p, f.n) ? 'move' : !f.bin && !f.at && !f.box && (f.from || f.blob) ? (f.from ? 'copy' : 'write') : '';
  let late = 0; const rescanSoon = async () => { late = 1; };
  const settle = (f, r) => { const [p, n] = cut(r.path), a = f.was; if (f.p === a[0] && f.n === a[1]) { f.p = p; f.n = n; } f.at = r.path; if (r.size != null) f.s = r.size; if (r.time) f.d = r.time; f.box = null; f.from = null; };
  const revert = f => { if (f.box) { f.bin = f.bin || Date.now(); } else if (f.at) { [f.p, f.n] = cut(f.at); f.bin = null; } else S.files = S.files.filter(x => x !== f); };
  async function write(f) { const id = Math.random().toString(36).slice(2, 12), size = 3 * 262144; let r; for (let o = 0; o < f.blob.size || o === 0; o += size) { const b = f.blob.slice(o, o + size), data = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] || ''); fr.onerror = no; fr.readAsDataURL(b); }); r = await P.write({ id, data, first: o === 0, last: o + size >= f.blob.size, dir: f.p, name: f.n }); } return r; }
  async function pump() {
    busy = true; on.work(true);
    try {
      for (let guard = 0; guard < 500; guard++) {
        again = false;
        while (first.length) { try { await first.shift()(); } catch (e) { on.fail('That didn’t work', [], e.message); late = 1; } }
        const miss = S.folders.filter(d => !disk.has(d)); for (const d of miss) { try { await P.makeDir({ path: d }); } catch (e) { S.folders = S.folders.filter(x => x !== d); on.fail('The folder couldn’t be made', [], e.message); } disk.add(d); }
        const by = {}; for (const f of S.files) { const w = wants(f); if (w) (by[w] ||= []).push(f); } let did = 0;
        for (const kind of ['bin', 'restore', 'move', 'copy', 'write']) { const l = by[kind]?.slice(0, 200); if (!l) continue; did = 1; l.forEach(f => f.was = [f.p, f.n]); let res;
          if (kind === 'write') { res = []; for (const f of l) { try { res.push({ ok: true, ...await write(f) }); } catch (e) { res.push({ ok: false, error: e.message }); } } }
          else { const from = f => kind === 'copy' ? f.from.at || '' : f.at; try { res = (await P[kind]({ items: l.map(f => kind === 'restore' ? { id: f.box, dir: f.p, name: f.n } : { from: from(f), dir: f.p, name: f.n }) })).items; } catch (e) { res = l.map(() => ({ ok: false, error: e.message })); } }
          const bad = []; l.forEach((f, i) => { const r = res[i]; if (!r.ok) { bad.push(f); revert(f); } else if (kind === 'bin') { f.box = r.id; f.at = null; } else { settle(f, r); if (kind === 'write') f.v = 0; } });
          if (bad.length) on.fail(`${bad.length === 1 ? bad[0].n : bad.length + ' files'} couldn’t be ${{ bin: 'binned', restore: 'restored', move: 'moved', copy: 'copied', write: 'saved' }[kind]}`, bad, res.find(r => !r.ok).error);
        }
        if (did || first.length || miss.length) continue; if (after.length) { try { await after.shift()(); } catch (e) { on.fail('That didn’t work', [], e.message); } continue; } if (!again) break;
      }
    } finally { busy = false; on.work(false); idle.splice(0).forEach(r => r()); if (late) { late = 0; me.scan().then(on.changed); } else on.changed(); }
  }
  return me;
})();
