/**
 * Database access layer.
 *
 * Re-exports the singleton Prisma client and the generated model types so the
 * rest of the app imports from `@/lib/db` rather than reaching into the
 * generated client directly. Keeps the data-access boundary explicit.
 */

export { prisma } from "@/lib/prisma/client";

export type {
  User,
  Account,
  Session,
  VerificationToken,
  Workspace,
  WorkspaceMember,
  WorkspaceActivity,
  Document,
  DocumentVersion,
  Project,
  Task,
  AiThread,
  AiMessage,
  AiWorkflow,
  Subscription,
  UsageLog,
  WorkspaceRole,
  MemberStatus,
  PlanTier,
  SubscriptionStatus,
  BillingInterval,
  TaskStatus,
  TaskPriority,
  ProjectStatus,
  DocumentFormat,
  ThreadType,
  ThreadStatus,
  MessageRole,
  UsageType,
} from "@prisma/client";
