import { prisma } from "@/lib/db";
import { projectPatchSchema, toProjectPatchData } from "@/lib/project";
import { removeAttachmentContents } from "@/lib/project-attachment-storage";

export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求参数无效。" }, { status: 400 });
  }
  const parsed = projectPatchSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "请求参数无效。" }, { status: 400 });
  }
  try {
    const item = await prisma.project.update({
      where: { id },
      data: toProjectPatchData(parsed.data),
    });
    return Response.json({ item });
  } catch {
    return Response.json({ error: "记录不存在。" }, { status: 404 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    const existing = await prisma.project.findUnique({
      where: { id },
      select: { attachments: { select: { storageKey: true } } },
    });
    if (!existing) return Response.json({ error: "记录不存在。" }, { status: 404 });
    await prisma.$transaction([
      prisma.projectAttachment.deleteMany({ where: { projectId: id } }),
      prisma.project.delete({ where: { id } }),
    ]);
    await removeAttachmentContents(existing.attachments.map((attachment) => attachment.storageKey));
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "记录不存在。" }, { status: 404 });
  }
}
