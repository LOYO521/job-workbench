import { Buffer } from "node:buffer";
import { z } from "zod";

import {
  MAX_IMPORTED_QUESTIONS,
  normalizeImportedQuestions,
  parseQuestionImagesWithAi,
  parseQuestionTextWithAi,
  QUESTION_IMPORT_TEXT_LIMIT,
} from "@/lib/ai/question-import";
import type { EffectiveAiSettings } from "@/lib/ai/settings";
import { recognizeImages } from "@/lib/ocr";
import { getQuestionUploadKind, type QuestionImportFields } from "@/lib/question-upload";
import { getEffectiveAiRuntimeSettings } from "@/lib/repository";
import {
  decodeTextBuffer,
  extractPdfText,
  extractWordText,
  hasExtractableText,
  normalizeExtractedText,
  renderScannedPdfPages,
} from "@/lib/resume-file-parsers";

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

    const settings = await getEffectiveAiRuntimeSettings();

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
      return organize(file.name, normalizeExtractedText(raw), settings);
    }

    if (kind === "text") {
      const text = normalizeExtractedText(decodeTextBuffer(Buffer.from(await file.arrayBuffer())));
      if (!hasExtractableText(text)) {
        return Response.json({ error: "文件内容为空或不包含可识别的文字。" }, { status: 422 });
      }
      return organize(file.name, text, settings);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    let text = "";
    try {
      text = kind === "pdf" ? await extractPdfText(buffer) : await extractWordText(buffer);
    } catch {
      return Response.json(
        { error: `无法读取该 ${kind === "pdf" ? "PDF" : "Word"} 文件，文件可能已损坏或格式不受支持，请另存后重试。` },
        { status: 422 },
      );
    }
    if (!hasExtractableText(text)) {
      // Scanned PDFs carry no text layer; fall back to vision OCR before giving up.
      if (kind === "pdf") return organizeScannedPdf(file, buffer, settings);
      return Response.json(
        { error: "未能从 Word 文件中提取到文本，请检查文档是否只包含图片，或另存为 DOCX / PDF 后重试。" },
        { status: 422 },
      );
    }
    return organize(file.name, text, settings);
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

async function organize(fileName: string, text: string, settings: EffectiveAiSettings, note?: string) {
  const truncated = text.length > QUESTION_IMPORT_TEXT_LIMIT;
  const bounded = truncated ? text.slice(0, QUESTION_IMPORT_TEXT_LIMIT) : text;
  const result = await parseQuestionTextWithAi({ fileName, text: bounded, settings });
  if (!result.data.length) {
    return Response.json(
      { error: `${note ?? ""}未能从文件中识别到题目，请检查文件内容后重试。` },
      { status: 422 },
    );
  }
  const detail = truncated
    ? `${result.message} 文件较长，仅使用前 ${QUESTION_IMPORT_TEXT_LIMIT} 个字符。`
    : result.message;
  return ok(
    fileName,
    result.data,
    result.source === "ai" ? "ai" : "local-fallback",
    note ? `${note}${detail}` : detail,
  );
}

async function organizeScannedPdf(file: File, buffer: Buffer, settings: EffectiveAiSettings) {
  let images: Uint8Array[];
  try {
    images = await renderScannedPdfPages(buffer);
  } catch (error) {
    return Response.json(
      { error: formatError(error) || "无法读取该扫描 PDF 的页面图像，请另存后重试。" },
      { status: 422 },
    );
  }

  const model = settings.model.split("/").at(-1) ?? settings.model;
  const visionBlocked = settings.enabled
    ? /^(?:deepseek-v4-pro|gpt-oss[-:](?:20b|120b))$/i.test(model)
      ? `当前模型（${settings.model}）不支持图片输入。`
      : ""
    : "";
  let failure = "";
  if (settings.enabled && !visionBlocked) {
    try {
      const items = await parseQuestionImagesWithAi({ fileName: file.name, images, settings });
      return ok(file.name, items, "ai-vision", "已通过图片识别整理扫描版 PDF，请核对识别结果后导入。");
    } catch (error) {
      failure = formatError(error);
    }
  }

  // 本地 OCR 不依赖任何模型配置，扫描版 PDF 在未配置 AI 时也能导入。
  try {
    const ocrText = normalizeExtractedText(await recognizeImages(images));
    if (hasExtractableText(ocrText)) {
      return organize(file.name, ocrText, settings, "已通过本地 OCR 识别扫描版 PDF 文字。");
    }
    failure ||= "本地 OCR 未识别到文字";
  } catch (error) {
    failure ||= `本地 OCR 失败：${formatError(error) || "未知错误"}`;
  }

  const hint = visionBlocked || !settings.enabled ? "在设置中连接支持图片的模型也可提高扫描件识别效果。" : "";
  return Response.json(
    { error: `${failure || "未能识别扫描版 PDF"}。请确认 PDF 清晰完整后重试，或上传带文本层的 PDF、Word、TXT、MD。${hint}` },
    { status: 422 },
  );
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
