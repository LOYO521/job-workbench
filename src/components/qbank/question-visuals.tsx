import {
  Boxes,
  Code,
  Cpu,
  Database,
  Layers,
  MessagesSquare,
  Tag,
  Workflow,
  type LucideIcon,
} from "lucide-react";

import type { QuestionCategoryGroupId } from "@/lib/question-categories";

type QuestionGroupVisual = {
  icon: LucideIcon;
  /** 图标底板：浅色底 + 同色描边 */
  tile: string;
  /** 分类小标签配色 */
  chip: string;
};

export const QUESTION_GROUP_VISUALS: Record<QuestionCategoryGroupId | "custom", QuestionGroupVisual> = {
  container: {
    icon: Boxes,
    tile: "border-sky-200 bg-sky-50 text-sky-600 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300",
    chip: "border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300",
  },
  system: {
    icon: Cpu,
    tile: "border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
    chip: "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  },
  data: {
    icon: Database,
    tile: "border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
    chip: "border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
  },
  middleware: {
    icon: Workflow,
    tile: "border-violet-200 bg-violet-50 text-violet-600 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300",
    chip: "border-violet-200/80 bg-violet-50 text-violet-700 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300",
  },
  language: {
    icon: Code,
    tile: "border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300",
    chip: "border-rose-200/80 bg-rose-50 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300",
  },
  architecture: {
    icon: Layers,
    tile: "border-cyan-200 bg-cyan-50 text-cyan-600 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-300",
    chip: "border-cyan-200/80 bg-cyan-50 text-cyan-700 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-300",
  },
  interview: {
    icon: MessagesSquare,
    tile: "border-teal-200 bg-teal-50 text-teal-600 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-300",
    chip: "border-teal-200/80 bg-teal-50 text-teal-700 dark:border-teal-500/30 dark:bg-teal-500/10 dark:text-teal-300",
  },
  custom: {
    icon: Tag,
    tile: "border-primary/30 bg-primary-soft/60 text-primary dark:border-primary/30 dark:bg-primary-soft dark:text-primary",
    chip: "border-primary/25 bg-primary-soft/50 text-primary dark:border-primary/30 dark:bg-primary-soft dark:text-primary",
  },
};

export function questionGroupVisual(group: QuestionCategoryGroupId | "custom") {
  return QUESTION_GROUP_VISUALS[group] ?? QUESTION_GROUP_VISUALS.custom;
}
