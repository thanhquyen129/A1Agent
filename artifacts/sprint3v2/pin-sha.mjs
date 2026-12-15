import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const codeSha = 'a9ff92733429f220f50daebad7028b16595c9e1827ac8d4444bad1af7f669083';
const tip = execSync('git rev-parse HEAD', { encoding: 'utf8' }).trim();
for (const p of ['docs/SPRINT_3_REPORT_v2.md', 'artifacts/sprint3v2/SPRINT_3_REPORT_v2.md']) {
  let s = readFileSync(p, 'utf8');
  s = s.replace(
    /- \*\*Commit SHA cuối cùng:\*\* `[^`]+`/,
    `- **Commit SHA cuối cùng:** \`${codeSha}\` (code + 9 gates + artifacts; docs tip \`${tip}\`)`,
  );
  writeFileSync(p, s);
  console.log(p, '->', codeSha, 'docsTip', tip);
}
