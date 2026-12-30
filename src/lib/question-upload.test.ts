import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildUploadedQuestionDrafts,
  formatQuestionBulkText,
  getQuestionUploadKind,
  QUESTION_UPLOAD_ACCEPT,
} from "./question-upload";

const parsedItems = [
  {
    question: "Redis 为什么快？",
    answer: "纯内存操作\n单线程避免锁竞争",
    category: "redis",
    tags: "redis, 缓存",
    source: "redis高频面试.md",
  },
  {
    question: "Docker 的 namespace 有哪几种？",
    answer: "pid, net, ipc, mnt, uts, user, cgroup",
    category: "docker",
    tags: "",
    source: "redis高频面试.md",
  },
];

describe("question upload formats", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("routes supported question files to the correct parser", () => {
    expect(getQuestionUploadKind("qbank.json")).toBe("json");
    expect(getQuestionUploadKind("qbank.txt")).toBe("text");
    expect(getQuestionUploadKind("qbank.md")).toBe("text");
    expect(getQuestionUploadKind("qbank.PDF")).toBe("pdf");
    expect(getQuestionUploadKind("qbank.doc")).toBe("word");
    expect(getQuestionUploadKind("qbank.docx")).toBe("word");
    expect(getQuestionUploadKind("qbank.png")).toBe(null);
    expect(getQuestionUploadKind("qbank")).toBe(null);
  });

  it("keeps the browser accept list aligned with supported formats", () => {
    for (const extension of [".pdf", ".doc", ".docx", ".txt", ".md", ".json"]) {
      expect(QUESTION_UPLOAD_ACCEPT).toContain(extension);
    }
  });

  it("uploads a local file and returns the parsed question drafts", async () => {
    const fetch = vi.fn(async () =>
      Response.json({
        fileName: "redis高频面试.md",
        items: parsedItems,
        count: parsedItems.length,
        characterCount: JSON.stringify(parsedItems).length,
        source: "ai",
        message: "题库资料整理已由 DeepSeek · deepseek-v4-flash 完成。",
      }),
    );
    vi.stubGlobal("fetch", fetch);

    const drafts = await buildUploadedQuestionDrafts(
      new File(["问：Redis 为什么快？"], "redis高频面试.md", { type: "text/markdown" }),
    );

    expect(drafts.fileName).toBe("redis高频面试.md");
    expect(drafts.items).toHaveLength(2);
    expect(drafts.items[0].question).toBe("Redis 为什么快？");
    expect(drafts.items[1].category).toBe("docker");
    expect(drafts.source).toBe("ai");
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/question-bank/import");
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(FormData);
  });

  it("surfaces the server error message when parsing fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ error: "文件不能超过 10 MB。" }, { status: 413 })),
    );

    await expect(
      buildUploadedQuestionDrafts(new File(["x"], "big.txt", { type: "text/plain" })),
    ).rejects.toThrow("文件不能超过 10 MB。");
  });

  it("rejects responses that do not include any usable question", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json({ fileName: "x.txt", items: [{ question: "  " }] })),
    );

    await expect(
      buildUploadedQuestionDrafts(new File(["x"], "x.txt", { type: "text/plain" })),
    ).rejects.toThrow("题库文件解析失败");
  });

  it("serializes drafts into the bulk-import text format", () => {
    const text = formatQuestionBulkText([
      { ...parsedItems[0], question: "Redis 为什么快？\n（高频）" },
      { question: "空的元数据题", answer: "", category: "", tags: "", source: "" },
    ]);

    const blocks = text.split("\n\n");
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toBe(
      [
        "Redis 为什么快？ （高频）",
        "纯内存操作",
        "单线程避免锁竞争",
        "分类：redis",
        "标签：redis, 缓存",
        "来源：redis高频面试.md",
      ].join("\n"),
    );
    expect(blocks[1]).toBe("空的元数据题");
  });
});
