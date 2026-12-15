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
});
export type MonitoredGroup = z.infer<typeof MonitoredGroupSchema>;

/** True when the group should receive inbound messages. */
export function isGroupActive(group: Pick<MonitoredGroup, 'active' | 'enabled'>): boolean {
  return group.active && group.enabled;
}
