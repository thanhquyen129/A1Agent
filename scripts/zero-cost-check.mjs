import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function fail(msg) {
  console.error(`ZERO_COST_CHECK FAIL — ${msg}`);
  process.exit(1);
}

const rootFiles = [
  'package.json',
  'firebase.json',
  'firestore.rules',
  'apps/web-portal/package.json',
  'apps/bot-worker/package.json',
];

for (const f of rootFiles) {
  if (!existsSync(resolve(f))) fail(`missing ${f}`);
}

const webPkg = JSON.parse(readFileSync(resolve('apps/web-portal/package.json'), 'utf8'));
const botPkg = JSON.parse(readFileSync(resolve('apps/bot-worker/package.json'), 'utf8'));
const firebase = JSON.parse(readFileSync(resolve('firebase.json'), 'utf8'));
const rules = readFileSync(resolve('firestore.rules'), 'utf8');
const vite = readFileSync(resolve('apps/web-portal/vite.config.ts'), 'utf8');
const health = readFileSync(resolve('apps/bot-worker/src/ops/healthServer.ts'), 'utf8');
const setup = existsSync(resolve('infra/oracle/setup-ubuntu.sh'))
  ? readFileSync(resolve('infra/oracle/setup-ubuntu.sh'), 'utf8')
  : '';

// Forbidden paid / Blaze-trigger patterns in app manifests
const forbiddenDeps = [
  'firebase-functions',
  '@google-cloud/storage',
  'firebase-admin/storage',
  '@aws-sdk/client-s3',
];
for (const dep of forbiddenDeps) {
  if (webPkg.dependencies?.[dep] || botPkg.dependencies?.[dep]) {
    fail(`forbidden paid dependency detected: ${dep}`);
  }
}

if (!firebase.hosting) fail('firebase.json must declare hosting (Spark static)');
if (firebase.functions) fail('firebase.json must NOT declare Cloud Functions (Blaze)');
if (firebase.storage) fail('firebase.json must NOT declare Firebase Storage (Blaze)');

if (!rules.includes('allow read, write: if false')) {
  fail('firestore.rules missing default deny');
}

if (!vite.includes('exceljs')) {
  fail('web-portal must keep exceljs client-side chunking (no paid Excel API)');
}

if (!health.includes("host !== '127.0.0.1'") && !health.includes('127.0.0.1')) {
  fail('health server must bind 127.0.0.1 only');
}

if (setup && !setup.includes('ufw allow 22/tcp')) {
  fail('setup-ubuntu.sh must open SSH 22 only via ufw');
}
if (setup && (setup.includes('ufw allow 3099') || setup.includes('ufw allow 3000'))) {
  fail('setup-ubuntu.sh must NEVER open 3000/3099 publicly');
}

const shipmentService = readFileSync(
  resolve('apps/web-portal/src/services/shipmentService.ts'),
  'utf8',
);
if (!shipmentService.includes('limit(500)') && !shipmentService.includes('limit: 500')) {
  // tolerate either Admin-style or modular SDK
  if (!/limit\s*\(\s*500\s*\)/.test(shipmentService)) {
    fail('portal shipment queries must enforce .limit(500)');
  }
}

console.log('ZERO_COST_CHECK PASS');
console.log('- No Cloud Functions / Firebase Storage in firebase.json');
console.log('- No forbidden paid storage/functions deps');
console.log('- Firestore default deny present');
console.log('- Excel stays client-side (exceljs)');
console.log('- Health bind localhost; UFW SSH-only in setup script');
console.log('- Portal query limit(500) present');
process.exit(0);
