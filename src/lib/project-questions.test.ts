import { describe, expect, it } from "vitest";

import { buildLocalProjectDocument, type ProjectDocumentInput } from "./project-document";
import {
  buildLocalProjectQuestions,
  PROJECT_QUESTION_CATEGORY,
  PROJECT_QUESTION_LIMIT,
  type ProjectQuestionInsights,
} from "./project-questions";

const PROJECT: ProjectDocumentInput = {
  name: "订单中心重构",
  company: "某某科技",
  role: "主导",
  period: "2025.03-2025.12",
  description: [
    "# 1. 项目背景",
    "订单中心原本是单体架构，大促期间下单接口超时严重。",
    "负责订单中心从单体到微服务的拆分，主导容量评估与灰度迁移。",
    "引入 Kafka 对下单流程异步化，P99 延迟从 800ms 降到 120ms。",
    "部署 MySQL 主从与 Redis 缓存，保障高可用。",
  ].join("\n"),
};

const INSIGHTS: ProjectQuestionInsights = {
  overview: "订单中心原本是单体架构，大促期间下单接口超时严重。",
  techStack: ["Kafka", "MySQL", "Redis"],
  outline: [
    { title: "项目背景", points: ["订单中心原本是单体架构，大促期间下单接口超时严重。"] },
    { title: "技术方案", points: ["引入 Kafka 对下单流程异步化，P99 延迟从 800ms 降到 120ms。"] },
  ],
  duties: ["负责订单中心从单体到微服务的拆分", "主导容量评估与灰度迁移"],
  highlights: ["部署 MySQL 主从与 Redis 缓存，保障高可用"],
  metrics: ["P99 延迟从 800ms 降到 120ms"],
};

describe("project questions", () => {
  it("builds project interview questions grounded in the material", () => {
    const questions = buildLocalProjectQuestions(PROJECT, INSIGHTS);

    expect(questions.length).toBeGreaterThan(4);
    expect(questions.length).toBeLessThanOrEqual(PROJECT_QUESTION_LIMIT);
    for (const item of questions) {
      expect(item.category).toBe(PROJECT_QUESTION_CATEGORY);
      expect(item.source).toBe("项目：订单中心重构");
      expect(item.question.length).toBeGreaterThan(5);
      expect(item.answer.length).toBeGreaterThan(10);
      expect(item.tags).toContain("项目");
      expect(item.tags).toContain("订单中心重构");
    }

    const questionTexts = questions.map((item) => item.question);
    expect(questionTexts).toContain("请用 1 分钟介绍一下「订单中心重构」这个项目。");
    expect(questionTexts).toContain("在「订单中心重构」中，「项目背景」涉及哪些关键内容？");
    expect(questionTexts.some((text) => text.includes("Kafka") && text.includes("如何使用"))).toBe(true);
    // Only the top two technologies get dedicated questions.
    expect(questionTexts.some((text) => text.includes("Redis") && text.includes("如何使用"))).toBe(false);

    const intro = questions[0];
    expect(intro.answer).toContain("订单中心原本是单体架构");
    expect(intro.answer).toContain("Kafka、MySQL、Redis");
    expect(intro.answer).toContain("800ms");

    const kafka = questions.find((item) => item.question.includes("Kafka"));
    expect(kafka?.answer).toContain("引入 Kafka 对下单流程异步化");
    expect(kafka?.answer).toContain("选型理由");
  });

  it("does not invent metrics or duties when the material lacks them", () => {
    const empty: ProjectQuestionInsights = {
      overview: "",
      techStack: [],
      outline: [],
      duties: [],
      highlights: [],
      metrics: [],
    };
    const questions = buildLocalProjectQuestions({ name: "空白项目" }, empty);
    const texts = questions.map((item) => item.question);

    expect(texts).toHaveLength(3);
    expect(texts.some((text) => text.includes("量化成果"))).toBe(false);
    expect(texts.some((text) => text.includes("具体负责"))).toBe(false);
    for (const item of questions) {
      expect(item.answer).not.toMatch(/\d+%/);
    }
  });

  it("skips generated questions that already exist and respects the limit", () => {
    const first = buildLocalProjectQuestions(PROJECT, INSIGHTS);
    const existing = [first[0].question, "  " + first[1].question.toUpperCase() + "！"];
    const next = buildLocalProjectQuestions(PROJECT, INSIGHTS, { existingQuestions: existing });
    const nextTexts = next.map((item) => item.question);

    expect(nextTexts).not.toContain(first[0].question);
    expect(nextTexts).not.toContain(first[1].question);

    const limited = buildLocalProjectQuestions(PROJECT, INSIGHTS, { limit: 2 });
    expect(limited).toHaveLength(2);
  });

  it("reuses the same generator inside the full project document", () => {
    const result = buildLocalProjectDocument(PROJECT);
    const questions = buildLocalProjectQuestions(PROJECT, result.insights);

    expect(result.questions.map((item) => item.question)).toEqual(questions.map((item) => item.question));
  });
});
