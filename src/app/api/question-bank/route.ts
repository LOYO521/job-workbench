import { z } from "zod";

import { prisma } from "@/lib/db";
import { normalizeQuestionCategory } from "@/lib/question-categories";

const itemSchema = z.object({
  question: z.string().trim().min(1),
  answer: z.string().optional(),
  category: z.string().optional(),
  tags: z.string().optional(),
  source: z.string().optional(),
  starred: z.boolean().optional(),
  projectId: z.string().trim().nullable().optional(),
});

const createSchema = itemSchema;
const batchSchema = z.object({ items: z.array(itemSchema).min(1).max(2000) });

type ItemInput = z.infer<typeof itemSchema>;

function cleanProjectId(value: string | null | undefined) {
  const id = value?.trim();
  return id ? id : null;
}

async function findMissingProjectId(items: ItemInput[]) {
  const ids = [...new Set(items.map((item) => cleanProjectId(item.projectId)).filter((id): id is string => Boolean(id)))];
  if (!ids.length) return null;
  const projects = await prisma.project.findMany({ where: { id: { in: ids } }, select: { id: true } });
  const existing = new Set(projects.map((project) => project.id));
  return ids.find((id) => !existing.has(id)) ?? null;
}

export function GET() {
  return new Response(null, { status: 204 });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求参数无效。" }, { status: 400 });
  }

  // Accept either a batch {items:[...]} or a single item.
  const batch = batchSchema.safeParse(body);
  if (batch.success) {
    const missing = await findMissingProjectId(batch.data.items);
    if (missing) {
      return Response.json({ error: "关联的项目不存在。" }, { status: 400 });
    }
    const created = await prisma.$transaction(
      batch.data.items.map((item) =>
        prisma.questionBankItem.create({
          data: {
            question: item.question,
            answer: item.answer ?? "",
            category: normalizeQuestionCategory(item.category, "general"),
            tags: item.tags ?? "",
            source: item.source ?? "manual",
            starred: item.starred ?? false,
            projectId: cleanProjectId(item.projectId),
          },
        }),
      ),
    );
    return Response.json({ count: created.length, items: created }, { status: 201 });
  }

  const single = createSchema.safeParse(body);
  if (!single.success) {
    return Response.json({ error: "请求参数无效。" }, { status: 400 });
  }
  const missing = await findMissingProjectId([single.data]);
  if (missing) {
    return Response.json({ error: "关联的项目不存在。" }, { status: 400 });
  }
  const item = await prisma.questionBankItem.create({
    data: {
      question: single.data.question,
      answer: single.data.answer ?? "",
      category: normalizeQuestionCategory(single.data.category, "general"),
      tags: single.data.tags ?? "",
      source: single.data.source ?? "manual",
      starred: single.data.starred ?? false,
      projectId: cleanProjectId(single.data.projectId),
    },
  });
  return Response.json({ item }, { status: 201 });
}
