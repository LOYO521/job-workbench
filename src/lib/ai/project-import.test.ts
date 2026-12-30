import { describe, expect, it } from "vitest";

import {
  normalizeImportedProject,
  parseProjectTextWithAi,
  PROJECT_IMPORT_TEXT_LIMIT,
  projectFromText,
} from "./project-import";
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

describe("project import", () => {
  it("uses the configured model to structure the uploaded project file", async () => {
    let prompt = "";
    const result = await parseProjectTextWithAi(
      { fileName: "订单中心重构.md", text: "# 订单中心重构\n主导微服务拆分", settings },
      {
        generateObject: async (input) => {
          prompt = input.prompt;
          return {
            object: {
              name: "订单中心重构",
              company: "某某科技",
              role: "主导",
              techStack: "Go、Redis、Go",
              link: "https://example.com/order-center",
            } as never,
          };
        },
      },
    );

    expect(result.source).toBe("ai");
    expect(result.data.name).toBe("订单中心重构");
    expect(result.data.company).toBe("某某科技");
    expect(result.data.techStack).toBe("Go, Redis");
    expect(result.data.sourceDoc).toBe("订单中心重构.md");
    expect(prompt).toContain("不得编造公司、时间、数字、技术、链接或个人角色");
    expect(prompt).toContain("主导微服务拆分");
    expect(prompt).toContain("只返回 JSON");
  });

  it("falls back to local extraction when no API key is configured", async () => {
    const result = await parseProjectTextWithAi(
      { fileName: "订单中心重构.md", text: "# 订单中心重构\n负责订单拆分", settings: { ...settings, apiKey: "" } },
    );

    expect(result.source).toBe("fallback");
    expect(result.data.name).toBe("订单中心重构");
    expect(result.message).toContain("缺少 API Key");
  });

  it("extracts labeled fields from plain text without a model", () => {
    const project = projectFromText(
      "订单中心重构.txt",
      [
        "# 订单中心重构",
        "公司：某某科技",
        "时间：2025.03-2025.12",
        "技术：Go, Redis, Kafka",
        "",
        "负责订单中心从单体到微服务的拆分。",
        "亮点：引入 Kafka 异步化",
        "结果：P99 延迟从 800ms 降到 120ms",
        "链接：https://example.com/order-center",
      ].join("\n"),
    );

    expect(project.name).toBe("订单中心重构");
    expect(project.company).toBe("某某科技");
    expect(project.period).toBe("2025.03-2025.12");
    expect(project.techStack).toBe("Go, Redis, Kafka");
    expect(project.role).toBe("负责");
    expect(project.description).toBe("负责订单中心从单体到微服务的拆分。");
    expect(project.summary).toBe("负责订单中心从单体到微服务的拆分。");
    expect(project.highlights).toBe("引入 Kafka 异步化");
    expect(project.metrics).toBe("P99 延迟从 800ms 降到 120ms");
    expect(project.link).toBe("https://example.com/order-center");
    expect(project.sourceDoc).toBe("订单中心重构.txt");
  });

  it("falls back to the file name when the text has no heading", () => {
    const project = projectFromText("支付网关改造.md", "参与支付网关限流改造，主导压测方案。");

    expect(project.name).toBe("支付网关改造");
    expect(project.role).toBe("主导");
    expect(project.description).toBe("参与支付网关限流改造，主导压测方案。");
  });

  it("normalizes imported fields to the stored shape", () => {
    const project = normalizeImportedProject(
      {
        name: "  订单中心  ",
        techStack: "Go，Redis、Kafka; Go",
        link: "ftp://example.com",
        sourceDoc: "",
      },
      "订单中心.md",
    );

    expect(project.name).toBe("订单中心");
    expect(project.techStack).toBe("Go, Redis, Kafka");
    expect(project.link).toBe("");
    expect(project.role).toBe("负责");
    expect(project.sourceDoc).toBe("订单中心.md");
  });

  it("bounds long local files before sending them to the model", () => {
    expect(PROJECT_IMPORT_TEXT_LIMIT).toBeLessThanOrEqual(20_000);
  });
});
