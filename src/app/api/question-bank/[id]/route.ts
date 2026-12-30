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
  try {
    const { category, ...rest } = parsed.data;
    const data = {
      ...rest,
      ...(category !== undefined ? { category: normalizeQuestionCategory(category, "general") } : {}),
    };
    const item = await prisma.questionBankItem.update({ where: { id }, data });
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
