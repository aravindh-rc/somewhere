// Pretends to be Capacitor inside a browser and passes calls to FakePhone.java. Used only by test/app_test.py.
{ const b = s => { const u = new TextEncoder().encode(String(s ?? '')); let r = ''; for (let i = 0; i < u.length; i += 8192) r += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(r); };
  const api = async (op, rows) => { calls.push(op); if (window.slow) await new Promise(r => setTimeout(r, window.slow)); const r = await fetch('/api/' + op, { method: 'POST', body: rows.map(x => x.map(b).join('\t')).join('\n') }); if (!r.ok) throw new Error(await r.text()); return r.json(); };
  const calls = window.calls = [], opened = window.opened = [], hear = {}, five = i => [i.from, i.dir, i.name, i.id, i.as], many = op => o => api(op, o.items.map(five)), tell = op => async o => { opened.push([op, o]); };
  window.granted ??= true;
  window.Capacitor = { isNativePlatform: () => true, Plugins: { SystemBars: { setStyle: async () => {} }, Somewhere: {
    addListener: (n, f) => { hear[n] = f; }, info: async () => ({ granted: window.granted, root: '/storage/emulated/0', total: 110e9, free: 43e9, version: '1.0.0' }), askAccess: tell('askAccess'),
    scan: () => api('scan', []), loadNotes: () => api('loadNotes', []), saveNotes: o => api('saveNotes', [[o.text]]), move: many('move'), copy: many('copy'), bin: many('bin'), restore: many('restore'), erase: many('erase'),
    makeDir: o => api('makeDir', [[o.path]]), renameDir: o => api('renameDir', [[o.from, o.to]]), removeDir: o => api('removeDir', [[o.path]]), zip: o => api('zip', [[o.dir, o.name], ...o.items.map(five)]), unzip: o => api('unzip', [[o.from]]),
    write: o => api('write', [[o.id, o.data, o.first, o.last, o.dir, o.name]]), study: async () => { await api('study', []); hear.study?.({ done: 0, total: 0, end: true }); }, open: tell('open'), share: tell('share'), useAs: tell('useAs'), useSound: tell('useSound'), clearCaches: tell('clearCaches'), clip: tell('clip')
  } } }; }
