// Runs on GitHub with a virtual Android phone attached. Drives the installed app through its web view.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const ID = 'com.zukonium.somewhere', R = '/storage/emulated/0', wait = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 28 }), sh = c => { try { return adb('shell', c).trim(); } catch (e) { return String(e.stdout || '').trim(); } };
const has = p => sh(`[ -e '${R}/${p}' ] && echo yes`) === 'yes'; mkdirSync('shots', { recursive: true });
let step = 0; const shot = n => { try { writeFileSync(`shots/${String(++step).padStart(2, '0')}-${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 })); } catch {} };
let n = 0, bad = 0; const ok = (c, t) => { n++; if (c) console.log('ok   ' + t); else { bad++; console.log('FAIL ' + t); shot('fail'); } };
adb('install', '-r', '-g', 'android/app/build/outputs/apk/debug/app-debug.apk');
sh(`mkdir -p ${R}/DCIM/Camera ${R}/Documents/.secret ${R}/Download`);
for (const f of ['wall', 'sea', 'coffee', 'leaves', 'flower']) adb('push', `public/sample/img/${f}.jpg`, `${R}/DCIM/Camera/${f}.jpg`);
sh(`cp ${R}/DCIM/Camera/sea.jpg ${R}/Download/sea-copy.jpg; echo hello > ${R}/Documents/note.txt; echo x > ${R}/Documents/.secret/h.txt; touch ${R}/DCIM/Camera/*.jpg`);
let ws, seq = 0; const calls = new Map(), errors = [];
async function attach() {
  for (let i = 0; i < 40; i++) { try { const pid = sh(`pidof ${ID}`); adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`); const l = await (await fetch('http://localhost:9333/json')).json(), t = l.find(x => x.type === 'page' && x.url.includes('localhost')); if (t) { ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, x) => { ws.onopen = r; ws.onerror = x; }); ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); calls.get(m.id)?.(m); }; await cmd('Runtime.enable'); return; } } catch {} await wait(1000); }
  throw new Error('The app did not start');
}
const cmd = (method, params = {}) => new Promise(r => { const id = ++seq; calls.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async e => { const r = await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'script error'); return r.result?.result?.value; };
const until = async (e, t = 30000) => { for (const s = Date.now(); Date.now() - s < t; await wait(300)) try { if (await js(e)) return true; } catch {} return false; };
const tap = q => js(`(()=>{const e=document.querySelector(${JSON.stringify(q)});if(!e)throw new Error('missing '+${JSON.stringify(q)});e.click()})()`), calm = async () => { await wait(300); await js('Phone.settled()'); await wait(400); };
const row = t => js(`(()=>{const e=[...document.querySelectorAll('.item')].find(x=>x.textContent.includes(${JSON.stringify(t)}));if(!e)throw new Error('no row '+${JSON.stringify(t)});e.click()})()`);
const openApp = () => sh(`am start -W -n ${ID}/.MainActivity`), focus = () => sh("dumpsys window | grep -E 'mCurrentFocus|mFocusedApp'");
try {
  openApp(); await wait(6000); shot('welcome'); await attach(); ok(await until("!!document.querySelector('[data-a=grant]')"), 'welcome screen asks for access');
  await tap('[data-a=grant]'); await wait(3000); shot('android-asks'); ok(/settings/i.test(focus()), 'Android’s own access screen opens');
  sh(`appops set --uid ${ID} MANAGE_EXTERNAL_STORAGE allow`); await wait(1500); if (!sh(`pidof ${ID}`)) { openApp(); await wait(3000); } else openApp(); ws?.close(); await wait(2500); await attach(); ok(await until("!!document.querySelector('.tiles')", 60000), 'library appears'); await wait(3000); shot('library');
  ok(await js("App.state().files.some(f=>f.at==='DCIM/Camera/wall.jpg')"), 'finds photos'); ok(await js("App.state().files.some(f=>f.at==='Documents/.secret/h.txt')"), 'finds hidden files');
  const pic = u => js(`(async()=>{const i=new Image();i.src=${u};try{await i.decode();return i.naturalWidth}catch{return 0}})()`), at = p => `App.state().files.find(f=>f.at===${JSON.stringify(p)})`;
  ok(await pic(`Phone.thumb(${at('DCIM/Camera/wall.jpg')})`) > 100, 'previews are made'); ok(await pic(`Phone.view(${at('DCIM/Camera/wall.jpg')})`) >= 400, 'full photos open'); ok(await until("App.state().files.filter(f=>f.h).length>=2", 40000), 'duplicates are found'); ok(await until("App.state().files.filter(f=>f.ph).length>=4", 40000), 'photos are compared');
  await tap('[data-v="path:Documents"]'); await wait(500); shot('folder'); await row('note.txt'); await tap('[data-a=arename]'); await js("document.querySelector('#nm').value='renamed'"); await tap('[data-a=okname]'); await calm(); ok(has('Documents/renamed.txt') && !has('Documents/note.txt'), 'rename');
  await row('renamed.txt'); await wait(400); shot('menu'); await tap('[data-a=adel]'); await tap('[data-a=dobin]'); await calm(); ok(!has('Documents/renamed.txt') && /renamed\.txt/.test(sh(`find ${R}/.somewhere-bin -name '*.txt'`)), 'bin'); await tap('[data-a=toastundo]'); await calm(); ok(has('Documents/renamed.txt'), 'undo from the bin');
  await tap('[data-a=dirmenu]'); await tap('[data-a=dzip]'); await tap('[data-a=okname]'); await calm(); ok(has('Archive.zip'), 'zip a folder');
  await row('renamed.txt'); await tap('[data-a=share]'); await wait(500); shot('share'); await tap('[data-a=sharego]'); await wait(3500); shot('android-share'); ok(/chooser|resolver|intentresolver/i.test(focus()), 'Android’s share screen opens'); sh('input keyevent 4'); await wait(1500);
  await js("App.A.tab('files')"); await tap('[data-v="type:image"]'); await wait(1200); shot('images'); await tap('#res .ph'); await wait(1200); shot('viewer'); await js("App.A.closer()"); await js("App.A.tab('deck')"); await wait(1200); shot('today'); await js("App.A.tab('sweep')"); await wait(800); shot('clean');
  const place = await js("(async()=>{try{await Phone.P.share({paths:['DCIM/Camera/wall.jpg'],hidePlace:true});return 'ok'}catch(e){return e.message}})()"); await wait(2500); ok(place === 'ok', 'share a photo without its place: ' + place); sh('input keyevent 4'); await wait(1200);
  await js("App.A.tab('files')"); await js("App.A.scan()"); await wait(4000); shot('camera-asks'); for (let i = 0; i < 2; i++) { const x = sh('uiautomator dump /sdcard/u.xml >/dev/null; cat /sdcard/u.xml').match(/text="(?:While using the app|Only this time|Allow)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/); if (x) { sh(`input tap ${(+x[1] + +x[3]) / 2} ${(+x[2] + +x[4]) / 2}`); await wait(2500); } } ok(await until("(document.querySelector('#vid')?.videoWidth||0)>0", 15000), 'the scanner sees the camera'); await wait(1500); shot('scanner'); await js("App.esc()"); await wait(500);
  ok(await js("(async()=>{const b=new Blob([new Uint8Array(1700000).fill(65)]);App.state().files.push({id:App.nid(),n:'Scan.pdf',t:'doc',s:b.size,d:Date.now(),p:'Documents/Scans',src:'Phone',m:[],rev:'keep',blob:b});App.render();await new Promise(r=>setTimeout(r,500));await Phone.settled();return true})()") && sh(`stat -c %s ${R}/Documents/Scans/Scan.pdf`) === '1700000', 'saves a file made in the app');
  await js("App.A.tab('files')"); await tap('[data-v="path:Documents"]'); await wait(400); sh('input keyevent 4'); await wait(900); ok(await js("!!document.querySelector('.tiles')"), 'back gesture goes up a folder'); sh('input keyevent 4'); await wait(1500); ok(!focus().includes(ID), 'back at the start leaves the app');
  sh('cmd uimode night yes'); openApp(); await wait(3500); shot('night'); sh('cmd uimode night no'); sh(`am force-stop ${ID}`); openApp(); await wait(4000); ws.close(); await attach(); ok(await until("!!document.querySelector('.tiles')", 40000), 'starts again without asking'); ok(!errors.length, 'no script errors ' + errors.slice(0, 3).join(' | '));
} catch (e) { bad++; console.log('STOPPED: ' + (e.stack || e)); shot('stopped'); }
writeFileSync('shots/log.txt', sh('logcat -d -v brief').split('\n').filter(l => /somewhere|Capacitor|chromium|AndroidRuntime|FATAL/i.test(l)).slice(-800).join('\n'));
console.log(`${n - bad} of ${n} phone checks passed`); process.exit(bad ? 1 : 0);
