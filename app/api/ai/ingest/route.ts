import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-session";
import { checkRateLimitWithPolicy } from "@/lib/rate-limit";
import {
  extractDocxTextFromBytes,
  extractPdfTextFromBytes,
  splitTextIntoAttachmentChunks,
} from "@/lib/file-parser";
import {
  getFileExtension,
  isSupportedAttachmentName,
  MAX_TEXT_ATTACHMENT_BYTES,
  type AiAttachmentInput,
} from "@/lib/validations/ai";
import { MESSAGES } from "@/constants/messages";
import { toErrorResponse } from "@/lib/errors";

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, message: MESSAGES.AUTH.UNAUTHORIZED },
        { status: 401 },
      );
    }

    const rate = await checkRateLimitWithPolicy(
      `ai:ingest:${user.id}`,
      20,
      60_000,
      "open",
    );
    if (!rate.allowed) {
      return NextResponse.json(
        { success: false, message: MESSAGES.AI.RATE_LIMITED },
        { status: 429 },
      );
    }

    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { success: false, message: "No file provided" },
        { status: 400 },
      );
    }

    if (!isSupportedAttachmentName(file.name)) {
      return NextResponse.json(
        { success: false, message: `Unsupported file "${file.name}".` },
        { status: 400 },
      );
    }

    const ext = getFileExtension(file.name);
    const bytes = new Uint8Array(await file.arrayBuffer());
    let extracted = "";

    if (ext === ".pdf") {
      extracted = await extractPdfTextFromBytes(bytes);
    } else if (ext === ".docx") {
      extracted = await extractDocxTextFromBytes(bytes);
    } else {
      extracted = await file.text();
    }

    if (!extracted.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: `No selectable text found in "${file.name}". For scanned PDFs, paste a screenshot for Vision OCR.`,
        },
        { status: 422 },
      );
    }

    const chunks = splitTextIntoAttachmentChunks(
      extracted,
      MAX_TEXT_ATTACHMENT_BYTES - 1024,
      5,
    );
    const baseName = ext === ".pdf" ? file.name.slice(0, -4) : file.name;
    const attachments: AiAttachmentInput[] = chunks.map((chunk, i) => ({
      name:
        chunks.length === 1
          ? file.name
          : `${baseName}-part-${i + 1}-of-${chunks.length}${ext}`,
      kind: "document",
      mimeType: file.type || "application/pdf",
      content: chunk,
      sizeBytes: Math.min(chunk.length, MAX_TEXT_ATTACHMENT_BYTES),
    }));

    return NextResponse.json({ success: true, attachments });
  } catch (error) {
    return toErrorResponse(error);
  }
}
