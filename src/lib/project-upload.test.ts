import { afterEach, describe, expect, it, vi } from "vitest";

import { buildUploadedProjectDraft, getProjectUploadKind, PROJECT_UPLOAD_ACCEPT } from "./project-upload";

const parsedProject = {
  name: "订单中心重构",
  company: "某某科技",
  summary: "订单中心微服务拆分与灰度迁移",
  role: "主导",
  period: "2025.03-2025.12",
  techStack: "Go, Redis, Kafka",
  description: "负责订单中心拆分。",
  highlights: "引入 Kafka 异步化",
  metrics: "P99 从 800ms 降到 120ms",
  keywords: "订单, 微服务",
  link: "https://example.com/order-center",
  sourceDoc: "订单中心重构.md",
};

describe("project upload formats", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("routes supported project files to the correct parser", () => {
    expect(getProjectUploadKind("project.json")).toBe("json");
    expect(getProjectUploadKind("project.txt")).toBe("text");
    expect(getProjectUploadKind("project.md")).toBe("text");
    expect(getProjectUploadKind("project.PDF")).toBe("pdf");
    expect(getProjectUploadKind("project.doc")).toBe("word");
    expect(getProjectUploadKind("project.docx")).toBe("word");
    expect(getProjectUploadKind("project.png")).toBe(null);
    expect(getProjectUploadKind("project")).toBe(null);
  });

  it("keeps the browser accept list aligned with supported formats", () => {
    for (const extension of [".pdf", ".doc", ".docx", ".txt", ".md", ".json"]) {
      expect(PROJECT_UPLOAD_ACCEPT).toContain(extension);
    }
  });

  it("uploads a local file and returns the drafted project fields", async () => {
    const fetch = vi.fn(async () =>
      Response.json({
        fileName: "订单中心重构.md",
        project: parsedProject,
        characterCount: JSON.stringify(parsedProject).length,
        source: "ai",
        message: "项目资料整理已由 DeepSeek · deepseek-v4-flash 完成。",
      }),
    );
    vi.stubGlobal("fetch", fetch);

    const draft = await buildUploadedProjectDraft(
      new File(["# 订单中心重构"], "订单中心重构.md", { type: "text/markdown" }),
    );

    expect(draft.fileName).toBe("订单中心重构.md");
    expect(draft.project.name).toBe("订单中心重构");
    expect(draft.project.techStack).toBe("Go, Redis, Kafka");
    expect(draft.source).toBe("ai");
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/projects/import");
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(FormData);
  });

  it("surfaces the server error message when parsing fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ error: "文件不能超过 10 MB。" }, { status: 413 })),
    );

    await expect(
      buildUploadedProjectDraft(new File(["x"], "big.txt", { type: "text/plain" })),
    ).rejects.toThrow("文件不能超过 10 MB。");
  });

  it("rejects responses that do not include a usable project name", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ fileName: "x.txt", project: { ...parsedProject, name: "" } })),
    );

    await expect(
      buildUploadedProjectDraft(new File(["x"], "x.txt", { type: "text/plain" })),
    ).rejects.toThrow("项目文件解析失败");
  });
});
