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

export interface ParseProgress {
  percent: number;
  stage: string;
}

export type ParseProgressCallback = (progress: ParseProgress) => void;

const PDF_HEX_OR_LITERAL_RE =
  /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*(?:Tj|'|")|<([0-9A-Fa-f\s]+)>\s*(?:Tj|'|")|\[([\s\S]*?)\]\s*TJ/g;

function decodePdfHexString(hexRaw: string): string {
  const clean = hexRaw.replace(/\s+/g, "");
  if (clean.length < 2) return "";
  let out = "";
  for (let i = 0; i + 1 < clean.length; i += 2) {
    const code = Number.parseInt(clean.slice(i, i + 2), 16);
    if (!Number.isNaN(code) && (code >= 32 || code === 9 || code === 10 || code === 13)) {
      out += String.fromCharCode(code);
    }
  }
  return out;
}

function extractTextOperators(contentStream: string): string {
  const out: string[] = [];
  const btRegex = /BT([\s\S]*?)ET/g;
  let btMatch: RegExpExecArray | null;

  while ((btMatch = btRegex.exec(contentStream)) !== null) {
    const block = btMatch[1] ?? "";
    PDF_HEX_OR_LITERAL_RE.lastIndex = 0;
    let tjMatch: RegExpExecArray | null;
    const lineParts: string[] = [];

    while ((tjMatch = PDF_HEX_OR_LITERAL_RE.exec(block)) !== null) {
      if (tjMatch[1] !== undefined) {
        lineParts.push(unescapePdfString(tjMatch[1]));
      } else if (tjMatch[2] !== undefined) {
        lineParts.push(decodePdfHexString(tjMatch[2]));
      } else if (tjMatch[3] !== undefined) {
        const inner = tjMatch[3];
        const partRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9A-Fa-f\s]+)>/g;
        let partMatch: RegExpExecArray | null;
        while ((partMatch = partRegex.exec(inner)) !== null) {
          if (partMatch[1] !== undefined) {
            lineParts.push(unescapePdfString(partMatch[1]));
          } else if (partMatch[2] !== undefined) {
            lineParts.push(decodePdfHexString(partMatch[2]));
          }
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
 * High-performance O(n) PDF text extractor: uses linear indexOf scanning
 * (zero regex backtracking), skips binary image/font streams, yields to the
 * event loop, and decompresses FlateDecode streams with a bounded timeout.
 */
export async function extractPdfTextFromBytes(
  bytes: Uint8Array,
  onProgress?: ParseProgressCallback,
): Promise<string> {
  onProgress?.({ percent: 15, stage: "Indexing PDF streams..." });
  const latin1 = new TextDecoder("latin1").decode(bytes);
  const extractedChunks: string[] = [];

  const streamPositions: Array<{ header: string; bodyStart: number; bodyEnd: number }> = [];
  let cursor = 0;
  const maxStreams = 300;

  while (cursor < latin1.length && streamPositions.length < maxStreams) {
    const streamIdx = latin1.indexOf("stream", cursor);
    if (streamIdx === -1) break;

    // Ensure "stream" is followed by \r\n or \n (not "endstream" or "/FlateDecode...")
    const prevChar = streamIdx > 0 ? latin1[streamIdx - 1] : "\n";
    const afterIdx = streamIdx + 6;
    const nextChar = latin1[afterIdx];
    const nextTwo = latin1.slice(afterIdx, afterIdx + 2);

    if (
      (prevChar === "\n" || prevChar === "\r" || prevChar === ">" || prevChar === " ") &&
      (nextTwo === "\r\n" || nextChar === "\n" || nextChar === "\r")
    ) {
      const bodyStart = nextTwo === "\r\n" ? afterIdx + 2 : afterIdx + 1;
      const endIdx = latin1.indexOf("endstream", bodyStart);
      if (endIdx === -1) break;

      const headerStart = Math.max(0, streamIdx - 360);
      const header = latin1.slice(headerStart, streamIdx);
      streamPositions.push({ header, bodyStart, bodyEnd: endIdx });
      cursor = endIdx + 9;
    } else {
      cursor = afterIdx;
    }
  }

  for (let idx = 0; idx < streamPositions.length; idx += 1) {
    const { header, bodyStart, bodyEnd } = streamPositions[idx];

    // Skip binary image, font, and ICC profile streams immediately
    if (/\/Subtype\s*\/Image|\/FontFile|\/ICCProfile/.test(header)) {
      continue;
    }

    const streamBody = latin1.slice(bodyStart, bodyEnd);
    let decodedText = "";

    if (/\/FlateDecode/.test(header)) {
      const rawBytes = new Uint8Array(streamBody.length);
      for (let i = 0; i < streamBody.length; i += 1) {
        rawBytes[i] = streamBody.charCodeAt(i) & 0xff;
      }
      const inflateWithTimeout = async (fmt: "deflate" | "deflate-raw") =>
        Promise.race([
          inflateBytes(rawBytes, fmt),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Stream inflate timeout")), 500),
          ),
        ]);

      try {
        const inflated = await inflateWithTimeout("deflate");
        decodedText = new TextDecoder("latin1").decode(inflated);
      } catch {
        try {
          const inflatedRaw = await inflateWithTimeout("deflate-raw");
          decodedText = new TextDecoder("latin1").decode(inflatedRaw);
        } catch {
          continue;
        }
      }
    } else {
      decodedText = streamBody;
    }

    const text = extractTextOperators(decodedText);
    if (text) {
      extractedChunks.push(text);
    }

    if (idx % 4 === 0) {
      if (onProgress && streamPositions.length > 0) {
        const pct = 20 + Math.round(((idx + 1) / streamPositions.length) * 68);
        onProgress({ percent: Math.min(88, pct), stage: "Extracting PDF text..." });
      }
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  // Fallback for uncompressed PDFs without standard stream markers
  if (extractedChunks.length === 0) {
    const direct = extractTextOperators(latin1);
    if (direct) extractedChunks.push(direct);
  }

  onProgress?.({ percent: 95, stage: "Finalizing document chunks..." });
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

export function splitTextIntoAttachmentChunks(
  text: string,
  chunkCharLimit = MAX_TEXT_ATTACHMENT_BYTES - 1024,
  maxChunks = 5,
): string[] {
  const cleaned = stripControlChars(text).trim();
  if (!cleaned) return [];
  if (cleaned.length <= chunkCharLimit) return [cleaned];

  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < cleaned.length && chunks.length < maxChunks) {
    let end = Math.min(cleaned.length, cursor + chunkCharLimit);
    if (end < cleaned.length) {
      const lastNewline = cleaned.lastIndexOf("\n", end);
      if (lastNewline > cursor + chunkCharLimit * 0.5) {
        end = lastNewline;
      }
    }
    chunks.push(cleaned.slice(cursor, end).trim());
    cursor = end;
  }

  if (cursor < cleaned.length && chunks.length > 0) {
    chunks[chunks.length - 1] +=
      "\n\n[Additional PDF pages truncated to fit attachment slot budget]";
  }
  return chunks.filter(Boolean);
}

export async function parseUploadedFile(
  file: File,
  onProgress?: ParseProgressCallback,
): Promise<AiAttachmentInput> {
  const results = await parseUploadedFileAsChunks(file, 1, onProgress);
  return results[0];
}

export async function parseUploadedFileAsChunks(
  file: File,
  maxChunks = 5,
  onProgress?: ParseProgressCallback,
): Promise<AiAttachmentInput[]> {
  if (!isSupportedAttachmentName(file.name)) {
    throw new Error(
      `Unsupported file "${file.name}". Upload images (PNG/JPG/WEBP/GIF), documents (PDF/DOCX/TXT/MD/CSV/JSON), or code files.`,
    );
  }

  const kind = classifyAttachmentKind(file.name, file.type);
  const ext = getFileExtension(file.name);

  if (kind === "image") {
    onProgress?.({ percent: 30, stage: "Encoding image..." });
    if (file.size > MAX_IMAGE_RAW_BYTES) {
      throw new Error(
        `Image "${file.name}" exceeds the 2.2 MB upload limit. Please resize or compress it.`,
      );
    }
    const dataUrl = await readFileAsDataUrl(file);
    if (dataUrl.length > MAX_IMAGE_DATA_URL_BYTES) {
      throw new Error(`Encoded image "${file.name}" exceeds 3 MB limit.`);
    }
    onProgress?.({ percent: 100, stage: "Image ready" });
    return [
      {
        name: file.name,
        kind: "image",
        mimeType: file.type || `image/${ext.replace(".", "") || "png"}`,
        content: "",
        dataUrl,
        sizeBytes: file.size,
      },
    ];
  }

  if (ext === ".pdf") {
    onProgress?.({ percent: 10, stage: "Reading PDF bytes..." });
    const buffer = await file.arrayBuffer();
    const extracted = await extractPdfTextFromBytes(
      new Uint8Array(buffer),
      onProgress,
    );
    if (!extracted) {
      throw new Error(
        `No selectable text found in "${file.name}" (it may be a scanned PDF). Paste or upload a screenshot of the page for Vision OCR.`,
      );
    }
    const chunks = splitTextIntoAttachmentChunks(
      extracted,
      MAX_TEXT_ATTACHMENT_BYTES - 1024,
      Math.max(1, maxChunks),
    );
    onProgress?.({ percent: 100, stage: `Ready (${chunks.length} part${chunks.length > 1 ? "s" : ""})` });

    if (chunks.length === 1) {
      return [
        {
          name: file.name,
          kind: "document",
          mimeType: file.type || "application/pdf",
          content: chunks[0],
          sizeBytes: Math.min(file.size, MAX_TEXT_ATTACHMENT_BYTES),
        },
      ];
    }

    const baseName = file.name.slice(0, -4);
    return chunks.map((chunk, i) => ({
      name: `${baseName}-part-${i + 1}-of-${chunks.length}.pdf`,
      kind: "document" as const,
      mimeType: file.type || "application/pdf",
      content: chunk,
      sizeBytes: Math.min(chunk.length, MAX_TEXT_ATTACHMENT_BYTES),
    }));
  }

  if (ext === ".docx") {
    onProgress?.({ percent: 30, stage: "Extracting DOCX XML..." });
    const buffer = await file.arrayBuffer();
    const extracted = await extractDocxTextFromBytes(new Uint8Array(buffer));
    if (!extracted) {
      throw new Error(`"${file.name}" appears empty or contains no readable text.`);
    }
    const text = truncateToMaxText(extracted);
    onProgress?.({ percent: 100, stage: "DOCX ready" });
    return [
      {
        name: file.name,
        kind: "document",
        mimeType:
          file.type ||
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        content: text,
        sizeBytes: Math.min(text.length, MAX_TEXT_ATTACHMENT_BYTES),
      },
    ];
  }

  onProgress?.({ percent: 50, stage: "Reading text..." });
  const text = truncateToMaxText(await file.text());
  onProgress?.({ percent: 100, stage: "Ready" });
  return [
    {
      name: file.name,
      kind,
      mimeType: file.type || "text/plain",
      content: text,
      sizeBytes: Math.min(file.size, MAX_TEXT_ATTACHMENT_BYTES),
    },
  ];
}
