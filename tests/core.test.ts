import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { hasPermission } from "../constants/roles";
import { checkRateLimit, clearRateLimitStore } from "../lib/rate-limit";
import { createWorkspaceSchema } from "../lib/validations/workspace";
import { aiChatRequestSchema } from "../lib/validations/ai";
import { breakdownGoalSchema } from "../lib/validations/task";
import { deterministicTaskBreakdown } from "../lib/ai/prompts";
import { generateAiCompletion } from "../lib/ai/providers";

describe("RBAC Permissions Matrix", () => {
  it("grants OWNER full permissions including billing and deletion", () => {
    assert.equal(hasPermission("OWNER", "workspace:delete"), true);
    assert.equal(hasPermission("OWNER", "billing:manage"), true);
    assert.equal(hasPermission("OWNER", "ai:execute"), true);
  });

  it("restricts VIEWER to read-only access", () => {
    assert.equal(hasPermission("VIEWER", "content:read"), true);
    assert.equal(hasPermission("VIEWER", "content:write"), false);
    assert.equal(hasPermission("VIEWER", "ai:execute"), false);
    assert.equal(hasPermission("VIEWER", "billing:manage"), false);
  });
});

describe("Zod Validation Schemas", () => {
  it("validates workspace slug format", () => {
    const valid = createWorkspaceSchema.safeParse({
      name: "Nexus Engineering",
      slug: "nexus-engineering",
    });
    assert.equal(valid.success, true);

    const invalid = createWorkspaceSchema.safeParse({
      name: "Nexus Engineering",
      slug: "Invalid Slug!",
    });
    assert.equal(invalid.success, false);
  });

  it("validates AI chat payload and task breakdown goal", () => {
    const chat = aiChatRequestSchema.safeParse({
      workspaceId: "ws_123",
      message: "Summarize Q4 engineering spec",
    });
    assert.equal(chat.success, true);

    const goal = breakdownGoalSchema.safeParse({
      workspaceId: "ws_123",
      goal: "Ship multi-tenant billing dashboard",
    });
    assert.equal(goal.success, true);
  });
});

describe("Rate Limiter", () => {
  it("blocks requests exceeding the configured window limit", () => {
    clearRateLimitStore();
    const key = "test:user";
    assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
    assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
    const third = checkRateLimit(key, 2, 60_000);
    assert.equal(third.allowed, false);
    assert.equal(third.remaining, 0);
  });
});

describe("AI Engine & Task Orchestration", () => {
  it("breaks down a high-level goal into structured subtasks", () => {
    const subtasks = deterministicTaskBreakdown(
      "Build multi-tenant SSO and billing portal",
    );
    assert.equal(subtasks.length, 4);
    assert.ok(subtasks[0].estimatedHours > 0);
  });

  it("generates grounded fallback completion without external API keys", async () => {
    const res = await generateAiCompletion({
      model: "nexus-reasoner-1",
      systemPrompt: "You are Nexus Copilot. Summarize the context.",
      userPrompt: "Launch readiness checklist for Q4.",
      citations: [
        {
          type: "doc",
          id: "doc_1",
          title: "Q4 Spec",
          excerpt: "Streaming API and Zod validation complete.",
        },
      ],
    });
    assert.equal(res.provider, "nexus-fallback");
    assert.ok(res.tokens > 0);
    assert.ok(res.content.includes("Q4 Spec"));
  });
});
