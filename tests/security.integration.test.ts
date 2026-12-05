import { beforeEach, describe, expect, it, vi } from "vitest";

type Role = "OWNER" | "ADMIN" | "MEMBER" | "VIEWER";

interface MembershipRow {
  id: string;
  userId: string;
  workspaceId: string;
  role: Role;
}

interface DocRow {
  id: string;
  workspaceId: string;
  authorId: string;
  title: string;
  content: string;
  isPublic: boolean;
  publicSlug: string | null;
  version: number;
  parentId: string | null;
  updatedAt: Date;
}

interface TaskRow {
  id: string;
  workspaceId: string;
  projectId: string | null;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  estimatedHours: number | null;
  tags: string;
  dueDate: Date | null;
  aiGenerated: boolean;
  createdAt: Date;
}

interface WorkflowRow {
  id: string;
  workspaceId: string;
  createdById: string;
  name: string;
  description: string;
  promptTemplate: string;
  stepsJson: string;
  isShared: boolean;
  runCount: number;
  createdAt: Date;
}

interface ThreadRow {
  id: string;
  workspaceId: string;
  userId: string;
  title: string;
  model: string;
}

interface SubscriptionRow {
  id: string;
  workspaceId: string;
  tier: string;
  status: string;
  monthlyCredits: number;
  creditsUsed: number;
  periodStart: Date;
  periodEnd: Date;
}

interface UsageLogRow {
  id: string;
  workspaceId: string;
  userId: string;
  action: string;
  model: string;
  tokens: number;
  credits: number;
  status: string;
}

const state = vi.hoisted(() => ({
  memberships: [] as MembershipRow[],
  documents: [] as DocRow[],
  tasks: [] as TaskRow[],
  workflows: [] as WorkflowRow[],
  threads: [] as ThreadRow[],
  subscriptions: [] as SubscriptionRow[],
  usageLogs: [] as UsageLogRow[],
  creditLedger: [] as Array<{
    id: string;
    workspaceId: string;
    userId: string;
    usageLogId?: string | null;
    entryType: string;
    amount: number;
    balanceAfter: number;
    reason: string;
  }>,
  activityLogs: [] as Array<Record<string, unknown>>,
  seq: 0,
}));

function nextId(prefix: string) {
  state.seq += 1;
  return `${prefix}_${state.seq}`;
}

