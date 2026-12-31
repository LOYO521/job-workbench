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
