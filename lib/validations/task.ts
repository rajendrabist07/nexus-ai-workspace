import { z } from "zod";

export const TASK_STATUSES = [
  "BACKLOG",
  "TODO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "DONE",
  "ARCHIVED",
] as const;

export const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export const createTaskSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  description: z.string().max(5000).optional().or(z.literal("")),
  projectId: z.string().min(1, "Project is required"),
  status: z.enum(TASK_STATUSES).default("TODO"),
  priority: z.enum(TASK_PRIORITIES).default("MEDIUM"),
  dueDate: z.string().datetime().optional().or(z.literal("")),
  assigneeId: z.string().min(1).optional().or(z.literal("")),
  tags: z.array(z.string().min(1).max(40)).max(20).default([]),
  estimate: z.coerce.number().int().min(0).max(1000).optional(),
  order: z.coerce.number().int().default(0),
});

export const updateTaskSchema = createTaskSchema.partial().omit({
  projectId: true,
  title: true,
});

export const moveTaskSchema = z.object({
  status: z.enum(TASK_STATUSES),
  order: z.coerce.number().int(),
});

export const listTasksQuerySchema = z.object({
  projectId: z.string().min(1).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  assigneeId: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type MoveTaskInput = z.infer<typeof moveTaskSchema>;