vi.mock("@/lib/prisma/client", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mockPrisma: any = {
    membership: {
      findUnique: async ({
        where,
      }: {
        where: { userId_workspaceId: { userId: string; workspaceId: string } };
      }) =>
        state.memberships.find(
          (m) =>
            m.userId === where.userId_workspaceId.userId &&
            m.workspaceId === where.userId_workspaceId.workspaceId,
        ) ?? null,
    },
    document: {
      findMany: async ({ where }: { where: { workspaceId: string } }) =>
        state.documents.filter((d) => d.workspaceId === where.workspaceId),
      findFirst: async ({
        where,
      }: {
        where: { id: string; workspaceId: string };
      }) =>
        state.documents.find(
          (d) => d.id === where.id && d.workspaceId === where.workspaceId,
        ) ?? null,
      create: async ({ data }: { data: Omit<DocRow, "id" | "version" | "isPublic" | "publicSlug" | "updatedAt"> }) => {
        const row: DocRow = {
          id: nextId("doc"),
          version: 1,
          isPublic: false,
          publicSlug: null,
          updatedAt: new Date(),
          ...data,
        };
        state.documents.push(row);
        return row;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; workspaceId: string; version?: number };
        data: Partial<DocRow> & { version?: { increment: number } };
      }) => {
        let count = 0;
        state.documents = state.documents.map((d) => {
          if (
            d.id === where.id &&
            d.workspaceId === where.workspaceId &&
            (where.version === undefined || d.version === where.version)
          ) {
            count += 1;
            return {
              ...d,
              title: data.title ?? d.title,
              content: data.content ?? d.content,
              isPublic: data.isPublic ?? d.isPublic,
              publicSlug:
                data.publicSlug !== undefined ? data.publicSlug : d.publicSlug,
              version:
                data.version && typeof data.version === "object"
                  ? d.version + (data.version as { increment: number }).increment
                  : d.version,
              updatedAt: new Date(),
            };
          }
          return d;
        });
        return { count };
      },
      deleteMany: async ({
        where,
      }: {
        where: { id: string; workspaceId: string };
      }) => {
        const before = state.documents.length;
        state.documents = state.documents.filter(
          (d) => !(d.id === where.id && d.workspaceId === where.workspaceId),
        );
        return { count: before - state.documents.length };
      },
    },
    task: {
      findMany: async ({ where }: { where: { workspaceId: string } }) =>
        state.tasks.filter((t) => t.workspaceId === where.workspaceId),
      findFirst: async ({
        where,
      }: {
        where: { id: string; workspaceId: string };
      }) =>
        state.tasks.find(
          (t) => t.id === where.id && t.workspaceId === where.workspaceId,
        ) ?? null,
      create: async ({ data }: { data: Omit<TaskRow, "id" | "createdAt" | "aiGenerated"> & { aiGenerated?: boolean } }) => {
        const row: TaskRow = {
          id: nextId("task"),
          createdAt: new Date(),
          aiGenerated: data.aiGenerated ?? false,
          ...data,
        };
        state.tasks.push(row);
        return row;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; workspaceId: string };
        data: Partial<TaskRow>;
      }) => {
        let count = 0;
        state.tasks = state.tasks.map((t) => {
          if (t.id === where.id && t.workspaceId === where.workspaceId) {
            count += 1;
            return { ...t, ...data };
          }
          return t;
        });
        return { count };
      },
      deleteMany: async ({
        where,
      }: {
        where: { id: string; workspaceId: string };
      }) => {
        const before = state.tasks.length;
        state.tasks = state.tasks.filter(
          (t) => !(t.id === where.id && t.workspaceId === where.workspaceId),
        );
        return { count: before - state.tasks.length };
      },
    },
    aiWorkflow: {
      findMany: async ({
        where,
      }: {
        where: {
          workspaceId: string;
          OR?: Array<{ isShared?: boolean; createdById?: string }>;
        };
      }) =>
        state.workflows.filter((w) => {
          if (w.workspaceId !== where.workspaceId) return false;
          if (!where.OR) return true;
          return where.OR.some(
            (cond) =>
              (cond.isShared !== undefined && w.isShared === cond.isShared) ||
              (cond.createdById !== undefined &&
                w.createdById === cond.createdById),
          );
        }),
      findFirst: async ({
        where,
      }: {
        where: {
          id: string;
          workspaceId: string;
          OR?: Array<{ isShared?: boolean; createdById?: string }>;
        };
      }) =>
        state.workflows.find((w) => {
          if (w.id !== where.id || w.workspaceId !== where.workspaceId)
            return false;
          if (!where.OR) return true;
          return where.OR.some(
            (cond) =>
              (cond.isShared !== undefined && w.isShared === cond.isShared) ||
              (cond.createdById !== undefined &&
                w.createdById === cond.createdById),
          );
        }) ?? null,
      create: async ({
        data,
      }: {
        data: Omit<WorkflowRow, "id" | "runCount" | "createdAt">;
      }) => {
        const row: WorkflowRow = {
          id: nextId("wf"),
          runCount: 0,
          createdAt: new Date(),
          ...data,
        };
        state.workflows.push(row);
        return row;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; workspaceId: string };
        data: { runCount?: { increment: number } };
      }) => {
        let count = 0;
        state.workflows = state.workflows.map((w) => {
          if (w.id === where.id && w.workspaceId === where.workspaceId) {
            count += 1;
            return {
              ...w,
              runCount:
                data.runCount ? w.runCount + data.runCount.increment : w.runCount,
            };
          }
          return w;
        });
        return { count };
      },
    },
    aiThread: {
      findFirst: async ({
        where,
      }: {
        where: { id: string; workspaceId: string; userId?: string };
      }) =>
        state.threads.find(
          (t) =>
            t.id === where.id &&
            t.workspaceId === where.workspaceId &&
            (!where.userId || t.userId === where.userId),
        ) ?? null,
    },
    subscription: {
      findUnique: async ({ where }: { where: { workspaceId: string } }) =>
        state.subscriptions.find((s) => s.workspaceId === where.workspaceId) ??
        null,
      upsert: async ({
        where,
        create,
      }: {
        where: { workspaceId: string };
        create: Omit<SubscriptionRow, "id">;
      }) => {
        const existing = state.subscriptions.find(
          (s) => s.workspaceId === where.workspaceId,
        );
        if (existing) return existing;
        const row: SubscriptionRow = { id: nextId("sub"), ...create };
        state.subscriptions.push(row);
        return row;
      },
      update: async ({
        where,
        data,
      }: {
        where: { workspaceId: string };
        data: Partial<SubscriptionRow>;
      }) => {
        const idx = state.subscriptions.findIndex(
          (s) => s.workspaceId === where.workspaceId,
        );
        if (idx === -1) throw new Error("Subscription not found");
        state.subscriptions[idx] = { ...state.subscriptions[idx], ...data };
        return state.subscriptions[idx];
      },
    },
    usageLog: {
      create: async ({ data }: { data: Omit<UsageLogRow, "id"> }) => {
        const row: UsageLogRow = { id: nextId("usage"), ...data };
        state.usageLogs.push(row);
        return row;
      },
      findFirst: async ({
        where,
      }: {
        where: { id: string; workspaceId: string };
      }) =>
        state.usageLogs.find(
          (u) => u.id === where.id && u.workspaceId === where.workspaceId,
        ) ?? null,
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; workspaceId: string; status?: string };
        data: Partial<UsageLogRow>;
      }) => {
        let count = 0;
        state.usageLogs = state.usageLogs.map((u) => {
          if (
            u.id === where.id &&
            u.workspaceId === where.workspaceId &&
            (!where.status || u.status === where.status)
          ) {
            count += 1;
            return { ...u, ...data };
          }
          return u;
        });
        return { count };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<UsageLogRow>;
      }) => {
        const idx = state.usageLogs.findIndex((u) => u.id === where.id);
        if (idx === -1) throw new Error("UsageLog not found");
        state.usageLogs[idx] = { ...state.usageLogs[idx], ...data };
        return state.usageLogs[idx];
      },
    },
    creditLedger: {
      create: async ({
        data,
      }: {
        data: {
          workspaceId: string;
          userId: string;
          usageLogId?: string | null;
          entryType: string;
          amount: number;
          balanceAfter: number;
          reason: string;
        };
      }) => {
        const row = { id: nextId("cl"), ...data };
        state.creditLedger.push(row);
        return row;
      },
    },
    activityLog: {
      create: async ({ data }: { data: Record<string, unknown> }) => {
        state.activityLogs.push(data);
        return data;
      },
    },
    $executeRaw: async (
      strings: TemplateStringsArray,
      ...values: unknown[]
    ) => {
      const sql = strings.join(" ");
      if (sql.includes(`"creditsUsed" +`)) {
        const [credits, workspaceId] = values as [number, string];
        const sub = state.subscriptions.find(
          (s) => s.workspaceId === workspaceId,
        );
        if (!sub) return 0;
        if (sub.creditsUsed + credits <= sub.monthlyCredits) {
          sub.creditsUsed += credits;
          return 1;
        }
        return 0;
      }
      if (sql.includes(`GREATEST(0`)) {
        const [credits, workspaceId] = values as [number, string];
        const sub = state.subscriptions.find(
          (s) => s.workspaceId === workspaceId,
        );
        if (!sub) return 0;
        sub.creditsUsed = Math.max(0, sub.creditsUsed - credits);
        return 1;
      }
      return 0;
    },
    $transaction: async <T>(
      arg: ((tx: unknown) => Promise<T>) | Array<Promise<unknown>>,
    ) => {
      if (typeof arg === "function") {
        return arg(mockPrisma);
      }
      return Promise.all(arg);
    },
  };

  return { prisma: mockPrisma };
});

