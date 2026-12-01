import { z } from "zod";

export const updatePlanSchema = z.object({
  workspaceId: z.string().min(1),
  tier: z.enum(["FREE", "PRO", "ENTERPRISE"]),
});

export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;
