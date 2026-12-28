"use client";
import { useI18n } from "@/i18n/client";
import { Dialog } from "@/components/ui/dialog";
import { cueName } from "./cue";
import { manage } from "./manage";
import { TrashList } from "./trash";
import { trashRows } from "./tree";
import { Trash2 } from "lucide-react";
import { useRef, useState } from "react";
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

export function NoteList({
  data,
  deck,
  notes: all,
  initial,
  root,
}: {
  data: Library;
  deck: Deck;
  notes: Note[];
  initial?: "import" | "export";
  root?: boolean;
}) {
  const tr = useI18n();
  const [batch, setBatch] = useState("");
  const [target, setTarget] = useState<{
    action: "trash" | "trash_note";
    id: string;
    label: string;
    revision?: string;
  }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const canTrash = deck.parent_id !== undefined && !!data.collection;
  const trash = trashRows({ ...data, notes: all }, tr("Chưa phân bộ"));
  const notes = all.map((n) => ({ ...n, cards: n.cards.filter((c) => !c.trashed) })).filter((n) => n.cards.length);
  const batches = Array.from(new Set(notes.flatMap((n) => (n.import_batch ? [n.import_batch] : []))));
  async function confirm() {
    if (!target || lock.current) return;
    lock.current = true;
    setBusy(true);
    const { id, action, revision } = target;
    const result = await manage({ id, action, revision }).catch(() => ({
      error: tr("Chưa xác nhận được thay đổi. Hãy tải lại."),
    }));
    lock.current = false;
    setBusy(false);
    if (result.error) setError(result.error);
    else {
      setIds([]);
      setTarget(undefined);
    }
  }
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
  const filtered = matching(
    batch && batches.includes(batch) ? notes.filter((n) => n.import_batch === batch) : notes,
    filters,
    data.timezone,
  );
  const selected = filtered.filter((n) => ids.includes(n.id));
  return (
    <>
      {data.collection && (
        <>
          <Tools
            initial={initial}
            root={root}
            data={data}
            deck={deck}
            selected={selected}
            filtered={filtered}
            clear={() => setIds([])}
          />
          {canTrash && !!trash.length && data.collection && (
            <details className="my-2 rounded-xl bg-soft px-4 text-sm">
              <summary className="cursor-pointer py-3">{tr("Thùng rác · {0}", tr.cards(trash.length))}</summary>
              <TrashList rows={trash} revision={data.collection} deck={{ id: deck.id, name: deck.is_inbox ? tr("Chưa phân bộ") : deck.name }} />
            </details>
          )}
          <Dialog
            open={!!target}
            title={target?.action === "trash_note" ? tr("Xóa cả ghi chú") : tr("Xóa thẻ này")}
            onClose={() => {
              if (!busy) {
                setTarget(undefined);
                setError("");
              }
            }}
          >
            {target && (
              <div className="grid gap-4">
                <p className="wrap-anywhere">{target.label}</p>
                <p>{tr("Đưa các chiều đã nêu vào thùng rác. Có thể khôi phục từng thẻ với lịch và lịch sử cũ.")}</p>
                {error && (
                  <p role="alert" className="text-accent">
                    {tr(error)}
                  </p>
                )}
                <Button disabled={busy} onClick={confirm}>
                  {tr("Đưa vào thùng rác")}
                </Button>
              </div>
            )}
          </Dialog>
          {!!notes.length && (
            <div className="mt-3 grid gap-2 border-t pt-3">
              <div className="flex items-end gap-2">
                <label className="flex-1">
                  {tr("Tìm trong bộ")}
                  <input
                    type="search"
                    placeholder={tr("Từ, cách đọc, nghĩa hoặc nhãn")}
                    value={filters.q}
                    onChange={(e) => filter("q", e.target.value)}
                  />
                </label>
                <Button variant="outline" size="small" aria-expanded={expand} onClick={() => setExpand(!expand)}>
                  <SlidersHorizontal /> {tr("Lọc")}
                </Button>
              </div>
              {expand && (
                <div className="grid gap-2 lg:grid-cols-3">
                  {!!batches.length && (
                    <label>
                      {tr("Đợt nhập")}
                      <select
                        value={batch}
                        onChange={(e) => {
                          setIds([]);
                          setShown(30);
                          setBatch(e.target.value);
                        }}
                      >
                        <option value="">{tr("Mọi đợt")}</option>
                        {batches.map((b) => (
                          <option key={b} value={b}>
                            {b.slice(0, 8)} · {notes.find((n) => n.import_batch === b)?.surface}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <label>
                    {tr("Nhãn")}
                    <select value={filters.tag} onChange={(e) => filter("tag", e.target.value)}>
                      <option value="">{tr("Mọi nhãn")}</option>
                      {tags.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {tr("Trạng thái")}
                    <select value={filters.state} onChange={(e) => filter("state", e.target.value)}>
                      <option value="">{tr("Tất cả")}</option>
                      {Object.entries({ ...phases, suspended: "Tạm ngưng", buried: "Đang hoãn" }).map(([id, label]) => (
                        <option value={id} key={id}>
                          {tr(label)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {tr("Ngày đến hạn")}
                    <input type="date" value={filters.date} onChange={(e) => filter("date", e.target.value)} />
                  </label>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Button
                  variant="ghost"
                  size="small"
                  disabled={!filtered.length}
                  onClick={() => setIds(ids.length ? [] : filtered.slice(0, 1000).map((n) => n.id))}
                >
                  {ids.length ? tr("Bỏ chọn") : filtered.length > 1000 ? tr("Chọn 1.000 mục đầu") : tr("Chọn tất cả")}
                </Button>
                <span role="status">
                  {selected.length
                    ? tr("Đã chọn {0} ghi chú · {1}", selected.length, tr.cards(totalCards(selected)))
                    : filtered.length + (" " + tr("ghi chú"))}
                </span>
                {(batch || Object.values(filters).some(Boolean)) && (
                  <Button
                    variant="ghost"
                    size="small"
                    onClick={() => {
                      setFilters(initialFilters);
                      setBatch("");
                      setIds([]);
                    }}
                  >
                    {tr("Xóa lọc")}
                  </Button>
                )}
              </div>
            </div>
          )}
        </>
      )}
      <div className="mt-4 divide-y border-t">
        {!!notes.length && !filtered.length && (
          <p className="py-6 text-sm">{tr("Không có ghi chú phù hợp. Thử đổi bộ lọc.")}</p>
        )}
        {!notes.length && !trash.length && (
          <div className="py-8 text-center">
            <Layers className="mx-auto mb-4 text-accent" size={32} />
            <h3 className="font-semibold">
              {data.decks.some((d) => d.parent_id === deck.id)
                ? tr("Chưa có thẻ trực tiếp trong bộ này")
                : tr("Bộ này chưa có thẻ")}
            </h3>
            <p className="mt-2 text-sm text-muted">{tr("Tạo thẻ đầu tiên hoặc lưu từ khi đọc hội thoại.")}</p>
            <Link className={buttonVariants({ variant: "soft", className: "mt-5" })} href="/tra-tu">
              {tr("Tra từ")} <ArrowRight />
            </Link>
          </div>
        )}
        {filtered.slice(0, shown).map((n) => (
          <article key={n.id} className="py-5">
            <div className="flex items-start justify-between gap-2">
              {data.collection && (
                <label className="flex min-h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center">
                  <input
                    type="checkbox"
                    className="note-check"
                    checked={ids.includes(n.id)}
                    onChange={(e) => setIds(e.target.checked ? [...ids, n.id] : ids.filter((id) => id !== n.id))}
                    aria-label={(tr("Chọn") + " ") + n.surface}
                    disabled={!ids.includes(n.id) && ids.length >= 1000}
                  />
                </label>
              )}
              <div className="min-w-0 flex-1 wrap-anywhere">
                <h3 className="text-xl font-semibold">
                  <span lang="ja">{n.surface}</span>{" "}
                  <span className="text-base font-normal text-accent" lang="ja">
                    {n.reading !== n.surface && n.reading}
                  </span>
                </h3>
                <p>{n.gloss}</p>
                {n.kind === "audio" && !n.audio && <p className="text-sm text-accent">{tr("Bản thu không còn khả dụng.")}</p>}
                {!!n.tags?.length && (
                  <p className="my-2 text-xs font-semibold text-ink-blue">{n.tags.map((t) => "#" + t).join("  ")}</p>
                )}
              </div>
              {!deck.archived && (!n.kind || n.kind === "basic") && (
                <Editor note={all.find((item) => item.id === n.id)} decks={data.decks} />
              )}
            </div>
            {n.examples.map((ex, i) => (
              <div className="my-3 border-l-2 pl-3" key={i}>
                <p lang="ja">{ex.ja}</p>
                <p className="text-sm text-muted">{ex.vi}</p>
              </div>
            ))}
            {n.cards.map((c) => (
              <div key={c.direction} className="flex flex-wrap items-center justify-between gap-1">
                <div className="min-w-0 flex-auto">
                  <CardDetails kind={n.kind} card={c} timezone={data.timezone} />
                </div>
                {canTrash && c.id && (
                  <Button
                    variant="ghost"
                    size="small"
                    onClick={() =>
                      setTarget({
                        action: "trash",
                        id: c.id!,
                        revision: data.collection,
                        label: n.surface + " · " + tr(cueName(n.kind, c.direction)),
                      })
                    }
                  >
                    <Trash2 />
                    {tr("Xóa thẻ này")}
                  </Button>
                )}
              </div>
            ))}
            {canTrash && n.cards.length > 1 && (
              <Button
                size="small"
                variant="ghost"
                className="text-accent"
                onClick={() =>
                  setTarget({
                    action: "trash_note",
                    id: n.id,
                    revision: data.collection,
                    label: n.surface + " · " + n.cards.map((c) => tr(cueName(n.kind, c.direction))).join(", "),
                  })
                }
              >
                <Trash2 />
                {tr("Xóa cả ghi chú")}
              </Button>
            )}
            {n.question_sources.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {n.question_sources.map((qs, idx) => (
                  <span
                    key={qs.question_code + idx}
                    className="rounded-lg bg-sky px-2.5 py-1 text-xs font-medium text-ink-blue"
                  >
                    {tr("Câu")} {qs.question_code} · {qs.source_label}
                  </span>
                ))}
              </div>
            )}
            {n.clips?.map((clip) => (
              <ClipLink key={clip.code + ":" + clip.revision + ":" + clip.line} note={n.id} clip={clip} />
            ))}
            {n.source_removed && (
              <p className="removed-notice mt-3">
                {tr("Nguồn học liệu gốc của từ này đã được gỡ. Dữ liệu cá nhân và lịch ôn của bạn vẫn được giữ.")}
              </p>
            )}
            {n.source && !n.source_removed && (
              <div className="mt-4">
                <Start code={n.source} label={(tr("Về bài") + " ") + n.source} />
              </div>
            )}
          </article>
        ))}
      </div>

      {filtered.length > shown && (
        <Button variant="outline" onClick={() => setShown(shown + 30)}>
          {tr("Xem thêm ghi chú")}
        </Button>
      )}
    </>
  );
}
