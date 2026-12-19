export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

export function truncateForOg(text: string, maxChars: number): string {
  const normalized = text
    .replace(/[\x00-\x1F\x7F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return "";
  if (normalized.length <= maxChars) return normalized;

  const sliced = normalized.slice(0, Math.max(1, maxChars - 1));
  const lastSpace = sliced.lastIndexOf(" ");
  const boundary = lastSpace > maxChars * 0.55 ? sliced.slice(0, lastSpace) : sliced;
  return `${boundary.trimEnd()}…`;
}

export interface OgCardTemplateProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  tags?: readonly string[];
}

export function OgCardTemplate({
  eyebrow = "Nexus AI Workspace",
  title,
  subtitle = "Universal context ingestion, zero-hallucination @RAG copilot, atomic PDF deliverables, and multi-tenant RBAC.",
  tags = ["MULTIMODAL VISION", "@RAG COPILOT", "PDF ARTIFACTS", "RBAC LEDGER"],
}: OgCardTemplateProps) {
  const safeEyebrow = truncateForOg(eyebrow, 44) || "Nexus AI Workspace";
  const safeTitle = truncateForOg(title, 82) || "Enterprise Multimodal AI Workspace.";
  const safeSubtitle = truncateForOg(subtitle, 145);
  const headlineSize = safeTitle.length > 48 ? "48px" : "56px";

  return (
    <div
      style={{
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#0B0C0E",
        backgroundImage:
          "radial-gradient(circle at 85% 15%, rgba(245, 158, 11, 0.14), transparent 55%), linear-gradient(to right, rgba(28, 31, 38, 0.55) 1px, transparent 1px), linear-gradient(to bottom, rgba(28, 31, 38, 0.55) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 48px 48px, 48px 48px",
        padding: "72px 80px",
        color: "#F2F3F5",
        fontFamily: "Space Grotesk",
        overflow: "hidden",
      }}
    >
      {/* Header Row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
          <svg
            width="48"
            height="48"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect
              width="64"
              height="64"
              rx="12"
              fill="#121417"
              stroke="#262A32"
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
              fontSize: "24px",
              fontWeight: 700,
              letterSpacing: "-0.02em",
              color: "#F2F3F5",
            }}
          >
            {safeEyebrow}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            padding: "8px 16px",
            borderRadius: "999px",
            backgroundColor: "#121417",
            border: "1px solid #262A32",
            fontFamily: "JetBrains Mono",
            fontSize: "14px",
            fontWeight: 600,
            color: "#F59E0B",
            letterSpacing: "0.06em",
          }}
        >
          ENTERPRISE AI LEDGER
        </div>
      </div>

      {/* Main Focal Copy */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "18px",
          maxWidth: "1000px",
        }}
      >
        <div
          style={{
            fontSize: headlineSize,
            fontWeight: 700,
            lineHeight: 1.08,
            letterSpacing: "-0.03em",
            color: "#F2F3F5",
          }}
        >
          {safeTitle}
        </div>
        {safeSubtitle ? (
          <div
            style={{
              fontSize: "24px",
              fontWeight: 400,
              color: "#9CA3AF",
              maxWidth: "880px",
              lineHeight: 1.4,
            }}
          >
            {safeSubtitle}
          </div>
        ) : null}
      </div>

      {/* Footer Tags */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "20px",
          paddingTop: "18px",
          borderTop: "1px solid #262A32",
          fontFamily: "JetBrains Mono",
          fontSize: "16px",
          fontWeight: 600,
          color: "#F59E0B",
          letterSpacing: "0.06em",
        }}
      >
        {tags.slice(0, 4).map((tag, idx) => (
          <div
            key={`${tag}-${idx}`}
            style={{ display: "flex", alignItems: "center", gap: "20px" }}
          >
            {idx > 0 ? <span style={{ color: "#374151" }}>|</span> : null}
            <span>{truncateForOg(tag, 22)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
