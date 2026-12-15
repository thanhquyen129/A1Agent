import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const sha = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
for (const p of ['docs/SPRINT_3_REPORT_v2.md', 'artifacts/sprint3v2/SPRINT_3_REPORT_v2.md']) {
  let s = readFileSync(p, 'utf8');
  s = s.replace(
    /\*\*Commit SHA cuối cùng:\*\* `[a-f0-9]+`/,
    `**Commit SHA cuối cùng:** \`${sha}\``,
  );
  writeFileSync(p, s);
  console.log('updated', p, sha);
}
