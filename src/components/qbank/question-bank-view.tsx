"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp, Plus, Search, Star, Trash2, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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
  category: "docker",
  tags: "",
  source: "manual",
};

function parseBulkText(text: string, defaults: { category: string; source: string }): Draft[] {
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
    let answer = "";
    let category = defaults.category;
    let tags = "";
    let source = defaults.source;

    const answerLines: string[] = [];
    for (const line of rest) {
      const catMatch = /^分类[:：]\s*(.+)$/.exec(line);
      const tagMatch = /^标签[:：]\s*(.+)$/.exec(line);
      const srcMatch = /^来源[:：]\s*(.+)$/.exec(line);
      if (catMatch) category = catMatch[1].trim();
      else if (tagMatch) tags = tagMatch[1].trim();
      else if (srcMatch) source = srcMatch[1].trim();
      else answerLines.push(line);
    }
    answer = answerLines.join("\n");

    drafts.push({ question: first, answer, category, tags, source });
  }
  return drafts;
}

export function QuestionBankView({ items, onItemsChange, onStatus }: Props) {
  const t = useTranslations("qbank");

  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [starredOnly, setStarredOnly] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkCategory, setBulkCategory] = useState("docker");
  const [bulkSource, setBulkSource] = useState("upload");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const categories = useMemo(() => {
    const counter = new Map<string, number>();
    for (const item of items) {
      const key = item.category || "general";
      counter.set(key, (counter.get(key) ?? 0) + 1);
    }
    return Array.from(counter.entries()).sort((a, b) => b[1] - a[1]);
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeCategory !== "all" && (item.category || "general") !== activeCategory) return false;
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

  async function refreshItems() {
    const response = await fetch("/api/question-bank/list");
    if (!response.ok) throw new Error(t("loadFailed"));
    const data = (await response.json()) as { items: QuestionBankItemView[] };
    onItemsChange(data.items);
  }

  async function createItem() {
    if (!draft.question.trim()) {
      setError(t("questionRequired"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/question-bank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: draft.question.trim(),
          answer: draft.answer,
          category: draft.category.trim() || "general",
          tags: draft.tags.trim(),
          source: draft.source.trim() || "manual",
        }),
      });
      if (!response.ok) throw new Error(t("saveFailed"));
      await refreshItems();
      setDraft(EMPTY_DRAFT);
      setCreating(false);
      onStatus?.(t("saved"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("saveFailed"));
    } finally {
      setBusy(false);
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
      setBulkText("");
      setBulkOpen(false);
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
      onStatus?.(t("deleted"));
    } catch (err) {
      setError(err instanceof Error ? err.message : t("saveFailed"));
    } finally {
      setBusy(false);
    }
  }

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
          <Button variant="outline" size="sm" onClick={() => setBulkOpen((value) => !value)}>
            <Upload className="size-4" />
            {t("bulkImport")}
          </Button>
          <Button size="sm" onClick={() => setCreating((value) => !value)}>
            <Plus className="size-4" />
            {t("addQuestion")}
          </Button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveCategory("all")}
          className={cn(
            "rounded-full border px-3 py-1 text-xs",
            activeCategory === "all"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-line text-muted-foreground",
          )}
        >
          {t("allCategories")} · {items.length}
        </button>
        {categories.map(([category, count]) => (
          <button
            key={category}
            type="button"
            onClick={() => setActiveCategory(category)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs",
              activeCategory === category
                ? "border-primary bg-primary text-primary-foreground"
                : "border-line text-muted-foreground",
            )}
          >
            {category} · {count}
          </button>
        ))}
      </div>

      {error ? (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {creating ? (
        <div className="mb-4 space-y-2 rounded-md border border-line p-3">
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
            <input
              value={draft.category}
              onChange={(event) => setDraft({ ...draft, category: event.target.value })}
              placeholder={t("categoryPlaceholder")}
              className="h-9 w-32 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
            />
            <input
              value={draft.tags}
              onChange={(event) => setDraft({ ...draft, tags: event.target.value })}
              placeholder={t("tagsPlaceholder")}
              className="h-9 flex-1 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
            />
            <input
              value={draft.source}
              onChange={(event) => setDraft({ ...draft, source: event.target.value })}
              placeholder={t("sourcePlaceholder")}
              className="h-9 w-40 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
            />
          </div>
          <div className="flex gap-2">
            <Button size="sm" disabled={busy} onClick={() => void createItem()}>
              {t("save")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setCreating(false)}>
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
            <input
              value={bulkCategory}
              onChange={(event) => setBulkCategory(event.target.value)}
              placeholder={t("categoryPlaceholder")}
              className="h-9 w-32 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
            />
            <input
              value={bulkSource}
              onChange={(event) => setBulkSource(event.target.value)}
              placeholder={t("sourcePlaceholder")}
              className="h-9 w-40 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
            />
            <Button size="sm" disabled={busy} onClick={() => void bulkImport()}>
              {t("import")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setBulkOpen(false)}>
              {t("cancel")}
            </Button>
          </div>
        </div>
      ) : null}

      {!filtered.length ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{t("empty")}</p>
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
                      {item.question}
                      <span className="ml-2 align-middle text-muted-foreground">
                        {expanded ? <ChevronUp className="inline size-4" /> : <ChevronDown className="inline size-4" />}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.category}
                      {item.tags ? ` · ${item.tags}` : ""}
                      {item.source ? ` · ${item.source}` : ""}
                    </p>
                  </button>
                  <div className="flex shrink-0 gap-1">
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
    </section>
  );
}
