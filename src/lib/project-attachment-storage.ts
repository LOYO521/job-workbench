import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { getAttachmentExtension } from "./project-attachments";

/**
 * 附件根目录优先级：
 * 1. 环境变量 ZHITU_UPLOAD_DIR（显式指定；兼容旧名 LUJIE_UPLOAD_DIR）；
 * 2. DATABASE_URL 同级的 uploads 目录（Docker 为 /data/uploads，桌面端为数据目录，开发机为 prisma/uploads）；
 * 3. 当前工作目录下的 uploads。
 */
export function resolveAttachmentRoot(): string {
  const override = process.env.ZHITU_UPLOAD_DIR?.trim() || process.env.LUJIE_UPLOAD_DIR?.trim();
  if (override) return path.resolve(override);
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (databaseUrl?.startsWith("file:")) {
    const filePart = databaseUrl.slice("file:".length);
    const absolute = path.isAbsolute(filePart)
      ? filePart
      : path.resolve(process.cwd(), "prisma", filePart);
    return path.join(path.dirname(absolute), "uploads");
  }
  return path.join(process.cwd(), "uploads");
}

export function buildAttachmentStorageKey(fileName: string): string {
  const extension = getAttachmentExtension(fileName);
  return extension ? `${randomUUID()}.${extension}` : randomUUID();
}

function resolveStoragePath(storageKey: string): string {
  const root = resolveAttachmentRoot();
  const target = path.resolve(root, storageKey);
  if (target !== root && !target.startsWith(`${root}${path.sep}`)) {
    throw new Error("非法的附件存储路径。");
  }
  return target;
}

export async function saveAttachmentContent(storageKey: string, data: Uint8Array | Buffer) {
  const target = resolveStoragePath(storageKey);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, data);
}

export async function readAttachmentContent(storageKey: string): Promise<Buffer> {
  return readFile(resolveStoragePath(storageKey));
}

export async function removeAttachmentContent(storageKey: string): Promise<void> {
  await rm(resolveStoragePath(storageKey), { force: true });
}

export async function removeAttachmentContents(storageKeys: string[]): Promise<void> {
  await Promise.all(storageKeys.map((key) => removeAttachmentContent(key).catch(() => undefined)));
}
