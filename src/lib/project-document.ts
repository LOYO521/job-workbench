import { buildLocalProjectQuestions, type ProjectQuestionDraft } from "./project-questions";

export type ProjectDocumentInput = {
  name: string;
  company?: string;
  summary?: string;
  role?: string;
  period?: string;
  techStack?: string;
  description?: string;
  highlights?: string;
  metrics?: string;
  keywords?: string;
  link?: string;
  sourceDoc?: string;
};

export type ProjectOutlineSection = {
  title: string;
  points: string[];
};

export type ProjectQuestionAnswer = {
  question: string;
  answer: string;
};

export type ProjectInsights = {
  overview: string;
  techStack: string[];
  outline: ProjectOutlineSection[];
  duties: string[];
  highlights: string[];
  metrics: string[];
  resumeBullets: string[];
  interviewPitch: string;
  questions: ProjectQuestionAnswer[];
};

export type ProjectDocumentResult = {
  insights: ProjectInsights;
  document: string;
  questions: ProjectQuestionDraft[];
};

export const PROJECT_DOCUMENT_SOURCE_LIMIT = 16_000;
export const PROJECT_DOCUMENT_RESUME_HEADING = "简历项目表述";

const MAX_OUTLINE_SECTIONS = 8;
const MAX_LIST_ITEMS = 4;

const PAGE_MARKER_PATTERNS = [
  /^第\s*\d+\s*页(?:\s*[/／]?\s*共\s*\d+\s*页)?$/,
  /^page\s*\d+(?:\s*(?:of|\/)\s*\d+)?$/i,
  /^[-—–]?\s*\d{1,3}\s*[-—–]?$/,
];
const SOURCE_METADATA_PATTERN = /来源|重建|水印|文字层|分页标记/;
const IMAGE_LINE_PATTERN = /^!\[[^\]]*\]\([^)]*\)$/;
const MARKDOWN_HEADING_PATTERN = /^#{1,6}\s+(.+?)\s*#*$/;
const HEADING_NUMBER_PREFIX_PATTERN = /^(?:\d+(?:\.\d+){1,2}\s*|\d+[.、)]\s*|[一二三四五六七八九十]+[、.]\s*)/;
const NUMBERED_HEADING_PATTERN = /^(\d+(?:\.\d+){0,2})\s*[.、]\s*(\S.{0,29})$/;
const CHINESE_HEADING_PATTERN = /^([一二三四五六七八九十]+)[、.]\s*(\S.{0,29})$/;
const SENTENCE_SPLIT_PATTERN = /[。！？!?；;]+/;
const DUTY_PATTERN =
  /负责|主导|参与|实施|部署|安装|配置|初始化|备份|恢复|监控|巡检|排查|优化|升级|迁移|联调|测试|验收|交付|编写|编制|制定|梳理|维护|培训|上线|保障|设计|实现/;
const SELF_REFERENCE_PATTERN = /^(?:本手册|本文档|本文|本章|本节|该手册|该文档)/;
const HIGHLIGHT_PATTERN =
  /亮点|难点|挑战|优化|提升|降低|减少|避免|确保|保障|支持|解决|防止|安全|高可用|性能|容灾|备份|恢复|关键|核心/;
const HIGHLIGHT_SECTION_TITLE_PATTERN = /注意|安全|难点|亮点|优化|故障|排查|要求/;
const METRIC_UNIT_PATTERN =
  /\d+(?:\.\d+)?\s*(?:%|％|倍|万|亿|ms|毫秒|秒|分钟|小时|天|台|套|个|节点|并发|qps|tps|gb|tb|mb)/i;
const NOISE_SENTENCE_PATTERNS = [
  /文档版本|更新日期|适用范围：|技术支撑单位/,
  /├──|└──/,
  /(?:\|[^|]{0,40}){2,}/,
  /\/var\/|\/opt\/|\/etc\/|postgresql\.conf|\.ya?ml\b/i,
  /tar\s+-[a-z]*x[a-z]*f?|\.tar\.gz|\.tgz\b|\bkubectl\s+[a-z]|\bsystemctl\s/i,
];
const ENUMERATED_ITEM_PATTERN = /^[（(]?\d+[)）]、?/;

