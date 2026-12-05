import { z } from "zod";

export const taskStatusEnum = z.enum([
  "BACKLOG",
  "TODO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "DONE",
]);

export const taskPriorityEnum = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);

export const createTaskSchema = z.object({
  workspaceId: z.string().min(1),
  projectId: z.string().optional().nullable(),
  title: z.string().trim().min(2, "Task title is required").max(160),
  description: z.string().max(5000).optional().nullable(),
  status: taskStatusEnum.default("TODO"),
  priority: taskPriorityEnum.default("MEDIUM"),
  estimatedHours: z.number().min(0.25).max(500).optional().nullable(),
  tags: z.string().max(200).optional().default(""),
  dueDate: z.string().datetime().optional().nullable(),
});

export const updateTaskSchema = z.object({
  id: z.string().min(1),
  workspaceId: z.string().min(1),
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().max(5000).optional().nullable(),
  status: taskStatusEnum.optional(),
  priority: taskPriorityEnum.optional(),
  estimatedHours: z.number().min(0.25).max(500).optional().nullable(),
  tags: z.string().max(200).optional(),
  sortOrder: z.number().optional(),
});

export const breakdownGoalSchema = z.object({
  workspaceId: z.string().min(1),
  goal: z.string().trim().min(5, "Describe the goal to break down").max(1000),
  projectId: z.string().optional().nullable(),
});

export const deleteTaskSchema = z.object({
  id: z.string().min(1),
  workspaceId: z.string().min(1),
});

export const commitOrchestratedTasksSchema = z.object({
  workspaceId: z.string().min(1),
  projectId: z.string().optional().nullable(),
  sourceDocId: z.string().optional().nullable(),
  goal: z.string().trim().min(1).max(1000),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(160),
        description: z.string().trim().min(1).max(2000),
        priority: taskPriorityEnum,
        effortHours: z.number().min(0.25).max(200),
        order: z.number().int().min(1).max(20),
        sourceExcerpt: z.string().trim().max(400).optional().nullable(),
      }),
    )
    .min(1)
    .max(12),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type DeleteTaskInput = z.infer<typeof deleteTaskSchema>;
export type BreakdownGoalInput = z.infer<typeof breakdownGoalSchema>;
export type CommitOrchestratedTasksInput = z.infer<
  typeof commitOrchestratedTasksSchema
>;
