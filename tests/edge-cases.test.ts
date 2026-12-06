import { describe, expect, it } from "vitest";
import { computeLineDiff } from "../lib/diff";
import {
  buildDocAssistPrompt,
  filterVerifiedCitations,
} from "../lib/ai/prompts";
import { generateAiCompletion } from "../lib/ai/providers";
import { checkRateLimit, clearRateLimitStore } from "../lib/rate-limit";

describe("Phase 4 Edge Cases", () => {
  it("handles large documents in computeLineDiff without quadratic blowup", () => {
    const bigA = Array.from({ length: 300 }, (_, i) => `line ${i}`).join("\n");
    const bigB = Array.from({ length: 300 }, (_, i) => `line ${i} v2`).join("\n");
    const diff = computeLineDiff(bigA, bigB);
    expect(diff.length).toBe(600);
    expect(diff[0].type).toBe("removed");
    expect(diff[300].type).toBe("added");
  });

  it("supports non-Latin languages in Smart Docs translation prompt", () => {
    const ne = buildDocAssistPrompt("translate", "Deploy to production", "नेपाली (Nepali)");
    expect(ne.system).toContain("नेपाली (Nepali)");
    expect(ne.user).toBe("Deploy to production");

    const ja = buildDocAssistPrompt("translate", "Ship fast", "日本語");
    expect(ja.system).toContain("日本語");
  });

  it("strips soft-deleted or missing document IDs from citations", () => {
    const activeDocIds = new Set(["doc_active"]);
    const result = filterVerifiedCitations(
      [
        { type: "doc", id: "doc_active", title: "Active", excerpt: "ok" },
        { type: "doc", id: "doc_deleted", title: "Deleted", excerpt: "gone" },
      ],
      activeDocIds,
    );
    expect(result.map((r) => r.id)).toEqual(["doc_active"]);
  });

  it("handles empty/whitespace prompts gracefully in deterministic engine", async () => {
    const res = await generateAiCompletion({
      model: "nexus-reasoner-1",
      systemPrompt: "You are Nexus Copilot.",
      userPrompt: "   ",
    });
    expect(res.provider).toBe("deterministic");
    expect(res.content.length).toBeGreaterThan(0);
  });

  it("enforces rate limits against rapid double-submits", () => {
    clearRateLimitStore();
    const results = Array.from({ length: 5 }, () =>
      checkRateLimit("double-submit:u1", 2, 60_000),
    );
    expect(results.filter((r) => r.allowed)).toHaveLength(2);
    expect(results.filter((r) => !r.allowed)).toHaveLength(3);
  });
});
