"use client";
import { useI18n } from "@/i18n/client";
import { useRef, useState } from "react";
import { History as Clock, Pause, Play, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cueName } from "./cue";
import { due, phases, ratings, type History, type Note } from "./model";
import { getHistory, suspendCard, undoGrade } from "./scheduling";

export function CardDetails({ card, timezone, kind }: { kind?: Note["kind"]; card: Note["cards"][number]; timezone: string }) {
  const tr = useI18n();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<History>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const retry = useRef<string | null>(null);
  const id = card.id;
  async function show() {
    if (!id || lock.current) return;
    lock.current = true;
    setOpen(true);
    setBusy(true);
    setRows(undefined);
    setError("");
    const entries = await getHistory(id).catch(() => null);
    if (entries) setRows(entries);
    else setError("Không đọc được lịch sử. Hãy mở lại.");
    setBusy(false);
    lock.current = false;
  }
  async function change(entry?: History[number]) {
    if (!id || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (entry) {
        retry.current ??= crypto.randomUUID();
        const result = await undoGrade({ card_id: id, version: entry.version,
          event_id: entry.event_id, request_id: retry.current });
        if (result === "retry") throw Error();
        retry.current = null;
        if (result === "stale") return setError("Thẻ đã thay đổi hoặc phiên ôn đã kết thúc. Tải lại để kiểm tra.");
      } else if (!await suspendCard({ card_id: id, version: card.version, suspended: !card.suspended })) {
        return setError("Thẻ có thể đã thay đổi. Tải lại để kiểm tra.");
      }
      setOpen(false);
    } catch {
      setError("Chưa xác nhận được thay đổi. Vui lòng thử lại.");
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-2 text-sm text-muted">
      <span>{tr(cueName(kind, card.direction))} · {tr(phases[card.state])}
        {card.state !== "new" && " · " + due(card.due_at, timezone, tr.locale)}
        {card.suspended && (" " + tr("· Tạm ngưng"))}{card.buried && (" " + tr("· Hoãn đến ngày mai"))}
      </span>
      {id && <Button size="small" variant="ghost" onClick={show}><Clock /> {tr("Lịch sử")}</Button>}
      <Dialog title={(tr("Lịch sử ·") + " ") + tr(cueName(kind, card.direction))} open={open} onClose={() => {
        if (!busy) setOpen(false);
      }}>
        <p className="text-sm text-muted">{tr("Chỉ lần chấm cuối của phiên đăng nhập này mới có thể hoàn tác, khi thẻ chưa thay đổi.")}</p>
        {busy && <p role="status">{tr("Đang cập nhật…")}</p>}
        {error && <p role="alert">{tr(error)} <button className="min-h-11 text-accent underline"
          onClick={() => window.location.reload()}>{tr("Tải lại")}</button></p>}
        {rows?.length === 0 && <p className="my-5">{tr("Bạn chưa chấm chiều thẻ này.")}</p>}
        <ol className="my-3 divide-y text-sm">
          {rows?.map((r) => <li className="py-3" key={r.event_id}>
            <div className="flex flex-wrap justify-between font-semibold">
              <span>{tr(ratings[r.rating - 1])}{r.undone && (" " + tr("· Đã hoàn tác"))}</span><span>{due(r.at, timezone, tr.locale)}</span>
            </div>
            <p className="my-1 text-muted">{tr("Hạn cũ")} {r.before_due ? due(r.before_due, timezone, tr.locale) : tr("chưa ghi nhận")}
              <br />{tr("Hạn mới")} {r.due ? due(r.due, timezone, tr.locale) : tr("chưa ghi nhận")}</p>
            <p>FSRS {r.retention}% · {r.preset_version ? (tr("Phiên bản") + " ") + r.preset_version : tr("Mặc định")}</p>
            {r.can_undo && <Button className="mt-2" variant="soft" disabled={busy} onClick={() => change(r)}>
              <Undo2 /> {tr("Hoàn tác lần chấm")}
            </Button>}
          </li>)}
        </ol>
        <Button disabled={busy} variant="outline" onClick={() => change()}>
          {card.suspended ? <><Play /> {tr("Bật lại thẻ")}</> : <><Pause /> {tr("Tạm ngưng thẻ")}</>}
        </Button>
      </Dialog>
    </div>
  );
}
