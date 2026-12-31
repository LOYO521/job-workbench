import { mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { resolveAttachmentRoot } from "./project-attachment-storage";

const OCR_LANGUAGES = ["chi_sim", "eng"] as const;
const LANGUAGE_SOURCE_URLS = [
  (lang: string) => `https://raw.githubusercontent.com/tesseract-ocr/tessdata_fast/main/${lang}.traineddata`,
  (lang: string) => `https://fastly.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@main/${lang}.traineddata`,
];
const MIN_LANGUAGE_BYTES = 100_000;

type OcrWorker = Awaited<ReturnType<typeof import("tesseract.js").createWorker>>;

let workerPromise: Promise<OcrWorker> | null = null;
let recognizeQueue: Promise<unknown> = Promise.resolve();

// OCR 语言包缓存与上传文件同级存放（开发为 prisma/ocr，桌面端与 Docker 为各自数据目录下的 ocr）。
export function resolveOcrCacheDir() {
  return path.join(path.dirname(resolveAttachmentRoot()), "ocr");
}

export async function recognizeImages(images: Uint8Array[]) {
  if (!images.length) return "";
  const task = recognizeQueue.then(async () => {
    const worker = await getOcrWorker();
    try {
      const pages: string[] = [];
      for (const image of images) {
        const { data } = await worker.recognize(Buffer.from(image));
        pages.push(data.text);
      }
      return pages.join("\n\n");
    } catch (error) {
      await resetWorker(worker);
      throw error;
    }
  });
  recognizeQueue = task.catch(() => undefined);
  return task;
}

async function getOcrWorker() {
  if (!workerPromise) {
    workerPromise = createOcrWorker().catch((error) => {
      workerPromise = null;
      throw error;
    });
  }
  return workerPromise;
}

async function createOcrWorker() {
  const cacheDir = resolveOcrCacheDir();
  await mkdir(cacheDir, { recursive: true });
  await Promise.all(OCR_LANGUAGES.map((lang) => ensureLanguageData(lang, cacheDir)));
  const { createWorker } = await import("tesseract.js");
  return createWorker([...OCR_LANGUAGES], 1, {
    langPath: cacheDir,
    cachePath: cacheDir,
    cacheMethod: "readOnly",
    gzip: false,
    errorHandler: () => undefined,
  });
}

async function resetWorker(worker: OcrWorker) {
  workerPromise = null;
  await worker.terminate().catch(() => undefined);
}

async function ensureLanguageData(lang: string, cacheDir: string) {
  const target = path.join(cacheDir, `${lang}.traineddata`);
  if (await isUsableFile(target)) return target;
  let lastError = "";
  for (const buildUrl of LANGUAGE_SOURCE_URLS) {
    const temp = `${target}.${process.pid}.${Date.now()}.download`;
    try {
      const response = await fetch(buildUrl(lang), { signal: AbortSignal.timeout(60_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.byteLength < MIN_LANGUAGE_BYTES) throw new Error("语言数据不完整");
      await writeFile(temp, bytes);
      await rename(temp, target);
      return target;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      await rm(temp, { force: true }).catch(() => undefined);
    }
  }
  throw new Error(`OCR 语言数据（${lang}）下载失败：${lastError}`);
}

async function isUsableFile(filePath: string) {
  try {
    const info = await stat(filePath);
    return info.isFile() && info.size >= MIN_LANGUAGE_BYTES;
  } catch {
    return false;
  }
}
