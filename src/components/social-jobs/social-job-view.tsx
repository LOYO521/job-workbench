"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Plus, Search, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { SocialJobView } from "@/components/app/types";

type Props = {
  items: SocialJobView[];
  onItemsChange: (items: SocialJobView[]) => void;
  onStatus?: (message: string) => void;
};

type Draft = {
  company: string;
  nature: string;
  client: string;
  title: string;
  jd: string;
  status: string;
  appliedAt: string;
  interviewAt: string;
  salary: string;
  contact: string;
  contactInfo: string;
  channel: string;
  notes: string;
  matchScore: string;
};

const EMPTY_DRAFT: Draft = {
  company: "",
  nature: "自研",
  client: "",
  title: "",
  jd: "",
  status: "待投递",
  appliedAt: "",
  interviewAt: "",
  salary: "",
  contact: "",
  contactInfo: "",
  channel: "",
  notes: "",
  matchScore: "",
};

const STATUSES = ["待投递", "已投递", "简历筛选", "一面", "二面", "终面", "Offer", "已放弃"];
const NATURES = ["自研", "外包", "甲方", "外企"];

function formatDate(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

export function SocialJobView({ items, onItemsChange, onStatus }: Props) {
  const [query, setQuery] = useState("");
  const [activeStatus, setActiveStatus] = useState<string>("all");
  const [activeNature, setActiveNature] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (activeStatus !== "all" && item.status !== activeStatus) return false;
      if (activeNature !== "all" && item.nature !== activeNature) return false;
      if (!q) return true;
      return (
        item.company.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.client.toLowerCase().includes(q) ||
        item.channel.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q) ||
        item.jd.toLowerCase().includes(q)
      );
    });
  }, [items, query, activeStatus, activeNature]);

  const statusCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      const key = item.status || "待投递";
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [items]);

  async function refreshItems() {
    const response = await fetch("/api/social-jobs/list");
    if (!response.ok) throw new Error("加载社招信息失败");
    const data = (await response.json()) as { items: SocialJobView[] };
    onItemsChange(data.items);
  }

  function payloadFromDraft(d: Draft) {
    return {
      company: d.company.trim(),
      nature: d.nature,
      client: d.client.trim(),
      title: d.title.trim(),
      jd: d.jd,
      status: d.status,
      appliedAt: d.appliedAt || null,
      interviewAt: d.interviewAt || null,
      salary: d.salary.trim(),
      contact: d.contact.trim(),
      contactInfo: d.contactInfo.trim(),
      channel: d.channel.trim(),
      notes: d.notes,
      matchScore: d.matchScore ? Number(d.matchScore) : null,
    };
  }

  async function createItem() {
    if (!draft.company.trim() || !draft.title.trim()) {
      setError("公司名称和岗位名称不能为空");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/social-jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadFromDraft(draft)),
      });
      if (!response.ok) throw new Error("保存失败");
      await refreshItems();
      setDraft(EMPTY_DRAFT);
      setCreating(false);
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
      const response = await fetch(`/api/social-jobs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadFromDraft(draft)),
      });
      if (!response.ok) throw new Error("保存失败");
      await refreshItems();
      setEditingId(null);
      onStatus?.("已更新");
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(item: SocialJobView) {
    if (!window.confirm(`确认删除「${item.company} · ${item.title}」？`)) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/social-jobs/${item.id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("删除失败");
      await refreshItems();
      onStatus?.("已删除");
    } catch (err) {
      setError(err instanceof Error ? err.message : "删除失败");
    } finally {
      setBusy(false);
    }
  }

  function startEdit(item: SocialJobView) {
    setEditingId(item.id);
    setCreating(false);
    setDraft({
      company: item.company,
      nature: item.nature,
      client: item.client,
      title: item.title,
      jd: item.jd,
      status: item.status,
      appliedAt: formatDate(item.appliedAt),
      interviewAt: formatDate(item.interviewAt),
      salary: item.salary,
      contact: item.contact,
      contactInfo: item.contactInfo,
      channel: item.channel,
      notes: item.notes,
      matchScore: item.matchScore == null ? "" : String(item.matchScore),
    });
  }

  const draftForm = (
    <div className="mb-4 space-y-2 rounded-md border border-line p-3">
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          value={draft.company}
          onChange={(e) => setDraft({ ...draft, company: e.target.value })}
          placeholder="公司名称 *"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
        <input
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          placeholder="岗位名称 *"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
        <select
          value={draft.nature}
          onChange={(e) => setDraft({ ...draft, nature: e.target.value })}
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        >
          {NATURES.map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
        <input
          value={draft.client}
          onChange={(e) => setDraft({ ...draft, client: e.target.value })}
          placeholder="甲方单位（外包时填）"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
        <select
          value={draft.status}
          onChange={(e) => setDraft({ ...draft, status: e.target.value })}
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <input
          value={draft.salary}
          onChange={(e) => setDraft({ ...draft, salary: e.target.value })}
          placeholder="薪资范围（20K-30K）"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          投递时间
          <input
            type="date"
            value={draft.appliedAt}
            onChange={(e) => setDraft({ ...draft, appliedAt: e.target.value })}
            className="h-9 flex-1 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          面试时间
          <input
            type="date"
            value={draft.interviewAt}
            onChange={(e) => setDraft({ ...draft, interviewAt: e.target.value })}
            className="h-9 flex-1 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
          />
        </label>
        <input
          value={draft.contact}
          onChange={(e) => setDraft({ ...draft, contact: e.target.value })}
          placeholder="联系人"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
        <input
          value={draft.contactInfo}
          onChange={(e) => setDraft({ ...draft, contactInfo: e.target.value })}
          placeholder="联系方式（电话/微信/邮箱）"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
        <input
          value={draft.channel}
          onChange={(e) => setDraft({ ...draft, channel: e.target.value })}
          placeholder="渠道来源（BOSS/猎聘/内推/官网）"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
        <input
          value={draft.matchScore}
          onChange={(e) => setDraft({ ...draft, matchScore: e.target.value.replace(/[^\d]/g, "") })}
          placeholder="匹配度 0-100"
          className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
        />
      </div>
      <textarea
        value={draft.jd}
        onChange={(e) => setDraft({ ...draft, jd: e.target.value })}
        placeholder="岗位 JD 摘要（可留空）"
        rows={2}
        className="w-full rounded-md border border-line bg-background p-2 text-sm outline-none focus:border-primary"
      />
      <textarea
        value={draft.notes}
        onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
        placeholder="备注"
        rows={2}
        className="w-full rounded-md border border-line bg-background p-2 text-sm outline-none focus:border-primary"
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
            placeholder="搜索公司 / 岗位 / 渠道 / 备注"
            className="h-9 w-64 rounded-md border border-line bg-background pl-8 pr-2 text-sm outline-none focus:border-primary"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={activeNature}
            onChange={(event) => setActiveNature(event.target.value)}
            className="h-9 rounded-md border border-line bg-background px-2 text-sm outline-none focus:border-primary"
          >
            <option value="all">全部性质</option>
            {NATURES.map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <Button size="sm" onClick={() => setCreating((v) => !v)}>
            <Plus className="size-4" />
            新增岗位
          </Button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveStatus("all")}
          className={cn(
            "rounded-full border px-3 py-1 text-xs",
            activeStatus === "all"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-line text-muted-foreground",
          )}
        >
          全部 · {items.length}
        </button>
        {STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setActiveStatus(status)}
            className={cn(
              "rounded-full border px-3 py-1 text-xs",
              activeStatus === status
                ? "border-primary bg-primary text-primary-foreground"
                : "border-line text-muted-foreground",
            )}
          >
            {status} · {statusCounts.get(status) ?? 0}
          </button>
        ))}
      </div>

      {error ? (
        <p role="alert" className="mb-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}

      {creating ? draftForm : null}
      {editingId ? draftForm : null}

      {!filtered.length ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          还没有社招岗位记录。点「新增岗位」开始。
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
                      {item.company} · {item.title}
                      <span className="ml-2 align-middle text-muted-foreground">
                        {expanded ? <ChevronUp className="inline size-4" /> : <ChevronDown className="inline size-4" />}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      <span className="rounded bg-muted px-1.5 py-0.5">{item.status}</span>
                      {" · "}
                      {item.nature}
                      {item.client ? `（甲方：${item.client}）` : ""}
                      {item.salary ? ` · ${item.salary}` : ""}
                      {item.channel ? ` · ${item.channel}` : ""}
                      {item.matchScore != null ? ` · 匹配 ${item.matchScore}` : ""}
                    </p>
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
                  <div className="mt-3 space-y-1.5 rounded-md bg-muted/40 p-3 text-sm">
                    <p className="text-xs text-muted-foreground">
                      投递：{formatDate(item.appliedAt) || "—"}
                      {" · "}面试：{formatDate(item.interviewAt) || "—"}
                      {" · "}联系人：{item.contact || "—"}
                      {item.contactInfo ? `（${item.contactInfo}）` : ""}
                    </p>
                    {item.jd ? (
                      <div className="whitespace-pre-wrap">{item.jd}</div>
                    ) : null}
                    {item.notes ? (
                      <div className="whitespace-pre-wrap text-muted-foreground">{item.notes}</div>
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
