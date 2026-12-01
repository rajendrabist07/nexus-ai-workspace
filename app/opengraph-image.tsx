import { ImageResponse } from "next/og";

export const runtime = "edge";

export const alt = "Nexus AI Workspace — Unified AI Collaborative Operating System";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#09090b",
          backgroundImage:
            "radial-gradient(circle at 20% 20%, rgba(99, 102, 241, 0.22), transparent 45%), radial-gradient(circle at 80% 80%, rgba(14, 165, 233, 0.18), transparent 45%)",
          padding: "64px 72px",
          color: "#fafafa",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "14px",
              backgroundColor: "#18181b",
              border: "2px solid #6366f1",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              fontWeight: 700,
              color: "#818cf8",
            }}
          >
            N
          </div>
          <span
            style={{
              fontSize: "26px",
              fontWeight: 600,
              letterSpacing: "-0.02em",
              color: "#e4e4e7",
            }}
          >
            Nexus AI Workspace
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "64px",
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              maxWidth: "960px",
            }}
          >
            One AI Operating System for Docs, Tasks, and Workflows.
          </div>
          <div
            style={{
              fontSize: "26px",
              color: "#a1a1aa",
              maxWidth: "820px",
              lineHeight: 1.4,
            }}
          >
            Multi-tenant RBAC, context-aware AI copilot with citations, Kanban
            orchestration, and usage metering.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "24px",
            fontSize: "20px",
            color: "#818cf8",
          }}
        >
          <span>Smart Docs</span>
          <span>•</span>
          <span>AI Copilot (RAG)</span>
          <span>•</span>
          <span>Task Orchestrator</span>
          <span>•</span>
          <span>Workflow Studio</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
