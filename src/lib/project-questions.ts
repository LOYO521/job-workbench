import type { ProjectDocumentInput, ProjectOutlineSection } from "./project-document";

export type ProjectQuestionDraft = {
  question: string;
  answer: string;
  category: string;
  tags: string;
  source: string;
};

export type ProjectQuestionInsights = {
  overview: string;
  techStack: string[];
  outline: ProjectOutlineSection[];
  duties: string[];
  highlights: string[];
  metrics: string[];
};

export const PROJECT_QUESTION_LIMIT = 8;
export const PROJECT_QUESTION_CATEGORY = "project";

const QUESTION_KEY_STRIP_PATTERN = /[\s，,。.？?！!：:；;、"'“”‘’（）()【】\[\]《》<>—\-_/\\]/g;
const SENTENCE_SPLIT_PATTERN = /[。！？!?；;]+/;

export function normalizeProjectQuestionKey(text: string) {
  return text.toLowerCase().replace(QUESTION_KEY_STRIP_PATTERN, "");
}

function truncate(text: string, max: number) {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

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

function bulletLines(items: string[]) {
  return items.map((item) => `- ${item}`);
}

function composeAnswer(sections: Array<{ title: string; lines: string[] }>) {
  const parts: string[] = [];
  for (const section of sections) {
    if (!section.lines.length) continue;
    parts.push(`**${section.title}**`);
    parts.push(...section.lines);
    parts.push("");
  }
  return parts.join("\n").trim();
}

function projectDisplayName(project: ProjectDocumentInput) {
  return project.name?.trim() || "未命名项目";
}

export function projectQuestionSource(project: ProjectDocumentInput) {
  return `项目：${projectDisplayName(project)}`;
}

function buildProjectQuestionTags(project: ProjectDocumentInput, techStack: string[]) {
  const tags = ["项目", projectDisplayName(project), ...techStack.slice(0, 2)]
    .map((tag) => truncate(tag.replace(/[,，、]/g, " "), 20))
    .filter(Boolean);
  return uniqueStrings(tags).join(", ");
}

/** 项目题目的分类、标签与来源标记（本地生成与 AI 生成共用）。 */
export function buildProjectQuestionMeta(project: ProjectDocumentInput, techStack: string[]) {
  return {
    category: PROJECT_QUESTION_CATEGORY,
    tags: buildProjectQuestionTags(project, techStack),
    source: projectQuestionSource(project),
  };
}

function findTechEvidence(description: string | undefined, keyword: string) {
  const sentences = (description ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/\*\*|__|~~|`/g, "")
    .split("\n")
    .flatMap((line) => line.split(SENTENCE_SPLIT_PATTERN))
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter((sentence) => sentence.length >= 8 && !/^第\s*\d+\s*页/.test(sentence));
  const lower = keyword.toLowerCase();
  return uniqueStrings(sentences.filter((sentence) => sentence.toLowerCase().includes(lower)))
    .slice(0, 2)
    .map((sentence) => truncate(sentence, 100));
}

type RawQuestion = {
  question: string;
  answer: string;
};

function buildIntroQuestion(project: ProjectDocumentInput, insights: ProjectQuestionInsights): RawQuestion {
  const techStack = insights.techStack ?? [];
  const duties = insights.duties ?? [];
  const highlights = insights.highlights ?? [];
  const metrics = insights.metrics ?? [];
  const answer = composeAnswer([
    { title: "项目背景", lines: insights.overview ? [insights.overview] : [] },
    {
      title: "我的角色",
      lines: project.role?.trim()
        ? [
            `- ${[project.company?.trim(), project.role.trim(), project.period?.trim()]
              .filter(Boolean)
              .join(" · ")}`,
          ]
        : [],
    },
    { title: "技术栈 / 关键词", lines: techStack.length ? [techStack.join("、")] : [] },
    { title: "核心工作", lines: bulletLines(duties.slice(0, 3)) },
    { title: "亮点与难点", lines: bulletLines(highlights.slice(0, 2)) },
    { title: "量化成果", lines: bulletLines(metrics.slice(0, 2)) },
    {
      title: "回答提示",
      lines: [
        "按「背景 → 目标 → 我的职责 → 关键做法 → 结果」的顺序组织，控制在 1 分钟左右。",
      ],
    },
  ]);
  return {
    question: `请用 1 分钟介绍一下「${projectDisplayName(project)}」这个项目。`,
    answer: answer || "资料中暂未提供足够的项目细节，建议先补充项目简介、职责与亮点。",
  };
}

function buildDutyQuestion(project: ProjectDocumentInput, insights: ProjectQuestionInsights): RawQuestion | null {
  const duties = insights.duties ?? [];
  if (!duties.length) return null;
  return {
    question: `在「${projectDisplayName(project)}」中，你具体负责哪些工作？`,
    answer: composeAnswer([
      { title: "资料中提炼的职责", lines: bulletLines(duties) },
      {
        title: "回答提示",
        lines: [
          "尽量用「做了什么 + 怎么做 + 产出」表述，区分个人贡献与团队成果，避免把团队成绩说成个人成绩。",
        ],
      },
    ]),
  };
}

function buildTechQuestion(
  project: ProjectDocumentInput,
  tech: string,
): RawQuestion {
  const evidence = findTechEvidence(project.description, tech);
  return {
    question: `「${projectDisplayName(project)}」中 ${tech} 是如何使用的？`,
    answer: composeAnswer([
      {
        title: "资料依据",
        lines: evidence.length ? bulletLines(evidence) : ["资料中未直接描述该技术的具体用法。"],
      },
      {
        title: "回答要点",
        lines: [
          `- 选型理由：为什么在这个项目中选用 ${tech}，对比过哪些替代方案。`,
          "- 落地方式：关键配置、核心步骤或代码组织方式。",
          "- 踩坑与解决：实际遇到的问题、定位过程和最终处理方式。",
        ],
      },
    ]),
  };
}

function buildHighlightQuestion(project: ProjectDocumentInput, insights: ProjectQuestionInsights): RawQuestion {
  const highlights = insights.highlights ?? [];
  return {
    question: `「${projectDisplayName(project)}」中最有挑战的部分是什么？你是怎么解决的？`,
    answer: highlights.length
      ? composeAnswer([
          { title: "资料中的亮点 / 难点", lines: bulletLines(highlights) },
          {
            title: "回答提示",
            lines: ["用 STAR 结构展开：情境 → 任务 → 行动 → 结果，突出你个人的判断和关键动作。"],
          },
        ])
      : "资料中未提炼到明确的亮点或难点。建议结合真实经历，从技术难点、排期压力、稳定性/安全风险等角度补充 1-2 个具体场景后再作答。",
  };
}

function buildMetricQuestion(project: ProjectDocumentInput, insights: ProjectQuestionInsights): RawQuestion | null {
  const metrics = insights.metrics ?? [];
  if (!metrics.length) return null;
  return {
    question: `「${projectDisplayName(project)}」带来了哪些可量化的成果？`,
    answer: composeAnswer([
      { title: "资料中的量化数据", lines: bulletLines(metrics) },
      {
        title: "回答提示",
        lines: ["说明每个数字的统计口径与周期，数字必须真实可核对，不要临时夸大。"],
      },
    ]),
  };
}

function buildOutlineQuestions(project: ProjectDocumentInput, insights: ProjectQuestionInsights): RawQuestion[] {
  const outline = (insights.outline ?? []).filter((section) => section.title && section.points.length);
  return outline.slice(0, 2).map((section) => ({
    question: `在「${projectDisplayName(project)}」中，「${section.title}」涉及哪些关键内容？`,
    answer: composeAnswer([
      { title: "资料要点", lines: bulletLines(section.points) },
      {
        title: "回答提示",
        lines: ["用自己的话复述要点，并补充一个你在其中实际操作过的细节，证明不是只读过文档。"],
      },
    ]),
  }));
}

function buildReviewQuestion(project: ProjectDocumentInput, insights: ProjectQuestionInsights): RawQuestion {
  const techStack = insights.techStack ?? [];
  const highlights = insights.highlights ?? [];
  const angles: string[] = [];
  if (techStack.length) {
    angles.push(`- 技术方案：${techStack.slice(0, 4).join("、")} 的选型与用法是否有更优解。`);
  }
  if (highlights.length) {
    angles.push(`- 难点处理：「${truncate(highlights[0], 60)}」是否可以更早发现或更系统地规避。`);
  }
  angles.push("- 流程与协作：执行步骤、检查清单、验收方式是否可以自动化或模板化。");
  angles.push("- 结果度量：补充可量化的指标，便于评估改进前后的差异。");
  return {
    question: `如果重新推进「${projectDisplayName(project)}」，你会做哪些改进？`,
    answer: composeAnswer([
      { title: "可以展开的角度", lines: angles },
      {
        title: "回答提示",
        lines: ["结合真实经历讲 1-2 个具体改进点与预期收益，不要编造已经完成的改进。"],
      },
    ]),
  };
}

/**
 * 基于项目资料与提炼出的要点，用本地规则生成项目面试题草稿。
 * 答案只引用资料中已有的事实，并附带回答提示，不编造数字或经历。
 */
export function buildLocalProjectQuestions(
  project: ProjectDocumentInput,
  insights: ProjectQuestionInsights,
  options: { existingQuestions?: string[]; limit?: number } = {},
): ProjectQuestionDraft[] {
  const limit = Math.min(20, Math.max(1, Math.floor(options.limit ?? PROJECT_QUESTION_LIMIT)));
  const existingKeys = new Set((options.existingQuestions ?? []).map(normalizeProjectQuestionKey));
  const techStack = (insights.techStack ?? []).map((tech) => tech.trim()).filter(Boolean);
  const candidates: Array<RawQuestion | null> = [
    buildIntroQuestion(project, insights),
    buildDutyQuestion(project, insights),
    ...techStack.slice(0, 2).map((tech) => buildTechQuestion(project, tech)),
    buildHighlightQuestion(project, insights),
    buildMetricQuestion(project, insights),
    ...buildOutlineQuestions(project, insights),
    buildReviewQuestion(project, insights),
  ];

  const meta = buildProjectQuestionMeta(project, techStack);
  const seen = new Set<string>();
  const result: ProjectQuestionDraft[] = [];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const key = normalizeProjectQuestionKey(candidate.question);
    if (!key || seen.has(key) || existingKeys.has(key)) continue;
    seen.add(key);
    result.push({
      question: candidate.question,
      answer: candidate.answer,
      ...meta,
    });
    if (result.length >= limit) break;
  }
  return result;
}
