"use client";
import { useI18n } from "@/i18n/client";
import { useRouter } from "next/navigation";
import { useDestination } from "./destination";
import { deckPath } from "./tree";
import { useEffect, useRef, useState } from "react";
import { Download, Import, ListChecks, PanelsTopLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { totalCards } from "./collection";
import { manage } from "./manage";
import type { Deck, Library, Note } from "./model";
import { Templates } from "./templates";
import { ExportPanel, ImportPanel } from "./transfer-panel";
import { tag as tagSchema } from "./operations";

const titles = { import: "Nhập ghi chú", export: "Xuất sang Anki", template: "Mẫu nâng cao", bulk: "Sửa hàng loạt" };
const verbs = { move: "Chuyển bộ", tag: "Thêm nhãn", untag: "Gỡ nhãn", suspend: "Tạm ngưng", resume: "Bật lại" };
type Action = keyof typeof verbs;
type Notice = { kind: "move" | "import" | "bulk" | "template"; added: number; changed: number; skipped: number };

function transferNotice(tr: ReturnType<typeof useI18n>, { kind, added, changed, skipped }: Notice) {
  switch (kind) {
    case "move": return tr("Đã chuyển {0} và giữ nguyên lịch ôn.", tr.cards(changed));
    case "import": return tr("Đã thêm {0} ghi chú, cập nhật {1}, bỏ qua {2} bản trùng.", added, changed, skipped);
    case "bulk": return tr("Đã cập nhật {0}.", tr.cards(changed));
    case "template": return tr("Đã tạo {0}.", tr.cards(added));
  }
}

export function Tools({ data, deck, selected, filtered, clear, initial, root }: {
  initial?: 'import' | 'export'; root?: boolean;
  data: Library; deck: Deck; selected: Note[]; filtered: Note[]; clear: () => void;
}) {
  const tr = useI18n();
  const [mode, setMode] = useState<keyof typeof titles | undefined>(initial);
  const router = useRouter();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<Notice>();
  useEffect(() => {
    const key = "hanami:transfer:" + deck.id;
    try {
      const notice = sessionStorage.getItem(key);
      if (notice) {
        sessionStorage.removeItem(key);
        const saved = JSON.parse(notice);
        if (saved && [saved.added, saved.changed, saved.skipped].every(Number.isSafeInteger)) {
          requestAnimationFrame(() => setNotice(saved));
        }
      }
    } catch { /* The destination still opens if storage is disabled. */ }
  },[deck.id]);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const revision = useRef(data.collection);
  function open(next: keyof typeof titles) {
    revision.current = data.collection;
    setMode(next); setError(""); setNotice(undefined);
  }
  async function submit(command: Record<string, unknown>) {
    if (lock.current) return;
    lock.current = true;
    setSaving(true);
    setError("");
    try {
      const payload = { ...command, revision: revision.current };
      if (new Blob([JSON.stringify(payload)]).size > 850000) {
        setError("Gói sau khi tách cột quá lớn. Hãy chia thành các tệp nhỏ hơn.");
        return;
      }
      const response = await manage(payload);
      if (!response.result) return setError(response.error);
      const { added = 0, changed = 0, skipped = 0 } = response.result;
      const message: Notice = {
        kind: command.action === "move" ? "move" : mode === "import" || mode === "bulk" ? mode : "template",
        added, changed, skipped,
      };
      setNotice(message);
      setMode(undefined);
      clear();
      if (response.result.deck && (command.action === "import" || command.action === "move")) {
        if (response.result.deck !== deck.id || initial) {
          try { sessionStorage.setItem("hanami:transfer:" + response.result.deck, JSON.stringify(message)); } catch { /* Optional. */ }
          router.replace("/bo-the?deck=" + response.result.deck);
        }
      }
    } catch { setError("Chưa xác nhận được thay đổi. Tải lại để kiểm tra."); }
    finally { lock.current = false; setSaving(false); }
  }
  const target = selected.length ? selected : filtered;
  return <>
    <div className="flex flex-wrap items-center gap-1">
      {!deck.archived && <>
        <Button variant="ghost" size="small" onClick={() => open("template")}><PanelsTopLeft /> {tr("Mẫu nâng cao")}</Button>
        <Button variant="ghost" size="small" onClick={() => open("import")}><Import /> {tr("Nhập tệp")}</Button>
      </>}
      <Button variant="ghost" size="small" disabled={!target.length} onClick={() => open("export")}>
        <Download /> {tr("Xuất TSV")}
      </Button>
      {!!selected.length && <Button variant="soft" size="small" onClick={() => open("bulk")}>
        <ListChecks /> {tr("Sửa {0}", tr.cards(totalCards(selected)))}
      </Button>}
    </div>
    {notice && <p role="status" className="my-2 text-sm text-success">{transferNotice(tr, notice)}</p>}
    <Dialog open={!!mode} title={mode ? tr(titles[mode]) : ""} description={mode === "import" ? undefined : deckPath(data.decks,deck.id, tr("Chưa phân bộ"))}
      size={mode === "import" ? "wide" : "default"} onClose={() => { if (!lock.current) setMode(undefined); }}>
      <fieldset disabled={saving} className="min-w-0">
        {mode === "template" && <Templates deck={deck.id} submit={submit} />}
        {mode === "import" && <ImportPanel notes={data.notes} decks={data.decks} parent={root ? "" : deck.id} submit={submit} />}
        {mode === "export" && <ExportPanel notes={target} />}
        {mode === "bulk" && <Bulk notes={selected} decks={data.decks} submit={submit} />}
      </fieldset>
      {saving && <p role="status" className="mt-2">{tr("Đang lưu…")}</p>}
      {error && <p className="mt-3 text-sm text-accent" role="alert">{tr(error)}
        <button className="ml-2 min-h-11 underline" onClick={() => window.location.reload()}>{tr("Tải lại")}</button></p>}
    </Dialog>
  </>;
}

function Bulk({ notes, decks, submit }: { notes: Note[]; decks: Deck[]; submit: (cmd: Record<string, unknown>) => void }) {
  const tr = useI18n();
  const destination = useDestination(decks, "", notes[0]?.deck);
  const [action, setAction] = useState<Action>("move");
  const [tag, setTag] = useState("");
  const tagging = action === "tag" || action === "untag";
  const count = notes.reduce((sum, n) => sum + n.cards.filter((c) =>
    action === "suspend" ? !c.suspended : action === "resume" ? c.suspended : true).length, 0);
  return <div className="account grid gap-4 text-sm">
    <label>{tr("Thao tác")}
      <select value={action} onChange={(e) => setAction(e.target.value as Action)}>
        {Object.entries(verbs).map(([id, text]) => <option key={id} disabled={id === "move" && !decks.length} value={id}>{tr(text)}</option>)}
      </select>
    </label>
    {action === "move" && destination.fields}
    {tagging && <label>{tr("Nhãn (không có khoảng trắng)")}
      <input maxLength={40} value={tag} onChange={(e) => setTag(e.target.value)} />
    </label>}
    <p>{tr("{0} ghi chú · {1}. Áp dụng cho mọi chiều của ghi chú đã chọn. Lịch ôn và lịch sử được giữ nguyên.", notes.length, tr.cards(count))}</p>
    <p className="max-h-28 overflow-auto bg-soft p-3" lang="ja">{notes.map((n) => n.surface).join("、")}</p>
    <Button disabled={!count || (action === "move" && !destination.valid) || (tagging && !tagSchema.safeParse(tag).success)} onClick={() =>
      submit({ action, ids: notes.map((n) => n.id), ...(tagging ? { tag } : action === "move" ? destination.payload : {}) })}>
      {tr("Xác nhận ·")} {tr(verbs[action])}
    </Button>
  </div>;
}
