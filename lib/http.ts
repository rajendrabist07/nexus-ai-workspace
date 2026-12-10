import { NextResponse } from "next/server";

export async function parseJsonBody(
  request: Request,
): Promise<
  { ok: true; data: unknown } | { ok: false; response: NextResponse }
> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, message: "Malformed JSON request body" },
        { status: 400 },
      ),
    };
  }
}
