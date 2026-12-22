// Sample files for the browser preview. Not part of the phone app.
function sampleFiles() {
  const T = day0(Date.now()), out = []; let id = 1;
  const nm = (src, t, i) => { const d = new Date(t), z = n => String(n).padStart(2, '0'), ymd = d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()), hm = z(d.getHours()) + z(d.getMinutes()) + z(i % 60);
    return src === 'Screenshots' ? `Screenshot_${ymd}-${hm}.png` : src === 'WhatsApp' ? `IMG-${ymd}-WA00${z(i % 90)}.jpg` : `IMG_${ymd}_${hm}.jpg`; };
  const PATH = { Camera: 'DCIM/Camera', Screenshots: 'Pictures/Screenshots', WhatsApp: 'WhatsApp/Images', Download: 'Download' };
  // [days ago, source, picture, variant, MB, extras]
  const pics = [
    [0, 'Camera', 'wall', 0, 5.1], [0, 'Camera', 'sea', 0, 4.2], [0, 'Screenshots', 'pay', 0, .6], [0, 'Camera', 'coffee', 0, 3.8], [0, 'Camera', 'coffee', 0, 3.8], [0, 'Camera', 'coffee', 0, 3.5, { blur: 1 }],
    [0, 'WhatsApp', 'greet', 0, .3, { fwd: 1 }], [0, 'Camera', 'leaves', 0, 4.9], [0, 'Screenshots', 'chat', 0, .8], [0, 'WhatsApp', 'board', 0, .5], [0, 'Camera', 'flower', 0, 3.6], [0, 'Screenshots', 'map', 0, 1.4], [0, 'Camera', 'sunset', 0, 4.0],
    [1, 'Camera', 'lake', 0, 5.6], [1, 'Camera', 'bill', 0, 2.8], [1, 'Screenshots', 'code', 1, .9], [1, 'WhatsApp', 'greet2', 0, .3, { fwd: 1 }], [1, 'Camera', 'rain', 0, 4.1], [1, 'Camera', 'wall2', 0, 5.0], [1, 'Camera', 'wall2', 0, 4.7, { blur: 1 }],
    [2, 'Camera', 'hills', 0, 5.2, { m: ['trip'], rev: 'keep' }], [2, 'Camera', 'forest', 0, 3.9, { m: ['trip'], rev: 'keep' }], [2, 'Screenshots', 'shop', 0, 1.1, { rev: 'keep' }], [2, 'Camera', 'moon', 0, 3.1], [2, 'WhatsApp', 'bill2', 0, .4],
    [3, 'Camera', 'ghat', 0, 5.0, { m: ['trip', 'fav'], rev: 'keep' }], [3, 'Camera', 'mist', 0, 4.7, { m: ['friends', 'trip'], rev: 'keep' }], [3, 'Camera', 'fern', 0, 4.3, { m: ['trip'], rev: 'keep' }], [3, 'Camera', 'coffee2', 0, 3.0, { m: ['personal'], rev: 'keep' }],
    [9, 'WhatsApp', 'board', 1, .6, { m: ['work'], rev: 'keep' }], [14, 'Camera', 'bill2', 1, 2.9, { m: ['work'], rev: 'keep' }], [16, 'Camera', 'dawn', 0, 4.6, { m: ['fav', 'friends'], rev: 'keep' }], [16, 'Camera', 'dawn', 0, 4.6, { rev: 'keep' }],
    [18, 'Screenshots', 'pay', 1, .6], [21, 'Screenshots', 'alert', 0, .5], [24, 'Screenshots', 'code', 2, .9], [28, 'Screenshots', 'chat', 1, .8], [33, 'Screenshots', 'shop', 1, 1.2], [37, 'Screenshots', 'map', 1, 1.5], [44, 'Screenshots', 'pay', 3, .6], [51, 'Screenshots', 'code', 3, 1.0],
    [20, 'Camera', 'flower2', 0, 3.4, { m: ['personal'], rev: 'keep' }], [22, 'Camera', 'sea', 1, 4.2, { blur: 1, rev: 'keep' }], [30, 'Camera', 'city', 0, 5.0, { rev: 'keep' }], [31, 'Camera', 'flower', 1, 3.2, { blur: 1, rev: 'keep' }], [35, 'WhatsApp', 'greet', 1, .3, { fwd: 1, rev: 'keep' }], [46, 'Camera', 'dune', 0, 4.8, { rev: 'keep' }], [48, 'Camera', 'dune', 0, 4.8, { rev: 'keep' }]];
  pics.forEach(([ago, src, k, v, mb, x], i) => { const t = T - ago * DAY + (ago ? 9 + i % 12 : 0) * 36e5 + (i * 7 % 60 + 1) * 6e4; out.push({ id: id++, n: nm(src, t, i), t: 'image', s: mb * MB, d: t, src, p: PATH[src], art: [k, v], m: [], ...x }); });
  // [name, type, MB, days ago, folder, extras]
  [['Ghat road ride.mp4', 'video', 1240, 3, 'DCIM/Camera', { art: ['ghat', 0], m: ['trip'] }], ['Birthday full video.mp4', 'video', 2150, 64, 'DCIM/Camera', { art: ['city', 0], m: ['friends'] }], ['Screen recording.mp4', 'video', 486, 19, 'Movies', { art: ['code', 0] }], ['Beach timelapse.mp4', 'video', 318, 16, 'DCIM/Camera', { art: ['sunset', 0] }], ['VID-WA0012.mp4', 'video', 42, 11, 'WhatsApp/Video', { art: ['rain', 0] }],
    ['Supply chain notes.pdf', 'doc', 8.4, 6, 'Documents/MBA'], ['Operations assignment 2.docx', 'doc', 1.9, 4, 'Documents/MBA'], ['Case study deck.pptx', 'doc', 24, 10, 'Documents/MBA'], ['Electricity bill.pdf', 'doc', .4, 13, 'Documents'], ['Monthly budget.xlsx', 'doc', .1, 2, 'Documents'], ['Scooter insurance.pdf', 'doc', 1.2, 90, 'Documents'],
    ['Lecture recording.m4a', 'audio', 96, 8, 'Recordings'], ['Voice note idea.m4a', 'audio', 2.1, 1, 'Recordings'], ['Evening mix.mp3', 'audio', 112, 70, 'Music'],
    ['dayline-1.0.5.apk', 'apk', 1, 13, 'Download'], ['old-launcher.apk', 'apk', 38, 80, 'Download'], ['pdf-reader.apk', 'apk', 64, 55, 'Download'],
    ['Design assets.zip', 'zip', 640, 42, 'Download'], ['Photos export.zip', 'zip', 910, 75, 'Download'], ['fonts.zip', 'zip', 12, 26, 'Download']
  ].forEach(([n, t, mb, ago, p, x]) => out.push({ id: id++, n, t, s: mb * MB, d: T - ago * DAY - 5 * 36e5, src: p.split('/')[0], p, m: [], rev: 'keep', ...x }));
  // copies of ordinary files, then temporary leftovers. nw = added in the second version of the preview
  [['Supply chain notes (1).pdf', 'doc', 8.4, 5, 'Download'], ['Design assets (1).zip', 'zip', 640, 41, 'Download'], ['Beach timelapse copy.mp4', 'video', 318, 15, 'Movies', { art: ['sunset', 0] }]
  ].forEach(([n, t, mb, ago, p, x]) => out.push({ id: id++, n, t, s: mb * MB, d: T - ago * DAY, src: p, p, m: [], rev: 'keep', nw: 1, ...x }));
  [['Gallery thumbnails', 412, 'DCIM/.thumbnails', 'Small preview pictures. Android makes them again when needed.'], ['App caches', 1180, 'Android', 'Saved bits from other apps. In the phone app, Android shows its own screen to confirm this one.'], ['movie-part.crdownload', 734, 'Download', 'A download that stopped halfway. It can’t be opened.'], ['Scooter manual.pdf.tmp', 46, 'Download', 'Left behind by a finished download.'], ['Update package leftovers', 268, 'Download/.ota', 'Files from an update that is already installed.'], ['App logs', 58, 'Documents/logs', 'Text records apps write for their developers.'], ['Folder of a removed app', 193, 'old-launcher', 'The app is gone but its folder stayed.']
  ].forEach(([n, mb, p, why], i) => out.push({ id: id++, n, t: 'tmp', s: mb * MB, d: T - (i * 5 + 2) * DAY, src: 'tmp', p, m: [], rev: 'keep', why, nw: 1 }));
  // hidden files, shown by default, and a few that fit no other type
  [['Poppins.ttf', 'misc', .2, 26, 'Download'], ['contacts.vcf', 'misc', .1, 34, 'Documents'], ['.nomedia', 'misc', 0, 5, 'WhatsApp/.Statuses'], ['STATUS-2041.jpg', 'image', .4, 5, 'WhatsApp/.Statuses', { art: ['fern', 5], src: 'WhatsApp' }], ['.backup_settings.json', 'misc', .02, 30, '.config'], ['.draft notes.txt', 'doc', .01, 7, 'Documents']
  ].forEach(([n, t, mb, ago, p, x]) => out.push({ id: id++, n, t, s: mb * MB, d: T - ago * DAY + 8 * 36e5, src: p, p, m: [], rev: 'keep', hd: 1, ...x }));
  return out;
}

