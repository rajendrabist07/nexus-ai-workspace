import { describe, expect, it, vi } from "vitest";
import { inferDocumentTitle, shouldAutoInferTitle } from "../lib/document-utils";
import { buildCopilotSystemPrompt } from "../lib/ai/prompts";
import {
  generateAiCompletion,
  getCircuitBreakerState,
  isProviderCircuitOpen,
  recordProviderFailure,
  recordProviderSuccess,
  resetCircuitBreakers,
} from "../lib/ai/providers";
import { parseJsonBody } from "../lib/http";
import { aiChatRequestSchema } from "../lib/validations/ai";
import {
  extractDocxTextFromBytes,
  extractPdfTextFromBytes,
  splitTextIntoAttachmentChunks,
} from "../lib/file-parser";
import { extractPrimaryCodeOrRaw, markdownToPrintableHtml } from "../lib/export-report";
import { classifyCopilotIntent, shouldRenderArtifactToolbar } from "../lib/ai/intent";
import { calculateChatCreditCost } from "../constants/plans";
import { resolveSiteUrl } from "../config/site";
import { buildLlmsFull, buildLlmsSummary } from "../lib/seo/llms";
import { buildLandingJsonLdGraph, MARKETING_FAQS } from "../lib/seo/schema";
import robots from "../app/robots";
import sitemap from "../app/sitemap";

