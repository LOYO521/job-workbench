import { Buffer } from "node:buffer";
import { z } from "zod";

import {
  MAX_IMPORTED_QUESTIONS,
  normalizeImportedQuestions,
  parseQuestionTextWithAi,
  QUESTION_IMPORT_TEXT_LIMIT,
} from "@/lib/ai/question-import";
import { getQuestionUploadKind, type QuestionImportFields } from "@/lib/question-upload";
import { getEffectiveAiRuntimeSettings } from "@/lib/repository";
import { extractPdfText, extractWordText, normalizeExtractedText } from "@/lib/resume-file-parsers";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const jsonItemSchema = z.object({
  question: z.string().trim().min(1),
  answer: z.string().nullish(),
  category: z.string().nullish(),
  tags: z.string().nullish(),
  source: z.string().nullish(),
});

const jsonListSchema = z.array(jsonItemSchema).min(1).max(MAX_IMPORTED_QUESTIONS);
const jsonWrappedSchema = z.object({ items: jsonListSchema });

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "请选择要导入的题库文件。" }, { status: 400 });
    }
    if (file.size === 0) {
      return Response.json({ error: "文件内容为空。" }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return Response.json({ error: "文件不能超过 10 MB。" }, { status: 413 });
    }

    const kind = getQuestionUploadKind(file.name);
    if (!kind) {
      return Response.json({ error: "请上传 PDF、DOC、DOCX、TXT、MD 或 JSON 文件。" }, { status: 415 });
    }

    if (kind === "json") {
      const raw = (await file.text()).trim();
      if (!raw) return Response.json({ error: "文件内容为空。" }, { status: 400 });
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return Response.json({ error: "JSON 文件格式不正确。" }, { status: 400 });
      }
      const direct = readDirectJson(parsed);
      if (direct) {
        const items = normalizeImportedQuestions(direct, {
          fileName: file.name,
          defaultCategory: "general",
          defaultSource: file.name,
        });
        if (items.length) return ok(file.name, items, "local-json");
      }
      return organize(file.name, normalizeExtractedText(raw));
    }

    let text = "";
    if (kind === "text") {
      text = normalizeExtractedText(await file.text());
    } else {
      const buffer = Buffer.from(await file.arrayBuffer());
      text = kind === "pdf"
        ? await extractPdfText(buffer, { requireTextOnEveryPage: true })
        : await extractWordText(buffer);
    }

    if (!text.trim()) {
      return Response.json(
        { error: "未能从文件中提取到文本，请上传带文本层的 PDF、Word、TXT 或 MD 文件。" },
        { status: 422 },
      );
    }
    return organize(file.name, text);
  } catch (error) {
    return Response.json(
      { error: formatError(error) || "题库文件解析失败，请稍后重试。" },
      { status: 500 },
    );
  }
}

type RawJsonItem = z.infer<typeof jsonItemSchema>;

function readDirectJson(parsed: unknown): RawJsonItem[] | null {
  if (Array.isArray(parsed)) {
    const list = jsonListSchema.safeParse(parsed);
    return list.success ? list.data : null;
  }
  if (parsed && typeof parsed === "object") {
    const wrapped = jsonWrappedSchema.safeParse(parsed);
    if (wrapped.success) return wrapped.data.items;
    const single = jsonItemSchema.safeParse(parsed);
    if (single.success) return [single.data];
  }
  return null;
}

async function organize(fileName: string, text: string) {
  const truncated = text.length > QUESTION_IMPORT_TEXT_LIMIT;
  const bounded = truncated ? text.slice(0, QUESTION_IMPORT_TEXT_LIMIT) : text;
  const settings = await getEffectiveAiRuntimeSettings();
  const result = await parseQuestionTextWithAi({ fileName, text: bounded, settings });
  if (!result.data.length) {
    return Response.json(
      { error: "未能从文件中识别到题目，请检查文件内容后重试。" },
      { status: 422 },
    );
  }
  const message = truncated
    ? `${result.message} 文件较长，仅使用前 ${QUESTION_IMPORT_TEXT_LIMIT} 个字符。`
    : result.message;
  return ok(fileName, result.data, result.source === "ai" ? "ai" : "local-fallback", message);
}

function ok(fileName: string, items: QuestionImportFields[], source: string, message?: string) {
  return Response.json({
    fileName,
    items,
    count: items.length,
    characterCount: JSON.stringify(items).length,
    source,
    message,
  });
}

function formatError(error: unknown) {
  return error instanceof Error && error.message.trim() ? error.message.trim() : "";
}