import {
  deleteDocument,
  getDocumentsByWorkspace,
  updateDocument,
} from "../services/document.service";
import {
  createTask,
  deleteTask,
  getTasksByWorkspace,
  updateTask,
} from "../services/task.service";
import {
  executeWorkflow,
  getWorkflowsByWorkspace,
} from "../services/workflow.service";
import {
  refundCredits,
  reserveCredits,
  upgradeWorkspacePlan,
} from "../services/billing.service";
import { prisma } from "../lib/prisma/client";

describe("Multi-Tenant Isolation, RBAC & Atomic Credits", () => {
  beforeEach(() => {
    state.memberships = [
      { id: "m1", userId: "user_a", workspaceId: "ws_a", role: "OWNER" },
      { id: "m2", userId: "user_viewer", workspaceId: "ws_a", role: "VIEWER" },
      { id: "m3", userId: "user_b", workspaceId: "ws_b", role: "OWNER" },
    ];
    state.documents = [
      {
        id: "doc_a1",
        workspaceId: "ws_a",
        authorId: "user_a",
        title: "Tenant A Spec",
        content: "Confidential A",
        isPublic: false,
        publicSlug: null,
        version: 1,
        parentId: null,
        updatedAt: new Date(),
      },
    ];
    state.tasks = [
      {
        id: "task_a1",
        workspaceId: "ws_a",
        projectId: null,
        title: "Tenant A Task",
        description: "Secret task",
        status: "TODO",
        priority: "HIGH",
        estimatedHours: 2,
        tags: "",
        dueDate: null,
        aiGenerated: false,
        createdAt: new Date(),
      },
    ];
    state.workflows = [
      {
        id: "wf_a1",
        workspaceId: "ws_a",
        createdById: "user_a",
        name: "Tenant A Workflow",
        description: "Workflow A",
        promptTemplate: "Summarize: {{input}}",
        stepsJson: "[]",
        isShared: true,
        runCount: 0,
        createdAt: new Date(),
      },
    ];
    state.threads = [
      {
        id: "thread_a1",
        workspaceId: "ws_a",
        userId: "user_a",
        title: "Thread A",
        model: "nexus-reasoner-1",
      },
    ];
    state.subscriptions = [
      {
        id: "sub_a",
        workspaceId: "ws_a",
        tier: "FREE",
        status: "ACTIVE",
        monthlyCredits: 250,
        creditsUsed: 245, // 5 credits remaining
        periodStart: new Date(),
        periodEnd: new Date(Date.now() + 86_400_000),
      },
    ];
    state.usageLogs = [];
    state.creditLedger = [];
    state.activityLogs = [];
  });

  it("blocks cross-tenant read, update, and delete for documents", async () => {
    await expect(getDocumentsByWorkspace("ws_a", "user_b")).rejects.toThrow(
      /permission/i,
    );
    await expect(
      updateDocument("user_b", {
        id: "doc_a1",
        workspaceId: "ws_a",
        title: "Hacked",
      }),
    ).rejects.toThrow(/permission/i);
    await expect(
      updateDocument("user_b", {
        id: "doc_a1",
        workspaceId: "ws_b",
        title: "Hacked",
      }),
    ).rejects.toThrow(/not found/i);
    await expect(deleteDocument("ws_b", "doc_a1", "user_b")).rejects.toThrow(
      /not found/i,
    );
    expect(state.documents).toHaveLength(1);
  });

  it("blocks cross-tenant read, update, and delete for tasks", async () => {
    await expect(getTasksByWorkspace("ws_a", "user_b")).rejects.toThrow(
      /permission/i,
    );
    await expect(
      updateTask({ id: "task_a1", workspaceId: "ws_b", title: "Hacked" }, "user_b"),
    ).rejects.toThrow(/not found/i);
    await expect(deleteTask("ws_b", "task_a1", "user_b")).rejects.toThrow(
      /not found/i,
    );
    expect(state.tasks).toHaveLength(1);
  });

  it("blocks cross-tenant read and execution for workflows and threads", async () => {
    await expect(getWorkflowsByWorkspace("ws_a", "user_b")).rejects.toThrow(
      /permission/i,
    );
    await expect(
      executeWorkflow("user_b", {
        workspaceId: "ws_b",
        workflowId: "wf_a1",
        input: "test",
      }),
    ).rejects.toThrow(/not found/i);

    const crossThread = await prisma.aiThread.findFirst({
      where: { id: "thread_a1", workspaceId: "ws_b", userId: "user_b" },
    });
    expect(crossThread).toBeNull();
  });

  it("blocks VIEWER from all mutations across docs, tasks, workflows, and billing", async () => {
    await expect(
      updateDocument("user_viewer", {
        id: "doc_a1",
        workspaceId: "ws_a",
        title: "Viewer Edit",
      }),
    ).rejects.toThrow(/permission/i);

    await expect(
      deleteDocument("ws_a", "doc_a1", "user_viewer"),
    ).rejects.toThrow(/permission/i);

    await expect(
      createTask("user_viewer", {
        workspaceId: "ws_a",
        title: "Viewer Task",
        status: "TODO",
        priority: "LOW",
        tags: "",
      }),
    ).rejects.toThrow(/permission/i);

    await expect(
      executeWorkflow("user_viewer", {
        workspaceId: "ws_a",
        workflowId: "wf_a1",
        input: "run",
      }),
    ).rejects.toThrow(/permission/i);

    await expect(
      upgradeWorkspacePlan("ws_a", "PRO", "user_viewer"),
    ).rejects.toThrow(/permission/i);
  });

  it("prevents overdraft under 20 concurrent credit reservations with 5 credits left", async () => {
    const attempts = Array.from({ length: 20 }, (_, i) =>
      reserveCredits({
        workspaceId: "ws_a",
        userId: "user_a",
        action: `CONCURRENT_TEST_${i}`,
        model: "nexus-reasoner-1",
        credits: 1,
      }),
    );

    const results = await Promise.allSettled(attempts);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(5);
    expect(rejected).toHaveLength(15);

    const sub = await prisma.subscription.findUnique({
      where: { workspaceId: "ws_a" },
    });
    expect(sub?.creditsUsed).toBe(250);
    expect(sub!.monthlyCredits - sub!.creditsUsed).toBe(0);
  });

  it("refunds credits on AI failure and records REFUNDED status", async () => {
    const reserved = await reserveCredits({
      workspaceId: "ws_a",
      userId: "user_a",
      action: "COPILOT_CHAT",
      model: "nexus-reasoner-1",
      credits: 2,
    });
    expect(state.subscriptions[0].creditsUsed).toBe(247);

    await refundCredits({
      workspaceId: "ws_a",
      usageLogId: reserved.id,
      credits: 2,
    });
    expect(state.subscriptions[0].creditsUsed).toBe(245);
    expect(state.usageLogs[0].status).toBe("REFUNDED");
  });

  it("is idempotent on double-refund and blocks cross-workspace refund", async () => {
    const reserved = await reserveCredits({
      workspaceId: "ws_a",
      userId: "user_a",
      action: "COPILOT_CHAT",
      model: "nexus-reasoner-1",
      credits: 3,
    });
    expect(state.subscriptions[0].creditsUsed).toBe(248);

    // Cross-workspace refund attempt must be a no-op
    const crossResult = await refundCredits({
      workspaceId: "ws_b",
      usageLogId: reserved.id,
      credits: 3,
    });
    expect(crossResult).toBeNull();
    expect(state.subscriptions[0].creditsUsed).toBe(248);

    // First valid refund succeeds
    await refundCredits({
      workspaceId: "ws_a",
      usageLogId: reserved.id,
      credits: 3,
    });
    expect(state.subscriptions[0].creditsUsed).toBe(245);

    // Second refund on same usageLogId is idempotent (no double-refund)
    const secondResult = await refundCredits({
      workspaceId: "ws_a",
      usageLogId: reserved.id,
      credits: 3,
    });
    expect(secondResult).toBeNull();
    expect(state.subscriptions[0].creditsUsed).toBe(245);
    expect(state.creditLedger.some((c) => c.entryType === "SPEND")).toBe(true);
    expect(state.creditLedger.some((c) => c.entryType === "REFUND")).toBe(true);
  });

  it("enforces optimistic concurrency on Smart Docs when expectedVersion is stale", async () => {
    await expect(
      updateDocument("user_a", {
        id: "doc_a1",
        workspaceId: "ws_a",
        title: "Stale Write",
        expectedVersion: 99,
      }),
    ).rejects.toThrow(/modified in another session/i);
  });
});
