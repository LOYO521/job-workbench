import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await prisma.project.findMany({
    orderBy: [{ updatedAt: "desc" }],
  });
  return Response.json({ items });
}
