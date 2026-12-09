import { NextResponse } from "next/server";
import { buildLlmsFull } from "@/lib/seo/llms";

export function GET() {
  return new NextResponse(buildLlmsFull(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