// What the phone would read in these pictures and documents
function sampleWords(f) {
  const t = { bill: 'Green Leaf Stores\nTax invoice\nRice 5 kg 420.00\nMilk 64.00\nTotal Rs 1,240.00\nThank you, visit again', bill2: 'Hardware mart\nInvoice 2291\nPaint brush 180.00\nTotal Rs 860.00', board: 'Team meeting\nMonday 10 am\nPlan, build, test', pay: 'Payment successful\nPaid to Green Leaf Stores\nRs 1,240', chat: 'See you at the beach at five?\nYes, bring the tickets', code: 'function hello() {\n  return "world";\n}', map: 'White Town\n12 min, 3.2 km', shop: 'Running shoes\nDeal of the day\nAdd to cart', alert: 'Your parcel arrives tomorrow' };
  const d = { 'Electricity bill.pdf': 'Electricity bill\nUnits used 212\nAmount due Rs 1,085\nPay before 28 December', 'Supply chain notes.pdf': 'Supply chain notes\nSafety stock and reorder point\nThe bullwhip effect', 'Monthly budget.xlsx': 'Rent\nGroceries\nPetrol\nSavings', 'Scooter insurance.pdf': 'Two wheeler policy\nValid until 14 March' };
  return f.t === 'image' ? t[f.art?.[0]] || '' : d[f.n] || '';
}
