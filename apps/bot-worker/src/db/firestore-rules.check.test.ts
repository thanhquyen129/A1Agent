import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function resolveRepoFile(name: string): string {
  const candidates = [resolve(process.cwd(), name), resolve(process.cwd(), '../..', name)];
  const hit = candidates.find((p) => existsSync(p));
  if (!hit) throw new Error(`Missing ${name}`);
  return hit;
}

/**
 * Static security policy checks for firestore.rules + indexes
 * (mirrors scripts/firestore-rules-check.mjs; Sprint 3 email_verified + audit_logs).
 */
describe('firestore.rules & firestore.indexes.json security policy', () => {
  const rules = readFileSync(resolveRepoFile('firestore.rules'), 'utf8');
  const indexes = JSON.parse(readFileSync(resolveRepoFile('firestore.indexes.json'), 'utf8')) as {
    indexes: Array<{ collectionGroup: string; fields: Array<{ fieldPath: string }> }>;
  };

  it('has default deny and never opens allow read, write: if true', () => {
    expect(rules).toContain("rules_version = '2'");
    expect(rules).toMatch(
      /match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s+false;/,
    );
    expect(rules).not.toMatch(/allow\s+read,\s*write:\s*if\s+true/);
  });

  it('requires email_verified in isAllowedUser()', () => {
    expect(rules).toMatch(/email_verified\s*==\s*true/);
  });

  it('Sprint 4 P2: isValidAuditLog uses keys().hasOnly with optional before/after/note', () => {
    expect(rules).toMatch(/keys\(\)\.hasOnly\(\[/);
    expect(rules).toContain("'before'");
    expect(rules).toContain("'after'");
    expect(rules).toContain("'note'");
    expect(rules).toMatch(/keys\(\)\.hasAll\(\[/);
  });

  it('Sprint 4 P2: allowed_users self-read requires email_verified', () => {
    const block = rules.match(/match \/allowed_users\/\{[^}]+\}[\s\S]*?\n\s*\}/);
    expect(block).toBeTruthy();
    expect(block![0]).toMatch(/email_verified\s*==\s*true/);
    expect(block![0]).toMatch(/request\.auth\.token\.email\s*==\s*email/);
  });

  it('locks client writes on system_status and processed_messages', () => {
    for (const col of ['system_status', 'processed_messages']) {
      const block = rules.match(new RegExp(`match /${col}/\\{[^}]+\\}[\\s\\S]*?\\n\\s*\\}`));
      expect(block, col).toBeTruthy();
      expect(
        /allow write:\s*if false/.test(block![0]) ||
          /allow read, write:\s*if false/.test(block![0]),
      ).toBe(true);
    }
  });

  it('audit_logs append-only: create if isStaff + schema; update/delete locked', () => {
    const audit = rules.match(/match \/audit_logs\/\{[^}]+\}[\s\S]*?\n\s*\}/);
    expect(audit).toBeTruthy();
    expect(audit![0]).toMatch(/allow create:\s*if isStaff\(\)/);
    expect(audit![0]).toMatch(/allow update,\s*delete:\s*if false/);
    expect(audit![0]).toMatch(/isValidAuditLog\(\)/);
    expect(rules).toMatch(/function isValidAuditLog\(\)/);
    for (const key of ['id', 'actorEmail', 'action', 'entityType', 'entityId', 'at']) {
      expect(rules).toContain(`'${key}'`);
    }
    expect(rules).toMatch(/actorEmail\s*==\s*request\.auth\.token\.email/);
    expect(rules).toMatch(/320/);
    expect(rules).toMatch(/2000/);
    expect(rules).toContain("'shipment'");
    expect(rules).toContain("'message_template'");
  });

  it('CR-01 message_templates: staff read, admin write + schema keys', () => {
    const tmpl = rules.match(/match \/message_templates\/\{[^}]+\}[\s\S]*?\n\s*\}/);
    expect(tmpl).toBeTruthy();
    expect(tmpl![0]).toMatch(/allow read:\s*if isStaff\(\)/);
    expect(tmpl![0]).toMatch(/allow create, update:\s*if isAdmin\(\)/);
    for (const key of ['id', 'name', 'sampleMessage', 'fieldAliases', 'enabled', 'priority']) {
      expect(tmpl![0]).toContain(`'${key}'`);
    }
  });

  it('indexes JSON includes shipments groupId+flightDate+awbNumber', () => {
    expect(indexes.indexes.length).toBeGreaterThanOrEqual(1);
    expect(
      indexes.indexes.some(
        (idx) =>
          idx.collectionGroup === 'shipments' &&
          idx.fields.map((f) => f.fieldPath).join(',') === 'groupId,flightDate,awbNumber',
      ),
    ).toBe(true);
  });
});
