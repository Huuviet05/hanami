"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Layers, SlidersHorizontal } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Start } from "@/features/study/catalog";
import { phases, type Deck, type Library, type Note } from "./model";
import { CardDetails } from "./history";
import { Editor } from "./editor";
import { initialFilters, matching, totalCards } from "./collection";
import { Tools } from "./tools";
import { ClipLink } from "./clip-link";

export function NoteList({ data, deck, notes }: { data: Library; deck: Deck; notes: Note[] }) {
  const [ids, setIds] = useState<string[]>([]);
  const [filters, setFilters] = useState(initialFilters);
  const [expand, setExpand] = useState(false);
  const [shown, setShown] = useState(30);
  function filter(field: keyof typeof filters, value: string) {
    setIds([]);
    setShown(30);
    setFilters({ ...filters, [field]: value });
  }
  const tags = [...new Set(notes.flatMap((n) => n.tags ?? []))].sort();
  const filtered = matching(notes, filters, data.timezone);
  const selected = filtered.filter((n) => ids.includes(n.id));
  return (
    <>
      {data.collection && <>
        <Tools data={data} deck={deck} selected={selected} filtered={filtered} clear={() => setIds([])} />
        {!!notes.length && <div className="mt-3 grid gap-2 border-t pt-3">
          <div className="flex items-end gap-2">
            <label className="flex-1">Tìm trong bộ
              <input type="search" placeholder="Từ, cách đọc, nghĩa hoặc nhãn" value={filters.q}
                onChange={(e) => filter("q", e.target.value)} />
            </label>
            <Button variant="outline" size="small" aria-expanded={expand} onClick={() => setExpand(!expand)}>
              <SlidersHorizontal /> Lọc
            </Button>
          </div>
          {expand && <div className="grid gap-2 lg:grid-cols-3">
            <label>Nhãn
              <select value={filters.tag} onChange={(e) => filter("tag", e.target.value)}>
                <option value="">Mọi nhãn</option>
                {tags.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label>Trạng thái
              <select value={filters.state} onChange={(e) => filter("state", e.target.value)}>
                <option value="">Tất cả</option>
                {Object.entries({ ...phases, suspended: "Tạm ngưng", buried: "Đang hoãn" }).map(([id, label]) =>
                  <option value={id} key={id}>{label}</option>)}
              </select>
            </label>
            <label>Ngày đến hạn
              <input type="date" value={filters.date} onChange={(e) => filter("date", e.target.value)} />
            </label>
          </div>}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Button variant="ghost" size="small" disabled={!filtered.length}
              onClick={() => setIds(ids.length ? [] : filtered.slice(0, 1000).map((n) => n.id))}>
              {ids.length ? "Bỏ chọn" : filtered.length > 1000 ? "Chọn 1.000 mục đầu" : "Chọn tất cả"}
            </Button>
            <span role="status">{selected.length ? "Đã chọn " + selected.length + " ghi chú · " + totalCards(selected) + " thẻ"
              : filtered.length + " ghi chú"}</span>
            {Object.values(filters).some(Boolean) && <Button variant="ghost" size="small"
              onClick={() => { setFilters(initialFilters); setIds([]); }}>Xóa lọc</Button>}
          </div>
        </div>}
      </>}
      <div className="mt-4 divide-y border-t">
        {!!notes.length && !filtered.length && <p className="py-6 text-sm">Không có ghi chú phù hợp. Thử đổi bộ lọc.</p>}
        {!notes.length && (
          <div className="py-8 text-center">
            <Layers className="mx-auto mb-4 text-accent" size={32} />
            <h3 className="font-semibold">Bộ này chưa có thẻ</h3>
            <p className="mt-2 text-sm text-muted">Tạo thẻ đầu tiên hoặc lưu từ khi đọc hội thoại.</p>
            <Link className={buttonVariants({ variant: "soft", className: "mt-5" })} href="/tra-tu">
              Tra từ <ArrowRight />
            </Link>
          </div>
        )}
        {filtered.slice(0, shown).map((n) => (
          <article key={n.id} className="py-5">
            <div className="flex items-start justify-between gap-2">
              {data.collection && <label className="flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center">
                <input type="checkbox" className="note-check" checked={ids.includes(n.id)}
                  onChange={(e) => setIds(e.target.checked ? [...ids, n.id] : ids.filter((id) => id !== n.id))}
                  aria-label={"Chọn " + n.surface} disabled={!ids.includes(n.id) && ids.length >= 1000} />
              </label>}
              <div className="min-w-0 flex-1 wrap-anywhere">
                <h3 className="text-xl font-semibold">
                  <span lang="ja">{n.surface}</span>{" "}
                  <span className="text-base font-normal text-accent" lang="ja">
                    {n.reading !== n.surface && n.reading}
                  </span>
                </h3>
                <p>{n.gloss}</p>
                {n.kind === "audio" && !n.audio && <p className="text-sm text-accent">Bản thu không còn khả dụng.</p>}
                {!!n.tags?.length && <p className="my-2 text-xs font-semibold text-ink-blue">{n.tags.map((t) => "#" + t).join("  ")}</p>}
              </div>
              {!deck.archived && (!n.kind || n.kind === "basic") && <Editor note={n} decks={data.decks} />}
            </div>
            {n.examples.map((ex, i) => (
              <div className="my-3 border-l-2 pl-3" key={i}>
                <p lang="ja">{ex.ja}</p>
                <p className="text-sm text-muted">{ex.vi}</p>
              </div>
            ))}
            {n.cards.map((c) => (
              <CardDetails kind={n.kind} key={c.direction} card={c} timezone={data.timezone} />
            ))}
            {n.question_sources.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {n.question_sources.map((qs, idx) => (
                  <span
                    key={qs.question_code + idx}
                    className="rounded-lg bg-sky px-2.5 py-1 text-xs font-medium text-ink-blue"
                  >
                    Câu {qs.question_code} · {qs.source_label}
                  </span>
                ))}
              </div>
            )}
            {n.clips?.map(clip => <ClipLink key={clip.code + ":" + clip.revision + ":" + clip.line} note={n.id} clip={clip} />)}
            {n.source_removed && (
              <p className="removed-notice mt-3">
                Nguồn học liệu gốc của từ này đã được gỡ. Dữ liệu cá nhân và lịch ôn của bạn vẫn được giữ.
              </p>
            )}
            {n.source && !n.source_removed && (
              <div className="mt-4">
                <Start code={n.source} label={"Về bài " + n.source} />
              </div>
            )}
          </article>
        ))}
      </div>

      {filtered.length > shown && <Button variant="outline" onClick={() => setShown(shown + 30)}>Xem thêm ghi chú</Button>}
    </>
  );
}
