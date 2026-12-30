export type ProjectUploadKind = "text" | "json" | "pdf" | "word";

export type ProjectImportFields = {
  name: string;
  company: string;
  summary: string;
  role: string;
  period: string;
  techStack: string;
  description: string;
  highlights: string;
  metrics: string;
  keywords: string;
  link: string;
  sourceDoc: string;
};

export type UploadedProjectDraft = {
  fileName: string;
  project: ProjectImportFields;
  characterCount: number;
  source?: string;
  message?: string;
};

export const PROJECT_UPLOAD_ACCEPT = [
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

export function getProjectUploadKind(fileName: string): ProjectUploadKind | null {
  const extension = fileName.trim().toLowerCase().match(/\.([^.]+)$/)?.[1];
  if (extension === "json") return "json";
  if (extension === "txt" || extension === "md") return "text";
  if (extension === "pdf") return "pdf";
  if (extension === "doc" || extension === "docx") return "word";
  return null;
}

export async function buildUploadedProjectDraft(file: File): Promise<UploadedProjectDraft> {
  const formData = new FormData();
  formData.set("file", file);
  const response = await fetch("/api/projects/import", { method: "POST", body: formData });
  const result = (await response.json().catch(() => null)) as (UploadedProjectDraft & { error?: string }) | null;
  if (!response.ok) throw new Error(result?.error || "项目文件解析失败，请稍后重试。");
  if (!result?.project?.name) throw new Error("项目文件解析失败，未返回有效项目信息。");
  return {
    fileName: result.fileName,
    project: result.project,
    characterCount: result.characterCount,
    source: result.source,
    message: result.message,
  };
}
