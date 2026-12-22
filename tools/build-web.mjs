// Copies public/ to dist/ for the phone app, without the sample files that only the browser preview needs.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
cpSync('public', 'dist', { recursive: true, filter: p => !/[\\/]sample([\\/]|$)/.test(p) });
writeFileSync('dist/index.html', readFileSync('dist/index.html', 'utf8').replace(/<!-- sample -->[\s\S]*?<!-- \/sample -->\n?/, ''));
console.log('dist/ is ready');
