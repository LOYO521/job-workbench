import { describe, expect, it } from "vitest";

import {
  formatAttachmentSize,
  getAttachmentExtension,
  getProjectAttachmentMimeType,
  getProjectAttachmentPreviewKind,
  isAllowedProjectAttachment,
  isArchiveAttachment,
  PROJECT_ATTACHMENT_ACCEPT,
  PROJECT_ATTACHMENT_MAX_BYTES,
  projectAttachmentUrl,
  sanitizeAttachmentFileName,
} from "./project-attachments";

describe("project attachment rules", () => {
  it("allows documents, images and zip archives only", () => {
    for (const name of ["方案.pdf", "架构.docx", "数据.xlsx", "演示.pptx", "笔记.md", "notes.txt", "list.json", "export.csv", "截图.png", "cover.JPG", "demo.zip"]) {
      expect(isAllowedProjectAttachment(name)).toBe(true);
    }
    expect(isAllowedProjectAttachment("run.exe")).toBe(false);
    expect(isAllowedProjectAttachment("script.sh")).toBe(false);
    expect(isAllowedProjectAttachment("no-extension")).toBe(false);
    expect(PROJECT_ATTACHMENT_ACCEPT).toContain(".pdf");
    expect(PROJECT_ATTACHMENT_ACCEPT).toContain(".png");
  });

  it("derives safe mime types from the extension instead of trusting the browser", () => {
    expect(getProjectAttachmentMimeType("方案.pdf")).toBe("application/pdf");
    expect(getProjectAttachmentMimeType("截图.PNG")).toBe("image/png");
    expect(getProjectAttachmentMimeType("notes.md")).toBe("text/markdown; charset=utf-8");
    expect(getProjectAttachmentMimeType("unknown.bin")).toBe("application/octet-stream");
  });

  it("classifies previewable attachments", () => {
    expect(getProjectAttachmentPreviewKind("a.png")).toBe("image");
    expect(getProjectAttachmentPreviewKind("a.pdf")).toBe("pdf");
    expect(getProjectAttachmentPreviewKind("a.md")).toBe("text");
    expect(getProjectAttachmentPreviewKind("a.docx")).toBe(null);
    expect(getProjectAttachmentPreviewKind("a.zip")).toBe(null);
    expect(isArchiveAttachment("a.zip")).toBe(true);
    expect(isArchiveAttachment("a.pdf")).toBe(false);
  });

  it("sanitizes uploaded file names and keeps extensions when truncating", () => {
    expect(getAttachmentExtension("Report.PDF")).toBe("pdf");
    expect(sanitizeAttachmentFileName("C:\\tmp\\方案.pdf")).toBe("方案.pdf");
    expect(sanitizeAttachmentFileName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeAttachmentFileName("   ")).toBe("未命名文件");
    const long = `${"长".repeat(260)}.pdf`;
    const sanitized = sanitizeAttachmentFileName(long);
    expect(sanitized.length).toBeLessThanOrEqual(200);
    expect(sanitized.endsWith(".pdf")).toBe(true);
  });

  it("formats sizes and builds attachment endpoints", () => {
    expect(PROJECT_ATTACHMENT_MAX_BYTES).toBe(20 * 1024 * 1024);
    expect(formatAttachmentSize(0)).toBe("0 B");
    expect(formatAttachmentSize(1536)).toBe("1.5 KB");
    expect(formatAttachmentSize(3 * 1024 * 1024)).toBe("3.0 MB");
    expect(projectAttachmentUrl("p1", "a1")).toBe("/api/projects/p1/attachments/a1");
    expect(projectAttachmentUrl("p1", "a1", { inline: true })).toBe("/api/projects/p1/attachments/a1?inline=1");
  });
});
