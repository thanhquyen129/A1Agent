import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const patterns = [
  /AIza[0-9A-Za-z\-_]{20,}/g,
  /-----BEGIN (RSA |EC )?PRIVATE KEY-----/g,
  /firebase[_-]?adminsdk/i,
  /SESSION_ENCRYPTION_KEY=\s*[0-9a-fA-F]{64}/,
];

const files = execSync('git ls-files', { encoding: 'utf8' })
  .split(/\r?\n/)
  .filter((f) => f && !f.endsWith('.lock') && !f.includes('A1Agent_Cursor_Starter_Pack'));

const hits = [];
for (const file of files) {
  // .gitignore may mention secret filename patterns (deny-list) — not a leak.
  if (file === '.env.example' || file === '.gitignore' || file.endsWith('.md')) continue;
  let content = '';
  try {
    content = readFileSync(file, 'utf8');
  } catch {
    continue;
  }
  for (const re of patterns) {
    re.lastIndex = 0;
    if (re.test(content)) {
      hits.push(`${file} matched ${re}`);
    }
  }
}

if (hits.length > 0) {
  console.error('SECRET SCAN FAIL');
  for (const h of hits) console.error(h);
  process.exit(1);
}
console.log('SECRET SCAN PASS — 0 leaked secrets in tracked files');
