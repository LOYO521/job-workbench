import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const { createWorkerMock, recognizeMock, terminateMock, workerOptions } = vi.hoisted(() => {
  const recognizeMock = vi.fn(async () => ({ data: { text: "第一页文字" } }));
  const terminateMock = vi.fn(async () => undefined);
  const workerOptions: Record<string, unknown>[] = [];
  const createWorkerMock = vi.fn(async (...args: unknown[]) => {
    workerOptions.push((args[2] ?? {}) as Record<string, unknown>);
    return { recognize: recognizeMock, terminate: terminateMock };
  });
  return { createWorkerMock, recognizeMock, terminateMock, workerOptions };
});

vi.mock("tesseract.js", () => ({ createWorker: createWorkerMock }));

let tempDir = "";

beforeEach(async () => {
  vi.resetModules();
  createWorkerMock.mockClear();
  recognizeMock.mockClear();
  terminateMock.mockClear();
  workerOptions.length = 0;
  tempDir = await mkdtemp(path.join(os.tmpdir(), "zhitu-ocr-"));
  process.env.ZHITU_UPLOAD_DIR = path.join(tempDir, "uploads");
});

afterEach(async () => {
  vi.unstubAllGlobals();
  delete process.env.ZHITU_UPLOAD_DIR;
  await rm(tempDir, { recursive: true, force: true });
});

it("downloads language data into the cache dir and joins recognized pages", async () => {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(new Uint8Array(120_000)));
  vi.stubGlobal("fetch", fetchMock);
  recognizeMock.mockResolvedValueOnce({ data: { text: "第一页" } }).mockResolvedValueOnce({ data: { text: "第二页" } });

  const { recognizeImages, resolveOcrCacheDir } = await import("./ocr");
  const result = await recognizeImages([new Uint8Array([1, 2]), new Uint8Array([3])]);

  expect(result).toBe("第一页\n\n第二页");
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(String(fetchMock.mock.calls[0][0])).toContain("chi_sim.traineddata");
  expect(String(fetchMock.mock.calls[1][0])).toContain("eng.traineddata");
  const cacheDir = resolveOcrCacheDir();
  expect(cacheDir).toBe(path.join(tempDir, "ocr"));
  expect((await readFile(path.join(cacheDir, "chi_sim.traineddata"))).byteLength).toBe(120_000);
  expect(workerOptions[0]).toMatchObject({ langPath: cacheDir, cacheMethod: "readOnly", gzip: false });
});

it("reuses cached language data instead of downloading it again", async () => {
  const fetchMock = vi.fn(async () => new Response(new Uint8Array(120_000)));
  vi.stubGlobal("fetch", fetchMock);

  const first = await import("./ocr");
  expect(await first.recognizeImages([new Uint8Array([1])])).toBe("第一页文字");
  vi.resetModules();
  const second = await import("./ocr");
  expect(await second.recognizeImages([new Uint8Array([1])])).toBe("第一页文字");

  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(createWorkerMock).toHaveBeenCalledTimes(2);
});

it("terminates the worker and retries with a fresh one after a recognition failure", async () => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(new Uint8Array(120_000))));
  recognizeMock.mockRejectedValueOnce(new Error("worker crashed")).mockResolvedValueOnce({ data: { text: "恢复" } });

  const { recognizeImages } = await import("./ocr");
  await expect(recognizeImages([new Uint8Array([1])])).rejects.toThrow("worker crashed");
  expect(terminateMock).toHaveBeenCalledTimes(1);
  expect(await recognizeImages([new Uint8Array([1])])).toBe("恢复");
  expect(createWorkerMock).toHaveBeenCalledTimes(2);
});

it("returns an empty string when there are no images", async () => {
  const { recognizeImages } = await import("./ocr");
  expect(await recognizeImages([])).toBe("");
  expect(createWorkerMock).not.toHaveBeenCalled();
});
