"use client";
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
export function Tools({ data, deck, selected, filtered, clear, initial, root }: {
  initial?: 'import' | 'export'; root?: boolean;
  data: Library; deck: Deck; selected: Note[]; filtered: Note[]; clear: () => void;
}) {
  const [mode, setMode] = useState<keyof typeof titles | undefined>(initial);
  const router = useRouter();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const key = "hanami:transfer:" + deck.id;
    try {
      const notice = sessionStorage.getItem(key);
      if (notice) {
        sessionStorage.removeItem(key);
        requestAnimationFrame(() => setNotice(notice));
      }
    } catch { /* The destination still opens if storage is disabled. */ }
  },[deck.id]);
  const [saving, setSaving] = useState(false);
  const lock = useRef(false);
  const revision = useRef(data.collection);
  function open(next: keyof typeof titles) {
    revision.current = data.collection;
    setMode(next); setError(""); setNotice("");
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
      const message = command.action === "move" ? "Đã chuyển " + changed + " thẻ và giữ nguyên lịch ôn." :
        mode === "import" ? "Đã thêm " + added + " ghi chú, cập nhật " + changed + ", bỏ qua " + skipped + " bản trùng." :
        mode === "bulk" ? "Đã cập nhật " + changed + " thẻ." : "Đã tạo " + added + " thẻ.";
      setNotice(message);
      setMode(undefined);
      clear();
      if (response.result.deck && (command.action === "import" || command.action === "move")) {
        if (response.result.deck !== deck.id || initial) {
          try { sessionStorage.setItem("hanami:transfer:" + response.result.deck, message); } catch { /* Optional. */ }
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
        <Button variant="ghost" size="small" onClick={() => open("template")}><PanelsTopLeft /> Mẫu nâng cao</Button>
        <Button variant="ghost" size="small" onClick={() => open("import")}><Import /> Nhập tệp</Button>
      </>}
      <Button variant="ghost" size="small" disabled={!target.length} onClick={() => open("export")}>
        <Download /> Xuất TSV
      </Button>
      {!!selected.length && <Button variant="soft" size="small" onClick={() => open("bulk")}>
        <ListChecks /> Sửa {totalCards(selected)} thẻ
      </Button>}
    </div>
    {notice && <p role="status" className="my-2 text-sm text-success">{notice}</p>}
    <Dialog open={!!mode} title={mode ? titles[mode] : ""} description={mode === "import" ? undefined : deckPath(data.decks,deck.id)}
      size={mode === "import" ? "wide" : "default"} onClose={() => { if (!lock.current) setMode(undefined); }}>
      <fieldset disabled={saving} className="min-w-0">
        {mode === "template" && <Templates deck={deck.id} submit={submit} />}
        {mode === "import" && <ImportPanel notes={data.notes} decks={data.decks} parent={root ? "" : deck.id} submit={submit} />}
        {mode === "export" && <ExportPanel notes={target} />}
        {mode === "bulk" && <Bulk notes={selected} decks={data.decks} submit={submit} />}
      </fieldset>
      {saving && <p role="status" className="mt-2">Đang lưu…</p>}
      {error && <p className="mt-3 text-sm text-accent" role="alert">{error}
        <button className="ml-2 min-h-11 underline" onClick={() => window.location.reload()}>Tải lại</button></p>}
    </Dialog>
  </>;
}

function Bulk({ notes, decks, submit }: { notes: Note[]; decks: Deck[]; submit: (cmd: Record<string, unknown>) => void }) {
  const destination = useDestination(decks, "", notes[0]?.deck);
  const [action, setAction] = useState<Action>("move");
  const [tag, setTag] = useState("");
  const tagging = action === "tag" || action === "untag";
  const count = notes.reduce((sum, n) => sum + n.cards.filter((c) =>
    action === "suspend" ? !c.suspended : action === "resume" ? c.suspended : true).length, 0);
  return <div className="account grid gap-4 text-sm">
    <label>Thao tác
      <select value={action} onChange={(e) => setAction(e.target.value as Action)}>
        {Object.entries(verbs).map(([id, text]) => <option key={id} disabled={id === "move" && !decks.length} value={id}>{text}</option>)}
      </select>
    </label>
    {action === "move" && destination.fields}
    {tagging && <label>Nhãn (không có khoảng trắng)
      <input maxLength={40} value={tag} onChange={(e) => setTag(e.target.value)} />
    </label>}
    <p>{notes.length} ghi chú · {count} thẻ. Áp dụng cho mọi chiều của ghi chú đã chọn. Lịch ôn và lịch sử được giữ nguyên.</p>
    <p className="max-h-28 overflow-auto bg-soft p-3" lang="ja">{notes.map((n) => n.surface).join("、")}</p>
    <Button disabled={!count || (action === "move" && !destination.valid) || (tagging && !tagSchema.safeParse(tag).success)} onClick={() =>
      submit({ action, ids: notes.map((n) => n.id), ...(tagging ? { tag } : action === "move" ? destination.payload : {}) })}>
      Xác nhận · {verbs[action]}
    </Button>
  </div>;
}
