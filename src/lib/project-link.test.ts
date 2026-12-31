import { describe, expect, it } from "vitest";

import type { ResumeContent } from "@/lib/types";
import {
  mergeEditorProjectItem,
  mergeResumeProject,
  parseProjectPeriod,
  projectToResumeEditorItem,
  projectToResumeProject,
  resolveProjectResumeBullets,
  resolveProjectRole,
} from "./project-link";

const PROJECT = {
  name: "订单中心重构",
  company: "某某科技",
  role: "主导",
  period: "2025.03-2025.12",
  techStack: "Kafka, MySQL, Redis",
  description: [
    "# 1. 项目背景",
    "订单中心原本是单体架构，大促期间下单接口超时严重。",
    "负责订单中心从单体到微服务的拆分，主导容量评估与灰度迁移。",
    "引入 Kafka 对下单流程异步化，P99 延迟从 800ms 降到 120ms。",
  ].join("\n"),
  link: "https://example.com/order-center",
};

const DOCUMENT = [
  "# 订单中心重构 · 项目档案",
  "",
  "## 六、简历项目表述（可直接复制）",
  "- 主导订单中心微服务拆分与灰度迁移，P99 延迟降至 120ms",
  "- 引入 Kafka 异步化下单流程",
  "",
  "## 七、面试讲述稿（约 1 分钟）",
  "这段不应该被读取。",
].join("\n");

const CONTENT: ResumeContent = {
  basics: { name: "姜禾", email: "", phone: "", city: "", links: [] },
  profile: { title: "", summary: "" },
  education: [],
  experiences: [],
  internships: [],
  projects: [{ name: "订单中心重构", role: "原有角色", logo: "/logo.png", highlights: ["原有要点"] }],
  skills: [],
  awards: [],
  selfReview: "",
};

describe("project link", () => {
  it("prefers resume bullets from the generated document", () => {
    const bullets = resolveProjectResumeBullets({ ...PROJECT, document: DOCUMENT });

    expect(bullets).toEqual([
      "主导订单中心微服务拆分与灰度迁移，P99 延迟降至 120ms",
      "引入 Kafka 异步化下单流程",
    ]);
  });

  it("falls back to local insights when no document has been generated", () => {
    const bullets = resolveProjectResumeBullets(PROJECT);

    expect(bullets.length).toBeGreaterThan(0);
    expect(bullets.join(" ")).toContain("800ms");
  });

  it("composes role text from company and role", () => {
    expect(resolveProjectRole({ name: "x", company: "某某科技", role: "主导" })).toBe("某某科技 · 主导");
    expect(resolveProjectRole({ name: "x", role: "参与" })).toBe("参与");
    expect(resolveProjectRole({ name: "x" })).toBe("负责");
  });

  it("splits project period into start and end dates", () => {
    expect(parseProjectPeriod("2025.03-2025.12")).toEqual({ startDate: "2025.03", endDate: "2025.12" });
    expect(parseProjectPeriod("2024.03 - 至今")).toEqual({ startDate: "2024.03", endDate: "至今" });
    expect(parseProjectPeriod("2025.03")).toEqual({ startDate: "2025.03", endDate: "" });
    expect(parseProjectPeriod("")).toEqual({ startDate: "", endDate: "" });
  });

  it("maps a project to a resume entry", () => {
    const entry = projectToResumeProject({ ...PROJECT, document: DOCUMENT });

    expect(entry).toEqual({
      name: "订单中心重构",
      role: "某某科技 · 主导",
      highlights: [
        "主导订单中心微服务拆分与灰度迁移，P99 延迟降至 120ms",
        "引入 Kafka 异步化下单流程",
      ],
    });
  });

  it("maps a project to an editor project item", () => {
    const item = projectToResumeEditorItem({ ...PROJECT, document: DOCUMENT }, { id: "project-1" });

    expect(item.id).toBe("project-1");
    expect(item.name).toBe("订单中心重构");
    expect(item.url).toBe("https://example.com/order-center");
    expect(item.startDate).toBe("2025.03");
    expect(item.endDate).toBe("2025.12");
    expect(item.description).toBe("某某科技 · 主导");
    expect(item.technologies).toEqual(["Kafka", "MySQL", "Redis"]);
    expect(item.highlights).toHaveLength(2);
  });

  it("detects technologies from description when tech stack is empty", () => {
    const item = projectToResumeEditorItem({ ...PROJECT, techStack: "", link: "ftp://example.com" });

    expect(item.technologies).toEqual(expect.arrayContaining(["Kafka"]));
    expect(item.url).toBeUndefined();
  });

  it("replaces same-name resume project and keeps its logo", () => {
    const entry = projectToResumeProject({ ...PROJECT, document: DOCUMENT });
    const { content, action } = mergeResumeProject(CONTENT, entry);

    expect(action).toBe("replaced");
    expect(content.projects).toHaveLength(1);
    expect(content.projects[0].role).toBe("某某科技 · 主导");
    expect(content.projects[0].logo).toBe("/logo.png");
    expect(content.projects[0].highlights).toEqual(entry.highlights);
    // Original content is not mutated.
    expect(CONTENT.projects[0].role).toBe("原有角色");
  });

  it("appends a new project when names differ", () => {
    const entry = projectToResumeProject({ ...PROJECT, name: "支付网关改造", document: DOCUMENT });
    const { content, action } = mergeResumeProject(CONTENT, entry);

    expect(action).toBe("added");
    expect(content.projects.map((item) => item.name)).toEqual(["订单中心重构", "支付网关改造"]);
  });

  it("merges editor project items by name", () => {
    const existing = [
      { id: "a", name: "订单中心重构", description: "旧描述", technologies: [], highlights: ["旧要点"], logo: "/a.png" },
    ];
    const entry = projectToResumeEditorItem({ ...PROJECT, document: DOCUMENT }, { id: "new-id" });
    const merged = mergeEditorProjectItem(existing, entry);

    expect(merged.action).toBe("replaced");
    expect(merged.items).toHaveLength(1);
    expect(merged.items[0].id).toBe("a");
    expect(merged.items[0].logo).toBe("/a.png");
    expect(merged.items[0].technologies).toEqual(["Kafka", "MySQL", "Redis"]);

    const appended = mergeEditorProjectItem(existing, { ...entry, name: "新项目" });
    expect(appended.action).toBe("added");
    expect(appended.items).toHaveLength(2);
  });
});
