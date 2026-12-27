"use client";
import { useI18n } from "@/i18n/client";
import { useCallback, useEffect, useState } from "react";
import { Check, Search } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  ENTITY_LABELS_VI,
  JLPT_LEVELS,
  type ContentItem,
  type LibraryEntityType,
} from "../shared/types";

export function LibraryPickerDialog({
  open,
  type,
  existingCodes,
  onClose,
  onPick,
}: {
  open: boolean;
  type: LibraryEntityType;
  existingCodes: Set<string>;
  onClose: () => void;
  onPick: (items: ContentItem[]) => void;
}) {
  const tr = useI18n();
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState("");
  const [items, setItems] = useState<ContentItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (q: string, lv: string) => {
    setLoading(true);
    try {
      const sp = new URLSearchParams({ item_type: type, page_size: "40" });
      if (q.trim()) sp.set("query", q.trim());
      if (lv) sp.set("level", lv);
      const res = await fetch(`/api/v1/admin/content?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as { items?: ContentItem[] };
      setItems(json.items ?? []);
    } finally {
      setLoading(false);
    }
  }, [type]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const t = window.setTimeout(() => {
      if (!cancelled) void load(query, level);
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [open, query, level, load]);

  function toggle(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function confirm() {
    const picked = items.filter((i) => selectedIds.has(i.id));
    setSelectedIds(new Set());
    onPick(picked);
    onClose();
  }

  return (
    <Dialog
      open={open}
      size="wide"
      title={tr("Chọn {0} từ Kho học liệu", tr(ENTITY_LABELS_VI[type]).toLowerCase())}
      description={tr("Bản sao dữ liệu được chèn vào bản nháp bài học; chỉnh sửa thư viện về sau không âm thầm thay đổi bài đã xuất bản.")}
      onClose={() => {
        setSelectedIds(new Set());
        onClose();
      }}
    >
      <div className="grid gap-4">
        <div className="cms-filter-bar">
          <label className="relative min-w-52 flex-1">
            <span className="sr-only">{tr("Tìm kiếm trong Kho")}</span>
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <input
              className="ops-input !mt-0 !pl-9"
              placeholder={tr("Tìm Kanji, kana hoặc tiếng Việt không dấu…")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="setup-field">
            <span>JLPT</span>
            <select value={level} onChange={(e) => setLevel(e.target.value)}>
              <option value="">{tr("Tất cả")}</option>
              {JLPT_LEVELS.map((lv) => <option key={lv} value={lv}>{lv}</option>)}
            </select>
          </label>
        </div>

        <div className="lib-picker-list">
          {loading ? (
            <p className="py-6 text-center text-sm text-muted">{tr("Đang tìm trong Kho học liệu…")}</p>
          ) : items.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              {tr("Chưa có mục phù hợp. Hãy thêm ở Thư viện hoặc Nhập hàng loạt.")}
            </p>
          ) : (
            items.map((item) => {
              const dup = existingCodes.has(item.code);
              const checked = selectedIds.has(item.id);
              return (
                <label
                  key={item.id}
                  className="lib-picker-row"
                  data-checked={checked ? "true" : "false"}
                >
                  <input
                    type="checkbox"
                    disabled={dup}
                    checked={checked}
                    onChange={() => toggle(item.id)}
                  />
                  <div className="min-w-0 flex-1 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong lang="ja">{item.primary_text}</strong>
                      {item.reading_text && <span lang="ja" className="text-muted">({item.reading_text})</span>}
                      <span className="text-xs text-muted tabular">{item.code} · {item.level}</span>
                      {dup && <span className="status-badge" data-tone="consolidating">{tr("Đã có trong bài")}</span>}
                    </div>
                    <p className="text-xs text-muted">{item.meaning_vi || "—"}</p>
                  </div>
                </label>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <span className="text-xs text-muted tabular">{tr("Đã chọn")} {selectedIds.size} {tr("mục")}</span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              {tr("Hủy")}
            </Button>
            <Button type="button" disabled={selectedIds.size === 0} onClick={confirm}>
              <Check size={16} /> {tr("Chèn vào bài học")}
            </Button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
