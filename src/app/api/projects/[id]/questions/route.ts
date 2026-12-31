import { generateProjectQuestions } from "@/lib/ai/project-questions";
import { prisma } from "@/lib/db";
import { getEffectiveAiRuntimeSettings } from "@/lib/repository";

export const runtime = "nodejs";

/** 基于项目资料生成项目面试题草稿（不直接入库，由用户勾选后写入题库）。 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project) return Response.json({ error: "项目不存在。" }, { status: 404 });

  let limit: number | undefined;
  try {
    const body = (await request.json()) as { limit?: unknown } | null;
    if (body && typeof body.limit === "number" && Number.isFinite(body.limit)) {
      limit = body.limit;
    }
  } catch {
    // Body is optional for this endpoint.
  }

  try {
    const settings = await getEffectiveAiRuntimeSettings();
    const existing = await prisma.questionBankItem.findMany({ select: { question: true } });
    const result = await generateProjectQuestions({
      project,
      existingQuestions: existing.map((item) => item.question),
      limit,
      settings,
    });
    return Response.json({
      questions: result.data,
      source: result.source,
      message: result.message,
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error && error.message.trim() ? error.message.trim() : "项目题目生成失败，请稍后重试。" },
      { status: 500 },
    );
  }
}
