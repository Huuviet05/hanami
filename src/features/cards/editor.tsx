"use client";
import { useI18n } from "@/i18n/client";
import { deckPath } from "./tree";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { BookmarkCheck, BookmarkPlus, Check, Plus, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { Line, Word } from "@/features/study/model";
import { editorData } from "./actions";
import { directions, saved, type Deck, type Note, type Direction } from "./model";

export type Source = {
  word: Word;
  line?: Line;
  attempt?: string;
  code?: string;
  mistakeId?: string;
  questionItemId?: string;
  questionCode?: string;
  contentItemId?: string;
  placementId?: string;
  sourceLabel?: string;
  onSaved?: (info: { id: string; directions: Direction[] }) => void;
};
export type CardDraft = { surface:string; reading:string; gloss:string; example:Example; owner:string; onSaved:(deck:string)=>void };
type Props = { draft?: CardDraft; source?: Source; note?: Note; decks?: Deck[]; deckId?: string; className?: string };
type Example = { ja: string; vi: string };

export function Editor({ source, note, decks, deckId, className, draft }: Props) {
  const tr = useI18n();
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState(decks);
  const [current, setCurrent] = useState(note);
  const [duplicate, setDuplicate] = useState(false);
  const [suggestion, setSuggestion] = useState<Example>();
  const [selected, setSelected] = useState<Direction[]>([]);
  const [busy, setBusy] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [added, setAdded] = useState<number>();
  const [error, setError] = useState("");
  const lock = useRef(false);
  const router = useRouter();
  const word = source?.word;
  const original = word && {
    ja: source?.line?.ja ?? word.example_ja,
    vi: source?.line?.vi ?? word.example_vi,
  };
  const linked = word && !current;
  const existing = current?.cards.map((c) => c.direction) ?? [];
  async function start() {
    if (lock.current) return;
    setError("");
    setAdded(undefined);
    setCurrent(note);
    setDuplicate(false);
    setSuggestion(draft?.example);
    setSelected(note?.cards.map((c) => c.direction) ?? ["ja"]);
    setOpen(true);
    if (!decks) {
      lock.current = true;
      setBusy(true);
      const result = await editorData(undefined,draft?.owner).catch(() => null);
      setOptions(result?.decks);
      if (!result) setError("Chưa tải được bộ thẻ. Đóng và mở lại để thử tiếp.");
      lock.current = false;
      setBusy(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    const form = new FormData(e.currentTarget);
    const field = (key: string) => String(form.get(key) ?? "").trim();
    const example = linked ? original : field("ja") ? { ja: field("ja"), vi: field("vi") } : undefined;
    if (!linked && field("vi") && !example) {
      setError("Nhập câu tiếng Nhật cho bản dịch này.");
      return;
    }
    const data = {
      deck: field("deck"),
      directions: selected,
      ...(linked
        ? {
            sense: word.sense_id,
            ...(source?.contentItemId
              ? {
                  content_item: source.contentItemId,
                  ...(source.placementId ? { placement: source.placementId } : {}),
                }
              : source?.mistakeId
                ? { mistake: source.mistakeId }
                : source?.questionItemId
                  ? { question_item: source.questionItemId }
                  : source?.attempt
                    ? { attempt: source.attempt, line: source?.line?.id }
                    : { code: source?.code, line: source?.line?.id }),
          }
        : {
            id: current?.id,
            surface: field("surface"),
            reading: field("reading"),
            gloss: field("gloss"),
            example,
          }),
    };
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/v1/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(draft ? { "X-Hanami-Owner":draft.owner } : {}) },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw Error();
      const result = saved.parse(await res.json());
      if (result.duplicate) {
        const found = await editorData(result.id,draft?.owner);
        if (!found?.note) throw Error();
        setOptions(found.decks);
        setCurrent(found.note);
        setSelected([...new Set([...selected, ...found.note.cards.map((c) => c.direction)])]);
        setSuggestion(
          found.note.examples.some((x) => x.ja === example?.ja && x.vi === example.vi) ? undefined : example,
        );
        setDuplicate(true);
      } else {
        draft?.onSaved(field("deck"));
        setOpen(false);
        setAdded(result.added ?? 0);
        setBookmarked(true);
        source?.onSaved?.({ id: result.id, directions: selected });
        router.refresh();
      }
    } catch {
      setError("Chưa lưu được. Kiểm tra thông tin, bộ đích và thử lại.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        variant={source ? "soft" : note ? "ghost" : "default"}
        size={note ? "small" : "default"}
        className={className ?? (source ? "mt-4" : "")}
        onClick={start}
      >
        {source || draft ? (
          <>
            {bookmarked ? <BookmarkCheck key="saved" className="check-pop" /> : <BookmarkPlus key="plain" />}
            {tr("Lưu từ")}
          </>
        ) : note ? (
          <>
            <Pencil />
            {tr("Sửa")}
          </>
        ) : (
          <>
            <Plus />
            {tr("Tạo thẻ")}
          </>
        )}
      </Button>
      {added !== undefined && (
        <span className="ml-2 inline-flex items-center gap-1 text-sm text-success" role="status">
          <Check size={16} />
          {added ? tr("Đã lưu {0}", tr.cards(added)) : tr("Đã cập nhật ghi chú")}
        </span>
      )}
      <Dialog
        open={open}
        onClose={() => {
          if (!lock.current) setOpen(false);
        }}
        title={
          duplicate ? tr("Đã có thẻ này") : current ? tr("Sửa ghi chú") : linked ? tr("Lưu từ vào bộ thẻ") : tr("Tạo thẻ")
        }
      >
        {options && (
          <form onKeyDown={event => {
            if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault();
          }} key={current?.id ?? "new"} className="account grid gap-3 sm:gap-4" onSubmit={submit}>
            {duplicate && (
              <p role="status" className="rounded-lg bg-tint p-3 text-sm text-accent">
                {tr("Đã mở ghi chú cũ. Bạn có thể thêm ví dụ hoặc chiều còn thiếu. Lịch ôn hiện có được giữ nguyên.")}
              </p>
            )}
            {current?.cards.some(c => c.trashed) && <p className="text-sm text-accent">
              {tr("Có thẻ trong thùng rác của bộ")} {options && deckPath(options,current.deck, tr("Chưa phân bộ"))}{tr(". Vào Quản lý thẻ để khôi phục theo lịch cũ.")}
            </p>}
            {linked ? (
              <div>
                <p className="text-lg">
                  <b lang="ja">
                    {word.surface} · {word.reading}
                  </b>{" "}
                  — {word.gloss_vi}
                </p>
                <p className="mt-2" lang="ja">
                  {original?.ja}
                </p>
                <p className="text-sm text-muted">{original?.vi}</p>
                <p className="mt-2 text-sm text-accent">
                  {source?.questionCode
                    ? tr("Kèm nguồn câu hỏi {0}{1}", source.questionCode, source.sourceLabel ? " · " + source.sourceLabel : "")
                    : source?.contentItemId
                      ? source.sourceLabel || tr("Từ vựng")
                      : tr("Kèm liên kết về bài học")}
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <label>
                    {tr("Từ tiếng Nhật")}
                    <input
                      lang="ja"
                      name="surface"
                      required
                      maxLength={300}
                      defaultValue={current?.surface ?? draft?.surface}
                    />
                  </label>
                  <label>
                    {tr("Cách đọc")}
                    <input
                      lang="ja"
                      name="reading"
                      required
                      maxLength={300}
                      defaultValue={current?.reading ?? draft?.reading}
                    />
                  </label>
                </div>
                <label>
                  {tr("Nghĩa tiếng Việt")}
                  <input name="gloss" required maxLength={500} defaultValue={current?.gloss ?? draft?.gloss} />
                </label>
              </>
            )}
            <label>
              {tr("Bộ thẻ")}
              <select name="deck" defaultValue={current?.deck ?? deckId} required>
                {options
                  .filter((d) => !d.archived)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {deckPath(options,d.id, tr("Chưa phân bộ"))}
                    </option>
                  ))}
              </select>
            </label>
            {options.some((d) => d.id === current?.deck && d.archived) && (
              <p className="text-sm text-accent">
                {tr("Bộ cũ đã lưu trữ. Lưu để chuyển ghi chú sang bộ đang hoạt động.")}
              </p>
            )}
            {current && <p className="text-sm text-muted">{tr("Sửa nội dung hoặc chuyển bộ sẽ áp dụng cho mọi chiều của ghi chú, kể cả thẻ trong thùng rác.")}</p>}
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">{tr("Chiều kiểm tra")}</legend>
              <div className="flex gap-2">
                {(["ja", "vi"] as const).map((dir) => (
                  <Button
                    key={dir}
                    className="min-w-0 flex-1 px-1"
                    variant={selected.includes(dir) ? "soft" : "outline"}
                    aria-pressed={selected.includes(dir)}
                    disabled={existing.includes(dir)}
                    onClick={() =>
                      setSelected(
                        selected.includes(dir) ? selected.filter((x) => x !== dir) : [...selected, dir],
                      )
                    }
                  >
                    {selected.includes(dir) && <Check />}
                    {tr(directions[dir])}
                  </Button>
                ))}
              </div>
            </fieldset>
            {!linked && (
              <>
                {current?.examples.map((x, i) => (
                  <div key={i}>
                    <p lang="ja">{x.ja}</p>
                    <p className="text-sm text-muted">{x.vi}</p>
                  </div>
                ))}
                <label>
                  {tr("Thêm ví dụ tiếng Nhật (tùy chọn)")}
                  <input name="ja" lang="ja" maxLength={2000} defaultValue={suggestion?.ja} />
                </label>
                <label>
                  {tr("Bản dịch ví dụ")}
                  <input name="vi" maxLength={2000} defaultValue={suggestion?.vi} />
                </label>
              </>
            )}
            {draft && !options.some(d => !d.archived) && <a className="min-h-11 text-accent underline" href="/muc-tieu">
              {tr("Chọn mục tiêu để khởi tạo bộ thẻ")}
            </a>}
            <Button type="submit" disabled={busy || !selected.length || !options.some(d => !d.archived)}>
              {busy ? tr("Đang lưu…") : current ? tr("Lưu thay đổi") : tr("Lưu thẻ")}
            </Button>
          </form>
        )}
        {!options && busy && <p role="status">{tr("Đang tải bộ thẻ…")}</p>}
        {error && (
          <p className="mt-3 text-sm text-accent" role="alert">
            {tr(error)}
          </p>
        )}
      </Dialog>
    </>
  );
}
