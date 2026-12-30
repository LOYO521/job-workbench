import { describe, expect, it } from "vitest";

import {
  canonicalQuestionCategory,
  detectQuestionCategory,
  isPresetQuestionCategory,
  normalizeQuestionCategory,
  PRESET_QUESTION_CATEGORY_IDS,
  questionCategoryGroupId,
  questionCategoryGroupLabel,
  questionCategoryLabel,
} from "./question-categories";

describe("question category taxonomy", () => {
  it("ships grouped presets covering common interview domains", () => {
    for (const id of ["docker", "kubernetes", "linux", "network", "mysql", "redis", "java", "go", "python", "frontend", "algorithm", "general"]) {
      expect(PRESET_QUESTION_CATEGORY_IDS).toContain(id);
    }
    expect(PRESET_QUESTION_CATEGORY_IDS.length).toBeGreaterThanOrEqual(20);
  });

  it("maps ids, Chinese names and aliases to canonical preset ids", () => {
    expect(normalizeQuestionCategory("K8s")).toBe("kubernetes");
    expect(normalizeQuestionCategory("Kubernetes")).toBe("kubernetes");
    expect(normalizeQuestionCategory("Redis")).toBe("redis");
    expect(normalizeQuestionCategory("缓存")).toBe("redis");
    expect(normalizeQuestionCategory("  Linux ")).toBe("linux");
    expect(normalizeQuestionCategory("Docker 容器")).toBe("docker");
    expect(normalizeQuestionCategory("CI/CD")).toBe("devops");
    expect(normalizeQuestionCategory("golang")).toBe("go");
    expect(normalizeQuestionCategory("通用")).toBe("general");
  });

  it("detects preset categories from question text with specific rules first", () => {
    expect(detectQuestionCategory("K8s 的 Pod 生命周期是怎样的？")).toBe("kubernetes");
    expect(detectQuestionCategory("Docker 的 namespace 有哪几种？")).toBe("docker");
    expect(detectQuestionCategory("TCP 三次握手的过程？")).toBe("network");
    expect(detectQuestionCategory("Linux 的 epoll 原理？")).toBe("linux");
    expect(detectQuestionCategory("MySQL 索引为什么会失效？")).toBe("mysql");
    expect(detectQuestionCategory("Redis 为什么快？")).toBe("redis");
    expect(detectQuestionCategory("")).toBe("");
    expect(detectQuestionCategory("今天天气怎么样？")).toBe("");
  });

  it("keeps unknown values as custom categories and falls back when empty", () => {
    expect(normalizeQuestionCategory("我的专题")).toBe("我的专题");
    expect(normalizeQuestionCategory("Security")).toBe("security");
    expect(normalizeQuestionCategory("")).toBe("general");
    expect(normalizeQuestionCategory("  ", "linux")).toBe("linux");
    expect(canonicalQuestionCategory("K8s")).toBe("kubernetes");
    expect(canonicalQuestionCategory("  自定义  ")).toBe("自定义");
    expect(canonicalQuestionCategory(null)).toBe("general");
  });

  it("distinguishes preset categories from custom ones", () => {
    expect(isPresetQuestionCategory("docker")).toBe(true);
    expect(isPresetQuestionCategory("k8s")).toBe(true);
    expect(isPresetQuestionCategory("安全")).toBe(false);
    expect(questionCategoryGroupId("docker")).toBe("container");
    expect(questionCategoryGroupId("k8s")).toBe("container");
    expect(questionCategoryGroupId("安全")).toBe("custom");
  });

  it("localizes category and group labels", () => {
    expect(questionCategoryLabel("k8s")).toBe("Kubernetes");
    expect(questionCategoryLabel("docker", "en")).toBe("Docker");
    expect(questionCategoryLabel("docker")).toBe("Docker 容器");
    expect(questionCategoryLabel("安全")).toBe("安全");
    expect(questionCategoryGroupLabel("container")).toBe("容器与云原生");
    expect(questionCategoryGroupLabel("container", "en")).toBe("Containers & Cloud Native");
  });
});
