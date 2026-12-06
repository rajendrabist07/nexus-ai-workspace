import { describe, expect, it, vi } from "vitest";
import { inferDocumentTitle, shouldAutoInferTitle } from "../lib/document-utils";
import { buildCopilotSystemPrompt } from "../lib/ai/prompts";
import { generateAiCompletion } from "../lib/ai/providers";

vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    workspace: {
      delete: vi.fn().mockResolvedValue({ id: "ws_1" }),
    },
  },
}));

vi.mock("@/services/authz.service", () => ({
  requireWorkspaceRole: vi.fn(async (_userId: string, _wsId: string, role: string) => {
    if (role === "OWNER" && _userId === "member_user") {
      throw new Error("Insufficient workspace role");
    }
  }),
  requireWorkspacePermission: vi.fn(),
}));

describe("Smart Docs Auto-Titling", () => {
  it("infers a concise 3-6 word title from markdown heading or first line", () => {
    expect(
      inferDocumentTitle("# Q4 Enterprise Launch Readiness Plan\n\nDetails follow."),
    ).toBe("Q4 Enterprise Launch Readiness Plan");

    expect(
      inferDocumentTitle("We need to ship multi-tenant RBAC audit logging before Friday."),
    ).toBe("We need to ship multi-tenant RBAC");
  });

  it("ignores default placeholder content and empty strings", () => {
    expect(inferDocumentTitle("")).toBeNull();
    expect(
      inferDocumentTitle("# New Document\n\nStart writing or use Smart AI actions above."),
    ).toBeNull();
  });

  it("only auto-infers when title is empty or Untitled Document", () => {
    expect(shouldAutoInferTitle("Untitled Document", "# Architecture Spec")).toBe(true);
    expect(shouldAutoInferTitle("   ", "Some notes")).toBe(true);
    expect(shouldAutoInferTitle("Custom Roadmap", "# Architecture Spec")).toBe(false);
    expect(shouldAutoInferTitle("Untitled Document", "")).toBe(false);
  });
});

describe("Copilot Full-Context RAG Injection", () => {
  it("injects fullContext beyond 400 characters into the system prompt", () => {
    const longBody = `${"A".repeat(450)}\n## Action Items\n- Ship production RAG fix`;
    const prompt = buildCopilotSystemPrompt([
      {
        id: "doc_1",
        type: "doc",
        title: "Launch Checklist",
        excerpt: longBody.slice(0, 400),
        fullContext: longBody,
      },
    ]);

    expect(prompt).toContain('<workspace_record index="1" type="doc" id="doc_1" title="Launch Checklist">');
    expect(prompt).toContain("## Action Items");
    expect(prompt).toContain("Ship production RAG fix");
  });

  it("caps oversized fullContext at 16,000 characters with a truncation notice", () => {
    const hugeBody = "X".repeat(17_000);
    const prompt = buildCopilotSystemPrompt([
      {
        id: "doc_2",
        type: "doc",
        title: "Huge Spec",
        excerpt: hugeBody.slice(0, 400),
        fullContext: hugeBody,
      },
    ]);

    expect(prompt).toContain("[Document truncated to fit context budget]");
  });

  it("uses fullContext in deterministic fallback citation summaries", async () => {
    const prevGemini = process.env.GEMINI_API_KEY;
    const prevOpenAi = process.env.OPENAI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const result = await generateAiCompletion({
        model: "deterministic",
        systemPrompt: "Answer based on attached workspace context.",
        userPrompt: "What are the action items in @Launch Checklist?",
        citations: [
          {
            id: "doc_1",
            type: "doc",
            title: "Launch Checklist",
            excerpt: "Introductory overview...",
            fullContext: "Introductory overview... Action item: Verify CI pipeline passes.",
          },
        ],
      });

      expect(result.provider).toBe("deterministic");
      expect(result.content).toContain("Action item: Verify CI pipeline passes.");
    } finally {
      if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
      if (prevOpenAi !== undefined) process.env.OPENAI_API_KEY = prevOpenAi;
    }
  });
});

describe("Workspace Deletion Authorization", () => {
  it("allows OWNER to delete workspace and rejects non-OWNER", async () => {
    const { deleteWorkspace } = await import("../services/workspace.service");
    const { prisma } = await import("@/lib/prisma/client");

    await expect(deleteWorkspace("owner_user", "ws_1")).resolves.toEqual({
      id: "ws_1",
    });
    expect(prisma.workspace.delete).toHaveBeenCalledWith({
      where: { id: "ws_1" },
    });

    await expect(deleteWorkspace("member_user", "ws_1")).rejects.toThrow(
      "Insufficient workspace role",
    );
  });
});
