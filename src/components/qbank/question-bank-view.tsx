"use client";

import { useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ChevronDown,
  ChevronUp,
  FileUp,
  FolderKanban,
  FolderOpen,
  Inbox,
  Layers3,
  Library,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Star,
  Tag,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { QuestionAnswerView } from "@/components/qbank/question-answer-view";
import { questionGroupVisual } from "@/components/qbank/question-visuals";
import { cn } from "@/lib/utils";
import {
  QUESTION_CATEGORIES,
  QUESTION_CATEGORY_GROUPS,
  canonicalQuestionCategory,
  isPresetQuestionCategory,
  normalizeQuestionCategory,
  questionCategoryGroupId,
  questionCategoryGroupLabel,
  questionCategoryLabel,
} from "@/lib/question-categories";
import {
  buildUploadedQuestionDrafts,
  QUESTION_UPLOAD_ACCEPT,
  type QuestionImportFields,
} from "@/lib/question-upload";
import type { ProjectView, QuestionBankItemView } from "@/components/app/types";

type Props = {
  items: QuestionBankItemView[];
  onItemsChange: (items: QuestionBankItemView[]) => void;
  onStatus?: (message: string) => void;
  projects?: ProjectView[];
  onOpenProjects?: () => void;
};

type Draft = {
  question: string;
  answer: string;
  category: string;
  tags: string;
  source: string;
};

type QuestionDraftItem = QuestionImportFields & { id: string };

const EMPTY_DRAFT: Draft = {
  question: "",
  answer: "",
  category: "general",
  tags: "",
  source: "manual",
};

const CUSTOM_CATEGORY_VALUE = "__custom__";

function CategoryPicker({
  value,
  onChange,
  customCategories,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  customCategories: string[];
  className?: string;
}) {
  const t = useTranslations("qbank");
  const locale = useLocale();
  const canonical = canonicalQuestionCategory(value);
  const preset = isPresetQuestionCategory(canonical);
  const [customMode, setCustomMode] = useState(!preset && canonical !== "general");
  const [customText, setCustomText] = useState(preset ? "" : canonical);
  const showCustomInput = customMode || !preset;
  const inputValue = customMode ? customText : preset ? "" : canonical;

  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-2", className)}>
      <select
        aria-label={t("categoryPlaceholder")}
        value={showCustomInput ? CUSTOM_CATEGORY_VALUE : canonical}
        onChange={(event) => {
          const next = event.target.value;
          if (next === CUSTOM_CATEGORY_VALUE) {
            setCustomMode(true);
            setCustomText("");
            onChange("");
            return;
          }
          setCustomMode(false);
          onChange(next);
        }}
        className="h-9 w-44 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
      >
        {QUESTION_CATEGORY_GROUPS.map((group) => (
          <optgroup key={group.id} label={questionCategoryGroupLabel(group.id, locale)}>
            {QUESTION_CATEGORIES.filter((category) => category.group === group.id).map((category) => (
              <option key={category.id} value={category.id}>
                {questionCategoryLabel(category.id, locale)}
              </option>
            ))}
          </optgroup>
        ))}
        {customCategories.length ? (
          <optgroup label={t("categoryGroupCustom")}>
            {customCategories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </optgroup>
        ) : null}
        <option value={CUSTOM_CATEGORY_VALUE}>{t("categoryCustomOption")}</option>
      </select>
      {showCustomInput ? (
        <input
          value={inputValue}
          onChange={(event) => {
            setCustomMode(true);
            setCustomText(event.target.value);
            onChange(event.target.value);
          }}
          placeholder={t("categoryCustomPlaceholder")}
          maxLength={40}
          className="h-9 min-w-0 flex-1 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
      ) : null}
    </div>
  );
}

export function QuestionBankView({ items, onItemsChange, onStatus, projects, onOpenProjects }: Props) {
  const t = useTranslations("qbank");
  const locale = useLocale();

  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [starredOnly, setStarredOnly] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState("");
  const [draftItems, setDraftItems] = useState<QuestionDraftItem[]>([]);
  const importableCount = draftItems.filter((item) => item.question.trim()).length;

  const counts = useMemo(() => {
    const counter = new Map<string, number>();
    for (const item of items) {
      const key = canonicalQuestionCategory(item.category);
      counter.set(key, (counter.get(key) ?? 0) + 1);
    }
    return counter;
  }, [items]);

  const customCategories = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      const category = canonicalQuestionCategory(item.category);
      if (!isPresetQuestionCategory(category)) set.add(category);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [items]);

  const groupCounts = useMemo(() => {
    const counter = new Map<string, number>();
    for (const item of items) {
      const group = questionCategoryGroupId(item.category);
      counter.set(group, (counter.get(group) ?? 0) + 1);
    }
    return counter;
  }, [items]);

  const coveredCategoryCount = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) set.add(canonicalQuestionCategory(item.category));
    return set.size;
  }, [items]);

  const starredCount = useMemo(() => items.filter((item) => item.starred).length, [items]);

  const projectNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const project of projects ?? []) map.set(project.id, project.name);
    return map;
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeCategory !== "all" && canonicalQuestionCategory(item.category) !== activeCategory) {
        return false;
      }
      if (starredOnly && !item.starred) return false;
      if (!q) return true;
      const projectName = item.projectId ? projectNames.get(item.projectId) ?? "" : "";
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.tags.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q) ||
        projectName.toLowerCase().includes(q)
      );
    });
  }, [items, query, activeCategory, starredOnly, projectNames]);

  const activeLabel =
    activeCategory === "all"
      ? t("allCategories")
      : isPresetQuestionCategory(activeCategory)
        ? questionCategoryLabel(activeCategory, locale)
        : activeCategory;

  const emptyMessage =
    items.length === 0
      ? t("empty")
      : query.trim() || starredOnly
        ? t("emptySearch")
        : t("emptyCategory");

  async function refreshItems() {
    const response = await fetch("/api/question-bank/list");
    if (!response.ok) throw new Error(t("loadFailed"));
    const data = (await response.json()) as { items: QuestionBankItemView[] };
    onItemsChange(data.items);
  }

  function startCreate() {
    setCreating(true);
    setEditingId(null);
    setError("");
    setDraft({
      ...EMPTY_DRAFT,
      category: activeCategory !== "all" ? activeCategory : "general",
    });
  }

  function startEdit(item: QuestionBankItemView) {
    setCreating(false);
    setEditingId(item.id);
    setExpandedId(item.id);
    setError("");
    setDraft({
      question: item.question,
      answer: item.answer,
      category: canonicalQuestionCategory(item.category),
      tags: item.tags,
      source: item.source,
    });
  }

  function closeForm() {
    setCreating(false);
    setEditingId(null);
    setDraft(EMPTY_DRAFT);
  }

  async function createItem() {
    if (!draft.question.trim()) {
      setError(t("questionRequired"));
      return;
    }
    setBusy(true);
    setError("");
    const category = normalizeQuestionCategory(draft.category, "general");
    try {
      const response = await fetch("/api/question-bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: draft.question.trim(),
          answer: draft.answer,
          category,
          tags: draft.tags.trim(),
          source: draft.source.trim() || "manual",
        }),
      });
      if (!response.ok) throw new Error(t("saveFailed"));
      await refreshItems();
      setActiveCategory(category);
      setDraft(EMPTY_DRAFT);
      setCreating(false);
      onStatus?.(t("saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function updateItem(id: string) {
    if (!draft.question.trim()) {
      setError(t("questionRequired"));
      return;
    }
    setBusy(true);
    setError("");
    const category = normalizeQuestionCategory(draft.category, "general");
    try {
      const response = await fetch(`/api/question-bank/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: draft.question.trim(),
          answer: draft.answer,
          category,
          tags: draft.tags.trim(),
          source: draft.source.trim() || "manual",
        }),
      });
      if (!response.ok) throw new Error(t("saveFailed"));
      await refreshItems();
      setActiveCategory(category);
      closeForm();
      onStatus?.(t("updated"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function handleUploadFile(file: File | null) {
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (!file) return;
    setUploading(true);
    setError("");
    setUploadNote("");
    try {
      const uploaded = await buildUploadedQuestionDrafts(file);
      const stamp = Date.now();
      setDraftItems(uploaded.items.map((item, index) => ({ ...item, id: `${stamp}-${index}` })));
      setCreating(false);
      setEditingId(null);
      const sourceLabel =
        uploaded.source === "ai" || uploaded.source === "ai-vision"
          ? t("uploadSourceAi")
          : t("uploadSourceLocal");
      setUploadNote(
        `${t("uploadNote", { fileName: file.name, count: uploaded.items.length })}${sourceLabel}${uploaded.message ? ` ${uploaded.message}` : ""}`,
      );
      onStatus?.(t("uploaded", { count: uploaded.items.length }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("uploadFailed"));
    } finally {
      setUploading(false);
    }
  }

  function updateDraftItem(id: string, patch: Partial<QuestionImportFields>) {
    setDraftItems((items) => items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function removeDraftItem(id: string) {
    setDraftItems((items) => items.filter((item) => item.id !== id));
  }

  function discardDrafts() {
    setDraftItems([]);
    setUploadNote("");
    setError("");
  }

  async function importDrafts() {
    const payload = draftItems
      .filter((item) => item.question.trim())
      .map((item) => ({
        question: item.question.trim(),
        answer: item.answer,
        category: normalizeQuestionCategory(item.category, "general"),
        tags: item.tags.trim(),
        source: item.source.trim() || "upload",
      }));
    if (!payload.length) {
      setError(t("noDrafts"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/question-bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: payload }),
      });
      if (!response.ok) throw new Error(t("saveFailed"));
      const result = (await response.json()) as { count: number };
      await refreshItems();
      setActiveCategory("all");
      setDraftItems([]);
      setUploadNote("");
      onStatus?.(t("imported", { count: result.count }));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function toggleStar(item: QuestionBankItemView) {
    setBusy(true);
    try {
      const response = await fetch(`/api/question-bank/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ starred: !item.starred }),
      });
      if (!response.ok) throw new Error(t("saveFailed"));
      await refreshItems();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(item: QuestionBankItemView) {
    if (!window.confirm(t("deleteConfirm"))) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/question-bank/${item.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error(t("saveFailed"));
      await refreshItems();
      if (editingId === item.id) closeForm();
      onStatus?.(t("deleted"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  function categoryChip(category: string, label: string, count: number) {
    const active = activeCategory === category;
    return (
      <button
        key={category}
        type="button"
        onClick={() => setActiveCategory(category)}
        aria-pressed={active}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
          active
            ? "border-primary bg-primary font-medium text-primary-foreground shadow-xs"
            : count > 0
              ? "border-line bg-surface text-foreground hover:border-primary/50 hover:bg-primary-soft/40"
              : "border-line/70 bg-transparent text-muted-foreground/70 hover:border-primary/40 hover:text-foreground",
        )}
      >
        <span className="max-w-52 truncate">{label}</span>
        <span
          className={cn(
            "rounded-full px-1.5 text-[11px] leading-4 tabular-nums",
            active ? "bg-white/20 text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          {count}
        </span>
      </button>
    );
  }

  const formOpen = creating || editingId !== null;

  const customVisual = questionGroupVisual("custom");
  const CustomGroupIcon = customVisual.icon;
  const stats = [
    {
      key: "total",
      icon: Library,
      label: t("statTotal"),
      value: items.length,
      tile: "border-primary/25 bg-primary-soft/60 text-primary",
    },
    {
      key: "categories",
      icon: FolderOpen,
      label: t("statCategories"),
      value: coveredCategoryCount,
      tile: "border-amber-200 bg-amber-50 text-amber-600 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300",
    },
    {
      key: "starred",
      icon: Star,
      label: t("statStarred"),
      value: starredCount,
      tile: "border-sky-200 bg-sky-50 text-sky-600 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300",
    },
  ];

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line bg-surface p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("searchPlaceholder")}
                className="h-9 w-56 rounded-md border border-line bg-background pl-8 pr-2 text-sm outline-none focus:border-primary sm:w-64"
              />
            </div>
            <Button
              variant={starredOnly ? "default" : "outline"}
              size="sm"
              onClick={() => setStarredOnly((value) => !value)}
            >
              <Star className="size-4" />
              {t("starredOnly")}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy || uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? <LoaderCircle className="size-4 animate-spin" /> : <FileUp className="size-4" />}
              {uploading ? t("uploading") : t("uploadFile")}
            </Button>
            <Button size="sm" onClick={() => (creating ? closeForm() : startCreate())}>
              <Plus className="size-4" />
              {creating ? t("cancel") : t("addQuestion")}
            </Button>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept={QUESTION_UPLOAD_ACCEPT}
          className="hidden"
          onChange={(event) => {
            void handleUploadFile(event.target.files?.[0] ?? null);
          }}
        />

        {error ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}

        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          {stats.map((stat) => (
            <div
              key={stat.key}
              className="flex items-center gap-2.5 rounded-xl border border-line bg-surface-low/50 px-3 py-2.5"
            >
              <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg border", stat.tile)}>
                <stat.icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-base font-semibold leading-none tabular-nums">{stat.value}</p>
                <p className="mt-1 truncate text-[11px] text-muted-foreground">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-xl border border-line bg-surface-low/50 p-3 sm:p-4">
          <p className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Layers3 className="size-3.5 text-primary" />
            {t("categories")}
          </p>
          <nav className="space-y-2.5" aria-label={t("categories")}>
            <div className="flex flex-wrap gap-1.5">
              {categoryChip("all", t("allCategories"), items.length)}
            </div>
            {QUESTION_CATEGORY_GROUPS.map((group) => {
              const visual = questionGroupVisual(group.id);
              const GroupIcon = visual.icon;
              return (
                <div key={group.id} className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-3">
                  <div className="flex w-44 shrink-0 items-center gap-2 sm:pt-1">
                    <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-md border", visual.tile)}>
                      <GroupIcon className="size-3.5" />
                    </span>
                    <span className="truncate text-xs font-medium text-foreground/80">
                      {questionCategoryGroupLabel(group.id, locale)}
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                      {groupCounts.get(group.id) ?? 0}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUESTION_CATEGORIES.filter((category) => category.group === group.id).map((category) =>
                      categoryChip(
                        category.id,
                        questionCategoryLabel(category.id, locale),
                        counts.get(category.id) ?? 0,
                      ),
                    )}
                  </div>
                </div>
              );
            })}
            {customCategories.length ? (
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:gap-3">
                <div className="flex w-44 shrink-0 items-center gap-2 sm:pt-1">
                  <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-md border", customVisual.tile)}>
                    <CustomGroupIcon className="size-3.5" />
                  </span>
                  <span className="truncate text-xs font-medium text-foreground/80">{t("categoryGroupCustom")}</span>
                  <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
                    {groupCounts.get("custom") ?? 0}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {customCategories.map((category) => categoryChip(category, category, counts.get(category) ?? 0))}
                </div>
              </div>
            ) : null}
          </nav>
        </div>
      </section>
          {formOpen ? (
            <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 shadow-xs">
              <p className="text-xs font-medium text-muted-foreground">
                {editingId ? t("editQuestion") : t("addQuestion")}
              </p>
              <textarea
                value={draft.question}
                onChange={(event) => setDraft({ ...draft, question: event.target.value })}
                placeholder={t("questionPlaceholder")}
                rows={2}
                className="w-full rounded-md border border-line bg-background p-2 text-sm outline-none focus:border-primary"
              />
              <textarea
                value={draft.answer}
                onChange={(event) => setDraft({ ...draft, answer: event.target.value })}
                placeholder={t("answerPlaceholder")}
                rows={4}
                className="w-full rounded-md border border-line bg-background p-2 text-sm outline-none focus:border-primary"
              />
              <div className="flex flex-wrap gap-2">
                <CategoryPicker
                  key={editingId ?? (creating ? "create" : "closed")}
                  value={draft.category}
                  onChange={(value) => setDraft({ ...draft, category: value })}
                  customCategories={customCategories}
                  className="w-full sm:w-auto"
                />
                <input
                  value={draft.tags}
                  onChange={(event) => setDraft({ ...draft, tags: event.target.value })}
                  placeholder={t("tagsPlaceholder")}
                  className="h-9 min-w-0 flex-1 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
                />
                <input
                  value={draft.source}
                  onChange={(event) => setDraft({ ...draft, source: event.target.value })}
                  placeholder={t("sourcePlaceholder")}
                  className="h-9 w-40 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => void (editingId ? updateItem(editingId) : createItem())}
                >
                  {t("save")}
                </Button>
                <Button size="sm" variant="outline" onClick={closeForm}>
                  {t("cancel")}
                </Button>
              </div>
            </div>
          ) : null}

          {draftItems.length ? (
            <div className="space-y-2 rounded-2xl border border-line bg-surface p-4 shadow-xs">
              {uploadNote ? (
                <p role="status" className="text-xs text-muted-foreground">
                  {uploadNote}
                </p>
              ) : null}
              <ul className="max-h-96 space-y-2 overflow-y-auto pr-1">
                {draftItems.map((item) => (
                  <li key={item.id} className="space-y-2 rounded-md border border-line bg-background p-2">
                    <div className="flex items-start gap-2">
                      <textarea
                        value={item.question}
                        onChange={(event) => updateDraftItem(item.id, { question: event.target.value })}
                        placeholder={t("questionPlaceholder")}
                        rows={1}
                        className="min-h-9 w-full flex-1 resize-y rounded-md border border-line bg-surface p-2 text-sm font-medium outline-none focus:border-primary"
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={t("removeDraft")}
                        disabled={busy || uploading}
                        onClick={() => removeDraftItem(item.id)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                    <textarea
                      value={item.answer}
                      onChange={(event) => updateDraftItem(item.id, { answer: event.target.value })}
                      placeholder={t("answerPlaceholder")}
                      rows={3}
                      className="w-full rounded-md border border-line bg-surface p-2 text-sm outline-none focus:border-primary"
                    />
                    <div className="flex flex-wrap gap-2">
                      <CategoryPicker
                        key={`draft-${item.id}`}
                        value={item.category}
                        onChange={(value) => updateDraftItem(item.id, { category: value })}
                        customCategories={customCategories}
                        className="w-full sm:w-auto"
                      />
                      <input
                        value={item.tags}
                        onChange={(event) => updateDraftItem(item.id, { tags: event.target.value })}
                        placeholder={t("tagsPlaceholder")}
                        className="h-9 min-w-0 flex-1 rounded-md border border-line bg-surface px-2 text-sm outline-none focus:border-primary"
                      />
                      <input
                        value={item.source}
                        onChange={(event) => updateDraftItem(item.id, { source: event.target.value })}
                        placeholder={t("sourcePlaceholder")}
                        className="h-9 w-40 rounded-md border border-line bg-surface px-2 text-sm outline-none focus:border-primary"
                      />
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={busy || uploading || importableCount === 0}
                  onClick={() => void importDrafts()}
                >
                  {t("importCount", { count: importableCount })}
                </Button>
                <Button size="sm" variant="outline" disabled={busy || uploading} onClick={discardDrafts}>
                  {t("cancel")}
                </Button>
              </div>
            </div>
          ) : null}

      <div className="flex items-center justify-between gap-2 px-1">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <span className="break-words">{activeLabel}</span>
          <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-normal tabular-nums text-muted-foreground">
            {filtered.length}
          </span>
        </h2>
      </div>

      {!filtered.length ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line bg-surface-low/40 px-6 py-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <Inbox className="size-5" />
          </span>
          <p className="max-w-sm text-sm text-muted-foreground">{emptyMessage}</p>
          {items.length === 0 ? (
            <div className="flex flex-wrap justify-center gap-2">
              <Button size="sm" onClick={startCreate}>
                <Plus className="size-4" />
                {t("addQuestion")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={busy || uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploading ? <LoaderCircle className="size-4 animate-spin" /> : <FileUp className="size-4" />}
                {uploading ? t("uploading") : t("uploadFile")}
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <ul className="space-y-3">
          {filtered.map((item) => {
            const expanded = expandedId === item.id;
            const category = canonicalQuestionCategory(item.category);
            const visual = questionGroupVisual(questionCategoryGroupId(category));
            const CategoryIcon = visual.icon;
            const tagList = item.tags
              .split(/[,，、]/)
              .map((tag) => tag.trim())
              .filter(Boolean);
            const linkedProject = item.projectId ? projectNames.get(item.projectId) : undefined;
            return (
              <li
                key={item.id}
                className={cn(
                  "rounded-2xl border bg-surface transition-all",
                  expanded ? "border-primary/40 shadow-sm" : "border-line hover:border-primary/30 hover:shadow-xs",
                )}
              >
                <div className="flex items-start gap-2 p-4">
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : item.id)}
                    aria-expanded={expanded}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl border",
                        visual.tile,
                      )}
                    >
                      <CategoryIcon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-sm font-medium leading-relaxed">{item.question}</span>
                      <span className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-2 py-0.5",
                            visual.chip,
                          )}
                        >
                          <CategoryIcon className="size-3" />
                          {questionCategoryLabel(category, locale)}
                        </span>
                        {tagList.map((tag, tagIndex) => (
                          <span
                            key={`${tag}-${tagIndex}`}
                            className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-muted-foreground"
                          >
                            <Tag className="size-2.5" />
                            {tag}
                          </span>
                        ))}
                        {linkedProject ? (
                          <span
                            title={`关联项目：${linkedProject}`}
                            className="inline-flex max-w-48 items-center gap-1 rounded-full border border-primary/25 bg-primary-soft/50 px-2 py-0.5 text-primary"
                          >
                            <FolderKanban className="size-3 shrink-0" />
                            <span className="truncate">{linkedProject}</span>
                          </span>
                        ) : null}
                        {item.source ? <span className="truncate">· {item.source}</span> : null}
                      </span>
                    </span>
                    <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                    </span>
                  </button>
                  <div className="flex shrink-0 gap-0.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t("edit")}
                      disabled={busy}
                      onClick={() => startEdit(item)}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t("toggleStar")}
                      disabled={busy}
                      onClick={() => void toggleStar(item)}
                    >
                      <Star className={cn("size-4", item.starred && "fill-current text-yellow-500")} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t("delete")}
                      disabled={busy}
                      onClick={() => void removeItem(item)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
                {expanded ? (
                  <div className="border-t border-line/70 bg-surface-low/60 px-3 py-3 sm:px-12 sm:py-4">
                    <div className="rounded-xl border border-line/70 bg-surface px-4 py-3.5 shadow-xs sm:px-5 sm:py-4">
                      <QuestionAnswerView answer={item.answer} title={t("answerTitle")} emptyLabel={t("noAnswer")} />
                      {linkedProject && onOpenProjects ? (
                        <button
                          type="button"
                          onClick={onOpenProjects}
                          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                        >
                          <FolderKanban className="size-3.5" />
                          前往项目信息库查看「{linkedProject}」
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
