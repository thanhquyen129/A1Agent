import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const rulesPath = resolve('firestore.rules');
const indexesPath = resolve('firestore.indexes.json');

function fail(msg) {
  console.error(`FIRESTORE_RULES_CHECK FAIL — ${msg}`);
  process.exit(1);
}

if (!existsSync(rulesPath)) fail('firestore.rules missing');
if (!existsSync(indexesPath)) fail('firestore.indexes.json missing');

const rules = readFileSync(rulesPath, 'utf8');
const indexesRaw = readFileSync(indexesPath, 'utf8');

// Syntax / deny-all baseline
if (!rules.includes("rules_version = '2'")) fail('missing rules_version = 2');
if (!/match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;/.test(rules)) {
  fail('default deny match /{document=**} allow read, write: if false missing');
}
if (/allow\s+read,\s*write:\s*if\s+true/.test(rules)) {
  fail('forbidden open rule: allow read, write: if true');
}

// Sprint 3 — verified email gate
if (!/email_verified\s*==\s*true/.test(rules)) {
  fail('isAllowedUser() must require request.auth.token.email_verified == true');
}

// Sprint 4 P2 — audit hasOnly + allowed_users self-read email_verified
if (!/keys\(\)\.hasOnly\(\[/.test(rules)) {
  fail('isValidAuditLog() must use keys().hasOnly([...])');
}
for (const opt of ['before', 'after', 'note']) {
  if (!rules.includes(`'${opt}'`)) fail(`isValidAuditLog hasOnly must allow optional key ${opt}`);
}
const allowedUsers = rules.match(/match \/allowed_users\/\{[^}]+\}[\s\S]*?\n\s*\}/);
if (!allowedUsers) fail('missing allowed_users rules');
if (!/email_verified\s*==\s*true/.test(allowedUsers[0])) {
  fail('allowed_users self-read must require request.auth.token.email_verified == true');
}
if (!/request\.auth\.token\.email\s*==\s*email/.test(allowedUsers[0])) {
  fail('allowed_users self-read must match request.auth.token.email == email');
}

// Bot-only collections — client write locked (audit_logs is append-only create)
for (const col of ['system_status', 'processed_messages']) {
  const block = rules.match(new RegExp(`match /${col}/\\{[^}]+\\}[\\s\\S]*?\\n\\s*\\}`));
  if (!block) fail(`missing match block for ${col}`);
  if (
    !/allow write:\s*if false/.test(block[0]) &&
    !/allow read, write:\s*if false/.test(block[0])
  ) {
    fail(`${col} must deny client writes (allow write: if false)`);
  }
}

const audit = rules.match(/match \/audit_logs\/\{[^}]+\}[\s\S]*?\n\s*\}/);
if (!audit) fail('missing audit_logs rules');
if (!/allow create:\s*if isStaff\(\)/.test(audit[0])) {
  fail('audit_logs must allow create: if isStaff() (append-only portal audit)');
}
if (!/allow update,\s*delete:\s*if false/.test(audit[0])) {
  fail('audit_logs must lock update/delete: if false');
}
if (!/isValidAuditLog\(\)/.test(audit[0])) {
  fail('audit_logs create must call isValidAuditLog()');
}
if (!/function isValidAuditLog\(\)/.test(rules)) {
  fail('missing isValidAuditLog() helper');
}
for (const key of ['id', 'actorEmail', 'action', 'entityType', 'entityId', 'at']) {
  if (!rules.includes(`'${key}'`)) fail(`audit_logs schema missing key ${key}`);
}
if (!/actorEmail\s*==\s*request\.auth\.token\.email/.test(rules)) {
  fail('isValidAuditLog() must require actorEmail == request.auth.token.email');
}
if (!/320/.test(rules) || !/2000/.test(rules)) {
  fail('isValidAuditLog() must size-cap text fields (actorEmail<=320, note<=2000)');
}
if (!rules.includes("'shipment'") || !rules.includes("'message_template'")) {
  fail('isValidAuditLog() must constrain entityType enum');
}

// CR-01 message_templates — staff read, admin write + schema keys
const tmpl = rules.match(/match \/message_templates\/\{[^}]+\}[\s\S]*?\n\s*\}/);
if (!tmpl) fail('missing message_templates rules');
if (!/allow read:\s*if isStaff\(\)/.test(tmpl[0])) fail('message_templates read must be isStaff()');
if (!/allow create, update:\s*if isAdmin\(\)/.test(tmpl[0])) {
  fail('message_templates create/update must require isAdmin()');
}
for (const key of ['id', 'name', 'sampleMessage', 'fieldAliases', 'enabled', 'priority']) {
  if (!tmpl[0].includes(`'${key}'`)) fail(`message_templates schema missing key ${key}`);
}

