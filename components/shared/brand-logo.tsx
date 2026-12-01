import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  showText?: boolean;
}

export function BrandLogo({ className, showText = true }: BrandLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        width="32"
        height="32"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="16" fill="#09090B" />
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="14"
          stroke="url(#nexus_brand_grad)"
          strokeWidth="2.5"
          strokeOpacity="0.7"
        />
        <path
          d="M20 44V20L32 32L44 20V44"
          stroke="url(#nexus_brand_grad)"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="18" r="3" fill="#818CF8" />
        <defs>
          <linearGradient
            id="nexus_brand_grad"
            x1="16"
            y1="16"
            x2="48"
            y2="48"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#818CF8" />
            <stop offset="1" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
      </svg>
      {showText && (
        <span className="text-base font-semibold tracking-tight">
          Nexus<span className="text-indigo-500">AI</span>
        </span>
      )}
    </div>
  );
}
