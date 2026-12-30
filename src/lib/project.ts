import { z } from "zod";

export const projectSchema = z.object({
  name: z.string().trim().min(1),
  company: z.string().optional(),
  summary: z.string().optional(),
  role: z.string().optional(),
  period: z.string().optional(),
  techStack: z.string().optional(),
  description: z.string().optional(),
  highlights: z.string().optional(),
  metrics: z.string().optional(),
  keywords: z.string().optional(),
  link: z.string().optional(),
  sourceDoc: z.string().optional(),
});

export const projectPatchSchema = projectSchema.partial();

export type ProjectInput = z.infer<typeof projectSchema>;

export function toProjectData(input: ProjectInput) {
  return {
    name: input.name,
    company: input.company ?? "",
    summary: input.summary ?? "",
    role: input.role ?? "负责",
    period: input.period ?? "",
    techStack: input.techStack ?? "",
    description: input.description ?? "",
    highlights: input.highlights ?? "",
    metrics: input.metrics ?? "",
    keywords: input.keywords ?? "",
    link: input.link ?? "",
    sourceDoc: input.sourceDoc ?? "",
  };
}

export function toProjectPatchData(input: Partial<ProjectInput>) {
  const data: Record<string, unknown> = {};
  for (const key of [
    "name", "company", "summary", "role", "period", "techStack", "description",
    "highlights", "metrics", "keywords", "link", "sourceDoc",
  ] as const) {
    if (input[key] !== undefined) data[key] = input[key];
  }
  return data;
}
