export type DocumentBlock =
  | { kind: "heading"; level: 1 | 2 | 3; text: string }
  | { kind: "bullet"; text: string }
  | { kind: "quote"; text: string }
  | { kind: "paragraph"; text: string };

const HEADING_PATTERN = /^(#{1,6})\s+(.+?)\s*#*$/;
const BULLET_PATTERN = /^\s*[-*•·]\s+(.+)$/;
const QUOTE_PATTERN = /^\s*>\s?(.*)$/;
const TABLE_SEPARATOR_PATTERN = /^\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?$/;

function stripInlineMarkdown(text: string) {
  return text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

/** 将项目档案 Markdown 拆成导出 Word 用的段落（标题 / 要点 / 引用 / 正文）。 */
export function parseDocumentBlocks(markdown: string): DocumentBlock[] {
  const blocks: DocumentBlock[] = [];
  let inCode = false;

  for (const rawLine of (markdown ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    const line = rawLine.trim();
    if (line.startsWith("```")) {
      inCode = !inCode;
      continue;
    }
    if (!line) continue;
    if (inCode) {
      blocks.push({ kind: "paragraph", text: rawLine });
      continue;
    }
    if (TABLE_SEPARATOR_PATTERN.test(line)) continue;
    const heading = HEADING_PATTERN.exec(line);
    if (heading) {
      const text = stripInlineMarkdown(heading[2]);
      if (text) {
        const depth = heading[1].length;
        blocks.push({ kind: "heading", level: depth === 1 ? 1 : depth === 2 ? 2 : 3, text });
      }
      continue;
    }
    const quote = QUOTE_PATTERN.exec(line);
    if (quote) {
      const text = stripInlineMarkdown(quote[1]);
      if (text) blocks.push({ kind: "quote", text });
      continue;
    }
    if (line.startsWith("|") && line.includes("|", 1)) {
      const cells = line
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((cell) => stripInlineMarkdown(cell))
        .filter(Boolean);
      if (cells.length) blocks.push({ kind: "paragraph", text: cells.join(" | ") });
      continue;
    }
    const bullet = BULLET_PATTERN.exec(line);
    if (bullet) {
      const text = stripInlineMarkdown(bullet[1]);
      if (text) blocks.push({ kind: "bullet", text });
      continue;
    }
    blocks.push({ kind: "paragraph", text: stripInlineMarkdown(line) });
  }
  return blocks.filter((block) => block.text.length > 0);
}

export function sanitizeDocumentFileName(name: string, extension: string) {
  const base = (name ?? "").replace(/[\\/:*?"<>|]+/g, "_").replace(/\s+/g, " ").trim() || "项目";
  return `${base}-项目档案.${extension}`;
}

export function downloadTextFile(fileName: string, content: string, mimeType = "text/markdown;charset=utf-8") {
  const blob = new Blob([content], { type: mimeType });
  triggerDownload(blob, fileName);
}

/** 供浏览器复制按钮使用：优先 Clipboard API，不可用时退回 execCommand。 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to the legacy path below.
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/** 浏览器端把项目档案导出为 Word（按需加载 docx，避免拖慢首屏）。 */
export async function downloadProjectDocumentDocx(projectName: string, markdown: string) {
  const { Document, Packer, Paragraph, HeadingLevel, TextRun } = await import("docx");
  const blocks = parseDocumentBlocks(markdown);
  const headingMap = {
    1: HeadingLevel.HEADING_1,
    2: HeadingLevel.HEADING_2,
    3: HeadingLevel.HEADING_3,
  } as const;
  const children = blocks.map((block) => {
    if (block.kind === "heading") {
      return new Paragraph({ text: block.text, heading: headingMap[block.level] });
    }
    if (block.kind === "bullet") {
      return new Paragraph({ text: block.text, bullet: { level: 0 } });
    }
    if (block.kind === "quote") {
      return new Paragraph({
        children: [new TextRun({ text: block.text, italics: true, color: "666666" })],
        spacing: { after: 120 },
      });
    }
    return new Paragraph({ text: block.text, spacing: { after: 120 } });
  });
  const doc = new Document({ sections: [{ children }] });
  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, sanitizeDocumentFileName(projectName, "docx"));
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
