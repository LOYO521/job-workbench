import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await prisma.questionBankItem.findMany({
    orderBy: [{ createdAt: "desc" }],
  });
  return Response.json({ items });
}
