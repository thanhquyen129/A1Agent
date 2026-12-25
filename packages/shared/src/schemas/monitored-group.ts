import { z } from 'zod/v3';

export const MonitoredGroupSchema = z.object({
  groupId: z.string().min(1),
  groupName: z.string().min(1),
  /** Sprint 1 alias — prefer `active` for Firestore docs. */
  enabled: z.boolean().default(true),
  /** Sprint 2 prompt field — dynamic whitelist flag. */
  active: z.boolean().default(true),
  timezone: z.string().default('Asia/Ho_Chi_Minh'),
  dailyReportEnabled: z.boolean().default(true),
  excelSheetName: z.string().default(''),
  cutoffTime: z.string().default('18:00'),
  reportRecipientGroupId: z.string().default(''),
  notes: z.string().optional(),
  // CR-04 — partner classification, staff scoping & dormant monitoring
  tags: z.array(z.string().trim().min(1).max(40)).max(5).optional(),
  operationalNote: z.string().max(300).optional(),
  assignedStaffEmails: z.array(z.string().trim().toLowerCase().email()).max(20).optional(),
  lastMessageAt: z.string().nullable().optional(),
  dormantThresholdHours: z.number().int().min(1).max(720).optional(),
});
export type MonitoredGroup = z.infer<typeof MonitoredGroupSchema>;

/** True when the group should receive inbound messages. */
export function isGroupActive(group: Pick<MonitoredGroup, 'active' | 'enabled'>): boolean {
  return group.active && group.enabled;
}

/** CR-04: Admin sees all groups; staff sees unassigned groups or groups assigned to their email. */
export function isGroupVisibleToUser(
  group: Pick<MonitoredGroup, 'assignedStaffEmails'>,
  user: { email: string; role: 'admin' | 'staff' },
): boolean {
  if (user.role === 'admin') return true;
  const assigned = group.assignedStaffEmails;
  if (!assigned || assigned.length === 0) return true;
  const email = user.email.trim().toLowerCase();
  return assigned.some((e) => e.trim().toLowerCase() === email);
}

/** CR-04: True when an active group has not received a message beyond its dormant threshold. */
export function isGroupDormant(
  group: Pick<MonitoredGroup, 'active' | 'enabled' | 'lastMessageAt' | 'dormantThresholdHours'>,
  defaultThresholdHours = 48,
  nowMs = Date.now(),
): boolean {
  if (!isGroupActive(group)) return false;
  if (!group.lastMessageAt) return false;
  const lastMs = Date.parse(group.lastMessageAt);
  if (Number.isNaN(lastMs)) return false;
  const hours = group.dormantThresholdHours ?? defaultThresholdHours;
  return nowMs - lastMs > hours * 60 * 60 * 1000;
}
