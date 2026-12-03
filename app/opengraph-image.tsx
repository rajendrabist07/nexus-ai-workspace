import { ImageResponse } from "next/og";

export const runtime = "edge";

export const alt =
  "Nexus AI Workspace — Tenant-Isolated AI Collaborative Operating Ledger";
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
          backgroundColor: "#0b0c0e",
          backgroundImage:
            "linear-gradient(to right, rgba(38, 42, 50, 0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(38, 42, 50, 0.45) 1px, transparent 1px)",
          backgroundSize: "40px 40px",
          padding: "64px 72px",
          color: "#f2f3f5",
          fontFamily: "sans-serif",
          border: "1px solid #262a32",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <svg
            width="52"
            height="52"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect
              width="64"
              height="64"
              rx="12"
              fill="#121417"
              stroke="#262a32"
              strokeWidth="2"
            />
            <rect
              x="10"
              y="16"
              width="16"
              height="32"
              rx="3"
              stroke="#F2F3F5"
              strokeWidth="4"
            />
            <rect
              x="38"
              y="16"
              width="16"
              height="32"
              rx="3"
              stroke="#F2F3F5"
              strokeWidth="4"
            />
            <line
              x1="26"
              y1="32"
              x2="38"
              y2="32"
              stroke="#F59E0B"
              strokeWidth="4"
            />
            <rect x="29" y="27" width="6" height="10" rx="1" fill="#F59E0B" />
          </svg>
          <span
            style={{
              fontSize: "26px",
              fontWeight: 600,
              letterSpacing: "-0.02em",
              color: "#f2f3f5",
            }}
          >
            Nexus AI Workspace
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              maxWidth: "960px",
            }}
          >
            Docs, Tasks, and AI Workflows on One Tenant Ledger.
          </div>
          <div
            style={{
              fontSize: "25px",
              color: "#9ca3af",
              maxWidth: "820px",
              lineHeight: 1.4,
            }}
          >
            Multi-tenant RBAC, atomic credit reservations, server-grounded RAG
            citations, and deterministic streaming.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "24px",
            fontSize: "20px",
            color: "#f59e0b",
            fontFamily: "monospace",
          }}
        >
          <span>RBAC BOUNDARY</span>
          <span style={{ color: "#4b5563" }}>|</span>
          <span>ATOMIC LEDGER</span>
          <span style={{ color: "#4b5563" }}>|</span>
          <span>GROUNDED RAG</span>
          <span style={{ color: "#4b5563" }}>|</span>
          <span>WORKFLOW STUDIO</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
