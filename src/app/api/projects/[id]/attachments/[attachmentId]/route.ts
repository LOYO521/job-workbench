import { prisma } from "@/lib/db";
import { getProjectAttachmentPreviewKind } from "@/lib/project-attachments";
import { readAttachmentContent, removeAttachmentContent } from "@/lib/project-attachment-storage";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; attachmentId: string }> },
) {
  const { id, attachmentId } = await context.params;
  const attachment = await prisma.projectAttachment.findFirst({
    where: { id: attachmentId, projectId: id },
    select: { fileName: true, mimeType: true, storageKey: true },
  });
  if (!attachment) return Response.json({ error: "附件不存在。" }, { status: 404 });

  let content: Buffer;
  try {
    content = await readAttachmentContent(attachment.storageKey);
  } catch {
    return Response.json({ error: "附件文件不存在或已被清理。" }, { status: 404 });
  }

  const inline =
    new URL(request.url).searchParams.get("inline") === "1" &&
    getProjectAttachmentPreviewKind(attachment.fileName) !== null;
  const asciiFallback =
    attachment.fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_").trim() || "attachment";
  const disposition = `${inline ? "inline" : "attachment"}; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(attachment.fileName)}`;

  return new Response(new Uint8Array(content), {
    status: 200,
    headers: {
      "Content-Type": attachment.mimeType,
      "Content-Length": String(content.byteLength),
      "Content-Disposition": disposition,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; attachmentId: string }> },
) {
  const { id, attachmentId } = await context.params;
  const attachment = await prisma.projectAttachment.findFirst({
    where: { id: attachmentId, projectId: id },
    select: { id: true, storageKey: true },
  });
  if (!attachment) return Response.json({ error: "附件不存在。" }, { status: 404 });

  try {
    await prisma.$transaction(async (tx) => {
      await tx.projectAttachment.delete({ where: { id: attachment.id } });
      await tx.project.update({ where: { id }, data: { updatedAt: new Date() } });
    });
  } catch {
    return Response.json({ error: "删除附件失败。" }, { status: 404 });
  }
  await removeAttachmentContent(attachment.storageKey).catch(() => undefined);
  return Response.json({ ok: true });
}
