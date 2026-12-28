"use client";
import { useI18n } from "@/i18n/client";
import { deckPath } from "./tree";
import { useRef, useState, type FormEvent } from "react";
import { Check, Copy, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import type { Deck, Library, PresetCommand } from "./model";
import { savePreset } from "./scheduling";

export function Presets({ data, deck }: { data: Library; deck: Deck }) {
  const tr = useI18n();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const busyRef = useRef(false);
  const current = data.presets.find((p) => p.id === deck.preset_id);
  return (
    <div className="my-2">
      <Button variant="soft" size="small" disabled={!data.revision} onClick={() => setOpen(true)}>
        <SlidersHorizontal /> {tr("Cấu hình FSRS ·")} {current?.retention ?? 90}%
      </Button>
      {!data.revision && <p className="text-sm text-muted">{tr("Cấu hình riêng chưa khả dụng.")}</p>}
      <p role="status" className="text-sm text-success">{tr(message)}</p>
      <Dialog open={open} title={tr("Cấu hình ôn thẻ")} onClose={() => { if (!busyRef.current) setOpen(false); }}>
        {open && <PresetEditor data={data} deck={deck} busyRef={busyRef} done={() => {
          setOpen(false);
          setMessage("Đã lưu. Lịch mới áp dụng từ lần chấm tiếp theo.");
        }} />}
      </Dialog>
    </div>
  );
}

function PresetEditor({ data, deck, busyRef, done }: {
  data: Library; deck: Deck; busyRef: React.RefObject<boolean>; done: () => void;
}) {
  const tr = useI18n();
  const [id, setId] = useState(deck.preset_id ?? "create");
  const [name, setName] = useState(data.presets.find((p) => p.id === id)?.name ?? deck.name.slice(0, 60));
  const [retention, setRetention] = useState(data.presets.find((p) => p.id === id)?.retention ?? 90);
  const [bury, setBury] = useState(data.presets.find((p) => p.id === id)?.bury_siblings ?? true);
  const [selected, setSelected] = useState(data.decks.filter((d) => d.id === deck.id ||
    d.preset_id === id).map((d) => d.id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const preset = data.presets.find((p) => p.id === id);
  const reset = id === "default";
  const affected = data.decks.filter((d) => selected.includes(d.id) || d.preset_id === id);

  function choose(next: string, copy = false) {
    const p = data.presets.find((item) => item.id === next);
    setId(next);
    setError("");
    setName(copy ? (name.slice(0, 48) + (" " + tr("(bản sao)"))) : (p?.name ?? deck.name.slice(0, 60)));
    if (!copy) {
      setRetention(p?.retention ?? 90);
      setBury(p?.bury_siblings ?? next !== "default");
    }
    setSelected(data.decks.filter((d) => d.id === deck.id || d.preset_id === next).map((d) => d.id));
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busyRef.current || !data.revision) return;
    busyRef.current = true;
    setSaving(true);
    const scope = { revision: data.revision, decks: selected };
    const values = { name, retention, bury_siblings: bury };
    const input: PresetCommand = reset
      ? { ...scope, action: "assign", id: null, version: 0 }
      : preset
        ? { ...scope, action: "edit", id, version: preset.version, ...values }
        : { ...scope, action: "create", ...values };
    const issue = await savePreset(input).catch(() => tr("Chưa xác nhận được. Tải lại để kiểm tra."));
    busyRef.current = false;
    setSaving(false);
    if (issue) setError(issue);
    else done();
  }
  return (
    <form onSubmit={submit}>
      <fieldset disabled={saving} className="grid min-w-0 gap-4 text-sm">
        <div className="account flex items-end gap-2">
          <label className="flex-1">{tr("Cấu hình của bộ")} {deck.name}
            <select value={id} onChange={(e) => choose(e.target.value)}>
              <option value="create">{tr("Tạo cấu hình mới")}</option>
              {data.presets.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.retention}%</option>)}
              <option value="default">{tr("Mặc định · 90%")}</option>
            </select>
          </label>
          {preset && <Button type="button" variant="outline" size="small" onClick={() => choose("create", true)}>
            <Copy /> {tr("Sao chép")}
          </Button>}
        </div>
        {reset ? <p>{tr("Ghi nhớ 90%, không hoãn thẻ cùng ghi chú.")}</p> : <>
          <label className="account font-semibold">{tr("Tên cấu hình")}
            <input required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <div>
            <label htmlFor="target-memory" className="flex items-baseline justify-between font-semibold">
              {tr("Mục tiêu ghi nhớ")} <strong className="text-2xl text-accent tabular-nums">{retention}%</strong>
            </label>
            <input id="target-memory" type="range" className="h-11 w-full accent-primary" min={70} max={97}
              value={retention} aria-valuetext={retention + "%"} onChange={(e) => setRetention(e.target.valueAsNumber)} />
            <div className="flex justify-between text-xs text-muted"><span>70%</span><span>97%</span></div>
            <p className="mt-2 text-muted">{tr("Mục tiêu càng cao, bạn thường cần ôn nhiều lần hơn.")}</p>
          </div>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={bury}
              onChange={(e) => setBury(e.target.checked)} />
            {tr("Hoãn chiều còn lại đến ngày mai, trừ bước học ngắn trong ngày")}
          </label>
        </>}
        <section className="border-t pt-3">
          <h3 className="font-semibold">{tr("Áp dụng cho bộ thẻ")}</h3>
          <div className="mt-2 max-h-36 overflow-auto">
            {data.decks.map((d) => <label key={d.id} className="flex min-h-11 items-center gap-3 wrap-anywhere">
              <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={selected.includes(d.id)}
                disabled={d.id === deck.id} onChange={(e) => setSelected(e.target.checked
                  ? [...selected, d.id] : selected.filter((x) => x !== d.id))} />
              {deckPath(data.decks,d.id, tr("Chưa phân bộ"))}{d.archived && (" " + tr("(lưu trữ)"))}
            </label>)}
          </div>
          <p className="mt-2 wrap-anywhere text-muted">{tr("Bộ bị ảnh hưởng gồm")} {affected.map((d) =>
            deckPath(data.decks,d.id, tr("Chưa phân bộ")) + (selected.includes(d.id) ? "" : (" " + tr("(về mặc định)")))).join(", ")}.
            {" "}{tr("Giữ nguyên hạn đã hẹn và giới hạn thẻ mới.")}</p>
        </section>
        {error && <div role="alert">{tr(error)} <button type="button" className="min-h-11 text-accent underline"
          onClick={() => window.location.reload()}>{tr("Tải lại")}</button></div>}
        <Button type="submit"><Check />{saving ? tr("Đang lưu…") : tr("Lưu cấu hình")}</Button>
      </fieldset>
    </form>
  );
}
