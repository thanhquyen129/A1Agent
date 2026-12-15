import { z } from 'zod';

export const SystemStatusSchema = z.object({
  zaloConnected: z.boolean(),
  lastHeartbeatAt: z.string().nullable(),
  lastQrRequiredAt: z.string().nullable(),
  consecutiveGemini429: z.number().int().nonnegative().default(0),
  outboundCircuitOpen: z.boolean().default(false),
  workerVersion: z.string().min(1),
  notes: z.array(z.string()).default([]),
});
export type SystemStatus = z.infer<typeof SystemStatusSchema>;