const TECH_DICTIONARY: Array<{ name: string; pattern: RegExp }> = [
  { name: "Kubernetes", pattern: /\b(?:kubernetes|k8s|kubectl)\b/i },
  { name: "Docker", pattern: /\b(?:docker|dockerfile|docker-compose|docker compose)\b/i },
  { name: "Containerd", pattern: /\bcontainerd\b/i },
  { name: "Helm", pattern: /\bhelm\b/i },
  { name: "Linux", pattern: /\b(?:linux|centos|ubuntu|redhat|rhel|kylin|debian)\b|麒麟|统信|\buos\b/i },
  { name: "Shell", pattern: /\b(?:shell|bash)\b/i },
  { name: "Nginx", pattern: /\bnginx\b/i },
  { name: "Apache", pattern: /\bapache\b/i },
  { name: "Tomcat", pattern: /\btomcat\b/i },
  { name: "Keepalived", pattern: /\bkeepalived\b/i },
  { name: "HAProxy", pattern: /\bhaproxy\b/i },
  { name: "LVS", pattern: /\blvs\b/i },
  { name: "Ansible", pattern: /\bansible\b/i },
  { name: "Jenkins", pattern: /\bjenkins\b/i },
  { name: "GitLab CI", pattern: /\bgitlab[- ]?ci\b/i },
  { name: "Prometheus", pattern: /\bprometheus\b/i },
  { name: "Grafana", pattern: /\bgrafana\b/i },
  { name: "Zabbix", pattern: /\bzabbix\b/i },
  { name: "Elasticsearch", pattern: /\belasticsearch\b/i },
  { name: "Logstash", pattern: /\blogstash\b/i },
  { name: "Kibana", pattern: /\bkibana\b/i },
  { name: "Filebeat", pattern: /\bfilebeat\b/i },
  { name: "MySQL", pattern: /\bmysql\b/i },
  { name: "MariaDB", pattern: /\bmariadb\b/i },
  { name: "PostgreSQL", pattern: /\b(?:postgresql|postgres)\b/i },
  { name: "Oracle", pattern: /\boracle\b/i },
  { name: "达梦", pattern: /达梦|\bdm8\b/i },
  { name: "人大金仓", pattern: /人大金仓|\bkingbase\b/i },
  { name: "Redis", pattern: /\bredis\b/i },
  { name: "MongoDB", pattern: /\bmongodb\b/i },
  { name: "Kafka", pattern: /\bkafka\b/i },
  { name: "RabbitMQ", pattern: /\brabbitmq\b/i },
  { name: "RocketMQ", pattern: /\brocketmq\b/i },
  { name: "Nacos", pattern: /\bnacos\b/i },
  { name: "ZooKeeper", pattern: /\bzookeeper\b/i },
  { name: "MinIO", pattern: /\bminio\b/i },
  { name: "Java", pattern: /\bjava\b/i },
  { name: "Spring Boot", pattern: /\bspring\s?boot\b/i },
  { name: "Spring Cloud", pattern: /\bspring\s?cloud\b/i },
  { name: "Golang", pattern: /\b(?:golang|go\s*1\.\d+)\b|go\s*语言/i },
  { name: "Python", pattern: /\bpython\b/i },
  { name: "Node.js", pattern: /\bnode\.?js\b/i },
  { name: "TypeScript", pattern: /\btypescript\b/i },
  { name: "JavaScript", pattern: /\bjavascript\b/i },
  { name: "React", pattern: /\breact\b/i },
  { name: "Vue", pattern: /\bvue(?:\.js|[23])?\b/i },
  { name: "YAML", pattern: /\b(?:yaml|yml)\b/i },
  { name: "TCP/IP", pattern: /\btcp\s*\/\s*ip\b/i },
  { name: "SSL/TLS", pattern: /\b(?:ssl|tls)\b/i },
  { name: "微服务", pattern: /微服务/ },
  { name: "高可用", pattern: /高可用/ },
  { name: "负载均衡", pattern: /负载均衡/ },
];

