import { z } from "zod";

import { generateProjectDocument } from "@/lib/ai/project-document";
import { prisma } from "@/lib/db";
import { getEffectiveAiRuntimeSettings } from "@/lib/repository";

export const runtime = "nodejs";

const saveDocumentSchema = z.object({
  document: z.string().trim().min(1).max(200_000),
});

async function loadProject(id: string) {
  return prisma.project.findUnique({ where: { id } });
}

async function loadExistingQuestions() {
  const items = await prisma.questionBankItem.findMany({ select: { question: true } });
  return items.map((item) => item.question);
}

/** 提炼项目档案：AI 归纳优先，未配置模型时自动回退本地规则，并保存到项目记录。 */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const project = await loadProject(id);
  if (!project) return Response.json({ error: "项目不存在。" }, { status: 404 });

  try {
    const settings = await getEffectiveAiRuntimeSettings();
    const existingQuestions = await loadExistingQuestions();
    const result = await generateProjectDocument({
      project,
      existingQuestions,
      settings,
    });
    const updated = await prisma.project.update({
      where: { id },
      data: { document: result.data.document, documentUpdatedAt: new Date() },
      select: { document: true, documentUpdatedAt: true },
    });
    return Response.json({
      document: updated.document,
      documentUpdatedAt: updated.documentUpdatedAt?.toISOString() ?? null,
      questions: result.data.questions,
      insights: result.data.insights,
      source: result.source,
      message: result.message,
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error && error.message.trim() ? error.message.trim() : "项目档案提炼失败，请稍后重试。" },
      { status: 500 },
    );
  }
}

/** 保存用户手动修改后的项目档案。 */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求参数无效。" }, { status: 400 });
  }
  const parsed = saveDocumentSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "文档内容不能为空。" }, { status: 400 });
  }
  try {
    const updated = await prisma.project.update({
      where: { id },
      data: { document: parsed.data.document, documentUpdatedAt: new Date() },
      select: { document: true, documentUpdatedAt: true },
    });
    return Response.json({
      document: updated.document,
      documentUpdatedAt: updated.documentUpdatedAt?.toISOString() ?? null,
    });
  } catch {
    return Response.json({ error: "项目不存在。" }, { status: 404 });
  }
}
