import { readFile } from "fs/promises";
import path from "path";

export interface OgFontConfig {
  name: string;
  data: ArrayBuffer;
  style: "normal";
  weight: 400 | 600 | 700;
}

let cachedFonts: Promise<OgFontConfig[]> | null = null;

async function readFontBuffer(filename: string): Promise<ArrayBuffer> {
  const filePath = path.join(process.cwd(), "app", "fonts", filename);
  const buf = await readFile(filePath);
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

/**
 * Loads local Space Grotesk & JetBrains Mono WOFF buffers for Satori ImageResponse.
 * Returns an empty array on read failure so OG generation degrades gracefully.
 */
export function loadOgFonts(): Promise<OgFontConfig[]> {
  if (cachedFonts) return cachedFonts;

  cachedFonts = Promise.all([
    readFontBuffer("space-grotesk-400.woff"),
    readFontBuffer("space-grotesk-700.woff"),
    readFontBuffer("jetbrains-mono-600.woff"),
  ])
    .then(([sansRegular, sansBold, monoSemiBold]): OgFontConfig[] => [
      {
        name: "Space Grotesk",
        data: sansRegular,
        style: "normal",
        weight: 400,
      },
      {
        name: "Space Grotesk",
        data: sansBold,
        style: "normal",
        weight: 700,
      },
      {
        name: "JetBrains Mono",
        data: monoSemiBold,
        style: "normal",
        weight: 600,
      },
    ])
    .catch(() => []);

  return cachedFonts;
}
