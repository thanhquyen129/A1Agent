import { z } from 'zod/v3';

export const UserRoleEnum = z.enum(['staff', 'admin']);
export type UserRole = z.infer<typeof UserRoleEnum>;

export const AllowedUserSchema = z.object({
  email: z.string().email(),
  role: UserRoleEnum.default('staff'),
  displayName: z.string().optional(),
  active: z.boolean().default(true),
});
export type AllowedUser = z.infer<typeof AllowedUserSchema>;
