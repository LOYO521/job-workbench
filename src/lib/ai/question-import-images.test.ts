import { describe, expect, it, vi } from "vitest";

import { getAiProvider } from "./provider-registry";
import type { EffectiveAiSettings } from "./settings";

const { generateTextMock } = vi.hoisted(() => ({ generateTextMock: vi.fn() }));

vi.mock("ai", async (importOriginal) => ({
  ...(await importOriginal<typeof import("ai")>()),
  generateText: generateTextMock,
}));

vi.mock("node:crypto", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:crypto")>()),
  randomBytes: () => Buffer.from([0xab, 0xcd, 0xef]),
}));

import { parseQuestionImagesWithAi } from "./question-import";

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

describe("question import vision fallback", () => {
  it("returns normalized questions when the model proves it read the images", async () => {
    generateTextMock.mockResolvedValueOnce({
      finishReason: "stop",
      text: JSON.stringify({
        imageCode: "abcdef",
        items: [
          { question: "Redis 为什么快？", answer: "纯内存操作。", category: "Redis", tags: "redis、缓存", source: "" },
        ],
      }),
    });

    const items = await parseQuestionImagesWithAi({
      fileName: "扫描题库.pdf",
      images: [new Uint8Array([1, 2, 3])],
      settings,
    });

    expect(items).toHaveLength(1);
    expect(items[0].question).toBe("Redis 为什么快？");
    expect(items[0].category).toBe("redis");
    expect(items[0].source).toBe("扫描题库.pdf");
    const request = generateTextMock.mock.calls[0][0] as { messages: Array<{ content: unknown[] }> };
    expect(request.messages[0].content).toHaveLength(3);
  });

  it("rejects results from models that never saw the images", async () => {
    generateTextMock.mockResolvedValueOnce({
      finishReason: "stop",
      text: JSON.stringify({
        imageCode: "000000",
        items: [{ question: "编造的题目", answer: "" }],
      }),
    });

    await expect(
      parseQuestionImagesWithAi({
        fileName: "扫描题库.pdf",
        images: [new Uint8Array([1, 2, 3])],
        settings,
      }),
    ).rejects.toThrow("未能确认模型读到了图片");
  });
});
