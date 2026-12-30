import { z } from "zod";

export const socialJobSchema = z.object({
  company: z.string().trim().min(1),
  nature: z.string().optional(),
  client: z.string().optional(),
  title: z.string().trim().min(1),
  jd: z.string().optional(),
  status: z.string().optional(),
  appliedAt: z.string().nullable().optional(),
  interviewAt: z.string().nullable().optional(),
  salary: z.string().optional(),
  contact: z.string().optional(),
  contactInfo: z.string().optional(),
  channel: z.string().optional(),
  notes: z.string().optional(),
  matchScore: z.number().int().min(0).max(100).nullable().optional(),
});

export const socialJobPatchSchema = socialJobSchema.partial();

export type SocialJobInput = z.infer<typeof socialJobSchema>;

function toDate(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toSocialJobData(input: SocialJobInput) {
  return {
    company: input.company,
    nature: input.nature ?? "自研",
    client: input.client ?? "",
    title: input.title,
    jd: input.jd ?? "",
    status: input.status ?? "待投递",
    appliedAt: toDate(input.appliedAt),
    interviewAt: toDate(input.interviewAt),
    salary: input.salary ?? "",
    contact: input.contact ?? "",
    contactInfo: input.contactInfo ?? "",
    channel: input.channel ?? "",
    notes: input.notes ?? "",
    matchScore: input.matchScore ?? null,
  };
}

export function toSocialJobPatchData(input: Partial<SocialJobInput>) {
  const data: Record<string, unknown> = {};
  if (input.company !== undefined) data.company = input.company;
  if (input.nature !== undefined) data.nature = input.nature;
  if (input.client !== undefined) data.client = input.client;
  if (input.title !== undefined) data.title = input.title;
  if (input.jd !== undefined) data.jd = input.jd;
  if (input.status !== undefined) data.status = input.status;
  if (input.appliedAt !== undefined) data.appliedAt = toDate(input.appliedAt);
  if (input.interviewAt !== undefined) data.interviewAt = toDate(input.interviewAt);
  if (input.salary !== undefined) data.salary = input.salary;
  if (input.contact !== undefined) data.contact = input.contact;
  if (input.contactInfo !== undefined) data.contactInfo = input.contactInfo;
  if (input.channel !== undefined) data.channel = input.channel;
  if (input.notes !== undefined) data.notes = input.notes;
  if (input.matchScore !== undefined) data.matchScore = input.matchScore;
  return data;
}

export const SOCIAL_JOB_STATUSES = ["待投递", "已投递", "简历筛选", "一面", "二面", "终面", "Offer", "已放弃"] as const;
export const SOCIAL_JOB_NATURES = ["自研", "外包", "甲方", "外企"] as const;
