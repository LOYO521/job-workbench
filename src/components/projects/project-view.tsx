"use client";

import { useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, LoaderCircle, Paperclip, Plus, Search, Trash2, Upload, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  buildUploadedProjectDraft,
  PROJECT_UPLOAD_ACCEPT,
  type ProjectImportFields,
} from "@/lib/project-upload";
import {
  formatAttachmentSize,
  getProjectAttachmentPreviewKind,
  isAllowedProjectAttachment,
  PROJECT_ATTACHMENT_ACCEPT,
  PROJECT_ATTACHMENT_ALLOWED_HINT,
  PROJECT_ATTACHMENT_MAX_BYTES,
  PROJECT_ATTACHMENT_MAX_COUNT,
  projectAttachmentUrl,
  sanitizeAttachmentFileName,
} from "@/lib/project-attachments";
import type { ProjectAttachmentView, ProjectView } from "@/components/app/types";

type Props = {
  items: ProjectView[];
  onItemsChange: (items: ProjectView[]) => void;
  onStatus?: (message: string) => void;
};

type Draft = ProjectImportFields;

const EMPTY_DRAFT: Draft = {
  name: "",
  company: "",
  summary: "",
  role: "负责",
  period: "",
  techStack: "",
  description: "",
  highlights: "",
  metrics: "",
  keywords: "",
  link: "",
  sourceDoc: "",
};

const ROLES = ["负责", "参与", "主导"];
const MAX_ATTACHMENT_MB = PROJECT_ATTACHMENT_MAX_BYTES / (1024 * 1024);

