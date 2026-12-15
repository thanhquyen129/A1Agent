import { z } from 'zod';

export const MonitoredGroupSchema = z.object({
  groupId: z.string().min(1),
  groupName: z.string().min(1),
  enabled: z.boolean().default(true),
  timezone: z.string().default('Asia/Ho_Chi_Minh'),
  dailyReportEnabled: z.boolean().default(true),
  notes: z.string().optional(),
});
export type MonitoredGroup = z.infer<typeof MonitoredGroupSchema>;
