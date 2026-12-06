import {
  classifyAttachmentKind,
  getFileExtension,
  isSupportedAttachmentName,
  MAX_IMAGE_DATA_URL_BYTES,
  MAX_IMAGE_RAW_BYTES,
  MAX_TEXT_ATTACHMENT_BYTES,
  stripControlChars,
  type AiAttachmentInput,
} from "@/lib/validations/ai";

async function inflateBytes(
  compressed: Uint8Array,
  format: "deflate" | "deflate-raw",
): Promise<Uint8Array> {
  if (typeof DecompressionStream !== "undefined") {
    const stream = new DecompressionStream(format);
    const writer = stream.writable.getWriter();
    const copy = new Uint8Array(compressed.byteLength);
    copy.set(compressed);
    await writer.write(copy);
    await writer.close();

    const chunks: Uint8Array[] = [];
    const reader = stream.readable.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) chunks.push(value);
    }

    const totalLen = chunks.reduce((sum, c) => sum + c.byteLength, 0);
    const out = new Uint8Array(totalLen);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return out;
  }

  throw new Error(`DecompressionStream (${format}) is unavailable in this runtime.`);
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

/**
 * Pure TypeScript DOCX extractor: locates `word/document.xml` in the ZIP archive,
 * inflates if deflate-compressed, and extracts paragraph-preserving text.
 */
export async function extractDocxTextFromBytes(bytes: Uint8Array): Promise<string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder("utf-8", { fatal: false });
  let offset = 0;

  while (offset + 30 <= bytes.byteLength) {
    const signature = view.getUint32(offset, true);
    if (signature !== 0x04034b50) {
      break;
    }

    const compressionMethod = view.getUint16(offset + 8, true);
    const compressedSize = view.getUint32(offset + 18, true);
    const fileNameLen = view.getUint16(offset + 26, true);
    const extraLen = view.getUint16(offset + 28, true);

    const nameStart = offset + 30;
    const nameEnd = nameStart + fileNameLen;
    if (nameEnd > bytes.byteLength) break;

    const fileName = decoder.decode(bytes.subarray(nameStart, nameEnd));
    const dataStart = nameEnd + extraLen;
    const dataEnd = dataStart + compressedSize;

    if (fileName === "word/document.xml" && compressedSize > 0 && dataEnd <= bytes.byteLength) {
      const entryData = bytes.subarray(dataStart, dataEnd);
      const xmlBytes =
        compressionMethod === 8
          ? await inflateBytes(entryData, "deflate-raw")
          : compressionMethod === 0
            ? entryData
            : null;

      if (!xmlBytes) {
        throw new Error(`Unsupported DOCX compression method: ${compressionMethod}`);
      }

      const xml = decoder.decode(xmlBytes);
      const withBreaks = xml
        .replace(/<\/w:p>/g, "\n")
        .replace(/<w:br\b[^>]*\/>/g, "\n")
        .replace(/<w:tab\b[^>]*\/>/g, "\t")
        .replace(/<[^>]+>/g, "");

      return decodeXmlEntities(withBreaks)
        .replace(/\n{3,}/g, "\n\n")
        .trim();
    }

    if (compressedSize === 0 && (view.getUint16(offset + 6, true) & 0x08) !== 0) {
      // Data descriptor present without known compressed size; scan for next PK\x03\x04
      let next = dataStart;
      while (next + 4 <= bytes.byteLength && view.getUint32(next, true) !== 0x04034b50) {
        next += 1;
      }
      offset = next;
    } else {
      offset = dataEnd;
    }
  }

  throw new Error("Could not locate word/document.xml inside DOCX archive.");
}

function unescapePdfString(raw: string): string {
  return raw
    .replace(/\\n/g, "\n")
    .replace(/\\r/g, "\r")
    .replace(/\\t/g, "\t")
    .replace(/\\\(/g, "(")
    .replace(/\\\)/g, ")")
    .replace(/\\\\/g, "\\");
}

function extractTextOperators(contentStream: string): string {
  const out: string[] = [];
  const btRegex = /BT([\s\S]*?)ET/g;
  let btMatch: RegExpExecArray | null;

  while ((btMatch = btRegex.exec(contentStream)) !== null) {
    const block = btMatch[1] ?? "";
    const tjRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj|\[([\s\S]*?)\]\s*TJ/g;
    let tjMatch: RegExpExecArray | null;
    const lineParts: string[] = [];

    while ((tjMatch = tjRegex.exec(block)) !== null) {
      if (tjMatch[1] !== undefined) {
        lineParts.push(unescapePdfString(tjMatch[1]));
      } else if (tjMatch[2] !== undefined) {
        const inner = tjMatch[2];
        const partRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
        let partMatch: RegExpExecArray | null;
        while ((partMatch = partRegex.exec(inner)) !== null) {
          lineParts.push(unescapePdfString(partMatch[1] ?? ""));
        }
      }
    }

    if (lineParts.length > 0) {
      out.push(lineParts.join(""));
    }
  }

  return out.join("\n").trim();
}

