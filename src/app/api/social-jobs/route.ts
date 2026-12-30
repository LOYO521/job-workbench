import { prisma } from "@/lib/db";
import { socialJobSchema, toSocialJobData } from "@/lib/social-job";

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
  const parsed = socialJobSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "请求参数无效。" }, { status: 400 });
  }
  const item = await prisma.socialJob.create({ data: toSocialJobData(parsed.data) });
  return Response.json({ item }, { status: 201 });
}
