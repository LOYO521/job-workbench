import type { ResumeContent } from "@/lib/types";
import type { ProjectItem } from "@/types/resume";
import { generateId } from "@/lib/utils";

import {
  extractProjectInsights,
  extractResumeBulletsFromDocument,
  type ProjectDocumentInput,
} from "./project-document";

export type ProjectLinkInput = ProjectDocumentInput & { document?: string | null };

export type ResumeProjectEntry = ResumeContent["projects"][number];

export type LinkAction = "replaced" | "added";

const TECH_SPLIT_PATTERN = /[,，、;；\n]/;
const PERIOD_SPLIT_PATTERN = /\s*(?:-|–|—|~|～|至|到)\s*/;

function uniqueStrings(items: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const value = item.trim();
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
}

function nameKey(value: string) {
  return value.trim().toLowerCase();
}

/** 简历条目的要点：优先使用已生成文档中的「简历项目表述」，否则回退本地规则提炼。 */
export function resolveProjectResumeBullets(project: ProjectLinkInput): string[] {
  const fromDocument = extractResumeBulletsFromDocument(project.document ?? "");
  if (fromDocument.length) return fromDocument;
  return extractProjectInsights(project).resumeBullets;
}

/** 简历项目条目 / 编辑器描述里的角色文案：公司 · 角色。 */
export function resolveProjectRole(project: ProjectLinkInput): string {
  const parts = [project.company?.trim(), project.role?.trim()].filter(Boolean);
  return parts.length ? parts.join(" · ") : "负责";
}

/** 把「2025.03-2025.12」「2024.03 - 至今」拆成起始时间与结束时间。 */
export function parseProjectPeriod(period: string | null | undefined): { startDate: string; endDate: string } {
  const raw = (period ?? "").trim();
  if (!raw) return { startDate: "", endDate: "" };
  const ongoing = /^(.+?)\s*[-–—~～至到]?\s*至今$/.exec(raw);
  if (ongoing) {
    const start = ongoing[1].replace(/[\s\-–—~～至到]+$/, "").trim();
    if (start) return { startDate: start, endDate: "至今" };
  }
  const parts = raw
    .split(PERIOD_SPLIT_PATTERN)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length >= 2) return { startDate: parts[0], endDate: parts[parts.length - 1] };
  return { startDate: raw, endDate: "" };
}

/** 项目信息库 → 简历内容（ResumeContent.projects）条目。 */
export function projectToResumeProject(project: ProjectLinkInput): ResumeProjectEntry {
  return {
    name: project.name?.trim() || "未命名项目",
    role: resolveProjectRole(project),
    highlights: resolveProjectResumeBullets(project),
  };
}

/** 项目信息库 → 简历编辑器（ProjectsContent.items）条目。 */
export function projectToResumeEditorItem(
  project: ProjectLinkInput,
  options: { id?: string } = {},
): ProjectItem {
  const explicitTech = (project.techStack ?? "")
    .split(TECH_SPLIT_PATTERN)
    .map((item) => item.trim())
    .filter(Boolean);
  const technologies = explicitTech.length
    ? explicitTech
    : extractProjectInsights(project).techStack;
  const { startDate, endDate } = parseProjectPeriod(project.period);
  const link = (project.link ?? "").trim();
  return {
    id: options.id ?? generateId("project"),
    name: project.name?.trim() || "未命名项目",
    url: /^https?:\/\//i.test(link) ? link : undefined,
    startDate: startDate || undefined,
    endDate: endDate || undefined,
    description: resolveProjectRole(project),
    technologies: uniqueStrings(technologies),
    highlights: resolveProjectResumeBullets(project),
  };
}

function mergeByName<T extends { name: string }>(
  items: T[],
  entry: T,
  mergeExisting: (existing: T, entry: T) => T,
): { items: T[]; action: LinkAction } {
  const key = nameKey(entry.name);
  const index = items.findIndex((item) => nameKey(item.name) === key);
  if (index < 0) return { items: [...items, entry], action: "added" };
  return {
    items: items.map((item, i) => (i === index ? mergeExisting(item, entry) : item)),
    action: "replaced",
  };
}

/** 把项目条目写入简历内容：同名项目覆盖（保留原 logo），否则追加。 */
export function mergeResumeProject(
  content: ResumeContent,
  entry: ResumeProjectEntry,
  options: { mode?: "upsert" | "append" } = {},
): { content: ResumeContent; action: LinkAction } {
  const projects = content.projects ?? [];
  if (options.mode === "append") {
    return { content: { ...content, projects: [...projects, entry] }, action: "added" };
  }
  const { items, action } = mergeByName(projects, entry, (existing, next) => ({
    ...existing,
    ...next,
    logo: next.logo ?? existing.logo,
    highlights: next.highlights.length ? next.highlights : existing.highlights,
  }));
  return { content: { ...content, projects: items }, action };
}

/** 把项目条目写入简历编辑器的项目列表：同名覆盖（保留 logo），否则追加。 */
export function mergeEditorProjectItem(
  items: ProjectItem[],
  entry: ProjectItem,
): { items: ProjectItem[]; action: LinkAction } {
  return mergeByName(items, entry, (existing, next) => ({
    ...existing,
    ...next,
    id: existing.id || next.id,
    logo: next.logo ?? existing.logo,
    highlights: next.highlights.length ? next.highlights : existing.highlights,
  }));
}
