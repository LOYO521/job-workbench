export type QuestionUploadKind = "text" | "json" | "pdf" | "word";

export type QuestionImportFields = {
  question: string;
  answer: string;
  category: string;
  tags: string;
  source: string;
};

export type UploadedQuestionDrafts = {
  fileName: string;
  items: QuestionImportFields[];
  characterCount: number;
  source?: string;
  message?: string;
};

export const QUESTION_UPLOAD_ACCEPT = [
  ".txt",
  ".md",
  ".json",
  ".pdf",
  ".doc",
  ".docx",
  "text/plain",
  "text/markdown",
  "application/json",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
].join(",");

export function getQuestionUploadKind(fileName: string): QuestionUploadKind | null {
  const extension = fileName.trim().toLowerCase().match(/\.([^.]+)$/)?.[1];
  if (extension === "json") return "json";
  if (extension === "txt" || extension === "md") return "text";
  if (extension === "pdf") return "pdf";
  if (extension === "doc" || extension === "docx") return "word";
  return null;
}

export async function buildUploadedQuestionDrafts(file: File): Promise<UploadedQuestionDrafts> {
  const formData = new FormData();
  formData.set("file", file);
  const response = await fetch("/api/question-bank/import", { method: "POST", body: formData });
  const result = (await response.json().catch(() => null)) as
    | (UploadedQuestionDrafts & { error?: string })
    | null;
  if (!response.ok) throw new Error(result?.error || "题库文件解析失败，请稍后重试。");
  const items = Array.isArray(result?.items)
    ? result.items.filter((item) => item && typeof item.question === "string" && item.question.trim())
    : [];
  if (!items.length) throw new Error("题库文件解析失败，未识别到有效题目。");
  return {
    fileName: result?.fileName || file.name,
    items,
    characterCount: result?.characterCount ?? 0,
    source: result?.source,
    message: result?.message,
  };
}

// Serialize parsed drafts into the bulk-import text format so users can review and edit before importing.
export function formatQuestionBulkText(items: QuestionImportFields[]): string {
  return items
    .map((item) => {
      const lines = [item.question.replace(/\s*\n+\s*/g, " ").trim()];
      const answerLines = item.answer
        .replace(/\r\n?/g, "\n")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      lines.push(...answerLines);
      const category = item.category.trim();
      const tags = item.tags.trim();
      const source = item.source.trim();
      if (category) lines.push(`分类：${category}`);
      if (tags) lines.push(`标签：${tags}`);
      if (source) lines.push(`来源：${source}`);
      return lines.join("\n");
    })
    .filter(Boolean)
    .join("\n\n");
}
