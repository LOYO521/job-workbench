export type AnswerBlock =
  | { type: "heading"; level: number; text: string }
  | { type: "paragraph"; text: string }
  | { type: "bullets"; items: string[] }
  | { type: "steps"; items: string[] }
  | { type: "flow"; items: string[] }
  | { type: "quote"; text: string }
  | { type: "table"; header: string[]; rows: string[][] }
  | { type: "code"; text: string };

const ARROW_PATTERN = /\s*(?:→|->|=>|⇒|➡)\s*/;
const LIST_PREFIX_PATTERN = /^(?:[-*•·]\s+|\d+(?:[、)）]|\.(?!\d))\s*)/;
const HEADING_PATTERN = /^(#{1,6})\s+(.+?)\s*#*$/;
const ORDERED_PATTERN = /^\s*\d+(?:[、)）]|\.(?!\d))\s*(.+)$/;
const BULLET_PATTERN = /^\s*[-*•·]\s+(.+)$/;
const QUOTE_PATTERN = /^\s*>\s?/;
const HORIZONTAL_RULE_PATTERN = /^(?:-{3,}|\*{3,}|_{3,})$/;
const TABLE_SEPARATOR_PATTERN = /^\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?$/;
const MAX_FLOW_STEPS = 8;
const MAX_FLOW_STEP_LENGTH = 18;

/** 把一行里的 "A → B → C" 拆成流程节点；过长或步骤太少时返回 null，按普通文本处理。 */
function parseFlowLine(line: string) {
  if (!ARROW_PATTERN.test(line)) return null;
  const candidate = line.replace(LIST_PREFIX_PATTERN, "").trim();
  const parts = candidate.split(ARROW_PATTERN).map((part) => part.trim()).filter(Boolean);
  if (parts.length < 2 || parts.length > MAX_FLOW_STEPS) return null;
  if (parts.some((part) => part.length > MAX_FLOW_STEP_LENGTH)) return null;
  return parts;
}

function isTableRow(line: string) {
  const trimmed = line.trim();
  return trimmed.length > 2 && trimmed.startsWith("|") && trimmed.includes("|", 1);
}

function splitTableRow(line: string) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

/**
 * 把纯文本 / Markdown 答案拆成可图示化的块：
 * 标题、段落、项目符号要点、编号步骤、带箭头的流程图、引用、表格、``` 代码块。
 * `---` 等分隔线会被忽略。
 */
export function parseAnswerBlocks(answer: string): AnswerBlock[] {
  const blocks: AnswerBlock[] = [];
  const lines = answer.replace(/\r\n?/g, "\n").split("\n");
  let paragraphs: string[] = [];
  let bullets: string[] = [];
  let steps: string[] = [];
  let code: string[] | null = null;

  const flushParagraph = () => {
    if (!paragraphs.length) return;
    blocks.push({ type: "paragraph", text: paragraphs.join("\n") });
    paragraphs = [];
  };
  const flushBullets = () => {
    if (!bullets.length) return;
    blocks.push({ type: "bullets", items: bullets });
    bullets = [];
  };
  const flushSteps = () => {
    if (!steps.length) return;
    blocks.push({ type: "steps", items: steps });
    steps = [];
  };
  const flushText = () => {
    flushParagraph();
    flushBullets();
    flushSteps();
  };

  for (let index = 0; index < lines.length; index += 1) {
    const rawLine = lines[index];
    const line = rawLine.trim();
    if (code) {
      if (line.startsWith("```")) {
        blocks.push({ type: "code", text: code.join("\n") });
        code = null;
      } else {
        code.push(rawLine);
      }
      continue;
    }
    if (line.startsWith("```")) {
      flushText();
      code = [];
      continue;
    }
    if (!line) {
      flushText();
      continue;
    }
    if (HORIZONTAL_RULE_PATTERN.test(line)) {
      flushText();
      continue;
    }
    const heading = HEADING_PATTERN.exec(line);
    if (heading) {
      flushText();
      blocks.push({ type: "heading", level: heading[1].length, text: heading[2].trim() });
      continue;
    }
    if (QUOTE_PATTERN.test(rawLine)) {
      flushText();
      const quoteLines: string[] = [];
      let cursor = index;
      while (cursor < lines.length && QUOTE_PATTERN.test(lines[cursor])) {
        quoteLines.push(lines[cursor].replace(QUOTE_PATTERN, ""));
        cursor += 1;
      }
      const quote = quoteLines.join("\n").trim();
      if (quote) blocks.push({ type: "quote", text: quote });
      index = cursor - 1;
      continue;
    }
    if (isTableRow(line)) {
      const separator = lines[index + 1]?.trim() ?? "";
      if (isTableRow(separator) && TABLE_SEPARATOR_PATTERN.test(separator)) {
        flushText();
        const header = splitTableRow(line);
        const rows: string[][] = [];
        let cursor = index + 2;
        while (cursor < lines.length && isTableRow(lines[cursor])) {
          rows.push(splitTableRow(lines[cursor]));
          cursor += 1;
        }
        blocks.push({ type: "table", header, rows });
        index = cursor - 1;
        continue;
      }
    }
    const flow = parseFlowLine(line);
    if (flow) {
      flushText();
      blocks.push({ type: "flow", items: flow });
      continue;
    }
    const step = ORDERED_PATTERN.exec(line);
    if (step) {
      flushParagraph();
      flushBullets();
      steps.push(step[1].trim());
      continue;
    }
    const bullet = BULLET_PATTERN.exec(line);
    if (bullet) {
      flushParagraph();
      flushSteps();
      bullets.push(bullet[1].trim());
      continue;
    }
    flushBullets();
    flushSteps();
    paragraphs.push(line);
  }
  if (code) blocks.push({ type: "code", text: code.join("\n") });
  flushText();
  return blocks;
}
