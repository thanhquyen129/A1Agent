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
    indexes: Array<{
      collectionGroup: string;
      fields: Array<{ fieldPath: string; order: string }>;
    }>;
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

  it('indexes JSON includes shipments groupId(ASC)+flightDate(ASC) and groupId+flightDate+awbNumber', () => {
    expect(indexes.indexes.length).toBeGreaterThanOrEqual(5);
    expect(
      indexes.indexes.some(
        (idx) =>
          idx.collectionGroup === 'shipments' &&
          idx.fields.map((f) => `${f.fieldPath}:${f.order}`).join(',') ===
            'groupId:ASCENDING,flightDate:ASCENDING',
      ),
    ).toBe(true);
    expect(
      indexes.indexes.some(
        (idx) =>
          idx.collectionGroup === 'shipments' &&
          idx.fields.map((f) => f.fieldPath).join(',') === 'groupId,flightDate,awbNumber',
      ),
    ).toBe(true);
  });

  it('CR-03: locks zalo_groups/zalo_contacts writes, validates bot_commands & bot_settings', () => {
    for (const docName of ['zalo_groups', 'zalo_contacts']) {
      const b = rules.match(new RegExp(`match /system_status/${docName}[\\s\\S]*?\\n\\s*\\}`));
      expect(b, docName).toBeTruthy();
      expect(b![0]).toMatch(/allow read:\s*if isAdmin\(\)/);
      expect(b![0]).toMatch(/allow write:\s*if false/);
    }
    const cmds = rules.match(/match \/system_status\/bot_commands[\s\S]*?\n\s*\}/);
    expect(cmds).toBeTruthy();
    expect(cmds![0]).toMatch(/allow create, update:\s*if isAdmin\(\) && isValidBotCommand\(\)/);
    expect(cmds![0]).toMatch(/allow delete:\s*if false/);
    expect(rules).toMatch(/lastRequestedBy == request\.auth\.token\.email/);

    const settings = rules.match(/match \/system_config\/bot_settings[\s\S]*?\n\s*\}/);
    expect(settings).toBeTruthy();
    expect(settings![0]).toMatch(/allow read:\s*if isStaff\(\)/);
    expect(settings![0]).toMatch(
      /allow create, update:\s*if isAdmin\(\) && isValidBotSettings\(\)/,
    );
    expect(settings![0]).toMatch(/allow delete:\s*if false/);
    expect(rules).toMatch(/reportSchedules\.size\(\) <= 3/);
    expect(rules).toMatch(/updatedBy == request\.auth\.token\.email/);
  });

  it('CR-03: allowed_users blocks self-delete/self-demote, monitored_groups/senders use hasOnly, staff can create manual shipment', () => {
    const users = rules.match(/match \/allowed_users\/\{[^}]+\}[\s\S]*?\n\s*\}/);
    expect(users).toBeTruthy();
    expect(users![0]).toMatch(/keys\(\)\.hasOnly\(\[/);
    expect(users![0]).toMatch(/email != request\.auth\.token\.email/);
    expect(users![0]).toMatch(
      /allow delete:\s*if isAdmin\(\) && email != request\.auth\.token\.email/,
    );

    const senders = rules.match(/match \/allowed_command_senders\/\{[^}]+\}[\s\S]*?\n\s*\}/);
    expect(senders).toBeTruthy();
    expect(senders![0]).toMatch(/keys\(\)\.hasOnly\(\[/);
    expect(senders![0]).toMatch(/senderId == uid/);

    const groups = rules.match(/match \/monitored_groups\/\{[^}]+\}[\s\S]*?\n\s*\}/);
    expect(groups).toBeTruthy();
    expect(groups![0]).toMatch(/keys\(\)\.hasOnly\(\[/);
    expect(groups![0]).toMatch(/groupId == groupId/);

    const shipments = rules.match(/match \/shipments\/\{[^}]+\}[\s\S]*?\n\s*\}/);
    expect(shipments).toBeTruthy();
    expect(shipments![0]).toMatch(/allow create:\s*if isStaff\(\) && isValidManualShipment\(\)/);
    expect(rules).toContain("'sourceMessageSentAt'");
  });

  it('CR-04: enforces broadcast_jobs, quick_reply_requests, dailySendLimit bounds & monitored_groups partner metadata', () => {
    const bc = rules.match(/match \/broadcast_jobs\/\{[^}]+\}[\s\S]*?\n\s*\}/);
    expect(bc).toBeTruthy();
    expect(bc![0]).toMatch(/allow read:\s*if isAdmin\(\)/);
    expect(bc![0]).toMatch(/allow create:\s*if isAdmin\(\) && isValidBroadcastJobCreate\(\)/);
    expect(bc![0]).toMatch(/allow update, delete:\s*if false/);
    expect(rules).toMatch(/targetGroupIds\.size\(\) <= 30/);
    expect(rules).toMatch(/createdBy == request\.auth\.token\.email/);

    const qr = rules.match(/match \/quick_reply_requests\/\{[^}]+\}[\s\S]*?\n\s*\}/);
    expect(qr).toBeTruthy();
    expect(qr![0]).toMatch(/allow read:\s*if isStaff\(\)/);
    expect(qr![0]).toMatch(/allow create:\s*if isStaff\(\) && isValidQuickReplyCreate\(\)/);
    expect(qr![0]).toMatch(/allow update, delete:\s*if false/);
    expect(rules).toMatch(/requestedBy == request\.auth\.token\.email/);
    expect(rules).toMatch(/message\.size\(\) <= 500/);

    expect(rules).toMatch(/dailySendLimit >= 20/);
    expect(rules).toMatch(/dailySendLimit <= 300/);
    expect(rules).toContain("'tags'");
    expect(rules).toContain("'operationalNote'");
    expect(rules).toContain("'assignedStaffEmails'");
    expect(rules).toContain("'broadcast_job'");
    expect(rules).toContain("'quick_reply'");
  });
});
