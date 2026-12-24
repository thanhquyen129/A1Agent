import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Sprint 4 Task 4.3 Scenario 5 — Security & Access Control Matrix (static rules audit).
 * Emulator-backed live matrix remains MANUAL_ACTION_REQUIRED without Firebase emulator CI.
 */
function rulesText(): string {
  const candidates = [
    resolve(process.cwd(), 'firestore.rules'),
    resolve(process.cwd(), '../..', 'firestore.rules'),
  ];
  const hit = candidates.find((p) => existsSync(p));
  if (!hit) throw new Error('firestore.rules missing');
  return readFileSync(hit, 'utf8');
}

describe('Firestore security access-control matrix (static)', () => {
  const rules = rulesText();

  it('unauthenticated: default deny (no open read/write)', () => {
    expect(rules).toMatch(/allow\s+read,\s*write:\s*if\s+false/);
    expect(rules).not.toMatch(/allow\s+read,\s*write:\s*if\s+true/);
  });

  it('non-whitelist: isAllowedUser requires exists(allowed_users) + email_verified', () => {
    expect(rules).toMatch(/email_verified\s*==\s*true/);
    expect(rules).toMatch(/exists\(allowedUserPath\(\)\)/);
  });

  it('staff: shipments read/create/update allow; allowed_users/monitored_groups write reject', () => {
    expect(rules).toMatch(/match \/shipments\/\{[^}]+\}[\s\S]*?allow read:\s*if isStaff\(\)/);
    expect(rules).toMatch(/match \/shipments\/\{[^}]+\}[\s\S]*?allow create:\s*if isStaff\(\)/);
    expect(rules).toMatch(/match \/shipments\/\{[^}]+\}[\s\S]*?allow update:\s*if isStaff\(\)/);
    expect(rules).toMatch(
      /match \/allowed_users\/\{[^}]+\}[\s\S]*?allow create, update:\s*if isAdmin\(\)/,
    );
    expect(rules).toMatch(
      /match \/monitored_groups\/\{[^}]+\}[\s\S]*?allow create, update:\s*if isAdmin\(\)/,
    );
  });

  it('admin: config collections writable via isAdmin()', () => {
    expect(rules).toMatch(/function isAdmin\(\)/);
    expect(rules).toContain("userRole() == 'admin'");
  });
});
