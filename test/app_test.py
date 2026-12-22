"""Clicks through the real screens while the real file code works on a real folder. Needs Java, Python and Playwright."""
import asyncio, os, pathlib, shutil, subprocess, sys, tempfile, time
from playwright.async_api import async_playwright
HERE = pathlib.Path(__file__).resolve().parent; ROOT = HERE.parent; SHOTS = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
T = pathlib.Path(tempfile.mkdtemp()); R = T / 'storage'; IMG = ROOT / 'public/sample/img'; now = time.time()
def put(p, data=b'x', ago=0):
    f = R / p; f.parent.mkdir(parents=True, exist_ok=True); f.write_bytes(data if isinstance(data, bytes) else pathlib.Path(data).read_bytes()); os.utime(f, (now - ago, now - ago)); return f
D = 86400
for i, n in enumerate(['wall', 'sea', 'coffee', 'leaves']): put(f'DCIM/Camera/IMG_{i}.jpg', IMG / f'{n}.jpg', 60 * (i + 1))
put('DCIM/Camera/old.jpg', IMG / 'dune.jpg', 40 * D); put('Pictures/Screenshots/Screenshot_1.png', IMG / 'map.jpg' if (IMG / 'map.jpg').exists() else IMG / 'mist.jpg', 90)
put('Documents/notes.txt', b'hello', 3 * D); put('Documents/MBA/plan.docx', b'plan' * 900, 5 * D); put('Documents/MBA/.nomedia', b'', 5 * D); put('Download/copy a.zip.crdownload', b'z' * 5000, 3 * D); put('Download/song.mp3', b'm' * 3000, 9 * D); put('Download/dup1.bin', b'd' * 70000, 9 * D); put('Download/dup2.bin', b'd' * 70000, 8 * D); put('.config/secret.json', b'{}', 9 * D); put('Weird "name" & <b>.txt', b'w', D)
for i in range(420): put(f'Many/file {i:03}.txt', b'%d' % i, 20 * D + i)
(R / 'Empty').mkdir()
subprocess.run(['javac', '-encoding', 'UTF-8', '-d', T / 'c', ROOT / 'android/app/src/main/java/com/zukonium/somewhere/FileCore.java', HERE / 'com/zukonium/somewhere/FakePhone.java'], check=True, stderr=subprocess.DEVNULL)
srv = subprocess.Popen(['java', '-Dfile.encoding=UTF-8', '-Dsun.jnu.encoding=UTF-8', '-cp', T / 'c', 'com.zukonium.somewhere.FakePhone', R, ROOT / 'public', T / 'priv', '8131'], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, env={**os.environ, 'LC_ALL': 'C.UTF-8'}); srv.stdout.readline()
n = 0
def ok(c, what):
    global n; n += 1
    if not c: raise AssertionError('FAILED: ' + what)
