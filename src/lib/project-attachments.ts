export const PROJECT_ATTACHMENT_MAX_BYTES = 20 * 1024 * 1024;
export const PROJECT_ATTACHMENT_MAX_COUNT = 20;

export type ProjectAttachmentPreviewKind = "image" | "pdf" | "text";

const MIME_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain; charset=utf-8",
  md: "text/markdown; charset=utf-8",
  json: "application/json; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  zip: "application/zip",
};

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp"]);
const TEXT_EXTENSIONS = new Set(["txt", "md", "json", "csv"]);
const ARCHIVE_EXTENSIONS = new Set(["zip"]);

const ALLOWED_EXTENSIONS = Object.keys(MIME_TYPES);

export const PROJECT_ATTACHMENT_ACCEPT = ALLOWED_EXTENSIONS.map((extension) => `.${extension}`).join(",");

export const PROJECT_ATTACHMENT_ALLOWED_HINT =
  "PDF、Word、Excel、PPT、TXT、MD、JSON、CSV、图片（PNG/JPG/WEBP/GIF）与 ZIP 压缩包";

export function getAttachmentExtension(fileName: string): string {
  return fileName.trim().toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
}

export function isAllowedProjectAttachment(fileName: string): boolean {
  return ALLOWED_EXTENSIONS.includes(getAttachmentExtension(fileName));
}

export function getProjectAttachmentMimeType(fileName: string): string {
  return MIME_TYPES[getAttachmentExtension(fileName)] ?? "application/octet-stream";
}

export function getProjectAttachmentPreviewKind(fileName: string): ProjectAttachmentPreviewKind | null {
  const extension = getAttachmentExtension(fileName);
  if (IMAGE_EXTENSIONS.has(extension)) return "image";
  if (extension === "pdf") return "pdf";
  if (TEXT_EXTENSIONS.has(extension)) return "text";
  return null;
}

export function isArchiveAttachment(fileName: string): boolean {
  return ARCHIVE_EXTENSIONS.has(getAttachmentExtension(fileName));
}

/** 只保留文件名本身：去掉路径、控制字符并截断过长名称。 */
export function sanitizeAttachmentFileName(raw: string): string {
  const base = raw
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    ?.replace(/[\u0000-\u001f\u007f]/g, "")
    .trim();
  const name = base || "未命名文件";
  if (name.length <= 200) return name;
  const extension = getAttachmentExtension(name);
  const suffix = extension ? `.${extension}` : "";
  return `${name.slice(0, 200 - suffix.length)}${suffix}`;
}

export function formatAttachmentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function projectAttachmentUrl(
  projectId: string,
  attachmentId: string,
  options: { inline?: boolean } = {},
): string {
  const base = `/api/projects/${encodeURIComponent(projectId)}/attachments/${encodeURIComponent(attachmentId)}`;
  return options.inline ? `${base}?inline=1` : base;
}
