import { readFileSync } from 'node:fs';

const idx = readFileSync('apps/web-portal/dist/assets/index-DZGQlLDl.js', 'utf8');
const matches = [...idx.matchAll(/[^;\n]{0,120}exceljs[^;\n]{0,120}/g)];
console.log('matches', matches.length);
for (const m of matches.slice(0, 30)) console.log(m[0]);
