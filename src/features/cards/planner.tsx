"use client";
import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { useState } from "react";
import { CalendarDays, Shuffle } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { branchIds, deckPath } from "./tree";
import { cueName } from "./cue";
import { due, type Deck, type Library } from "./model";
import { deckFronts, forecast, practiceSet } from "./plan";

export function Planner({ data, deck }: { data: Library; deck: Deck }) {
  const tr = useI18n();
  const [view, setView] = useState<"forecast" | "practice">();
  return (
    <>
      <div className="flex flex-wrap items-center">
        <Button size="small" variant="ghost" onClick={() => setView("forecast")}>
          <CalendarDays /> {tr("Lịch sắp tới")}
        </Button>
        <Button size="small" variant="ghost" onClick={() => setView("practice")}>
          <Shuffle /> {tr("Luyện tự do")}
        </Button>
      </div>
      <Dialog open={!!view} onClose={() => setView(undefined)}
        title={view === "practice" ? tr("Luyện tự do") : tr("Lịch sắp tới")} description={deckPath(data.decks, deck.id, tr("Chưa phân bộ"))}>
        {view === "forecast" && data.as_of && <Calendar data={data} deckId={deck.id} at={data.as_of} />}
        {view === "practice" && <PracticeOptions data={data} deckId={deck.id} />}
      </Dialog>
    </>
  );
}

function PracticeOptions({ data, deckId }: { data: Library; deckId: string }) {
  const tr = useI18n();
  const [mistakes, setMistakes] = useState(false);
  const [tag, setTag] = useState("");
  const included = branchIds(data.decks.filter(d => !d.archived),deckId);
  const tags = [...new Set(data.notes.filter((n) => included.has(n.deck) && n.cards.some(c => !c.trashed)).flatMap((n) => n.tags ?? []))];
  const count = practiceSet(data, deckId, mistakes, tag).length;
  return (
    <div className="grid gap-4 text-sm">
      <p>{tr("Luyện tối đa 10 thẻ. Kết quả chỉ hiện trong phiên này. Lịch ôn và giới hạn thẻ mới giữ nguyên.")}</p>
      {tags.length > 0 && <label className="account">{tr("Nhãn")}
        <select value={tag} onChange={(e) => setTag(e.target.value)}>
          <option value="">{tr("Tất cả nhãn")}</option>
          {tags.map((t) => <option key={t}>{t}</option>)}
        </select>
      </label>}
      <label className="flex min-h-11 items-center gap-2">
        <input className="size-5 accent-primary" type="checkbox" checked={mistakes}
          onChange={(e) => setMistakes(e.target.checked)} /> {tr("Chỉ thẻ chọn Quên ở lần chấm gần nhất")}
      </label>
      {count ? <Link prefetch={false} className={buttonVariants()}
        href={"/on-the?practice=" + deckId + (mistakes ? "&forgotten=1" : "") + (tag ? "&tag=" + encodeURIComponent(tag) : "")}>{tr("Luyện {0}", tr.cards(count))}</Link>
        : <p role="status">{tr("Chưa có thẻ phù hợp trong bộ này.")}</p>}
    </div>
  );
}

function Calendar({ data, deckId, at }: { data: Library; deckId: string; at: string }) {
  const tr = useI18n();
  const [span, setSpan] = useState<7 | 30>(7);
  const [index, setIndex] = useState(-1);
  const { days, overdue } = forecast(deckFronts(data, deckId), at, data.timezone, span);
  // Calendar days already reflect the study timezone. Avoid an extra timezone shift.
  const fullDate = new Intl.DateTimeFormat(tr.locale, { timeZone: "UTC", dateStyle: "medium" });
  const shortDate = new Intl.DateTimeFormat(tr.locale, { timeZone: "UTC", day: "2-digit", month: "2-digit" });
  const peak = Math.max(1, ...days.map((day) => day.cards.length));
  const selected = index < 0 ? overdue : days[index].cards;
  return (
    <div className="text-sm">
      <p className="text-muted">{tr("Lịch đã hẹn lúc")} {due(at, data.timezone, tr.locale)}{tr(". Các lần chấm tiếp theo có thể thay đổi lịch.")}</p>
      <div className="my-3 flex flex-wrap gap-2">
        {([7, 30] as const).map((n) => <Button key={n} size="small" variant={n === span ? "ink" : "outline"}
          aria-pressed={span === n} onClick={() => { setSpan(n); setIndex(-1); }}>{n} {tr("ngày")}</Button>)}
      </div>
      <Button variant={index === -1 ? "soft" : "ghost"} aria-pressed={index === -1} onClick={() => setIndex(-1)}>
        {tr("Đã đến hạn ·")} {overdue.length}
      </Button>
      <div className="my-3 flex gap-1 overflow-x-auto py-1">
        {days.map((day, i) => (
          <button key={day.date} type="button" aria-pressed={index === i} onClick={() => setIndex(i)}
            aria-label={fullDate.format(Date.parse(day.date)) + ", " + tr.cards(day.cards.length)}
            className="press flex min-w-11 flex-1 flex-col items-center justify-end gap-1 rounded-lg py-2 tabular-nums hover:bg-soft aria-pressed:bg-tint aria-pressed:text-accent">
            <b>{day.cards.length}</b>
            <span className="w-3 rounded-t bg-primary" style={{ height: Math.max(2, 60 * day.cards.length / peak) }} />
            <span className="text-xs">{shortDate.format(Date.parse(day.date))}</span>
          </button>
        ))}
      </div>
      <p role="status" className="border-t py-3 font-semibold">{index < 0 ? tr("Đã đến hạn") :
        fullDate.format(Date.parse(days[index].date))} · {tr.cards(selected.length)}</p>
      <ul className="divide-y">
        {selected.map((c) => <li className="flex flex-wrap justify-between gap-2 py-2" key={c.id}>
          <span className="wrap-anywhere" lang={c.direction}>{c.front}</span>
          <span className="text-xs text-muted">{tr(cueName(c.kind, c.direction))} · {due(c.due, data.timezone, tr.locale)}</span>
        </li>)}
      </ul>
    </div>
  );
}