function splitTech(stack: string) {
  return stack
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function fileKey(file: File) {
  return `${file.name}:${file.size}:${file.lastModified}`;
}

function draftFromItem(item: ProjectView): Draft {
  return {
    name: item.name,
    company: item.company,
    summary: item.summary,
    role: item.role,
    period: item.period,
    techStack: item.techStack,
    description: item.description,
    highlights: item.highlights,
    metrics: item.metrics,
    keywords: item.keywords,
    link: item.link,
    sourceDoc: item.sourceDoc,
  };
}

export function ProjectView({ items, onItemsChange, onStatus }: Props) {
  const [query, setQuery] = useState("");
  const [activeTech, setActiveTech] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);
  const uploadScopeRef = useRef<"new" | "draft">("new");
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState("");

  const editingItem = editingId ? items.find((item) => item.id === editingId) ?? null : null;
  const editingAttachments = editingItem?.attachments ?? [];

  const techCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      for (const tech of splitTech(item.techStack)) {
        map.set(tech, (map.get(tech) ?? 0) + 1);
      }
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeTech !== "all" && !splitTech(item.techStack).includes(activeTech)) return false;
      if (!q) return true;
      const haystack = [
        item.name, item.company, item.summary, item.role, item.period, item.techStack,
        item.description, item.highlights, item.metrics, item.keywords,
        ...(item.attachments ?? []).map((attachment) => attachment.fileName),
      ].join(" ").toLowerCase();
      return haystack.includes(q);
    });
  }, [items, query, activeTech]);

  async function refreshItems() {
    const response = await fetch("/api/projects/list");
    if (!response.ok) throw new Error("加载项目信息失败");
    const data = (await response.json()) as { items: ProjectView[] };
    onItemsChange(data.items);
  }

  function payloadFromDraft(d: Draft) {
    return {
      name: d.name.trim(),
      company: d.company.trim(),
      summary: d.summary.trim(),
      role: d.role,
      period: d.period.trim(),
      techStack: d.techStack.trim(),
      description: d.description,
      highlights: d.highlights,
      metrics: d.metrics,
      keywords: d.keywords,
      link: d.link.trim(),
      sourceDoc: d.sourceDoc.trim(),
    };
  }

  function openUpload(scope: "new" | "draft") {
    if (busy || uploading) return;
    uploadScopeRef.current = scope;
    fileInputRef.current?.click();
  }

  function appendPendingFiles(current: File[], incoming: FileList | File[]) {
    const errors: string[] = [];
    const seen = new Set(current.map(fileKey));
    const next = [...current];
    for (const file of Array.from(incoming)) {
      const key = fileKey(file);
      if (seen.has(key)) continue;
      const fileName = sanitizeAttachmentFileName(file.name);
      if (!isAllowedProjectAttachment(fileName)) {
        errors.push(`「${fileName}」格式不支持，仅支持 ${PROJECT_ATTACHMENT_ALLOWED_HINT}。`);
        continue;
      }
      if (file.size === 0) {
        errors.push(`「${fileName}」是空文件，无法上传。`);
        continue;
      }
      if (file.size > PROJECT_ATTACHMENT_MAX_BYTES) {
        errors.push(`「${fileName}」超过 ${MAX_ATTACHMENT_MB} MB 限制。`);
        continue;
      }
      if (editingAttachments.length + next.length >= PROJECT_ATTACHMENT_MAX_COUNT) {
        errors.push(`每个项目最多 ${PROJECT_ATTACHMENT_MAX_COUNT} 个附件。`);
        break;
      }
      seen.add(key);
      next.push(file);
    }
    return { next, errors };
  }

  function addPendingFiles(fileList: FileList | File[]) {
    const { next, errors } = appendPendingFiles(pendingFiles, fileList);
    setPendingFiles(next);
    if (errors.length) setError(errors.join(" "));
  }

  function removePendingFile(index: number) {
    setPendingFiles((current) => current.filter((_, i) => i !== index));
  }

  function queueSourceFile(file: File) {
    setPendingFiles((current) => {
      const key = fileKey(file);
      if (current.some((item) => fileKey(item) === key)) return current;
      if (editingAttachments.length + current.length >= PROJECT_ATTACHMENT_MAX_COUNT) return current;
      return [...current, file];
    });
  }

  async function uploadPendingAttachments(projectId: string) {
    const failedFiles: File[] = [];
    const messages: string[] = [];
    for (const file of pendingFiles) {
      const formData = new FormData();
      formData.set("file", file);
      try {
        const response = await fetch(
          `/api/projects/${encodeURIComponent(projectId)}/attachments`,
          { method: "POST", body: formData },
        );
        if (!response.ok) {
          const data = (await response.json().catch(() => null)) as { error?: string } | null;
          failedFiles.push(file);
          messages.push(`${file.name}（${data?.error || "上传失败"}）`);
        }
      } catch {
        failedFiles.push(file);
        messages.push(`${file.name}（上传失败）`);
      }
    }
    return { failedFiles, messages };
  }

  async function handleUploadFile(file: File | null) {
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (!file) return;
    setUploading(true);
    setError("");
    setUploadNote("");
    try {
      const uploaded = await buildUploadedProjectDraft(file);
      setDraft(uploaded.project);
      if (uploadScopeRef.current === "new") {
        setEditingId(null);
        setCreating(true);
      }
      queueSourceFile(file);
      const sourceLabel = uploaded.source === "ai"
        ? "已由模型归纳，"
        : uploaded.source === "local-json"
          ? "已按 JSON 字段识别，"
          : "已按本地文本提取，";
      setUploadNote(
        `已从「${file.name}」${sourceLabel}请核对后保存；原文件会作为附件随项目一起保存。${uploaded.message ? ` ${uploaded.message}` : ""}`,
      );
      onStatus?.("已解析文件，请核对后保存");
    } catch (err) {
      setError(err instanceof Error ? err.message : "文件解析失败");
    } finally {
      setUploading(false);
    }
  }

  async function createItem() {
    if (!draft.name.trim()) {
      setError("项目名称不能为空");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadFromDraft(draft)),
      });
      if (!response.ok) throw new Error("保存失败");
      const created = (await response.json()) as { item: ProjectView };
      const projectId = created.item.id;
      const { failedFiles, messages } = await uploadPendingAttachments(projectId);
      await refreshItems();
      if (failedFiles.length) {
        setDraft(draftFromItem(created.item));
        setCreating(false);
        setEditingId(projectId);
        setPendingFiles(failedFiles);
        setError(`项目已保存，但部分附件上传失败：${messages.join("；")}`);
        return;
      }
      setDraft(EMPTY_DRAFT);
      setPendingFiles([]);
      setCreating(false);
      setUploadNote("");
      onStatus?.(pendingFiles.length ? `已保存并上传 ${pendingFiles.length} 个附件` : "已保存");
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  async function updateItem(id: string) {
    if (!draft.name.trim()) {
      setError("项目名称不能为空");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadFromDraft(draft)),
      });
      if (!response.ok) throw new Error("保存失败");
      const { failedFiles, messages } = await uploadPendingAttachments(id);
      await refreshItems();
      if (failedFiles.length) {
        setPendingFiles(failedFiles);
        setError(`项目已更新，但部分附件上传失败：${messages.join("；")}`);
        return;
      }
      setEditingId(null);
      setPendingFiles([]);
      setDraft(EMPTY_DRAFT);
      setUploadNote("");
      onStatus?.(pendingFiles.length ? `已更新并上传 ${pendingFiles.length} 个附件` : "已更新");
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(item: ProjectView) {
    const attachmentCount = item.attachments?.length ?? 0;
    const confirmText = attachmentCount
      ? `确认删除项目「${item.name}」及其 ${attachmentCount} 个附件？删除后不可恢复。`
      : `确认删除项目「${item.name}」？`;
    if (!window.confirm(confirmText)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/projects/${item.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("删除失败");
      await refreshItems();
      if (editingId === item.id) {
        setEditingId(null);
        setPendingFiles([]);
        setDraft(EMPTY_DRAFT);
      }
      onStatus?.("已删除");
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除失败");
    } finally {
      setBusy(false);
    }
  }

  async function removeAttachment(projectId: string, attachment: ProjectAttachmentView) {
    if (!window.confirm(`确认删除附件「${attachment.fileName}」？`)) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/projects/${encodeURIComponent(projectId)}/attachments/${encodeURIComponent(attachment.id)}`,
        { method: "DELETE" },
      );
      if (!response.ok) throw new Error("删除附件失败");
      await refreshItems();
      onStatus?.("附件已删除");
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除附件失败");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(item: ProjectView) {
    setEditingId(item.id);
    setCreating(false);
    setUploadNote("");
    setError("");
    setPendingFiles([]);
    setDraft(draftFromItem(item));
  }

  function closeForm() {
    setCreating(false);
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
    setPendingFiles([]);
    setUploadNote("");
  }

  const draftForm = (
    <div className="mb-4 space-y-2 rounded-md border border-line p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={busy || uploading}
          onClick={() => openUpload("draft")}
        >
          {uploading ? <LoaderCircle className="size-4 animate-spin" /> : <Upload className="size-4" />}
          {uploading ? "解析中…" : "从文件填充"}
        </Button>
        <span className="text-xs text-muted-foreground">
          支持 PDF、Word、TXT、MD、JSON，解析后请核对字段
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder="项目名称 *"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
        <input
          value={draft.company}
          onChange={(e) => setDraft({ ...draft, company: e.target.value })}
          placeholder="公司名称"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
        <input
          value={draft.summary}
          onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
          placeholder="一句话简介"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
        <select
          value={draft.role}
          onChange={(e) => setDraft({ ...draft, role: e.target.value })}
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
        <input
          value={draft.period}
          onChange={(e) => setDraft({ ...draft, period: e.target.value })}
          placeholder="起止时间（2025.10-2026.12）"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
        <input
          value={draft.techStack}
          onChange={(e) => setDraft({ ...draft, techStack: e.target.value })}
          placeholder="技术栈（逗号分隔：K8s, Docker, Python）"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary sm:col-span-2"
        />
        <input
          value={draft.keywords}
          onChange={(e) => setDraft({ ...draft, keywords: e.target.value })}
          placeholder="关键词（搜索用）"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
        <input
          value={draft.link}
          onChange={(e) => setDraft({ ...draft, link: e.target.value })}
          placeholder="原文链接"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
      </div>
      <textarea
        value={draft.description}
        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        placeholder="项目描述"
        rows={3}
        className="w-full rounded-md border border-line bg-background p-2 text-sm outline-none focus:border-primary"
      />
      <textarea
        value={draft.highlights}
        onChange={(e) => setDraft({ ...draft, highlights: e.target.value })}
        placeholder="亮点 / 难点"
        rows={3}
        className="w-full rounded-md border border-line bg-background p-2 text-sm outline-none focus:border-primary"
      />
      <textarea
        value={draft.metrics}
        onChange={(e) => setDraft({ ...draft, metrics: e.target.value })}
        placeholder="关键数字（如 故障恢复 35%）"
        rows={2}
        className="w-full rounded-md border border-line bg-background p-2 text-sm outline-none focus:border-primary"
      />
      <input
        value={draft.sourceDoc}
        onChange={(e) => setDraft({ ...draft, sourceDoc: e.target.value })}
        placeholder="资料来源（文件名/出处）"
        className="h-9 w-full rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
      />
      <div className="rounded-md border border-dashed border-line p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-medium">
            <Paperclip className="size-3.5" />
            附件（{editingAttachments.length + pendingFiles.length}）
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-muted-foreground">
              支持 {PROJECT_ATTACHMENT_ALLOWED_HINT}，单个 ≤ {MAX_ATTACHMENT_MB} MB，最多 {PROJECT_ATTACHMENT_MAX_COUNT} 个
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={
                busy ||
                editingAttachments.length + pendingFiles.length >= PROJECT_ATTACHMENT_MAX_COUNT
              }
              onClick={() => attachmentInputRef.current?.click()}
            >
              <Paperclip className="size-3.5" />
              添加附件
            </Button>
          </div>
        </div>
        {editingAttachments.length || pendingFiles.length ? (
          <ul className="mt-2 space-y-1">
            {editingAttachments.map((attachment) => (
              <li key={attachment.id} className="flex items-center gap-2 rounded bg-background/60 px-2 py-1 text-xs">
                <Paperclip className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate" title={attachment.fileName}>{attachment.fileName}</span>
                <span className="shrink-0 text-muted-foreground">{formatAttachmentSize(attachment.size)}</span>
                <button
                  type="button"
                  aria-label={`删除附件 ${attachment.fileName}`}
                  disabled={busy}
                  onClick={() => editingId && void removeAttachment(editingId, attachment)}
                  className="shrink-0 text-muted-foreground hover:text-destructive disabled:opacity-50"
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
            {pendingFiles.map((file, index) => (
              <li
                key={`${fileKey(file)}:${index}`}
                className="flex items-center gap-2 rounded bg-background/60 px-2 py-1 text-xs"
              >
                <Paperclip className="size-3.5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate" title={file.name}>{file.name}</span>
                <span className="shrink-0 rounded-full border border-line px-1.5 py-0.5 text-[11px] text-muted-foreground">
                  待上传
                </span>
                <span className="shrink-0 text-muted-foreground">{formatAttachmentSize(file.size)}</span>
                <button
                  type="button"
                  aria-label={`移除待上传附件 ${file.name}`}
                  disabled={busy}
                  onClick={() => removePendingFile(index)}
                  className="shrink-0 text-muted-foreground hover:text-destructive disabled:opacity-50"
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={() => void (editingId ? updateItem(editingId) : createItem())}
        >
          {busy && pendingFiles.length ? "保存并上传中…" : "保存"}
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={closeForm}>
          取消
        </Button>
      </div>
    </div>
  );

  return (
    <section className="rounded-lg border border-line bg-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索项目名 / 技术栈 / 关键词 / 附件名"
            className="h-9 w-64 rounded-md border border-line bg-background pl-8 pr-2 text-sm outline-none focus:border-primary"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={busy || uploading}
            onClick={() => openUpload("new")}
          >
            {uploading ? <LoaderCircle className="size-4 animate-spin" /> : <Upload className="size-4" />}
            {uploading ? "解析中…" : "上传文件"}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              if (creating) {
                closeForm();
                return;
              }
              setEditingId(null);
              setCreating(true);
              setDraft(EMPTY_DRAFT);
              setPendingFiles([]);
              setUploadNote("");
            }}
          >
            <Plus className="size-4" />
            新增项目
          </Button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={PROJECT_UPLOAD_ACCEPT}
        className="hidden"
        onChange={(event) => {
          void handleUploadFile(event.target.files?.[0] ?? null);
        }}
      />
      <input
        ref={attachmentInputRef}
        type="file"
        multiple
        accept={PROJECT_ATTACHMENT_ACCEPT}
        className="hidden"
        onChange={(event) => {
          if (event.target.files) addPendingFiles(event.target.files);
          event.target.value = "";
        }}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTech("all")}
          className={cn(
            "rounded-full border px-3 py-1 text-xs",
            activeTech === "all"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-line text-muted-foreground",
          )}
        >
          全部 · {items.length}
        </button>
        {techCounts.map(([tech, count]) => (
          <button
            key={tech}
            type="button"
            onClick={() => setActiveTech(tech)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs",
              activeTech === tech
                ? "border-primary bg-primary text-primary-foreground"
                : "border-line text-muted-foreground",
            )}
          >
            {tech} · {count}
          </button>
        ))}
      </div>

      {error ? (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {(creating || editingId) && uploadNote ? (
        <p role="status" className="mb-3 text-xs text-muted-foreground">
          {uploadNote}
        </p>
      ) : null}

      {creating || editingId ? draftForm : null}

      {!filtered.length ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          还没有项目。点「新增项目」手动录入，或「上传文件」从本地资料自动整理。
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {filtered.map((item) => {
            const expanded = expandedId === item.id;
            const attachments = item.attachments ?? [];
            return (
              <li key={item.id} className="py-3">
                <div className="flex items-start gap-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : item.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="break-words text-sm font-medium">
                      {item.name}
                      <span className="ml-2 align-middle text-muted-foreground">
                        {expanded ? <ChevronUp className="inline size-4" /> : <ChevronDown className="inline size-4" />}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.company ? `${item.company} · ` : ""}
                      {item.role}
                      {item.period ? ` · ${item.period}` : ""}
                      {item.summary ? ` · ${item.summary}` : ""}
                      {attachments.length ? (
                        <span className="ml-1 inline-flex items-center gap-1 align-middle">
                          · <Paperclip className="inline size-3" /> {attachments.length}
                        </span>
                      ) : null}
                    </p>
                    {item.techStack ? (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {splitTech(item.techStack).map((tech) => (
                          <span
                            key={tech}
                            className="rounded-full border border-line px-2 py-0.5 text-xs text-muted-foreground"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </button>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => startEdit(item)}
                    >
                      编辑
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="删除"
                      disabled={busy}
                      onClick={() => void removeItem(item)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
                {expanded ? (
                  <div className="mt-3 space-y-2 rounded-md bg-muted/40 p-3 text-sm">
                    {item.description ? (
                      <div className="whitespace-pre-wrap">{item.description}</div>
                    ) : null}
                    {item.highlights ? (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">亮点 / 难点</p>
                        <div className="whitespace-pre-wrap">{item.highlights}</div>
                      </div>
                    ) : null}
                    {item.metrics ? (
                      <div>
                        <p className="text-xs font-medium text-muted-foreground">关键数字</p>
                        <div className="whitespace-pre-wrap">{item.metrics}</div>
                      </div>
                    ) : null}
                    {item.keywords ? (
                      <p className="text-xs text-muted-foreground">关键词：{item.keywords}</p>
                    ) : null}
                    {item.sourceDoc ? (
                      <p className="text-xs text-muted-foreground">资料：{item.sourceDoc}</p>
                    ) : null}
                    {item.link ? (
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-primary underline"
                      >
                        {item.link}
                      </a>
                    ) : null}
                    <div>
                      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Paperclip className="size-3.5" />
                        附件（{attachments.length}）
                      </p>
                      {attachments.length ? (
                        <ul className="mt-1.5 space-y-1">
                          {attachments.map((attachment) => {
                            const previewable = getProjectAttachmentPreviewKind(attachment.fileName) !== null;
                            return (
                              <li
                                key={attachment.id}
                                className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-background/60 px-2 py-1.5 text-xs"
                              >
                                <Paperclip className="size-3.5 shrink-0 text-muted-foreground" />
                                <span className="min-w-0 flex-1 truncate" title={attachment.fileName}>
                                  {attachment.fileName}
                                </span>
                                <span className="shrink-0 text-muted-foreground">
                                  {formatAttachmentSize(attachment.size)}
                                </span>
                                <div className="flex shrink-0 items-center gap-2">
                                  {previewable ? (
                                    <a
                                      href={projectAttachmentUrl(item.id, attachment.id, { inline: true })}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-primary underline"
                                    >
                                      预览
                                    </a>
                                  ) : null}
                                  <a
                                    href={projectAttachmentUrl(item.id, attachment.id)}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-primary underline"
                                  >
                                    下载
                                  </a>
                                  <button
                                    type="button"
                                    aria-label={`删除附件 ${attachment.fileName}`}
                                    disabled={busy}
                                    onClick={() => void removeAttachment(item.id, attachment)}
                                    className="text-muted-foreground hover:text-destructive disabled:opacity-50"
                                  >
                                    <Trash2 className="size-3.5" />
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <p className="mt-1 text-xs text-muted-foreground">暂无附件，点「编辑」后可上传附件。</p>
                      )}
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
