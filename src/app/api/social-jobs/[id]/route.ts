import { prisma } from "@/lib/db";
import { socialJobPatchSchema, toSocialJobPatchData } from "@/lib/social-job";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求参数无效。" }, { status: 400 });
  }
  const parsed = socialJobPatchSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "请求参数无效。" }, { status: 400 });
  }
  try {
    const item = await prisma.socialJob.update({
      where: { id },
      data: toSocialJobPatchData(parsed.data),
    });
    return Response.json({ item });
  } catch {
    return Response.json({ error: "记录不存在。" }, { status: 404 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    await prisma.socialJob.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "记录不存在。" }, { status: 404 });
  }
}
