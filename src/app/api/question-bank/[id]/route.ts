import { z } from "zod";

import { prisma } from "@/lib/db";
import { normalizeQuestionCategory } from "@/lib/question-categories";

const patchSchema = z.object({
  question: z.string().trim().min(1).optional(),
  answer: z.string().optional(),
  category: z.string().optional(),
  tags: z.string().optional(),
  source: z.string().optional(),
  starred: z.boolean().optional(),
  projectId: z.string().trim().nullable().optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求参数无效。" }, { status: 400 });
  }
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "请求参数无效。" }, { status: 400 });
  }
  const { category, projectId, ...rest } = parsed.data;
  const nextProjectId = projectId === undefined ? undefined : projectId?.trim() || null;
  if (nextProjectId) {
    const project = await prisma.project.findUnique({ where: { id: nextProjectId }, select: { id: true } });
    if (!project) return Response.json({ error: "关联的项目不存在。" }, { status: 400 });
  }
  try {
    const item = await prisma.questionBankItem.update({
      where: { id },
      data: {
        ...rest,
        ...(category !== undefined ? { category: normalizeQuestionCategory(category, "general") } : {}),
        ...(nextProjectId !== undefined ? { projectId: nextProjectId } : {}),
      },
    });
    return Response.json({ item });
  } catch {
    return Response.json({ error: "题目不存在。" }, { status: 404 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  try {
    await prisma.questionBankItem.delete({ where: { id } });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "题目不存在。" }, { status: 404 });
  }
}