has = lambda p: (R / p).exists()
binned = lambda: sorted(f.name for f in (R / '.somewhere-bin').glob('*/file/*')) if has('.somewhere-bin') else []
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); c = await b.new_context(viewport={'width': 412, 'height': 860}, has_touch=True); g = await c.new_page(); g.set_default_timeout(8000); errs = []
        g.on('pageerror', lambda e: errs.append(str(e))); await g.add_init_script(path=HERE / 'fake-phone.js')
        async def cl(q): await g.locator(q).first.click()
        async def calm(): await g.wait_for_timeout(120); await g.evaluate('Phone.settled()'); await g.wait_for_timeout(180)
        async def shot(k):
            if SHOTS: await g.wait_for_timeout(700); await g.screenshot(path=SHOTS / f'{k}.png')
        async def home(): await cl('nav [data-v=files]'); await g.wait_for_timeout(60)
        async def folder(*ps):
            await home()
            for x in ps: await cl(f'[data-v="path:{x}"]')
        async def hold(q): await g.locator(q).first.dispatch_event('pointerdown'); await g.wait_for_timeout(560); await g.locator(q).first.dispatch_event('pointerup'); await g.wait_for_timeout(750)
        # welcome screen, then the library
        await g.add_init_script('window.granted=sessionStorage.ok==="1"'); await g.goto('http://localhost:8131/'); await g.wait_for_selector('[data-a=grant]'); await shot('gate'); await g.fill('#gn', 'Asha'); await cl('[data-a=grant]'); ok((await g.evaluate('opened[0][0]')) == 'askAccess', 'asks Android for access')
        await g.evaluate("window.granted=true;sessionStorage.ok='1';document.dispatchEvent(new Event('visibilitychange'))"); await g.wait_for_selector('.tiles'); await calm(); ok('Asha' in await g.locator('.hi h1').inner_text(), 'greets by name'); await shot('lib')
        ok(await g.locator('[data-v="path:.config"]').count() == 1 and await g.locator('[data-v="path:Empty"]').count() == 1, 'hidden and empty folders show')
        # long list
        await folder('Many'); a = await g.locator('.item').count(); await g.evaluate("document.querySelector('#main').scrollTop=1e6"); await g.wait_for_timeout(200); await g.evaluate("document.querySelector('#main').scrollTop=1e6"); await g.wait_for_timeout(200); ok(a == 150 and await g.locator('.item').count() == 420, 'long lists load while scrolling')
        # rename, and rename onto a taken name
        await folder('Documents'); await cl('.item:has-text("notes.txt")'); await cl('[data-a=arename]'); await g.fill('#nm', 'letter'); await cl('[data-a=okname]'); await calm(); ok(has('Documents/letter.txt') and not has('Documents/notes.txt'), 'rename')
        # copy to a new folder, undo, copy again
        await cl('.item:has-text("letter")'); await cl('[data-a=acopy]'); await cl('[data-a=picknew]'); await g.fill('#nm', 'Fresh'); await cl('[data-a=okname]'); await cl('[data-a=todir]'); await calm(); ok(has('Fresh/letter.txt') and has('Documents/letter.txt'), 'copy into a new folder'); await cl('[data-a=toastundo]'); await calm(); ok(not has('Fresh/letter.txt') and has('Documents/letter.txt'), 'undo copy removes only the copy')
        # move and undo
        await folder('Documents'); await cl('.item:has-text("letter")'); await cl('[data-a=amove]'); await cl('[data-a=pickin][data-v=Fresh]'); await cl('[data-a=todir]'); await calm(); ok(has('Fresh/letter.txt') and not has('Documents/letter.txt'), 'move'); await cl('[data-a=toastundo]'); await calm(); ok(has('Documents/letter.txt'), 'undo move')
        # hide and unhide
        await folder('Documents'); await cl('.item:has-text("letter")'); await cl('[data-a=ahide]'); await calm(); ok(has('Documents/.letter.txt'), 'hide'); await cl('.item:has-text("letter")'); await cl('[data-a=ahide]'); await calm(); ok(has('Documents/letter.txt'), 'unhide')
        # bin, undo, bin, restore, delete forever
        await cl('.item:has-text("letter")'); await cl('[data-a=adel]'); await cl('[data-a=dobin]'); await calm(); ok(binned() == ['letter.txt'] and not has('Documents/letter.txt'), 'bin'); await cl('[data-a=toastundo]'); await calm(); ok(binned() == [] and has('Documents/letter.txt'), 'undo bin')
        await folder('Documents'); await cl('.item:has-text("letter")'); await cl('[data-a=adel]'); await cl('[data-a=dobin]'); await calm(); put('Documents/letter.txt', b'someone else'); await home(); await cl('[data-v="bin:"]'); await shot('bin'); await cl('.item'); await cl('[data-a=dorestore]'); await calm(); ok((R / 'Documents/letter.txt').read_bytes() == b'someone else' and (R / 'Documents/letter (1).txt').read_bytes() == b'hello', 'restore never overwrites')
        await folder('Documents'); await cl('.item:has-text("letter (1)")'); await cl('[data-a=adel]'); await cl('[data-a=askforever]'); await cl('[data-a=doforever]'); await calm(); ok(not has('Documents/letter (1).txt') and binned() == [], 'delete forever')
        # folders: rename, hide, zip, unzip, delete to bin (with its hidden file)
        await home(); await hold('[data-dir=Documents]'); await cl('[data-a=drename]'); await g.fill('#nm', 'Papers'); await cl('[data-a=okname]'); await calm(); ok(has('Papers/MBA/plan.docx') and not has('Documents'), 'rename a folder'); ok((await g.evaluate("calls.filter(c=>c=='move').length")) < 9, 'a folder rename is one step')
        await folder('Papers', 'Papers/MBA'); await cl('[data-a=dirmenu]'); await cl('[data-a=dzip]'); await g.fill('#nm', 'pack'); await cl('[data-a=okname]'); await calm(); ok(has('Papers/pack.zip'), 'zip a folder'); await folder('Papers'); await cl('.item:has-text("pack.zip")'); await cl('[data-a=openf]'); await g.wait_for_timeout(500); await calm(); ok((R / 'Papers/pack/MBA/plan.docx').read_bytes() == b'plan' * 900, 'extract')
        await folder('Papers', 'Papers/MBA'); await cl('[data-a=dirmenu]'); await cl('[data-a=ddel]'); await cl('[data-a=dobin]'); await calm(); await calm(); ok(not has('Papers/MBA') and '.nomedia' in binned() and 'plan.docx' in binned(), 'a deleted folder goes to the bin, hidden files too')
        await home(); await hold('[data-dir=Empty]'); await cl('[data-a=ddel]'); await calm(); ok(not has('Empty'), 'delete an empty folder')
        # odd names, open, share
        await home(); await cl('[data-v="find:"]'); await g.fill('#q', 'weird'); await cl('.item'); await cl('[data-a=openf]'); await g.wait_for_timeout(150); o = await g.evaluate('opened.at(-1)'); ok(o[0] == 'open' and o[1]['path'] == 'Weird "name" & <b>.txt', 'opens files with odd names')
        await home(); await cl('[data-v="type:image"]'); await g.wait_for_timeout(300); await cl('[data-a=select]'); await g.locator('#res .ph').nth(0).click(); await g.locator('#res .ph').nth(1).click(); ok(await g.locator('#res .ph.sel').count() == 2, 'select several'); await cl('[data-a=sharesel]'); await shot('share'); await cl('[data-a=sharego]'); await g.wait_for_timeout(200); o = await g.evaluate('opened.at(-1)'); ok(o[0] == 'share' and len(o[1]['paths']) == 2 and o[1]['hidePlace'], 'share hides the place')
        # marks survive a move and a restart
        await g.locator('#res .ph').last.click(); await shot('view'); await cl('[data-a=rmark]'); await cl('[data-a=tmark][data-v=work]'); await cl('[data-a=markdone]'); await cl('[data-a=rmore]'); await cl('[data-a=amove]'); await cl('[data-a=pickin][data-v=Papers]'); await cl('[data-a=todir]'); await calm(); await cl('[data-a=closer]'); ok(len(list((R / 'Papers').glob('old*'))) == 1, 'move from the viewer'); await g.wait_for_timeout(900)
        # daily review
        await cl('nav [data-v=deck]'); await shot('today'); left = int((await g.locator('.under h2').inner_text()).split()[0]); await cl('.under .go'); await cl('[data-a=rbin]'); await g.wait_for_timeout(400); await cl('[data-a=rlater]'); await g.wait_for_timeout(400); await cl('[data-a=rkeep]'); await g.wait_for_timeout(400); await cl('[data-a=closer]'); await calm(); ok(sum(x.endswith('.jpg') or x.endswith('.png') for x in binned()) == 1, 'review bins the photo'); ok(int((await g.locator('.under h2').inner_text()).split()[0]) == left - 2, 'later leaves the photo waiting'); await g.wait_for_timeout(900)
        # clean
        await cl('nav [data-v=sweep]'); await shot('clean'); await cl('[data-v="dup:dup"]'); ok(await g.locator('.two1').count() == 2, 'real duplicates found'); await cl('[data-a=binpick]'); await calm(); ok(sum(x.startswith('dup') for x in binned()) == 1 and len(list((R / 'Download').glob('dup*'))) == 1, 'one copy always stays'); await cl('[data-a=back]'); await cl('[data-v="sweep:tmp"]'); await cl('[data-a=cleartmp]'); await cl('[data-a=doforever]'); await calm(); ok(not list((R / 'Download').glob('*.crdownload')), 'temporary files cleared')
        # a scan is written to the phone
        await g.evaluate("(()=>{const S=App.state(),b=new Blob([new Uint8Array(2000000).fill(65)]);S.files.push({id:App.nid(),n:'Scan.pdf',t:'doc',s:b.size,d:Date.now(),p:'Documents/Scans',src:'Documents',m:[],rev:'keep',blob:b});S.folders.push('Documents/Scans');App.render()})()"); await g.wait_for_timeout(400); await calm(); ok((R / 'Documents/Scans/Scan.pdf').stat().st_size == 2000000, 'a scan is saved in pieces and arrives whole')
        # a failure puts things back
        await folder('Many'); await g.locator('.item').nth(0).click(); name = await g.locator('.fcap h2').inner_text(); (R / 'Many' / name).unlink(); await cl('[data-a=arename]'); await g.fill('#nm', 'ghost'); await cl('[data-a=okname]'); await calm(); ok('couldn’t be moved' in await g.locator('#toast').inner_text() and await g.locator('.item:has-text("ghost")').count() == 0, 'a failed change is undone on screen')
        # quick changes one after another while the disk is slow
        await g.evaluate('window.slow=150'); await folder('Many'); await g.locator('.item').nth(2).click(); await cl('[data-a=arename]'); await g.fill('#nm', 'one'); await cl('[data-a=okname]'); await cl('.item:has-text("one.txt")'); await cl('[data-a=arename]'); await g.fill('#nm', 'two'); await cl('[data-a=okname]'); await cl('.item:has-text("two.txt")'); await cl('[data-a=adel]'); await cl('[data-a=dobin]'); await g.wait_for_timeout(1500); await calm(); await g.evaluate('window.slow=0'); ok(not has('Many/one.txt') and not has('Many/two.txt') and binned().count('two.txt') + binned().count('one.txt') == 1, 'fast changes settle correctly')
        # restart: everything is remembered
        await g.wait_for_timeout(900); before = sorted(str(f.relative_to(R)) for f in R.rglob('*') if f.is_file()); await g.reload(); await g.wait_for_selector('.tiles'); await calm(); ok('Asha' in await g.locator('.hi h1').inner_text(), 'name remembered'); await cl('[data-v="mark:work"]'); ok(await g.locator('.ph').count() == 1, 'marks remembered after a move'); await home(); await cl('[data-v="bin:"]'); ok(await g.locator('.item').count() == len(binned()), 'bin remembered'); await cl('nav [data-v=deck]'); ok(int((await g.locator('.under h2').inner_text()).split()[0]) == left - 2, 'reviewed photos remembered'); ok(before == sorted(str(f.relative_to(R)) for f in R.rglob('*') if f.is_file()), 'starting the app changes nothing on disk')
        # back gesture
        await folder('Papers'); await cl('.item'); r = [await g.evaluate('App.back()') for _ in range(3)]; ok(r == [True, True, False], 'back closes the sheet, then the folder, then leaves'); await cl('nav [data-v=sweep]'); await cl('[data-a=caches]'); ok((await g.evaluate('opened.at(-1)[0]')) == 'clearCaches', 'app caches go through Android')
        ok(not errs, 'no script errors: ' + str(errs[:3])); await b.close()
try: asyncio.run(main()); print(n, 'app checks passed')
finally: srv.kill(); shutil.rmtree(T, ignore_errors=True)
