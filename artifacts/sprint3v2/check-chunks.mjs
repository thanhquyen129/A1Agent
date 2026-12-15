import { readFileSync, readdirSync } from 'node:fs';

const assets = 'apps/web-portal/dist/assets';
const html = readFileSync('apps/web-portal/dist/index.html', 'utf8');
console.log('--- index.html ---');
console.log(html);

for (const f of readdirSync(assets).filter((x) => x.endsWith('.js'))) {
  const s = readFileSync(`${assets}/${f}`, 'utf8');
  const size = Buffer.byteLength(s);
  const hasWorkbookCtor = /new \w+\.Workbook/.test(s) || /Workbook\s*=/.test(s);
  const importsExceljs = /exceljs-[A-Za-z0-9]+\.js/.test(s);
  const dynamicExcel = /import\(/.test(s) && /excel-/.test(s);
  console.log({
    f,
    size,
    importsExceljsChunk: importsExceljs,
    hasWorkbookCtor,
    mentionsWriteBuffer: s.includes('writeBuffer'),
  });
}

console.log('html preloads exceljs?', /exceljs/.test(html));
console.log(
  'html script tags only index?',
  [...html.matchAll(/src="([^"]+)"/g)].map((m) => m[1]),
);