/** 去掉 PDF 重建资料里的页码、来源说明、Markdown 图片与行内格式标记。 */
export function cleanProjectText(raw: string | undefined | null): string {
  const lines = (raw ?? "").replace(/\r\n?/g, "\n").split("\n");
  const cleaned: string[] = [];
  for (const rawLine of lines) {
    let line = rawLine.trim();
    if (!line) {
      if (cleaned.length && cleaned[cleaned.length - 1] !== "") cleaned.push("");
      continue;
    }
    if (PAGE_MARKER_PATTERNS.some((pattern) => pattern.test(line))) continue;
    if (IMAGE_LINE_PATTERN.test(line)) continue;
    if (line.startsWith(">")) {
      const quoted = line.replace(/^>\s?/, "").trim();
      if (SOURCE_METADATA_PATTERN.test(quoted) || /\.pdf\b/i.test(quoted)) continue;
      line = quoted;
    }
    if (!line) continue;
    line = line
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/\*\*|__|~~|`/g, "")
      .trim();
    if (!line) continue;
    cleaned.push(line);
  }
  while (cleaned.length && cleaned[cleaned.length - 1] === "") cleaned.pop();
  return cleaned.join("\n");
}

function joinWrappedLines(lines: string[]): string {
  let output = "";
  for (const line of lines) {
    const next = line.trim();
    if (!next) continue;
    if (!output) {
      output = next;
    } else if (/[A-Za-z0-9]$/.test(output) && /^[A-Za-z0-9]/.test(next)) {
      output += ` ${next}`;
    } else {
      output += next;
    }
  }
  return output;
}

function isNoiseSentence(sentence: string) {
  return NOISE_SENTENCE_PATTERNS.some((pattern) => pattern.test(sentence));
}

function splitSentences(text: string): string[] {
  return text
    .split(SENTENCE_SPLIT_PATTERN)
    .map((sentence) => sentence.replace(/\s+/g, " ").trim())
    .filter((sentence) => sentence.length >= 6 && !isNoiseSentence(sentence));
}

function truncate(text: string, max: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

function uniqueList(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of items) {
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    result.push(item);
  }
  return result;
}

function splitFieldList(value: string | undefined | null): string[] {
  return (value ?? "")
    .split(/[,，、;；\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

type ParsedSection = { title: string; headingLevel: number; lines: string[] };

function detectHeading(line: string): { title: string; level: number } | null {
  const markdown = MARKDOWN_HEADING_PATTERN.exec(line);
  if (markdown) {
    const rawTitle = markdown[1].trim();
    const title = rawTitle.replace(HEADING_NUMBER_PREFIX_PATTERN, "").trim();
    return { title: title || rawTitle, level: 1 };
  }
  if (/[。；，、：:,]$/.test(line)) return null;
  const numbered = NUMBERED_HEADING_PATTERN.exec(line);
  if (numbered) return { title: numbered[2].trim(), level: Math.min(3, numbered[1].split(".").length) };
  const chinese = CHINESE_HEADING_PATTERN.exec(line);
  if (chinese) return { title: chinese[2].trim(), level: 1 };
  return null;
}

function parseSourceSections(description: string | undefined): ParsedSection[] {
  const cleaned = cleanProjectText(description);
  if (!cleaned) return [];
  const sections: ParsedSection[] = [];
  let current: ParsedSection | null = null;
  for (const line of cleaned.split("\n")) {
    if (!line.trim()) continue;
    const heading = detectHeading(line.trim());
    if (heading) {
      current = { title: truncate(heading.title, 40), headingLevel: heading.level, lines: [] };
      sections.push(current);
      continue;
    }
    if (!current) {
      current = { title: "", headingLevel: 0, lines: [] };
      sections.push(current);
    }
    current.lines.push(line.trim());
  }
  return sections;
}

function sectionPoints(lines: string[]): string[] {
  const sentences = splitSentences(joinWrappedLines(lines));
  return uniqueList(sentences.map((sentence) => truncate(sentence, 90))).slice(0, 2);
}

function buildOutlineFromSections(sections: ParsedSection[]): ProjectOutlineSection[] {
  const withPoints = sections
    .filter((section) => section.title && sectionPoints(section.lines).length > 0)
    .map((section) => ({ title: section.title, points: sectionPoints(section.lines) }));
  if (withPoints.length) return withPoints.slice(0, MAX_OUTLINE_SECTIONS);
  const titles = sections.filter((section) => section.title).map((section) => section.title);
  return uniqueList(titles)
    .slice(0, MAX_OUTLINE_SECTIONS)
    .map((title) => ({ title, points: [] }));
}

function detectTechStack(project: ProjectDocumentInput, cleanedSource: string): string[] {
  const explicit = [...splitFieldList(project.techStack), ...splitFieldList(project.keywords)];
  const result: string[] = [];
  for (const item of explicit) {
    if (item.length <= 30) result.push(item);
  }
  const haystack = `${project.name}\n${project.summary ?? ""}\n${cleanedSource}`;
  for (const { name, pattern } of TECH_DICTIONARY) {
    if (pattern.test(haystack)) result.push(name);
  }
  return uniqueList(result).slice(0, 12);
}

function extractDuties(allSentences: string[]): string[] {
  const candidates: string[] = [];
  for (const sentence of allSentences) {
    if (SELF_REFERENCE_PATTERN.test(sentence)) continue;
    if (DUTY_PATTERN.test(sentence)) candidates.push(truncate(sentence, 85));
  }
  return uniqueList(candidates).slice(0, MAX_LIST_ITEMS);
}

function extractMetrics(project: ProjectDocumentInput, allSentences: string[]): string[] {
  const explicit = (project.metrics ?? "")
    .split(/\n+/)
    .map((line) => line.replace(/^\s*(?:[-*•·]|\d+[.、)）])\s*/, "").trim())
    .filter(Boolean);
  if (explicit.length) return uniqueList(explicit.map((item) => truncate(item, 80))).slice(0, MAX_LIST_ITEMS);
  const measured = allSentences
    .filter((sentence) => METRIC_UNIT_PATTERN.test(sentence) && !/第\s*\d+\s*页/.test(sentence))
    .map((sentence) => truncate(sentence, 80));
  return uniqueList(measured).slice(0, MAX_LIST_ITEMS);
}

function extractHighlights(
  project: ProjectDocumentInput,
  sections: ParsedSection[],
  allSentences: string[],
  duties: string[],
): string[] {
  const explicit = (project.highlights ?? "")
    .split(/\n+/)
    .map((line) => line.replace(/^\s*(?:[-*•·]|\d+[.、)）])\s*/, "").trim())
    .filter(Boolean);
  if (explicit.length) return uniqueList(explicit.map((item) => truncate(item, 85))).slice(0, MAX_LIST_ITEMS);

  const dutyKeys = new Set(duties);
  const sectionPointsFromKey = sections
    .filter((section) => section.title && HIGHLIGHT_SECTION_TITLE_PATTERN.test(section.title))
    .flatMap((section) => sectionPoints(section.lines));
  const matched = allSentences
    .filter(
      (sentence) =>
        HIGHLIGHT_PATTERN.test(sentence) &&
        !ENUMERATED_ITEM_PATTERN.test(sentence) &&
        !dutyKeys.has(truncate(sentence, 85)),
    )
    .map((sentence) => truncate(sentence, 85));
  return uniqueList([...matched, ...sectionPointsFromKey]).slice(0, MAX_LIST_ITEMS);
}

function buildOverview(project: ProjectDocumentInput, sections: ParsedSection[], allSentences: string[]): string {
  const cleanedSummary = cleanProjectText(project.summary).replace(/\n+/g, " ").trim();
  if (cleanedSummary && !SELF_REFERENCE_PATTERN.test(cleanedSummary) && cleanedSummary.length >= 8) {
    return truncate(cleanedSummary, 160);
  }
  const firstSectionSentences = sections
    .filter((section) => section.title && sectionPoints(section.lines).length)
    .flatMap((section) => splitSentences(joinWrappedLines(section.lines)));
  const candidate = firstSectionSentences.find((sentence) => !SELF_REFERENCE_PATTERN.test(sentence)) ?? allSentences[0] ?? "";
  return truncate(candidate, 160);
}

function buildResumeBullets(
  project: ProjectDocumentInput,
  insights: Pick<ProjectInsights, "highlights" | "metrics" | "duties" | "outline" | "overview" | "techStack">,
): string[] {
  const bullets: string[] = [];
  for (const highlight of insights.highlights.slice(0, 2)) bullets.push(truncate(highlight, 90));
  if (insights.metrics.length) bullets.push(truncate(`关键成果：${insights.metrics.slice(0, 2).join("；")}`, 90));
  for (const duty of insights.duties) {
    if (bullets.length >= 4) break;
    bullets.push(truncate(duty, 90));
  }
  if (!bullets.length) {
    if (insights.outline.length) {
      const titles = insights.outline.slice(0, 6).map((section) => section.title).join("、");
      bullets.push(truncate(`项目资料涵盖${titles}等内容。`, 90));
    } else if (insights.overview) {
      bullets.push(truncate(insights.overview, 90));
    }
  }
  if (insights.techStack.length && bullets.length < 4) {
    bullets.push(truncate(`技术栈：${insights.techStack.slice(0, 6).join("、")}`, 90));
  }
  return uniqueList(bullets).slice(0, MAX_LIST_ITEMS);
}

function buildInterviewPitch(
  project: ProjectDocumentInput,
  insights: Pick<ProjectInsights, "overview" | "techStack" | "highlights" | "metrics">,
): string {
  const role = project.role?.trim() || "负责";
  const company = project.company?.trim();
  const parts: string[] = [];
  parts.push(
    `在「${project.name}」${company ? `（${company}）` : ""}中，我${role}${project.period?.trim() ? `，周期为 ${project.period.trim()}` : ""}。`,
  );
  if (insights.overview) parts.push(`${insights.overview.replace(/[。！？!?；;]+$/, "")}。`);
  if (insights.techStack.length) parts.push(`项目中涉及的技术栈包括 ${insights.techStack.slice(0, 6).join("、")}。`);
  if (insights.highlights.length) parts.push(`其中一项重点：${insights.highlights[0].replace(/[。！？!?；;]+$/, "")}。`);
  if (insights.metrics.length) parts.push(`可量化成果：${insights.metrics[0].replace(/[。！？!?；;]+$/, "")}。`);
  return truncate(parts.join(""), 320);
}

function toQuestionAnswers(questions: ProjectQuestionDraft[]): ProjectQuestionAnswer[] {
  return questions.map((item) => ({ question: item.question, answer: item.answer }));
}

/** 从项目字段与原始资料中提炼结构化要点（纯本地规则，不调用模型）。 */
export function extractProjectInsights(project: ProjectDocumentInput, options: { questions?: ProjectQuestionDraft[] } = {}): ProjectInsights {
  const cleanedSource = cleanProjectText(project.description);
  const sections = parseSourceSections(project.description);
  const allSentences = uniqueList(
    sections.flatMap((section) => splitSentences(joinWrappedLines(section.lines))),
  );
  const outline = buildOutlineFromSections(sections);
  const techStack = detectTechStack(project, cleanedSource);
  const duties = extractDuties(allSentences);
  const highlights = extractHighlights(project, sections, allSentences, duties);
  const metrics = extractMetrics(project, allSentences);
  const overview = buildOverview(project, sections, allSentences);
  const partial = { overview, techStack, outline, duties, highlights, metrics };
  const resumeBullets = buildResumeBullets(project, partial);
  const interviewPitch = buildInterviewPitch(project, partial);
  const questions = options.questions ? toQuestionAnswers(options.questions) : [];
  return {
    overview,
    techStack,
    outline,
    duties,
    highlights,
    metrics,
    resumeBullets,
    interviewPitch,
    questions,
  };
}

/** 把提炼后的要点渲染成可复制 / 下载的 Markdown 项目档案。 */
export function renderProjectDocument(project: ProjectDocumentInput, insights: ProjectInsights): string {
  const lines: string[] = [];
  lines.push(`# ${project.name} · 项目档案`);
  lines.push("");
  lines.push("> 由职途项目信息库基于项目资料自动提炼，事实与数据请核对后再用于简历或面试。");
  lines.push("");
  const meta: string[] = [];
  if (project.role?.trim()) meta.push(`- **角色**：${project.role.trim()}`);
  if (project.company?.trim()) meta.push(`- **所属公司**：${project.company.trim()}`);
  if (project.period?.trim()) meta.push(`- **周期**：${project.period.trim()}`);
  if (insights.techStack.length) meta.push(`- **技术栈 / 关键词**：${insights.techStack.join("、")}`);
  if (project.sourceDoc?.trim()) meta.push(`- **资料出处**：${project.sourceDoc.trim()}`);
  if (meta.length) {
    lines.push(...meta);
    lines.push("");
  }

  const emptyHint = "资料中未提供，建议在项目信息库中补充。";

  lines.push("## 一、项目概览");
  lines.push(insights.overview || emptyHint);
  lines.push("");

  lines.push("## 二、核心内容提炼");
  if (insights.outline.length) {
    insights.outline.forEach((section, index) => {
      lines.push(`### ${index + 1}. ${section.title}`);
      if (section.points.length) {
        for (const point of section.points) lines.push(`- ${point}`);
      } else {
        lines.push("- （标题大纲，暂无正文要点）");
      }
      lines.push("");
    });
  } else {
    lines.push("资料中没有可识别的章节大纲，可补充分段整理的项目描述。");
    lines.push("");
  }

  lines.push("## 三、职责与工作内容");
  if (insights.duties.length) {
    for (const duty of insights.duties) lines.push(`- ${duty}`);
  } else {
    lines.push(`- ${emptyHint}`);
  }
  lines.push("");

  lines.push("## 四、亮点与难点");
  if (insights.highlights.length) {
    for (const highlight of insights.highlights) lines.push(`- ${highlight}`);
  } else {
    lines.push(`- ${emptyHint}`);
  }
  lines.push("");

  lines.push("## 五、量化成果");
  if (insights.metrics.length) {
    for (const metric of insights.metrics) lines.push(`- ${metric}`);
  } else {
    lines.push("- 资料中未给出量化指标，建议补充真实数据（如效率提升、故障率下降、交付周期、系统规模等）。");
  }
  lines.push("");

  lines.push(`## 六、${PROJECT_DOCUMENT_RESUME_HEADING}（可直接复制）`);
  if (insights.resumeBullets.length) {
    for (const bullet of insights.resumeBullets) lines.push(`- ${bullet}`);
  } else {
    lines.push(`- ${emptyHint}`);
  }
  lines.push("");

  lines.push("## 七、面试讲述稿（约 1 分钟）");
  lines.push(insights.interviewPitch || emptyHint);
  lines.push("");

  lines.push("## 八、可能的面试追问");
  if (insights.questions.length) {
    insights.questions.forEach((item, index) => {
      lines.push(`### Q${index + 1}. ${item.question}`);
      lines.push(item.answer);
      lines.push("");
    });
  } else {
    lines.push(emptyHint);
  }
  return lines.join("\n").trimEnd();
}

/** 本地规则一次生成：结构化要点 + Markdown 文档 + 可用于题库的项目面试题。 */
export function buildLocalProjectDocument(
  project: ProjectDocumentInput,
  options: { existingQuestions?: string[]; questionLimit?: number } = {},
): ProjectDocumentResult {
  const insights = extractProjectInsights(project);
  const questions = buildLocalProjectQuestions(project, insights, {
    existingQuestions: options.existingQuestions,
    limit: options.questionLimit,
  });
  const withQuestions: ProjectInsights = {
    ...insights,
    questions: toQuestionAnswers(questions),
  };
  return {
    insights: withQuestions,
    document: renderProjectDocument(project, withQuestions),
    questions,
  };
}

/** 从已生成的 Markdown 项目档案中读取「简历项目表述」小节的 bullet。 */
export function extractResumeBulletsFromDocument(document: string | undefined | null): string[] {
  const text = (document ?? "").replace(/\r\n?/g, "\n");
  if (!text.trim()) return [];
  const headingPattern = new RegExp(`^#{1,6}\\s+.*${PROJECT_DOCUMENT_RESUME_HEADING}.*$`, "m");
  const match = headingPattern.exec(text);
  if (!match) return [];
  const after = text.slice((match.index ?? 0) + match[0].length).split("\n");
  const bullets: string[] = [];
  for (const raw of after) {
    const line = raw.trim();
    if (!line) {
      if (bullets.length) break;
      continue;
    }
    if (/^#{1,6}\s+/.test(line)) break;
    const bullet = /^[-*•·]\s+(.+)$/.exec(line);
    if (bullet) bullets.push(bullet[1].trim());
  }
  return uniqueList(bullets).slice(0, MAX_LIST_ITEMS);
}

/** 为 AI 提示词准备有长度上限的资料文本。 */
export function buildProjectDocumentSource(project: ProjectDocumentInput): string {
  const cleaned = cleanProjectText(project.description);
  const sections: string[] = [];
  if (project.summary?.trim()) sections.push(`项目简介：${cleanProjectText(project.summary)}`);
  if (cleaned) sections.push(cleaned);
  if (project.highlights?.trim()) sections.push(`已填写的亮点 / 难点：\n${project.highlights.trim()}`);
  if (project.metrics?.trim()) sections.push(`已填写的量化数据：\n${project.metrics.trim()}`);
  const merged = sections.join("\n\n");
  if (merged.length <= PROJECT_DOCUMENT_SOURCE_LIMIT) return merged;
  return `${merged.slice(0, PROJECT_DOCUMENT_SOURCE_LIMIT)}\n…（资料较长，已截断）`;
}
