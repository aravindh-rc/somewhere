// Runs on GitHub with a virtual Android phone attached. Drives the installed app through its web view.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const ID = 'com.zukonium.somewhere', R = '/storage/emulated/0', wait = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 120000 }), sh = c => { try { return adb('shell', c).trim(); } catch (e) { return String(e.stdout || '').trim(); } };
const has = p => sh(`[ -e '${R}/${p}' ] && echo yes`) === 'yes'; mkdirSync('shots', { recursive: true });
let step = 0; const shot = n => { try { writeFileSync(`shots/${String(++step).padStart(2, '0')}-${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 })); } catch {} };
let n = 0, bad = 0; const ok = (c, t) => { n++; if (c) console.log('ok   ' + t); else { bad++; console.log('FAIL ' + t); shot('fail'); } };
adb('install', '-r', '-g', 'android/app/build/outputs/apk/debug/app-debug.apk');
sh(`mkdir -p ${R}/DCIM/Camera ${R}/Documents/.secret ${R}/Download ${R}/Movies ${R}/Music`);
for (const f of ['wall', 'sea', 'coffee', 'leaves', 'flower']) adb('push', `public/sample/img/${f}.jpg`, `${R}/DCIM/Camera/${f}.jpg`);
adb('push', 'test/media/clip.mp4', `${R}/Movies/clip.mp4`); adb('push', 'test/media/clip2.mp4', `${R}/Movies/clip2.mp4`); adb('push', 'test/media/tune.mp3', `${R}/Music/tune.mp3`); adb('push', 'test/media/tune.mp3', `${R}/Music/tune2.mp3`); sh(`echo x >> ${R}/Music/tune2.mp3`); adb('push', 'test/media/book.pdf', `${R}/Documents/book.pdf`);
sh(`cp ${R}/DCIM/Camera/sea.jpg ${R}/Download/sea-copy.jpg; echo hello > ${R}/Documents/note.txt; echo x > ${R}/Documents/.secret/h.txt; touch ${R}/DCIM/Camera/*.jpg`);
let ws, seq = 0; const calls = new Map(), errors = [];
async function attach() {
  for (let i = 0; i < 40; i++) { try { const pid = sh(`pidof ${ID}`); adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`); const l = await (await fetch('http://localhost:9333/json')).json(), t = l.find(x => x.type === 'page' && x.url.includes('localhost')); if (t) { ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; }); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); calls.get(m.id)?.(m); }; await cmd('Runtime.enable'); return; } } catch {} await wait(1000); }
  throw new Error('The app did not start');
}
const cmd = (method, params = {}) => new Promise(r => { const id = ++seq; const t = setTimeout(() => { console.log('     no answer in 90 s: ' + JSON.stringify(params).slice(0, 200)); r({ result: { exceptionDetails: { exception: { description: 'the page did not answer' } } } }); }, 90000); calls.set(id, m => { clearTimeout(t); r(m); }); ws.send(JSON.stringify({ id, method, params })); });
const js = async e => { const r = await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'script error'); return r.result?.result?.value; };
const until = async (e, t = 30000) => { for (const s = Date.now(); Date.now() - s < t; await wait(300)) try { if (await js(e)) return true; } catch {} return false; };
const tap = q => js(`(()=>{const e=document.querySelector(${JSON.stringify(q)});if(!e)throw new Error('missing '+${JSON.stringify(q)});e.click()})()`), calm = async () => { await wait(300); await js('App.flush(),Phone.settled()'); await wait(400); };
const row = t => js(`(()=>{const e=[...document.querySelectorAll('.item')].find(x=>x.textContent.includes(${JSON.stringify(t)}));if(!e)throw new Error('no row '+${JSON.stringify(t)});e.click()})()`);
const menu = t => js(`(()=>{const f=App.state().files.find(x=>x.n===${JSON.stringify(t)}&&!x.bin);if(!f)throw new Error('no file '+${JSON.stringify(t)});App.menu([f.id])})()`);
const openApp = () => sh(`am start -W -n ${ID}/.MainActivity`), focus = () => sh("dumpsys window | grep -E 'mCurrentFocus|mFocusedApp'");
try {
  openApp(); await wait(6000); shot('welcome'); await attach(); ok(await until("!!document.querySelector('[data-a=grant]')"), 'welcome screen asks for access');
  await tap('[data-a=grant]'); await wait(3000); shot('android-asks'); ok(/settings/i.test(focus()), 'Android’s own access screen opens');
  sh(`appops set --uid ${ID} MANAGE_EXTERNAL_STORAGE allow`); await wait(1500); if (!sh(`pidof ${ID}`)) { openApp(); await wait(3000); } else openApp(); ws?.close(); await wait(2500); await attach(); ok(await until("!!document.querySelector('.tiles')", 60000), 'library appears'); await wait(3000); shot('library');
  const R1 = async (n, t) => { const a = Date.now(); console.log('     ' + n + ' ' + JSON.stringify(await js(`Promise.race([Phone.P.wordsRead({path:'${t}'}).then(r=>r.text.slice(0,80),e=>'ERR '+e.message),new Promise(r=>setTimeout(()=>r('slow'),80000))])`)) + ' ' + (Date.now() - a) + ' ms'); };
  sh(`mkdir -p ${R}/Words`); adb('push', 'test/media/bill.png', `${R}/Words/one.png`); sh(`echo 'buy jasmine rice' > ${R}/Words/three.txt`);
  await R1('text', 'Words/three.txt'); await R1('picture', 'Words/one.png'); await R1('again', 'Words/one.png'); console.log('     state ' + JSON.stringify(await js("Phone.P.wordsState({})"))); console.log(sh('top -b -n 1 | head -15'));
  for (let i = 0; i < 12; i++) { await wait(5000); console.log('     state ' + JSON.stringify(await js("Promise.all([Phone.P.wordsState({}),Phone.looking,Phone.words.find('jasmine'),Phone.words.find('electricity')])")) + sh(`run-as ${ID} ls no_backup`).replace(/\n/g, ' ')); }
  console.log(sh('ps -A -o PID,NAME | grep zuk')); console.log(sh('logcat -d -v brief').split('\n').filter(l => /^W.Somewhere|^E.AndroidRuntime|^..(tflite|native\(|ocr|mlkit|TransportR|TRuntime)/i.test(l) && !/chromium/.test(l)).slice(-140).map(l => 'LOG ' + l.slice(0, 260)).join('\n'));
} catch (e) { bad++; console.log('STOPPED: ' + (e.stack || e)); shot('stopped'); }
writeFileSync('shots/log.txt', sh('logcat -d -v brief').split('\n').filter(l => /somewhere|Capacitor|chromium|AndroidRuntime|FATAL/i.test(l)).slice(-800).join('\n'));
console.log(`${n - bad} of ${n} phone checks passed`); process.exit(bad ? 1 : 0);
