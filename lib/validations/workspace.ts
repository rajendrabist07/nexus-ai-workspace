import { z } from "zod";

import { WORKSPACE_ROLES } from "@/constants/roles";

export const createWorkspaceSchema = z.object({
  name: z
    .string()
    .min(2, "Workspace name must be at least 2 characters")
    .max(60, "Workspace name must be at most 60 characters"),
  slug: z
    .string()
    .min(3, "Slug must be at least 3 characters")
    .max(40, "Slug must be at most 40 characters")
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must be lowercase alphanumeric with hyphens",
    )
    .optional(),
  description: z.string().max(500).optional().or(z.literal("")),
});

export const updateWorkspaceSchema = createWorkspaceSchema.partial();

export const createMemberSchema = z.object({
  email: z.email("Enter a valid email address"),
  role: z.enum(WORKSPACE_ROLES).default("MEMBER"),
});

export const updateMemberSchema = z.object({
  role: z.enum(WORKSPACE_ROLES),
});

export const listMembersQuerySchema = z.object({
  status: z.enum(["PENDING", "ACTIVE", "SUSPENDED"]).optional(),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
export type CreateMemberInput = z.infer<typeof createMemberSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
