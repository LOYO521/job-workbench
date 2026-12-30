"use client";

import { useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ChevronDown,
  ChevronUp,
  FileUp,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  QUESTION_CATEGORIES,
  QUESTION_CATEGORY_GROUPS,
  canonicalQuestionCategory,
  isPresetQuestionCategory,
  normalizeQuestionCategory,
  questionCategoryGroupLabel,
  questionCategoryLabel,
} from "@/lib/question-categories";
import {
  buildUploadedQuestionDrafts,
  formatQuestionBulkText,
  QUESTION_UPLOAD_ACCEPT,
} from "@/lib/question-upload";
import type { QuestionBankItemView } from "@/components/app/types";

type Props = {
  items: QuestionBankItemView[];
  onItemsChange: (items: QuestionBankItemView[]) => void;
  onStatus?: (message: string) => void;
};

type Draft = {
  question: string;
  answer: string;
  category: string;
  tags: string;
  source: string;
};

const EMPTY_DRAFT: Draft = {
  question: "",
  answer: "",
  category: "general",
  tags: "",
  source: "manual",
};

const CUSTOM_CATEGORY_VALUE = "__custom__";

function parseBulkText(text: string, defaults: { category: string; source: string }): Draft[] {
  const defaultCategory = normalizeQuestionCategory(defaults.category, "general");
  const blocks = text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  const drafts: Draft[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
    if (!lines.length) continue;
    const first = lines[0].replace(/^\d+[.、)]\s*/, "");
    if (!first) continue;
    const rest = lines.slice(1);
    let category = defaultCategory;
    let tags = "";
    let source = defaults.source;

    const answerLines: string[] = [];
    for (const line of rest) {
      const catMatch = /^分类[:：]\s*(.+)$/.exec(line);
      const tagMatch = /^标签[:：]\s*(.+)$/.exec(line);
      const srcMatch = /^来源[:：]\s*(.+)$/.exec(line);
      if (catMatch) category = normalizeQuestionCategory(catMatch[1].trim(), defaultCategory);
      else if (tagMatch) tags = tagMatch[1].trim();
      else if (srcMatch) source = srcMatch[1].trim();
      else answerLines.push(line);
    }
    const answer = answerLines.join("\n");

    drafts.push({ question: first, answer, category, tags, source });
  }
  return drafts;
}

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

