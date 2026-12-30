import { prisma } from "@/lib/db";
import { projectPatchSchema, toProjectPatchData } from "@/lib/project";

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
    await prisma.project.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "记录不存在。" }, { status: 404 });
  }
}
