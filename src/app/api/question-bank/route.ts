import { z } from "zod";

import { parseJsonRequest } from "@/lib/api-request";
import { prisma } from "@/lib/db";
import { normalizeQuestionCategory } from "@/lib/question-categories";

const itemSchema = z.object({
  question: z.string().trim().min(1),
  answer: z.string().optional(),
  category: z.string().optional(),
  tags: z.string().optional(),
  source: z.string().optional(),
  starred: z.boolean().optional(),
});

const createSchema = itemSchema;
const batchSchema = z.object({ items: z.array(itemSchema).min(1).max(2000) });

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
  const item = await prisma.questionBankItem.create({
    data: {
      question: single.data.question,
      answer: single.data.answer ?? "",
      category: normalizeQuestionCategory(single.data.category, "general"),
      tags: single.data.tags ?? "",
      source: single.data.source ?? "manual",
      starred: single.data.starred ?? false,
    },
  });
  return Response.json({ item }, { status: 201 });
}