export function QuestionBankView({ items, onItemsChange, onStatus }: Props) {
  const t = useTranslations("qbank");
  const locale = useLocale();

  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [starredOnly, setStarredOnly] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkCategory, setBulkCategory] = useState("general");
  const [bulkSource, setBulkSource] = useState("upload");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadNote, setUploadNote] = useState("");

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeCategory !== "all" && canonicalQuestionCategory(item.category) !== activeCategory) {
        return false;
      }
      if (starredOnly && !item.starred) return false;
      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.tags.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q)
      );
    });
  }, [items, query, activeCategory, starredOnly]);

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
    setUploadNote("");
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
    setUploadNote("");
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
      setBulkText(formatQuestionBulkText(uploaded.items));
      setBulkOpen(true);
      setCreating(false);
      setEditingId(null);
      const sourceLabel = uploaded.source === "ai" ? t("uploadSourceAi") : t("uploadSourceLocal");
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

  async function bulkImport() {
    const drafts = parseBulkText(bulkText, { category: bulkCategory, source: bulkSource });
    if (!drafts.length) {
      setError(t("bulkEmpty"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/question-bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: drafts }),
      });
      if (!response.ok) throw new Error(t("saveFailed"));
      const result = (await response.json()) as { count: number };
      await refreshItems();
      setActiveCategory("all");
      setBulkText("");
      setBulkOpen(false);
      setUploadNote("");
      onStatus?.(t("bulkImported", { count: result.count }));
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

  function categoryButton(category: string, label: string, count: number) {
    const active = activeCategory === category;
    return (
      <button
        key={category}
        type="button"
        onClick={() => setActiveCategory(category)}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors",
          active
            ? "bg-primary font-medium text-primary-foreground"
            : count > 0
              ? "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              : "text-muted-foreground/60 hover:bg-muted/60 hover:text-foreground",
        )}
      >
        <span className="min-w-0 truncate">{label}</span>
        <span className="shrink-0 tabular-nums opacity-80">{count}</span>
      </button>
    );
  }

  const formOpen = creating || editingId !== null;

  return (
    <section className="rounded-lg border border-line bg-surface p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("searchPlaceholder")}
              className="h-9 w-56 rounded-md border border-line bg-background pl-8 pr-2 text-sm outline-none focus:border-primary"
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
          <Button
            variant="outline"
            size="sm"
            onClick={() => setBulkOpen((value) => !value)}
          >
            <Upload className="size-4" />
            {t("bulkImport")}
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
        <p role="alert" className="mb-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {uploadNote ? (
        <p role="status" className="mb-3 text-xs text-muted-foreground">
          {uploadNote}
        </p>
      ) : null}

      <div className="flex flex-col gap-4 lg:flex-row">
        <aside className="shrink-0 lg:w-56">
          <p className="mb-1.5 px-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {t("categories")}
          </p>
          <nav className="max-h-[32rem] space-y-3 overflow-y-auto pr-1" aria-label={t("categories")}>
            <div className="space-y-0.5">
              {categoryButton("all", t("allCategories"), items.length)}
            </div>
            {QUESTION_CATEGORY_GROUPS.map((group) => (
              <div key={group.id} className="space-y-0.5">
                <p className="px-1 pb-0.5 text-[11px] font-medium text-muted-foreground">
                  {questionCategoryGroupLabel(group.id, locale)}
                </p>
                {QUESTION_CATEGORIES.filter((category) => category.group === group.id).map((category) =>
                  categoryButton(
                    category.id,
                    questionCategoryLabel(category.id, locale),
                    counts.get(category.id) ?? 0,
                  ),
                )}
              </div>
            ))}
            {customCategories.length ? (
              <div className="space-y-0.5">
                <p className="px-1 pb-0.5 text-[11px] font-medium text-muted-foreground">
                  {t("categoryGroupCustom")}
                </p>
                {customCategories.map((category) =>
                  categoryButton(category, category, counts.get(category) ?? 0),
                )}
              </div>
            ) : null}
          </nav>
        </aside>

        <div className="min-w-0 flex-1">
          {formOpen ? (
            <div className="mb-4 space-y-2 rounded-md border border-line p-3">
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

          {bulkOpen ? (
            <div className="mb-4 space-y-2 rounded-md border border-line p-3">
              <p className="text-xs text-muted-foreground">{t("bulkHint")}</p>
              <textarea
                value={bulkText}
                onChange={(event) => setBulkText(event.target.value)}
                rows={6}
                placeholder={t("bulkPlaceholder")}
                className="w-full rounded-md border border-line bg-background p-2 font-mono text-xs outline-none focus:border-primary"
              />
              <div className="flex flex-wrap gap-2">
                <CategoryPicker
                  key={`bulk-${bulkOpen ? "open" : "closed"}`}
                  value={bulkCategory}
                  onChange={setBulkCategory}
                  customCategories={customCategories}
                />
                <input
                  value={bulkSource}
                  onChange={(event) => setBulkSource(event.target.value)}
                  placeholder={t("sourcePlaceholder")}
                  className="h-9 w-40 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
                />
                <Button size="sm" disabled={busy || uploading} onClick={() => void bulkImport()}>
                  {t("import")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setBulkOpen(false);
                    setUploadNote("");
                  }}
                >
                  {t("cancel")}
                </Button>
              </div>
            </div>
          ) : null}

          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium">
              {activeLabel}
              <span className="ml-1.5 text-xs font-normal text-muted-foreground">· {filtered.length}</span>
            </h2>
          </div>

          {!filtered.length ? (
            <p className="py-10 text-center text-sm text-muted-foreground">{emptyMessage}</p>
          ) : (
            <ul className="divide-y divide-line">
              {filtered.map((item) => {
                const expanded = expandedId === item.id;
                const category = canonicalQuestionCategory(item.category);
                return (
                  <li key={item.id} className="py-3">
                    <div className="flex items-start gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedId(expanded ? null : item.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p className="break-words text-sm font-medium">
                          {item.question}
                          <span className="ml-2 align-middle text-muted-foreground">
                            {expanded ? <ChevronUp className="inline size-4" /> : <ChevronDown className="inline size-4" />}
                          </span>
                        </p>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                          <span className="rounded-full border border-line px-2 py-0.5 text-[11px]">
                            {questionCategoryLabel(category, locale)}
                          </span>
                          {item.tags ? <span>{item.tags}</span> : null}
                          {item.source ? <span>· {item.source}</span> : null}
                        </p>
                      </button>
                      <div className="flex shrink-0 gap-1">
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
                      <div className="mt-3 whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-sm">
                        {item.answer || t("noAnswer")}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
