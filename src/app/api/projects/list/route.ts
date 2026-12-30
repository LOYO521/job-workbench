import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await prisma.project.findMany({
    orderBy: [{ updatedAt: "desc" }],
    include: {
      attachments: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          projectId: true,
          fileName: true,
          mimeType: true,
          size: true,
          createdAt: true,
        },
      },
    },
  });
  return Response.json({ items });
}
