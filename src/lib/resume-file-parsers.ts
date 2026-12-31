import { Buffer } from "node:buffer";
import { inflateRawSync } from "node:zlib";

async function openPdf(buffer: Buffer) {
  const { CanvasFactory } = await import("pdf-parse/worker");
  const { PDFParse } = await import("pdf-parse");
  return new PDFParse({ data: buffer, CanvasFactory });
}

export async function extractPdfText(buffer: Buffer, { requireTextOnEveryPage = false } = {}) {
  const parser = await openPdf(buffer);
  try {
    const { pages, text } = await parser.getText({ pageJoiner: "" });
    if (requireTextOnEveryPage && pages.some((page) => !page.text.trim())) return "";
    return normalizeExtractedText(text);
  } finally {
    await parser.destroy();
  }
}

export async function renderScannedPdfPages(buffer: Buffer) {
  const parser = await openPdf(buffer);
  try {
    // ponytail: Bound in-memory rendering to eight pages; longer scans need a separate batch import.
    const { total, pages } = await parser.getInfo({ parsePageInfo: true, first: 8 });
    if (total > 8) throw new Error("扫描 PDF 导入最多支持 8 页，请拆分文件后重试。");
    const aspect = Math.max(1, ...pages.map(({ width, height }) => height / width));
    const desiredWidth = Math.floor(1600 / aspect);
    if (desiredWidth < 1) throw new Error("扫描 PDF 的页面尺寸不受支持。");
    const rendered = await parser.getScreenshot({ desiredWidth, imageDataUrl: false });
    const images = rendered.pages.map((page) => page.data);
    if (images.reduce((size, image) => size + image.byteLength, 0) > 32 * 1024 * 1024) {
      throw new Error("扫描 PDF 转为图片后过大，请压缩或拆分文件后重试。");
    }
    return images;
  } finally {
    await parser.destroy();
  }
}

export async function extractWordText(buffer: Buffer) {
  try {
    const WordExtractor = (await import("word-extractor")).default;
    const document = await new WordExtractor().extract(buffer);
    const chunks = [
      document.getBody(),
      document.getHeaders({ includeFooters: false }),
      document.getFooters(),
      document.getFootnotes(),
      document.getEndnotes(),
      document.getTextboxes({ includeHeadersAndFooters: true, includeBody: true }),
    ];
    const text = normalizeExtractedText(
      [...new Set(chunks.map((chunk) => chunk.trim()).filter(Boolean))].join("\n\n"),
    );
    if (text) return text;
  } catch (error) {
    const fallback = extractDocxXmlText(buffer);
    if (fallback) return fallback;
    throw error;
  }
  return extractDocxXmlText(buffer);
}

// Plain text uploads are often saved as UTF-16 (Windows Notepad) or GB18030; UTF-8 is only the default guess.
export function decodeTextBuffer(buffer: Buffer) {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.subarray(2).toString("utf16le");
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    const body = buffer.subarray(2);
    const even = body.subarray(0, body.length - (body.length % 2));
    return Buffer.from(even).swap16().toString("utf16le");
  }
  const utf8 = buffer.toString("utf8").replace(/^\uFEFF/, "");
  if (!utf8.includes("\uFFFD")) return utf8;
  try {
    return new TextDecoder("gb18030", { fatal: true }).decode(buffer);
  } catch {
    return utf8;
  }
}

export function hasExtractableText(text: string) {
  return (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 4;
}

export function normalizeExtractedText(text: string) {
  return text
    .replace(/^\uFEFF/, "")
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// word-extractor throws on some valid DOCX packages; read word/document.xml directly from the ZIP as a fallback.
function extractDocxXmlText(buffer: Buffer) {
  const xml = readZipEntry(buffer, "word/document.xml")?.toString("utf8") ?? "";
  if (!xml) return "";
  const text = xml
    .replace(/<w:tab[^>]*\/>/g, "\t")
    .replace(/<w:br[^>]*\/>/g, "\n")
    .replace(/<\/w:(?:p|tr)>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
  return hasExtractableText(text) ? normalizeExtractedText(text) : "";
}

function readZipEntry(buffer: Buffer, targetName: string) {
  let eocd = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65_557); i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;

  const total = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  for (let index = 0; index < total; index += 1) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) return null;
    const method = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);
    const name = buffer.subarray(offset + 46, offset + 46 + nameLength).toString("utf8");
    if (name === targetName) {
      if (localHeaderOffset + 30 > buffer.length) return null;
      const localNameLength = buffer.readUInt16LE(localHeaderOffset + 26);
      const localExtraLength = buffer.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLength + localExtraLength;
      const data = buffer.subarray(dataStart, dataStart + compressedSize);
      try {
        if (method === 0) return data;
        if (method === 8) return inflateRawSync(data);
      } catch {
        return null;
      }
      return null;
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return null;
}