// CR-03 checks: zalo_groups, zalo_contacts, bot_commands, bot_settings, allowed_users self-delete guard, manual shipment create
for (const docName of ['zalo_groups', 'zalo_contacts']) {
  const b = rules.match(new RegExp(`match /system_status/${docName}[\\s\\S]*?\\n\\s*\\}`));
  if (!b) fail(`missing match /system_status/${docName}`);
  if (!/allow read:\s*if isAdmin\(\)/.test(b[0]) || !/allow write:\s*if false/.test(b[0])) {
    fail(`system_status/${docName} must be admin read, write false`);
  }
}
const cmdBlock = rules.match(/match \/system_status\/bot_commands[\s\S]*?\n\s*\}/);
if (
  !cmdBlock ||
  !/isValidBotCommand\(\)/.test(cmdBlock[0]) ||
  !/allow delete:\s*if false/.test(cmdBlock[0])
) {
  fail('system_status/bot_commands must enforce isValidBotCommand() and deny delete');
}
const cfgBlock = rules.match(/match \/system_config\/bot_settings[\s\S]*?\n\s*\}/);
if (
  !cfgBlock ||
  !/allow read:\s*if isStaff\(\)/.test(cfgBlock[0]) ||
  !/isValidBotSettings\(\)/.test(cfgBlock[0]) ||
  !/allow delete:\s*if false/.test(cfgBlock[0])
) {
  fail('system_config/bot_settings must enforce staff read, isValidBotSettings(), and deny delete');
}
if (
  !/allow delete:\s*if isAdmin\(\)\s*&&\s*email\s*!=\s*request\.auth\.token\.email/.test(
    allowedUsers[0],
  )
) {
  fail('allowed_users must forbid admin self-delete in Rules');
}
const shipBlock = rules.match(/match \/shipments\/\{[^}]+\}[\s\S]*?\n\s*\}/);
if (
  !shipBlock ||
  !/allow create:\s*if isStaff\(\)\s*&&\s*isValidManualShipment\(\)/.test(shipBlock[0])
) {
  fail('shipments must allow staff create with isValidManualShipment()');
}

// CR-04 checks: broadcast_jobs, quick_reply_requests, dailySendLimit bounds
const bcBlock = rules.match(/match \/broadcast_jobs\/\{[^}]+\}[\s\S]*?\n\s*\}/);
if (
  !bcBlock ||
  !/allow read:\s*if isAdmin\(\)/.test(bcBlock[0]) ||
  !/isValidBroadcastJobCreate\(\)/.test(bcBlock[0]) ||
  !/allow update,\s*delete:\s*if false/.test(bcBlock[0])
) {
  fail(
    'broadcast_jobs must require admin read/create with isValidBroadcastJobCreate() and lock client update/delete',
  );
}
const qrBlock = rules.match(/match \/quick_reply_requests\/\{[^}]+\}[\s\S]*?\n\s*\}/);
if (
  !qrBlock ||
  !/allow read:\s*if isStaff\(\)/.test(qrBlock[0]) ||
  !/isValidQuickReplyCreate\(\)/.test(qrBlock[0]) ||
  !/allow update,\s*delete:\s*if false/.test(qrBlock[0])
) {
  fail(
    'quick_reply_requests must require staff read/create with isValidQuickReplyCreate() and lock client update/delete',
  );
}
if (!rules.includes('dailySendLimit >= 20') || !rules.includes('dailySendLimit <= 300')) {
  fail('bot_settings must enforce 20 <= dailySendLimit <= 300');
}

// Indexes JSON parse + required composite shapes
let indexes;
try {
  indexes = JSON.parse(indexesRaw);
} catch (err) {
  fail(`firestore.indexes.json invalid JSON: ${err}`);
}
if (!Array.isArray(indexes.indexes) || indexes.indexes.length < 1) {
  fail('firestore.indexes.json must declare at least one composite index');
}
const hasGroupFlight = indexes.indexes.some(
  (idx) =>
    idx.collectionGroup === 'shipments' &&
    JSON.stringify(idx.fields?.map((f) => `${f.fieldPath}:${f.order}`)) ===
      JSON.stringify(['groupId:ASCENDING', 'flightDate:ASCENDING']),
);
if (!hasGroupFlight) {
  fail('missing shipments composite index groupId(ASC)+flightDate(ASC)');
}
const hasGroupFlightAwb = indexes.indexes.some(
  (idx) =>
    idx.collectionGroup === 'shipments' &&
    JSON.stringify(idx.fields?.map((f) => f.fieldPath)) ===
      JSON.stringify(['groupId', 'flightDate', 'awbNumber']),
);
if (!hasGroupFlightAwb) {
  fail('missing shipments composite index groupId+flightDate+awbNumber');
}

console.log('FIRESTORE_RULES_CHECK PASS');
console.log('- default deny: OK');
console.log('- email_verified gate: OK');
console.log('- audit hasOnly + allowed_users self-read email_verified (Sprint 4 P2): OK');
console.log('- system_status / processed_messages client write locked: OK');
console.log('- audit_logs append-only create isStaff + schema: OK');
console.log('- message_templates CR-01 admin+schema: OK');
console.log(`- indexes composites: ${indexes.indexes.length}`);
process.exit(0);
