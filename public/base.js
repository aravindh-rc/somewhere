// Shared by the phone app and the preview.
const DAY = 864e5, MB = 1048576;
const day0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d; };
const HUES = ['#f2b134', '#6fb3c8', '#e79aa6', '#7db68a', '#d98e5f', '#9e95cf'];
const MARKS0 = [{ id: 'fav', n: 'Favourite', c: HUES[0] }, { id: 'work', n: 'Work', c: HUES[1] }, { id: 'personal', n: 'Personal', c: HUES[2] }, { id: 'friends', n: 'Friends', c: HUES[3] }, { id: 'trip', n: 'Trips', c: HUES[4] }];
