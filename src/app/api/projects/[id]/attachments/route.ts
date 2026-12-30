import { Buffer } from "node:buffer";

import { prisma } from "@/lib/db";
import {
  getProjectAttachmentMimeType,
  isAllowedProjectAttachment,
  PROJECT_ATTACHMENT_ALLOWED_HINT,
  PROJECT_ATTACHMENT_MAX_BYTES,
  PROJECT_ATTACHMENT_MAX_COUNT,
  sanitizeAttachmentFileName,
} from "@/lib/project-attachments";
import {
  buildAttachmentStorageKey,
  removeAttachmentContent,
  saveAttachmentContent,
} from "@/lib/project-attachment-storage";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const project = await prisma.project.findUnique({ where: { id }, select: { id: true } });
  if (!project) return Response.json({ error: "项目不存在。" }, { status: 404 });

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "请求参数无效。" }, { status: 400 });
  }
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "请选择要上传的附件。" }, { status: 400 });
  }
  if (file.size === 0) {
    return Response.json({ error: "文件内容为空。" }, { status: 400 });
  }
  if (file.size > PROJECT_ATTACHMENT_MAX_BYTES) {
    return Response.json({ error: "单个附件不能超过 20 MB。" }, { status: 413 });
  }

  const fileName = sanitizeAttachmentFileName(file.name);
  if (!isAllowedProjectAttachment(fileName)) {
    return Response.json(
      { error: `仅支持上传 ${PROJECT_ATTACHMENT_ALLOWED_HINT}。` },
      { status: 415 },
    );
  }

  const count = await prisma.projectAttachment.count({ where: { projectId: id } });
  if (count >= PROJECT_ATTACHMENT_MAX_COUNT) {
    return Response.json(
      { error: `每个项目最多上传 ${PROJECT_ATTACHMENT_MAX_COUNT} 个附件。` },
      { status: 409 },
    );
  }

  const storageKey = buildAttachmentStorageKey(fileName);
  const mimeType = getProjectAttachmentMimeType(fileName);
  const content = Buffer.from(await file.arrayBuffer());
  try {
    await saveAttachmentContent(storageKey, content);
  } catch {
    return Response.json({ error: "附件保存失败，请检查存储目录权限。" }, { status: 500 });
  }

  try {
    const item = await prisma.$transaction(async (tx) => {
      const created = await tx.projectAttachment.create({
        data: {
          projectId: id,
          fileName,
          mimeType,
          size: content.byteLength,
          storageKey,
        },
        select: {
          id: true,
          projectId: true,
          fileName: true,
          mimeType: true,
          size: true,
          createdAt: true,
        },
      });
      await tx.project.update({ where: { id }, data: { updatedAt: new Date() } });
      return created;
    });
    return Response.json({ item }, { status: 201 });
  } catch {
    await removeAttachmentContent(storageKey).catch(() => undefined);
    return Response.json({ error: "附件保存失败，请稍后重试。" }, { status: 500 });
  }
}
