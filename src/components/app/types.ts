import type { RedactedAiSettings } from "@/lib/ai/settings";
import type { InterviewSessionRecord } from "@/lib/interview-service";
import type { InterviewPreparationRecord } from "@/lib/interview-preparation";
import type { ApplicationStatus, InterviewRound, JobAnalysis, ResumeContent } from "@/lib/types";

export type JobView = {
  id: string;
  isSample?: boolean;
  company: string;
  title: string;
  city: string;
  source: string;
  jd: string;
  link: string;
  deadline: string | null;
  analysis: JobAnalysis | null;
  createdAt: string;
  updatedAt: string;
};

export type ApplicationView = {
  id: string;
  jobId: string;
  status: ApplicationStatus;
  interviewRound: InterviewRound;
  resumeVersionId: string | null;
  appliedAt: string | null;
  stageDate: string | null;
  nextFollowUpAt: string | null;
  notes: string;
  updatedAt: string;
};

export type ResumeVersionView = {
  id: string;
  resumeId: string;
  jobId: string | null;
  name: string;
  summary: string;
  content: ResumeContent;
  createdAt: string;
  updatedAt: string;
};

export type QuestionBankItemView = {
  id: string;
  question: string;
  answer: string;
  category: string;
  tags: string;
  source: string;
  starred: boolean;
  projectId?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SocialJobView = {
  id: string;
  company: string;
  nature: string;
  client: string;
  title: string;
  jd: string;
  status: string;
  appliedAt: string | null;
  interviewAt: string | null;
  salary: string;
  contact: string;
  contactInfo: string;
  channel: string;
  notes: string;
  matchScore: number | null;
  createdAt: string;
  updatedAt: string;
};

export type ProjectAttachmentView = {
  id: string;
  projectId: string;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: string;
};

export type ProjectView = {
  id: string;
  name: string;
  company: string;
  summary: string;
  role: string;
  period: string;
  techStack: string;
  description: string;
  highlights: string;
  metrics: string;
  keywords: string;
  link: string;
  sourceDoc: string;
  document?: string;
  documentUpdatedAt?: string | null;
  attachments: ProjectAttachmentView[];
  createdAt: string;
  updatedAt: string;
};

export type InitialData = {
  questionBankItems: QuestionBankItemView[];
  socialJobs: SocialJobView[];
  projects: ProjectView[];
  versions: ResumeVersionView[];
  jobs: JobView[];
  applications: ApplicationView[];
  interviews: InterviewSessionRecord[];
  interviewPreparations: InterviewPreparationRecord[];
  settings: {
    ai: RedactedAiSettings;
    updatedAt: string;
  } | null;
};
