import { describe, expect, it } from "vitest";

import {
  normalizeImportedQuestions,
  parseQuestionTextWithAi,
  QUESTION_IMPORT_TEXT_LIMIT,
  questionsFromText,
} from "./question-import";
import { getAiProvider } from "./provider-registry";
import type { EffectiveAiSettings } from "./settings";

const settings: EffectiveAiSettings = {
  providerId: "deepseek",
  provider: getAiProvider("deepseek"),
  model: "deepseek-v4-flash",
  baseUrl: "https://api.deepseek.com/v1",
  apiKey: "test-key",
  enabled: true,
  temperature: 0.1,
  requiresApiKey: true,
};

describe("question import", () => {
  it("uses the configured model to structure the uploaded question file", async () => {
    let prompt = "";
    const result = await parseQuestionTextWithAi(
      {
        fileName: "redis高频面试.md",
        text: "问：Redis 为什么快？\n答：纯内存操作，单线程模型。",
        settings,
      },
      {
        generateObject: async (input) => {
          prompt = input.prompt;
          return {
            object: {
              items: [
                {
                  question: "  Redis 为什么快？  ",
                  answer: "纯内存操作，单线程模型。",
                  category: "Redis",
                  tags: "redis、缓存、redis",
                  source: "",
                },
              ],
            } as never,
          };
        },
      },
    );

    expect(result.source).toBe("ai");
    expect(result.data).toHaveLength(1);
    expect(result.data[0].question).toBe("Redis 为什么快？");
    expect(result.data[0].category).toBe("redis");
    expect(result.data[0].tags).toBe("redis, 缓存");
    expect(result.data[0].source).toBe("redis高频面试.md");
    expect(prompt).toContain("不得编造");
    expect(prompt).toContain("纯内存操作，单线程模型。");
    expect(prompt).toContain("只返回 JSON");
    expect(prompt).toContain("redis高频面试.md");
  });

  it("falls back to local extraction when no API key is configured", async () => {
    const result = await parseQuestionTextWithAi({
      fileName: "redis高频面试.md",
      text: "问：Redis 为什么快？\n答：纯内存操作。",
      settings: { ...settings, apiKey: "" },
    });

    expect(result.source).toBe("fallback");
    expect(result.message).toContain("缺少 API Key");
    expect(result.data).toHaveLength(1);
    expect(result.data[0].question).toBe("Redis 为什么快？");
    expect(result.data[0].answer).toBe("纯内存操作。");
    expect(result.data[0].category).toBe("redis");
  });

  it("falls back to local extraction when the model returns no usable items", async () => {
    const result = await parseQuestionTextWithAi(
      { fileName: "redis高频面试.md", text: "问：Redis 为什么快？\n答：纯内存操作。", settings },
      { generateObject: async () => ({ object: { items: [] } as never }) },
    );

    expect(result.source).toBe("fallback");
    expect(result.message).toContain("模型未返回有效题目");
    expect(result.data).toHaveLength(1);
    expect(result.data[0].question).toBe("Redis 为什么快？");
  });

  it("extracts blank-line separated blocks with metadata labels", () => {
    const items = questionsFromText(
      "docker高频面试.md",
      [
        "1. Docker 的 namespace 有哪几种？",
        "答案要点：pid, net, ipc, mnt, uts, user, cgroup",
        "分类：docker",
        "标签：隔离,基础",
        "",
        "2. Dockerfile 分层构建的原理？",
        "答：每条指令创建一层，只读层可被缓存复用。",
        "",
        "3. K8s 的 Pod 是什么？",
        "答案：最小调度单元。",
        "分类：Kubernetes",
      ].join("\n"),
    );

    expect(items).toHaveLength(3);
    expect(items[0].question).toBe("Docker 的 namespace 有哪几种？");
    expect(items[0].answer).toBe("pid, net, ipc, mnt, uts, user, cgroup");
    expect(items[0].category).toBe("docker");
    expect(items[0].tags).toBe("隔离, 基础");
    expect(items[0].source).toBe("docker高频面试.md");
    expect(items[1].question).toBe("Dockerfile 分层构建的原理？");
    expect(items[1].answer).toBe("每条指令创建一层，只读层可被缓存复用。");
    expect(items[2].category).toBe("kubernetes");
  });

  it("extracts Chinese Q/A markers and inline question-answer lines", () => {
    const items = questionsFromText(
      "网络面试.txt",
      [
        "问：TCP 三次握手的过程？",
        "答：客户端发送 SYN，服务端回复 SYN+ACK，客户端再发送 ACK。",
        "问：为什么需要四次挥手？",
        "答：全双工连接需要双方各自关闭。",
        "",
        "问：什么是索引？ 答：加速查询的数据结构。",
      ].join("\n"),
    );

    expect(items).toHaveLength(3);
    expect(items[0].question).toBe("TCP 三次握手的过程？");
    expect(items[0].answer).toContain("SYN+ACK");
    expect(items[0].category).toBe("network");
    expect(items[1].question).toBe("为什么需要四次挥手？");
    expect(items[2].question).toBe("什么是索引？");
    expect(items[2].answer).toBe("加速查询的数据结构。");
  });

  it("extracts markdown Q/A headings and section hints", () => {
    const items = questionsFromText(
      "docker高频面试.md",
      [
        "# 面试题库",
        "",
        "## Docker",
        "### Q1: Docker 的 namespace 有哪几种？",
        "A1：pid, net, ipc, mnt, uts, user, cgroup",
        "### Q2: 容器和虚拟机的区别？",
        "答：容器共享宿主机内核，虚拟机有独立内核。",
      ].join("\n"),
    );

    expect(items).toHaveLength(2);
    expect(items[0].question).toBe("Docker 的 namespace 有哪几种？");
    expect(items[0].answer).toBe("pid, net, ipc, mnt, uts, user, cgroup");
    expect(items[0].category).toBe("docker");
    expect(items[1].question).toBe("容器和虚拟机的区别？");
    expect(items[1].answer).toBe("容器共享宿主机内核，虚拟机有独立内核。");
  });

  it("treats unstructured text as a single question draft", () => {
    const items = questionsFromText(
      "redis高频面试.md",
      ["Redis 为什么快？", "纯内存操作，单线程模型避免锁竞争。"].join("\n"),
    );

    expect(items).toHaveLength(1);
    expect(items[0].question).toBe("Redis 为什么快？");
    expect(items[0].answer).toBe("纯内存操作，单线程模型避免锁竞争。");
    expect(items[0].category).toBe("redis");
  });

  it("normalizes imported items, drops empties and de-duplicates questions", () => {
    const items = normalizeImportedQuestions(
      [
        { question: "  Redis 为什么快？  ", answer: " 纯内存 ", category: "K8s", tags: "缓存；Redis、缓存" },
        { question: "redis 为什么快？", answer: "重复" },
        { question: "   " },
        { question: "空元数据题" },
      ],
      { fileName: "redis高频面试.md" },
    );

    expect(items).toHaveLength(2);
    expect(items[0].question).toBe("Redis 为什么快？");
    expect(items[0].answer).toBe("纯内存");
    expect(items[0].category).toBe("kubernetes");
    expect(items[0].tags).toBe("缓存, Redis");
    expect(items[0].source).toBe("redis高频面试.md");
    expect(items[1].question).toBe("空元数据题");
    expect(items[1].category).toBe("general");
  });

  it("bounds long local files before sending them to the model", () => {
    expect(QUESTION_IMPORT_TEXT_LIMIT).toBeLessThanOrEqual(20_000);
  });
});