vi.mock("@/lib/prisma/client", () => ({
  prisma: {
    workspace: {
      delete: vi.fn().mockResolvedValue({ id: "ws_1" }),
    },
    activityLog: {
      deleteMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
  },
}));

vi.mock("@/services/authz.service", () => ({
  requireWorkspaceRole: vi.fn(async (_userId: string, _wsId: string, role: string) => {
    if (role === "OWNER" && _userId === "member_user") {
      throw new Error("Insufficient workspace role");
    }
    if (role === "ADMIN" && _userId === "member_user") {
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

describe("Multimodal Attachments & File Parsers", () => {
  it("validates image, PDF/DOCX, and code attachments while rejecting unsupported files", () => {
    const valid = aiChatRequestSchema.safeParse({
      workspaceId: "ws_1",
      message: "Review this screenshot and code file",
      attachments: [
        {
          name: "diagram.png",
          kind: "image",
          mimeType: "image/png",
          content: "",
          dataUrl: "data:image/png;base64,iVBORw0KGgo=",
          sizeBytes: 1024,
        },
        {
          name: "handler.ts",
          kind: "code",
          mimeType: "text/plain",
          content: "export const ok = true;",
          sizeBytes: 24,
        },
      ],
    });
    expect(valid.success).toBe(true);

    const invalid = aiChatRequestSchema.safeParse({
      workspaceId: "ws_1",
      message: "Test",
      attachments: [
        {
          name: "malware.exe",
          kind: "document",
          mimeType: "application/octet-stream",
          content: "",
          sizeBytes: 100,
        },
      ],
    });
    expect(invalid.success).toBe(false);
  });

  it("extracts text from uncompressed PDF BT...ET blocks and DOCX word/document.xml", async () => {
    const pdfBytes = new TextEncoder().encode(
      "%PDF-1.4\n1 0 obj\n<< /Length 44 >>\nstream\nBT\n(Hello Nexus PDF) Tj\nET\nendstream\nendobj",
    );
    await expect(extractPdfTextFromBytes(pdfBytes)).resolves.toContain("Hello Nexus PDF");

    // Minimal valid ZIP local file header for word/document.xml (stored / uncompressed)
    const entryName = new TextEncoder().encode("word/document.xml");
    const entryXml = new TextEncoder().encode(
      "<w:document><w:body><w:p><w:r><w:t>Hello Nexus DOCX</w:t></w:r></w:p></w:body></w:document>",
    );
    const zip = new Uint8Array(30 + entryName.length + entryXml.length);
    const view = new DataView(zip.buffer);
    view.setUint32(0, 0x04034b50, true);
    view.setUint16(8, 0, true); // stored
    view.setUint32(18, entryXml.length, true);
    view.setUint32(22, entryXml.length, true);
    view.setUint16(26, entryName.length, true);
    zip.set(entryName, 30);
    zip.set(entryXml, 30 + entryName.length);

    await expect(extractDocxTextFromBytes(zip)).resolves.toBe("Hello Nexus DOCX");
  });

  it("reports attached images honestly in deterministic demo mode", async () => {
    const prevGemini = process.env.GEMINI_API_KEY;
    const prevOpenAi = process.env.OPENAI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const result = await generateAiCompletion({
        model: "gemini-2.5-flash",
        systemPrompt: "Inspect attached image.",
        userPrompt: "Solve the math problem in this photo",
        images: [
          {
            name: "book-page.jpg",
            mimeType: "image/jpeg",
            dataUrl: "data:image/jpeg;base64,/9j/4AAQ",
          },
        ],
      });

      expect(result.provider).toBe("deterministic");
      expect(result.content).toContain("book-page.jpg");
      expect(result.content).toContain("Vision/OCR");
    } finally {
      if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
      if (prevOpenAi !== undefined) process.env.OPENAI_API_KEY = prevOpenAi;
    }
  });
});

describe("Deliverable PDF & Code Export", () => {
  it("renders printable HTML with escaped tags, tables, and code blocks", () => {
    const html = markdownToPrintableHtml(
      "Security Audit <script>",
      "# Executive Summary\n\n| Check | Status |\n| --- | --- |\n| RBAC | Pass |\n\n```ts\nconst x = 1;\n```",
    );
    expect(html).toContain("Security Audit &lt;script&gt;");
    expect(html).toContain("<table><thead><tr>");
    expect(html).toContain("<th>Check</th>");
    expect(html).toContain("<th>Status</th>");
    expect(html).toContain('<div class="code-lang">ts</div>');
    expect(html).toContain("const x = 1;");
  });

  it("extracts primary fenced code block with matching file extension", () => {
    const extracted = extractPrimaryCodeOrRaw(
      "```python\ndef hello():\n    return 'nexus'\n```",
    );
    expect(extracted.extension).toBe("py");
    expect(extracted.text).toContain("def hello():");
  });
});

describe("Chunked PDF Ingestion & Activity Log Sync", () => {
  it("extracts hex-encoded PDF strings and splits large PDF text into bounded chunks", async () => {
    const hexPdf = new TextEncoder().encode(
      "%PDF-1.4\nstream\nBT\n<4E65787573> Tj\nET\nendstream",
    );
    await expect(extractPdfTextFromBytes(hexPdf)).resolves.toContain("Nexus");

    const largeText = Array.from({ length: 20 }, (_, i) => `Section ${i}: ${"x".repeat(400)}`).join("\n");
    const chunks = splitTextIntoAttachmentChunks(largeText, 2500, 4);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.length).toBeLessThanOrEqual(4);
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(2600);
    }
  });

  it("enforces RBAC on deleting and clearing workspace activity logs", async () => {
    const { deleteActivityLog, clearWorkspaceActivityLogs } = await import(
      "../services/workspace.service"
    );
    const { prisma } = await import("@/lib/prisma/client");

    await expect(deleteActivityLog("member_user", "ws_1", "log_1")).resolves.toEqual({
      count: 1,
    });
    expect(prisma.activityLog.deleteMany).toHaveBeenCalledWith({
      where: { id: "log_1", workspaceId: "ws_1" },
    });

    await expect(clearWorkspaceActivityLogs("member_user", "ws_1")).rejects.toThrow(
      "Insufficient workspace role",
    );
  });
});

describe("Conditional Artifact Intent & Calibrated Credit Metering", () => {
  it("suppresses artifact toolbar on casual Q&A and renders on deliverable intents or structured outputs", () => {
    expect(classifyCopilotIntent("Hey, what does this error mean?")).toBe(
      "conversational",
    );
    expect(
      shouldRenderArtifactToolbar(
        "Hey, what does this error mean?",
        "It means the session cookie expired.",
      ),
    ).toBe(false);

    expect(
      classifyCopilotIntent("Summarize @Launch-Spec into an audit report"),
    ).toBe("deliverable");
    expect(
      shouldRenderArtifactToolbar(
        "Summarize @Launch-Spec into an audit report",
        "Short summary.",
      ),
    ).toBe(true);

    const longStructured = `## Architecture Audit\n\n### Findings\n\n${"Detail line.\n".repeat(40)}\n\`\`\`ts\nexport const ok = true;\n\`\`\``;
    expect(
      shouldRenderArtifactToolbar("Explain the architecture", longStructured),
    ).toBe(true);

    const longCodeBlock = `\`\`\`ts\n${Array.from({ length: 32 }, (_, i) => `const line${i} = ${i};`).join("\n")}\n\`\`\``;
    expect(shouldRenderArtifactToolbar("What does this do?", longCodeBlock)).toBe(true);

    const shortCodeSnippet = "```ts\nconst x = 1;\n```\nHere is a quick 1-line example.";
    expect(shouldRenderArtifactToolbar("Show me a const", shortCodeSnippet)).toBe(false);
  });

  it("calibrates credit deductions across model routes and multimodal inputs", () => {
    expect(calculateChatCreditCost("gemini-2.5-flash", 0, 0)).toBe(1);
    expect(calculateChatCreditCost("nexus-reasoner-1", 0, 0)).toBe(2);
    expect(calculateChatCreditCost("gemini-2.5-flash", 30_000, 1)).toBe(3);
  });

  it("skips binary /Subtype /Image streams in PDFs while extracting text streams", async () => {
    const mixedPdf = new TextEncoder().encode(
      "%PDF-1.4\n1 0 obj\n<< /Subtype /Image /Length 12 >>\nstream\n\x00\x01\x02\x03BINARY\nendstream\n2 0 obj\n<< /Length 30 >>\nstream\nBT\n(Resume Text) Tj\nET\nendstream",
    );
    await expect(extractPdfTextFromBytes(mixedPdf)).resolves.toBe("Resume Text");
  });
});

describe("SEO, GEO & Edge Metadata Parity", () => {
  it("resolves production site URL without localhost fallback in production", () => {
    expect(resolveSiteUrl({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toBe(
      "https://nexus-ai-workspace-iota.vercel.app",
    );
    expect(
      resolveSiteUrl({
        NODE_ENV: "production",
        NEXT_PUBLIC_APP_URL: "https://custom.nexus.ai/",
      } as NodeJS.ProcessEnv),
    ).toBe("https://custom.nexus.ai");
  });

  it("exposes AI crawler rules in robots.txt and public routes in sitemap.xml", async () => {
    const robotsConfig = robots();
    const rules = Array.isArray(robotsConfig.rules)
      ? robotsConfig.rules
      : [robotsConfig.rules];
    const agents = rules.map((r) => r.userAgent);
    expect(agents).toContain("GPTBot");
    expect(agents).toContain("ClaudeBot");
    expect(agents).toContain("PerplexityBot");

    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/llms.txt"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/llms-full.txt"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/register"))).toBe(true);
  });

  it("generates llms.txt and JSON-LD @graph with FAQPage parity", () => {
    const summary = buildLlmsSummary();
    const full = buildLlmsFull();
    expect(summary).toContain("Universal Context Ingestion");
    expect(full).toContain("Sandbox Evaluator Pass");

    const graph = buildLandingJsonLdGraph();
    const types = graph["@graph"].map((node) => node["@type"]);
    expect(types).toContain("Organization");
    expect(types).toContain("WebSite");
    expect(types).toContain("SoftwareApplication");
    expect(types).toContain("FAQPage");
    expect(types).toContain("BreadcrumbList");

    const faqNode = graph["@graph"].find((n) => n["@type"] === "FAQPage") as {
      mainEntity: Array<{ name: string }>;
    };
    expect(faqNode.mainEntity).toHaveLength(MARKETING_FAQS.length);
  });
});

describe("AI Provider Circuit Breaker & Malformed JSON Boundary", () => {
  it("opens circuit after 3 consecutive failures and closes on success/reset", () => {
    resetCircuitBreakers();
    expect(getCircuitBreakerState("gemini")).toBe("CLOSED");
    expect(isProviderCircuitOpen("gemini")).toBe(false);

    recordProviderFailure("gemini");
    recordProviderFailure("gemini");
    expect(getCircuitBreakerState("gemini")).toBe("CLOSED");

    recordProviderFailure("gemini");
    expect(getCircuitBreakerState("gemini")).toBe("OPEN");
    expect(isProviderCircuitOpen("gemini")).toBe(true);

    recordProviderSuccess("gemini");
    expect(getCircuitBreakerState("gemini")).toBe("CLOSED");
  });

  it("returns 400 Bad Request on malformed JSON bodies instead of throwing 500", async () => {
    const badReq = new Request("http://localhost/api/test", {
      method: "POST",
      body: "{not valid json",
      headers: { "Content-Type": "application/json" },
    });
    const badRes = await parseJsonBody(badReq);
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      expect(badRes.response.status).toBe(400);
    }

    const goodReq = new Request("http://localhost/api/test", {
      method: "POST",
      body: JSON.stringify({ hello: "nexus" }),
      headers: { "Content-Type": "application/json" },
    });
    const goodRes = await parseJsonBody(goodReq);
    expect(goodRes.ok).toBe(true);
    if (goodRes.ok) {
      expect(goodRes.data).toEqual({ hello: "nexus" });
    }
  });
});
