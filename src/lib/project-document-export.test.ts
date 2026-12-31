import { describe, expect, it } from "vitest";

import { parseDocumentBlocks, sanitizeDocumentFileName } from "./project-document-export";

describe("project document export", () => {
  it("parses markdown archive into docx blocks", () => {
    const blocks = parseDocumentBlocks(
      [
        "# 订单中心重构 · 项目档案",
        "",
        "> 由职途项目信息库自动提炼",
        "",
        "## 一、项目概览",
        "**订单中心** 原本是单体架构。",
        "### Q1. 为什么选择 Kafka？",
        "- 解耦下单流程",
        "| 指标 | 数值 |",
        "| --- | --- |",
        "| P99 | 120ms |",
      ].join("\n"),
    );

    expect(blocks).toEqual([
      { kind: "heading", level: 1, text: "订单中心重构 · 项目档案" },
      { kind: "quote", text: "由职途项目信息库自动提炼" },
      { kind: "heading", level: 2, text: "一、项目概览" },
      { kind: "paragraph", text: "订单中心 原本是单体架构。" },
      { kind: "heading", level: 3, text: "Q1. 为什么选择 Kafka？" },
      { kind: "bullet", text: "解耦下单流程" },
      { kind: "paragraph", text: "指标 | 数值" },
      { kind: "paragraph", text: "P99 | 120ms" },
    ]);
  });

  it("sanitizes file names for downloads", () => {
    expect(sanitizeDocumentFileName("订单中心/重构: v2", "docx")).toBe("订单中心_重构_ v2-项目档案.docx");
    expect(sanitizeDocumentFileName("", "md")).toBe("项目-项目档案.md");
  });
});
