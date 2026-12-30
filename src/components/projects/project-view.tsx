"use client";

import { useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, LoaderCircle, Plus, Search, Trash2, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  buildUploadedProjectDraft,
  PROJECT_UPLOAD_ACCEPT,
  type ProjectImportFields,
} from "@/lib/project-upload";
import type { ProjectView } from "@/components/app/types";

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

function splitTech(stack: string) {
  return stack
    .split(/[,，、]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function ProjectView({ items, onItemsChange, onStatus }: Props) {
  const [query, setQuery] = useState("");
  const [activeTech, setActiveTech] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const uploadScopeRef = useRef<"new" | "draft">("new");
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState("");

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
      const sourceLabel = uploaded.source === "ai"
        ? "已由模型归纳，"
        : uploaded.source === "local-json"
          ? "已按 JSON 字段识别，"
          : "已按本地文本提取，";
      setUploadNote(
        `已从「${file.name}」${sourceLabel}请核对后保存。${uploaded.message ? ` ${uploaded.message}` : ""}`,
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
      await refreshItems();
      setDraft(EMPTY_DRAFT);
      setCreating(false);
      setUploadNote("");
      onStatus?.("已保存");
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  async function updateItem(id: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/projects/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadFromDraft(draft)),
      });
      if (!response.ok) throw new Error("保存失败");
      await refreshItems();
      setEditingId(null);
      setUploadNote("");
      onStatus?.("已更新");
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(item: ProjectView) {
    if (!window.confirm(`确认删除项目「${item.name}」？`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/projects/${item.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("删除失败");
      await refreshItems();
      onStatus?.("已删除");
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除失败");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(item: ProjectView) {
    setEditingId(item.id);
    setCreating(false);
    setUploadNote("");
    setDraft({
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
    });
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
      <div className="flex gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={() => void (editingId ? updateItem(editingId) : createItem())}
        >
          保存
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setCreating(false);
            setEditingId(null);
            setDraft(EMPTY_DRAFT);
            setUploadNote("");
          }}
        >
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
            placeholder="搜索项目名 / 技术栈 / 关键词"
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
              setCreating((v) => !v);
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

      {creating ? draftForm : null}
      {editingId ? draftForm : null}

      {!filtered.length ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          还没有项目。点「新增项目」手动录入，或「上传文件」从本地资料自动整理。
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {filtered.map((item) => {
            const expanded = expandedId === item.id;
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
