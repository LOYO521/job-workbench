import { Buffer } from "node:buffer";

import {
  parseProjectTextWithAi,
  normalizeImportedProject,
  PROJECT_IMPORT_TEXT_LIMIT,
} from "@/lib/ai/project-import";
import { projectSchema, toProjectData } from "@/lib/project";
import { getProjectUploadKind, type ProjectImportFields } from "@/lib/project-upload";
import { getEffectiveAiRuntimeSettings } from "@/lib/repository";
import { extractPdfText, extractWordText, normalizeExtractedText } from "@/lib/resume-file-parsers";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "请选择要导入的项目文件。" }, { status: 400 });
    }
    if (file.size === 0) {
      return Response.json({ error: "文件内容为空。" }, { status: 400 });
    }
    if (file.size > MAX_FILE_SIZE) {
      return Response.json({ error: "文件不能超过 10 MB。" }, { status: 413 });
    }

    const kind = getProjectUploadKind(file.name);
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
      const direct = projectSchema.safeParse(parsed);
      if (direct.success) {
        return ok(file.name, normalizeImportedProject(toProjectData(direct.data), file.name), "local-json");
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
      { error: formatError(error) || "项目文件解析失败，请稍后重试。" },
      { status: 500 },
    );
  }
}

async function organize(fileName: string, text: string) {
  const truncated = text.length > PROJECT_IMPORT_TEXT_LIMIT;
  const bounded = truncated ? text.slice(0, PROJECT_IMPORT_TEXT_LIMIT) : text;
  const settings = await getEffectiveAiRuntimeSettings();
  const result = await parseProjectTextWithAi({ fileName, text: bounded, settings });
  const message = truncated
    ? `${result.message} 文件较长，仅使用前 ${PROJECT_IMPORT_TEXT_LIMIT} 个字符。`
    : result.message;
  return ok(fileName, result.data, result.source === "ai" ? "ai" : "local-fallback", message);
}

function ok(fileName: string, project: ProjectImportFields, source: string, message?: string) {
  return Response.json({
    fileName,
    project,
    characterCount: JSON.stringify(project).length,
    source,
    message,
  });
}

function formatError(error: unknown) {
  return error instanceof Error && error.message.trim() ? error.message.trim() : "";
}
