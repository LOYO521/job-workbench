"use client";

import { useMemo, useRef, useState } from "react";
import {
  CheckCheck,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  ListChecks,
  LoaderCircle,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { QuestionAnswerView } from "@/components/qbank/question-answer-view";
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
import {
  copyTextToClipboard,
  downloadProjectDocumentDocx,
  downloadTextFile,
  sanitizeDocumentFileName,
} from "@/lib/project-document-export";
import {
  mergeResumeProject,
  projectToResumeProject,
  resolveProjectResumeBullets,
} from "@/lib/project-link";
import type { ProjectQuestionDraft } from "@/lib/project-questions";
import type {
  ProjectAttachmentView,
  ProjectView,
  QuestionBankItemView,
  ResumeVersionView,
} from "@/components/app/types";

type Props = {
  items: ProjectView[];
  onItemsChange: (items: ProjectView[]) => void;
  onStatus?: (message: string) => void;
  questionItems?: QuestionBankItemView[];
  onQuestionItemsCreated?: (items: QuestionBankItemView[]) => void;
  onOpenQuestionBank?: () => void;
  resumeVersions?: ResumeVersionView[];
  onResumeVersionUpdated?: (version: ResumeVersionView) => void;
  onOpenResumeVersion?: (versionId?: string) => void;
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

function formatTimestamp(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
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

export function ProjectView({
  items,
  onItemsChange,
  onStatus,
  questionItems,
  onQuestionItemsCreated,
  onOpenQuestionBank,
  resumeVersions,
  onResumeVersionUpdated,
  onOpenResumeVersion,
}: Props) {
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
  const [documentBusyId, setDocumentBusyId] = useState<string | null>(null);
  const [questionsBusyId, setQuestionsBusyId] = useState<string | null>(null);
  const [downloadingDocxId, setDownloadingDocxId] = useState<string | null>(null);
  const [editingDocumentId, setEditingDocumentId] = useState<string | null>(null);
  const [documentDraft, setDocumentDraft] = useState("");
  const [questionDraftProjectId, setQuestionDraftProjectId] = useState<string | null>(null);
  const [questionDrafts, setQuestionDrafts] = useState<ProjectQuestionDraft[]>([]);
  const [selectedQuestions, setSelectedQuestions] = useState<number[]>([]);
  const [importingQuestions, setImportingQuestions] = useState(false);
  const [resumePanelProjectId, setResumePanelProjectId] = useState<string | null>(null);
  const [writingResumeVersionId, setWritingResumeVersionId] = useState<string | null>(null);
  const [panelNotice, setPanelNotice] = useState<{ projectId: string; text: string; error?: boolean } | null>(null);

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

  function updateLocalProject(id: string, patch: Partial<ProjectView>) {
    onItemsChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function showNotice(projectId: string, text: string, error = false) {
    setPanelNotice({ projectId, text, error });
  }

  function toggleExpanded(id: string) {
    setExpandedId((current) => (current === id ? null : id));
    setPanelNotice(null);
    if (editingDocumentId && editingDocumentId !== id) setEditingDocumentId(null);
  }

  function applyQuestionDrafts(projectId: string, drafts: ProjectQuestionDraft[]) {
    setQuestionDraftProjectId(projectId);
    setQuestionDrafts(drafts);
    setSelectedQuestions(drafts.map((_, index) => index));
  }

  function toggleQuestion(index: number) {
    setSelectedQuestions((current) =>
      current.includes(index) ? current.filter((item) => item !== index) : [...current, index],
    );
  }

  function toggleAllQuestions(total: number) {
    setSelectedQuestions((current) => (current.length >= total ? [] : Array.from({ length: total }, (_, i) => i)));
  }

  async function generateDocument(item: ProjectView) {
    if (documentBusyId) return;
    setDocumentBusyId(item.id);
    setPanelNotice(null);
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(item.id)}/document`, { method: "POST" });
      const data = (await response.json().catch(() => null)) as {
        document?: string;
        documentUpdatedAt?: string | null;
        questions?: ProjectQuestionDraft[];
        source?: string;
        message?: string;
        error?: string;
      } | null;
      if (!response.ok || !data?.document) {
        throw new Error(data?.error || "项目档案提炼失败");
      }
      updateLocalProject(item.id, {
        document: data.document,
        documentUpdatedAt: data.documentUpdatedAt ?? new Date().toISOString(),
      });
      if (editingDocumentId === item.id) setEditingDocumentId(null);
      const questions = Array.isArray(data.questions) ? data.questions : [];
      if (questions.length) applyQuestionDrafts(item.id, questions);
      const prefix = data.source === "ai" ? "已由 AI 提炼并保存项目档案" : "已按本地规则提炼并保存项目档案";
      const text = questions.length
        ? `${prefix}，并生成 ${questions.length} 道面试题草稿。`
        : `${prefix}。`;
      showNotice(item.id, data.message ? `${text} ${data.message}` : text);
      onStatus?.(prefix);
    } catch (err) {
      showNotice(item.id, err instanceof Error ? err.message : "项目档案提炼失败", true);
    } finally {
      setDocumentBusyId(null);
    }
  }

  async function saveDocument(item: ProjectView) {
    const next = documentDraft.trim();
    if (!next) {
      showNotice(item.id, "文档内容不能为空。", true);
      return;
    }
    setDocumentBusyId(item.id);
    setPanelNotice(null);
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(item.id)}/document`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ document: next }),
      });
      const data = (await response.json().catch(() => null)) as {
        document?: string;
        documentUpdatedAt?: string | null;
        error?: string;
      } | null;
      if (!response.ok || !data?.document) {
        throw new Error(data?.error || "保存项目档案失败");
      }
      updateLocalProject(item.id, {
        document: data.document,
        documentUpdatedAt: data.documentUpdatedAt ?? new Date().toISOString(),
      });
      setEditingDocumentId(null);
      showNotice(item.id, "项目档案已保存。");
      onStatus?.("项目档案已保存");
    } catch (err) {
      showNotice(item.id, err instanceof Error ? err.message : "保存项目档案失败", true);
    } finally {
      setDocumentBusyId(null);
    }
  }

  async function copyDocument(item: ProjectView) {
    if (!item.document) return;
    const ok = await copyTextToClipboard(item.document);
    showNotice(item.id, ok ? "项目档案已复制到剪贴板。" : "复制失败，请手动选择文本复制。", !ok);
  }

  function downloadMarkdown(item: ProjectView) {
    if (!item.document) return;
    downloadTextFile(sanitizeDocumentFileName(item.name, "md"), item.document);
  }

  async function downloadDocx(item: ProjectView) {
    if (!item.document) return;
    setDownloadingDocxId(item.id);
    try {
      await downloadProjectDocumentDocx(item.name, item.document);
    } catch (err) {
      showNotice(item.id, err instanceof Error ? err.message : "导出 Word 失败", true);
    } finally {
      setDownloadingDocxId(null);
    }
  }

  async function generateQuestions(item: ProjectView) {
    if (questionsBusyId) return;
    setQuestionsBusyId(item.id);
    setPanelNotice(null);
    try {
      const response = await fetch(`/api/projects/${encodeURIComponent(item.id)}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 8 }),
      });
      const data = (await response.json().catch(() => null)) as {
        questions?: ProjectQuestionDraft[];
        source?: string;
        message?: string;
        error?: string;
      } | null;
      if (!response.ok) throw new Error(data?.error || "项目题目生成失败");
      const questions = Array.isArray(data?.questions) ? data.questions : [];
      if (!questions.length) {
        showNotice(item.id, "暂未生成新的题目，可以先补充项目资料或稍后重试。");
        return;
      }
      applyQuestionDrafts(item.id, questions);
      const prefix = data?.source === "ai" ? "已生成" : "已按本地规则生成";
      showNotice(item.id, `${prefix} ${questions.length} 道面试题草稿，勾选后导入题库。`);
    } catch (err) {
      showNotice(item.id, err instanceof Error ? err.message : "项目题目生成失败", true);
    } finally {
      setQuestionsBusyId(null);
    }
  }

  async function importQuestions(item: ProjectView) {
    if (importingQuestions || questionDraftProjectId !== item.id) return;
    const selected = questionDrafts.filter((_, index) => selectedQuestions.includes(index));
    if (!selected.length) {
      showNotice(item.id, "请先勾选要导入的题目。", true);
      return;
    }
    setImportingQuestions(true);
    setPanelNotice(null);
    try {
      const response = await fetch("/api/question-bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: selected.map((draft) => ({
            question: draft.question,
            answer: draft.answer,
            category: draft.category,
            tags: draft.tags,
            source: draft.source,
            projectId: item.id,
          })),
        }),
      });
      const data = (await response.json().catch(() => null)) as {
        count?: number;
        items?: QuestionBankItemView[];
        error?: string;
      } | null;
      if (!response.ok || !Array.isArray(data?.items)) {
        throw new Error(data?.error || "导入题库失败");
      }
      onQuestionItemsCreated?.(data.items);
      const importedKeys = new Set(selected.map((draft) => draft.question.trim().toLowerCase()));
      const remaining = questionDrafts.filter((draft) => !importedKeys.has(draft.question.trim().toLowerCase()));
      setQuestionDrafts(remaining);
      setSelectedQuestions(remaining.map((_, index) => index));
      if (!remaining.length) setQuestionDraftProjectId(null);
      showNotice(item.id, `已导入 ${data.items.length} 道题到题库，并关联当前项目。`);
      onStatus?.(`已导入 ${data.items.length} 道题到题库`);
    } catch (err) {
      showNotice(item.id, err instanceof Error ? err.message : "导入题库失败", true);
    } finally {
      setImportingQuestions(false);
    }
  }

  async function writeResume(item: ProjectView, version: ResumeVersionView, mode: "upsert" | "append") {
    if (writingResumeVersionId) return;
    setWritingResumeVersionId(version.id);
    setPanelNotice(null);
    try {
      const entry = projectToResumeProject(item);
      const merged = mergeResumeProject(version.content, entry, { mode });
      const response = await fetch(`/api/resume-versions/${encodeURIComponent(version.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: merged.content }),
      });
      const data = (await response.json().catch(() => null)) as {
        version?: ResumeVersionView;
        error?: string;
      } | null;
      if (!response.ok || !data?.version) throw new Error(data?.error || "写入简历失败");
      onResumeVersionUpdated?.(data.version);
      const actionText = merged.action === "replaced" ? "已更新简历中的同名项目" : "已追加到简历项目";
      showNotice(item.id, `${actionText}「${version.name}」。`);
      onStatus?.(actionText);
    } catch (err) {
      showNotice(item.id, err instanceof Error ? err.message : "写入简历失败", true);
    } finally {
      setWritingResumeVersionId(null);
    }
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
            const notice = panelNotice?.projectId === item.id ? panelNotice : null;
            const linkedQuestions = expanded ? (questionItems ?? []).filter((q) => q.projectId === item.id) : [];
            const showDrafts = expanded && questionDraftProjectId === item.id && questionDrafts.length > 0;
            const bulletsPreview = expanded ? resolveProjectResumeBullets(item) : [];
            const docBusy = documentBusyId === item.id;
            const qBusy = questionsBusyId === item.id;
            const editingDoc = editingDocumentId === item.id;
            const resumePanelOpen = resumePanelProjectId === item.id;
            return (
              <li key={item.id} className="py-3">
                <div className="flex items-start gap-2">
                  <button
                    type="button"
                    onClick={() => toggleExpanded(item.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <p className="break-words text-sm font-medium">
                      {item.name}
                      {item.document ? (
                        <span className="ml-2 inline-flex align-middle rounded-full border border-primary/25 bg-primary-soft/50 px-2 py-0.5 text-[11px] font-normal text-primary">
                          已提炼档案
                        </span>
                      ) : null}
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
                  <div className="mt-3 space-y-3 rounded-md bg-muted/40 p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <Button size="sm" disabled={Boolean(documentBusyId)} onClick={() => void generateDocument(item)}>
                        {docBusy ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                        {docBusy ? "提炼中…" : item.document ? "重新提炼档案" : "提炼项目档案"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={Boolean(questionsBusyId)}
                        onClick={() => void generateQuestions(item)}
                      >
                        {qBusy ? <LoaderCircle className="size-4 animate-spin" /> : <ListChecks className="size-4" />}
                        {qBusy ? "出题中…" : "生成面试题"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!resumeVersions?.length}
                        title={resumeVersions?.length ? undefined : "请先在「简历」中创建简历版本"}
                        onClick={() => setResumePanelProjectId(resumePanelOpen ? null : item.id)}
                      >
                        <FileText className="size-4" />
                        {resumePanelOpen ? "收起写入简历" : "写入简历"}
                      </Button>
                      {linkedQuestions.length && onOpenQuestionBank ? (
                        <Button size="sm" variant="ghost" onClick={onOpenQuestionBank}>
                          <ExternalLink className="size-4" />
                          查看关联题目（{linkedQuestions.length}）
                        </Button>
                      ) : null}
                    </div>

                    {notice ? (
                      <p
                        role={notice.error ? "alert" : "status"}
                        className={cn("text-xs", notice.error ? "text-destructive" : "text-primary")}
                      >
                        {notice.text}
                      </p>
                    ) : null}

                    {item.document ? (
                      <div className="rounded-lg border border-primary/15 bg-surface p-3 sm:p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Button size="sm" variant="outline" onClick={() => void copyDocument(item)}>
                              <Copy className="size-3.5" />
                              复制
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => downloadMarkdown(item)}>
                              <Download className="size-3.5" />
                              Markdown
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={downloadingDocxId === item.id}
                              onClick={() => void downloadDocx(item)}
                            >
                              {downloadingDocxId === item.id ? (
                                <LoaderCircle className="size-3.5 animate-spin" />
                              ) : (
                                <Download className="size-3.5" />
                              )}
                              Word
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                if (editingDoc) {
                                  setEditingDocumentId(null);
                                  return;
                                }
                                setDocumentDraft(item.document ?? "");
                                setEditingDocumentId(item.id);
                              }}
                            >
                              <Pencil className="size-3.5" />
                              {editingDoc ? "取消编辑" : "编辑"}
                            </Button>
                          </div>
                          {item.documentUpdatedAt ? (
                            <span className="text-[11px] text-muted-foreground">
                              更新于 {formatTimestamp(item.documentUpdatedAt)}
                            </span>
                          ) : null}
                        </div>
                        {editingDoc ? (
                          <div className="space-y-2">
                            <textarea
                              value={documentDraft}
                              onChange={(event) => setDocumentDraft(event.target.value)}
                              rows={18}
                              className="w-full rounded-md border border-line bg-background p-2 font-mono text-xs leading-relaxed outline-none focus:border-primary"
                            />
                            <div className="flex gap-2">
                              <Button size="sm" disabled={docBusy} onClick={() => void saveDocument(item)}>
                                {docBusy ? "保存中…" : "保存修改"}
                              </Button>
                              <Button size="sm" variant="outline" disabled={docBusy} onClick={() => setEditingDocumentId(null)}>
                                取消
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <QuestionAnswerView answer={item.document} title="项目档案" emptyLabel="暂无档案内容" />
                        )}
                      </div>
                    ) : (
                      <p className="rounded-lg border border-dashed border-line bg-background/50 p-3 text-xs leading-relaxed text-muted-foreground">
                        还没有项目档案。点「提炼项目档案」把原始资料整理成可复用的档案文档（项目概览、核心内容、职责、亮点、量化成果、简历表述、面试讲述稿与面试追问），同时生成面试题草稿。
                      </p>
                    )}

                    {resumePanelOpen ? (
                      <div className="rounded-lg border border-line bg-surface p-3">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                            <FileText className="size-3.5" />
                            写入简历（将写入 {bulletsPreview.length} 条要点）
                          </p>
                          <button
                            type="button"
                            aria-label="关闭写入简历面板"
                            onClick={() => setResumePanelProjectId(null)}
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <X className="size-3.5" />
                          </button>
                        </div>
                        {bulletsPreview.length ? (
                          <ul className="mb-2 space-y-1 rounded-md bg-background/60 p-2">
                            {bulletsPreview.slice(0, 4).map((bullet, index) => (
                              <li key={index} className="flex gap-2 text-xs leading-relaxed text-foreground/85">
                                <span aria-hidden className="mt-[6px] size-1.5 shrink-0 rounded-full bg-primary/70" />
                                <span className="min-w-0 break-words">{bullet}</span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {resumeVersions?.length ? (
                          <ul className="space-y-1.5">
                            {resumeVersions.map((version) => (
                              <li
                                key={version.id}
                                className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-background/60 px-2 py-1.5 text-xs"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-medium" title={version.name}>{version.name}</p>
                                  <p className="text-muted-foreground">
                                    {version.content?.basics?.name ? `${version.content.basics.name} · ` : ""}
                                    更新于 {formatTimestamp(version.updatedAt)}
                                  </p>
                                </div>
                                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={Boolean(writingResumeVersionId)}
                                    onClick={() => void writeResume(item, version, "upsert")}
                                  >
                                    {writingResumeVersionId === version.id ? (
                                      <LoaderCircle className="size-3.5 animate-spin" />
                                    ) : null}
                                    更新同名项目
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    disabled={Boolean(writingResumeVersionId)}
                                    onClick={() => void writeResume(item, version, "append")}
                                  >
                                    追加
                                  </Button>
                                  {onOpenResumeVersion ? (
                                    <Button size="sm" variant="ghost" onClick={() => onOpenResumeVersion(version.id)}>
                                      打开简历
                                    </Button>
                                  ) : null}
                                </div>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-xs text-muted-foreground">还没有简历版本，请先到「简历」创建。</p>
                        )}
                      </div>
                    ) : null}

                    {showDrafts ? (
                      <div className="rounded-lg border border-line bg-surface p-3">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                            <ListChecks className="size-3.5" />
                            面试题草稿（已选 {selectedQuestions.length}/{questionDrafts.length}）
                          </p>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleAllQuestions(questionDrafts.length)}
                              className="text-xs text-primary underline-offset-2 hover:underline"
                            >
                              {selectedQuestions.length >= questionDrafts.length ? "取消全选" : "全选"}
                            </button>
                            <Button
                              size="sm"
                              disabled={importingQuestions || !selectedQuestions.length}
                              onClick={() => void importQuestions(item)}
                            >
                              {importingQuestions ? (
                                <LoaderCircle className="size-3.5 animate-spin" />
                              ) : (
                                <CheckCheck className="size-3.5" />
                              )}
                              导入题库
                            </Button>
                          </div>
                        </div>
                        <ul className="space-y-1.5">
                          {questionDrafts.map((draft, index) => (
                            <li
                              key={`${draft.question}:${index}`}
                              className="rounded-md border border-line bg-background/60 px-2 py-1.5"
                            >
                              <label className="flex items-start gap-2 text-xs">
                                <input
                                  type="checkbox"
                                  checked={selectedQuestions.includes(index)}
                                  onChange={() => toggleQuestion(index)}
                                  className="mt-0.5 size-3.5 shrink-0 accent-[var(--primary)]"
                                />
                                <span className="min-w-0 flex-1 break-words font-medium leading-relaxed text-foreground">
                                  {draft.question}
                                </span>
                              </label>
                              {draft.answer ? (
                                <details className="mt-1 pl-5 text-xs text-muted-foreground">
                                  <summary className="cursor-pointer select-none">查看参考回答</summary>
                                  <div className="mt-1 whitespace-pre-wrap leading-relaxed text-foreground/85">
                                    {draft.answer}
                                  </div>
                                </details>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {linkedQuestions.length ? (
                      <div className="rounded-lg border border-line bg-surface p-3">
                        <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                          <CheckCheck className="size-3.5" />
                          已关联题库题目（{linkedQuestions.length}）
                        </p>
                        <ul className="space-y-1">
                          {linkedQuestions.map((question) => (
                            <li
                              key={question.id}
                              className="rounded-md border border-line bg-background/60 px-2 py-1.5 text-xs"
                            >
                              <details>
                                <summary className="cursor-pointer break-words font-medium leading-relaxed text-foreground">
                                  {question.question}
                                </summary>
                                <div className="mt-2">
                                  <QuestionAnswerView
                                    answer={question.answer}
                                    title="参考回答"
                                    emptyLabel="暂无参考答案"
                                  />
                                </div>
                              </details>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    <details className="rounded-md border border-line bg-background/50 p-2.5">
                      <summary className="cursor-pointer select-none text-xs font-medium text-muted-foreground">
                        原始资料与附件（{attachments.length} 个附件）
                      </summary>
                      <div className="mt-2 space-y-2 text-sm">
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
                    </details>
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
