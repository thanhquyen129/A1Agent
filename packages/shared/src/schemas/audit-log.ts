import { z } from 'zod/v3';

export const AuditLogSchema = z.object({
  id: z.string().min(1),
  actorEmail: z.string().min(1),
  action: z.string().min(1),
  entityType: z.enum([
    'shipment',
    'message_template',
    'monitored_group',
    'allowed_user',
    'command_sender',
    'bot_settings',
    'broadcast_job',
    'quick_reply',
    'other',
  ]),
  entityId: z.string().min(1),
  at: z.string().min(1),
  before: z.record(z.unknown()).optional(),
  after: z.record(z.unknown()).optional(),
  note: z.string().optional(),
});
export type AuditLog = z.infer<typeof AuditLogSchema>;
