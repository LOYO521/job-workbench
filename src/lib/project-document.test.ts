import { describe, expect, it } from "vitest";

import {
  buildLocalProjectDocument,
  buildProjectDocumentSource,
  cleanProjectText,
  extractProjectInsights,
  extractResumeBulletsFromDocument,
  PROJECT_DOCUMENT_RESUME_HEADING,
  PROJECT_DOCUMENT_SOURCE_LIMIT,
  renderProjectDocument,
  type ProjectDocumentInput,
} from "./project-document";

const PROJECT: ProjectDocumentInput = {
  name: "订单中心重构",
  company: "某某科技",
  role: "主导",
  period: "2025.03-2025.12",
  description: [
    "> 来源：`订单中心重构.pdf`（12 页）。由原 PDF 文字层重建，已去除水印。",
    "第 1 页",
    "# 1. 项目背景",
    "订单中心原本是单体架构，大促期间下单接口超时严重。",
    "负责订单中心从单体到微服务的拆分，主导容量评估与灰度迁移。",
    "## 1.1 技术方案",
    "**引入 Kafka** 对下单流程异步化，P99 延迟从 800ms 降到 120ms。",
    "部署 MySQL 主从与 Redis 缓存，保障高可用。",
    "第 2 页",
    "# 2. 安全与注意事项",
    "配置 SSL/TLS 证书并定期备份，避免证书过期导致故障。",
  ].join("\n"),
  sourceDoc: "订单中心重构.pdf",
};

describe("project document", () => {
  it("cleans page markers, source metadata, images and inline markdown", () => {
    const cleaned = cleanProjectText(
      [
        "> 来源：`手册.pdf`（54 页）。由原 PDF 文字层重建，保留分页标记。",
        "第 1 页",
        "page 2",
        "12",
        "![cover](images/cover.png)",
        "# 1. 引言",
        "**加粗** 与 `代码` 以及 [链接](https://example.com)",
      ].join("\n"),
    );

    expect(cleaned).not.toContain("来源");
    expect(cleaned).not.toContain("第 1 页");
    expect(cleaned).not.toContain("page 2");
    expect(cleaned).not.toContain("cover.png");
    expect(cleaned).toContain("# 1. 引言");
    expect(cleaned).toContain("加粗 与 代码 以及 链接");
    expect(cleaned).not.toContain("**");
  });

  it("extracts outline, tech stack, duties, highlights and metrics from project material", () => {
    const insights = extractProjectInsights(PROJECT);

    expect(insights.overview).toContain("订单中心原本是单体架构");
    expect(insights.techStack).toEqual(expect.arrayContaining(["Kafka", "MySQL", "Redis", "SSL/TLS"]));
    expect(insights.outline.map((section) => section.title)).toEqual(
      expect.arrayContaining(["项目背景", "技术方案", "安全与注意事项"]),
    );
    expect(insights.outline.find((section) => section.title === "技术方案")?.points.join(" ")).toContain(
      "800ms",
    );
    expect(insights.duties.join(" ")).toContain("负责订单中心从单体到微服务的拆分");
    expect(insights.metrics.join(" ")).toContain("800ms");
    expect(insights.highlights.length).toBeGreaterThan(0);
    expect(insights.resumeBullets.length).toBeGreaterThanOrEqual(2);
    expect(insights.resumeBullets.length).toBeLessThanOrEqual(4);
    expect(insights.interviewPitch).toContain("在「订单中心重构」（某某科技）中，我主导");
    expect(insights.interviewPitch).toContain("Kafka");
  });

  it("prefers explicit highlights and metrics fields when provided", () => {
    const insights = extractProjectInsights({
      ...PROJECT,
      highlights: "引入 Kafka 异步化\n灰度迁移零故障",
      metrics: "P99 延迟降低 85%\n订单峰值 3 万 TPS",
    });

    expect(insights.highlights).toEqual(["引入 Kafka 异步化", "灰度迁移零故障"]);
    expect(insights.metrics).toEqual(["P99 延迟降低 85%", "订单峰值 3 万 TPS"]);
    expect(insights.resumeBullets).toContain("关键成果：P99 延迟降低 85%；订单峰值 3 万 TPS");
  });

  it("renders a usable markdown document with all sections and questions", () => {
    const result = buildLocalProjectDocument(PROJECT);

    expect(result.document).toContain("# 订单中心重构 · 项目档案");
    expect(result.document).toContain("## 一、项目概览");
    expect(result.document).toContain("## 二、核心内容提炼");
    expect(result.document).toContain("## 三、职责与工作内容");
    expect(result.document).toContain("## 四、亮点与难点");
    expect(result.document).toContain("## 五、量化成果");
    expect(result.document).toContain(`## 六、${PROJECT_DOCUMENT_RESUME_HEADING}（可直接复制）`);
    expect(result.document).toContain("## 七、面试讲述稿（约 1 分钟）");
    expect(result.document).toContain("## 八、可能的面试追问");
    expect(result.document).toContain("### Q1.");
    expect(result.questions.length).toBeGreaterThan(2);
    expect(result.insights.questions.length).toBe(result.questions.length);

    const bullets = extractResumeBulletsFromDocument(result.document);
    expect(bullets).toEqual(result.insights.resumeBullets);
  });

  it("keeps an archived document renderable when insights are empty", () => {
    const project: ProjectDocumentInput = { name: "空项目", description: "", role: "参与" };
    const insights = extractProjectInsights(project);
    const document = renderProjectDocument(project, insights);

    expect(document).toContain("# 空项目 · 项目档案");
    expect(document).toContain("资料中未提供");
    expect(insights.resumeBullets).toEqual([]);
  });

  it("skips duplicate questions that already exist in the question bank", () => {
    const first = buildLocalProjectDocument(PROJECT);
    const intro = first.questions[0].question;
    const second = buildLocalProjectDocument(PROJECT, { existingQuestions: [intro] });
    const secondQuestions = second.questions.map((item) => item.question);

    expect(secondQuestions).not.toContain(intro);
    expect(secondQuestions.some((question) => question.includes("你会做哪些改进"))).toBe(true);
    expect(secondQuestions.length).toBeLessThanOrEqual(first.questions.length);
  });

  it("bounds the source text attached to AI prompts", () => {
    const source = buildProjectDocumentSource({
      name: "长文档",
      summary: "项目简介",
      description: "字".repeat(PROJECT_DOCUMENT_SOURCE_LIMIT + 500),
    });

    expect(source).toContain("项目简介");
    expect(source).toContain("已截断");
    expect(source.length).toBeLessThanOrEqual(PROJECT_DOCUMENT_SOURCE_LIMIT + 40);
  });
});
