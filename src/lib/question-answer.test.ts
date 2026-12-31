import { expect, it } from "vitest";

import { parseAnswerBlocks } from "./question-answer";

it("returns no blocks for blank answers", () => {
  expect(parseAnswerBlocks("")).toEqual([]);
  expect(parseAnswerBlocks("  \n\n ")).toEqual([]);
});

it("keeps consecutive plain lines as one paragraph", () => {
  expect(parseAnswerBlocks("第一行说明\n第二行说明\n\n下一段")).toEqual([
    { type: "paragraph", text: "第一行说明\n第二行说明" },
    { type: "paragraph", text: "下一段" },
  ]);
});

it("parses bullet and numbered lists separately", () => {
  const blocks = parseAnswerBlocks("- 基于内存\n- 单线程模型\n* 高效数据结构\n1. 建立连接\n2、发送请求\n3) 返回响应");
  expect(blocks).toEqual([
    { type: "bullets", items: ["基于内存", "单线程模型", "高效数据结构"] },
    { type: "steps", items: ["建立连接", "发送请求", "返回响应"] },
  ]);
});

it("recognizes arrow chains as flow diagrams, even with a list prefix", () => {
  expect(parseAnswerBlocks("SYN -> SYN+ACK → ACK")).toEqual([
    { type: "flow", items: ["SYN", "SYN+ACK", "ACK"] },
  ]);
  expect(parseAnswerBlocks("1. 解析 → 执行 → 回收")).toEqual([
    { type: "flow", items: ["解析", "执行", "回收"] },
  ]);
});

it("keeps sentences with one arrow but long segments as paragraphs", () => {
  const sentence = "Redis 的单线程模型借助 IO 多路复用 -> 在内存中完成绝大多数读写操作";
  expect(parseAnswerBlocks(sentence)).toEqual([{ type: "paragraph", text: sentence }]);
});

it("does not treat decimals like 1.5 as numbered steps", () => {
  expect(parseAnswerBlocks("1.5 倍吞吐")).toEqual([{ type: "paragraph", text: "1.5 倍吞吐" }]);
});

it("extracts fenced code blocks and arrows inside code stay literal", () => {
  const blocks = parseAnswerBlocks("示例：\n```go\nfor i := 0; i < n; i++ {}\n```\n结束");
  expect(blocks).toEqual([
    { type: "paragraph", text: "示例：" },
    { type: "code", text: "for i := 0; i < n; i++ {}" },
    { type: "paragraph", text: "结束" },
  ]);
});

it("handles an unclosed code fence gracefully", () => {
  expect(parseAnswerBlocks("```\nA -> B")).toEqual([{ type: "code", text: "A -> B" }]);
});

it("parses markdown headings and drops horizontal rules", () => {
  const blocks = parseAnswerBlocks("##### 基本概念\n###### **1、Master 节点**\n作用说明\n---\n#### 组件介绍");
  expect(blocks).toEqual([
    { type: "heading", level: 5, text: "基本概念" },
    { type: "heading", level: 6, text: "**1、Master 节点**" },
    { type: "paragraph", text: "作用说明" },
    { type: "heading", level: 4, text: "组件介绍" },
  ]);
});

it("merges consecutive quote lines into one quote block", () => {
  expect(parseAnswerBlocks("> 第一行提示\n> 第二行提示\n\n正文")).toEqual([
    { type: "quote", text: "第一行提示\n第二行提示" },
    { type: "paragraph", text: "正文" },
  ]);
});

it("parses piped markdown tables and skips the separator row", () => {
  const blocks = parseAnswerBlocks("| 对象 | 作用 |\n| --- | --- |\n| Pod | 最小调度单元 |\n| Service | 统一访问入口 |");
  expect(blocks).toEqual([
    {
      type: "table",
      header: ["对象", "作用"],
      rows: [
        ["Pod", "最小调度单元"],
        ["Service", "统一访问入口"],
      ],
    },
  ]);
});

it("keeps piped lines without a separator row as paragraphs", () => {
  expect(parseAnswerBlocks("| 不是表格 | 只是文本 |")).toEqual([
    { type: "paragraph", text: "| 不是表格 | 只是文本 |" },
  ]);
});
