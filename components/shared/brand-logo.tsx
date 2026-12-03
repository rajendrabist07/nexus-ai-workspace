import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  showText?: boolean;
}

export function BrandLogo({ className, showText = true }: BrandLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="12" fill="#0B0C0E" />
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
          strokeLinecap="square"
        />
        <rect x="29" y="27" width="6" height="10" rx="1" fill="#F59E0B" />
      </svg>
      {showText && (
        <span className="text-base font-semibold tracking-tight">
          Nexus<span className="text-brand">AI</span>
        </span>
      )}
    </div>
  );
}