/**
 * Pure TypeScript PDF text extractor: decompresses FlateDecode streams
 * and extracts text operators from BT...ET blocks.
 */
export async function extractPdfTextFromBytes(bytes: Uint8Array): Promise<string> {
  const latin1 = new TextDecoder("latin1").decode(bytes);
  const extractedChunks: string[] = [];
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;

  while ((match = streamRegex.exec(latin1)) !== null) {
    const headerStart = Math.max(0, match.index - 320);
    const header = latin1.slice(headerStart, match.index);
    const streamBody = match[1] ?? "";

    let decodedText = "";
    if (/\/FlateDecode/.test(header)) {
      try {
        const rawBytes = new Uint8Array(streamBody.length);
        for (let i = 0; i < streamBody.length; i += 1) {
          rawBytes[i] = streamBody.charCodeAt(i) & 0xff;
        }
        const inflated = await inflateBytes(rawBytes, "deflate");
        decodedText = new TextDecoder("latin1").decode(inflated);
      } catch {
        // Skip non-text or malformed compressed streams
        continue;
      }
    } else {
      decodedText = streamBody;
    }

    const text = extractTextOperators(decodedText);
    if (text) {
      extractedChunks.push(text);
    }
  }

  // Fallback for uncompressed PDFs without standard stream markers
  if (extractedChunks.length === 0) {
    const direct = extractTextOperators(latin1);
    if (direct) extractedChunks.push(direct);
  }

  return extractedChunks.join("\n\n").trim();
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Failed to read image as data URL"));
      }
    };
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });
}

function truncateToMaxText(text: string): string {
  const cleaned = stripControlChars(text);
  const limit = MAX_TEXT_ATTACHMENT_BYTES - 256;
  if (cleaned.length <= limit) return cleaned;
  return `${cleaned.slice(0, limit)}\n\n[Truncated at 250 KB attachment text limit]`;
}

export async function parseUploadedFile(file: File): Promise<AiAttachmentInput> {
  if (!isSupportedAttachmentName(file.name)) {
    throw new Error(
      `Unsupported file "${file.name}". Upload images (PNG/JPG/WEBP/GIF), documents (PDF/DOCX/TXT/MD/CSV/JSON), or code files.`,
    );
  }

  const kind = classifyAttachmentKind(file.name, file.type);
  const ext = getFileExtension(file.name);

  if (kind === "image") {
    if (file.size > MAX_IMAGE_RAW_BYTES) {
      throw new Error(
        `Image "${file.name}" exceeds the 2.2 MB upload limit. Please resize or compress it.`,
      );
    }
    const dataUrl = await readFileAsDataUrl(file);
    if (dataUrl.length > MAX_IMAGE_DATA_URL_BYTES) {
      throw new Error(`Encoded image "${file.name}" exceeds 3 MB limit.`);
    }
    return {
      name: file.name,
      kind: "image",
      mimeType: file.type || `image/${ext.replace(".", "") || "png"}`,
      content: "",
      dataUrl,
      sizeBytes: file.size,
    };
  }

  if (ext === ".pdf") {
    const buffer = await file.arrayBuffer();
    const extracted = await extractPdfTextFromBytes(new Uint8Array(buffer));
    if (!extracted) {
      throw new Error(
        `No selectable text found in "${file.name}" (it may be a scanned PDF). Paste or upload a screenshot of the page for Vision OCR.`,
      );
    }
    return {
      name: file.name,
      kind: "document",
      mimeType: file.type || "application/pdf",
      content: truncateToMaxText(extracted),
      sizeBytes: file.size,
    };
  }

  if (ext === ".docx") {
    const buffer = await file.arrayBuffer();
    const extracted = await extractDocxTextFromBytes(new Uint8Array(buffer));
    if (!extracted) {
      throw new Error(`"${file.name}" appears empty or contains no readable text.`);
    }
    return {
      name: file.name,
      kind: "document",
      mimeType:
        file.type ||
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      content: truncateToMaxText(extracted),
      sizeBytes: file.size,
    };
  }

  const text = await file.text();
  return {
    name: file.name,
    kind,
    mimeType: file.type || (kind === "code" ? "text/plain" : "text/plain"),
    content: truncateToMaxText(text),
    sizeBytes: file.size,
  };
}
