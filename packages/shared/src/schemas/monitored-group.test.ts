import { describe, expect, it } from 'vitest';
import { isGroupActive, MonitoredGroupSchema } from './monitored-group.js';

describe('MonitoredGroupSchema + isGroupActive', () => {
  it('applies defaults and validates required fields', () => {
    const g = MonitoredGroupSchema.parse({
      groupId: 'g1',
      groupName: 'LSS HAN',
    });
    expect(g.enabled).toBe(true);
    expect(g.active).toBe(true);
    expect(g.timezone).toBe('Asia/Ho_Chi_Minh');
    expect(g.cutoffTime).toBe('18:00');
  });

  it('isGroupActive requires both active and enabled', () => {
    expect(isGroupActive({ active: true, enabled: true })).toBe(true);
    expect(isGroupActive({ active: false, enabled: true })).toBe(false);
    expect(isGroupActive({ active: true, enabled: false })).toBe(false);
    expect(isGroupActive({ active: false, enabled: false })).toBe(false);
  });
});
