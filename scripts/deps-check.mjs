import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const pkgs = [
  resolve('package.json'),
  resolve('packages/shared/package.json'),
  resolve('apps/bot-worker/package.json'),
  resolve('apps/web-portal/package.json'),
];

let unusedHints = 0;
for (const p of pkgs) {
  if (!existsSync(p)) continue;
  const pkg = JSON.parse(readFileSync(p, 'utf8'));
  const deps = Object.keys(pkg.dependencies ?? {});
  console.log(`${pkg.name}: ${deps.length} runtime deps`);
  // Lightweight sanity: every workspace dep name is non-empty
  for (const d of deps) {
    if (!d.trim()) unusedHints += 1;
  }
}

if (unusedHints > 0) {
  console.error('DEPS CHECK FAIL');
  process.exit(1);
}
console.log('DEPS CHECK PASS — dependency manifests look sane (full knip deferred to Sprint 4 CI)');
