/**
 * Sprint 4 dead-code / unused dependency gate — HARD FAIL on any knip issue.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const knipBin = resolve('node_modules/.bin/knip');
const knipBinCmd = process.platform === 'win32' ? `${knipBin}.cmd` : knipBin;

if (!existsSync(knipBin) && !existsSync(knipBinCmd)) {
  console.error('KNIP_CHECK FAIL — knip binary not found');
  process.exit(1);
}

const bin = existsSync(knipBinCmd) ? knipBinCmd : knipBin;
const r = spawnSync(bin, ['--no-progress'], {
  encoding: 'utf8',
  shell: process.platform === 'win32',
  env: process.env,
});
process.stdout.write(r.stdout ?? '');
process.stderr.write(r.stderr ?? '');

if (r.status !== 0) {
  console.error('KNIP_CHECK FAIL — knip reported unused files/deps/exports (hard-fail).');
  process.exit(r.status ?? 1);
}

const pkgs = [
  resolve('package.json'),
  resolve('packages/shared/package.json'),
  resolve('apps/bot-worker/package.json'),
  resolve('apps/web-portal/package.json'),
];

let bad = 0;
for (const p of pkgs) {
  if (!existsSync(p)) continue;
  const pkg = JSON.parse(readFileSync(p, 'utf8'));
  for (const d of Object.keys(pkg.dependencies ?? {})) {
    if (!d.trim()) bad += 1;
  }
}

if (bad > 0) {
  console.error('KNIP/DEPS CHECK FAIL — empty dependency keys');
  process.exit(1);
}

console.log('KNIP/DEPS CHECK PASS — 0 unused files/deps/exports');
process.exit(0);
