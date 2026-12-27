"use client";
import { useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deckPath } from "./tree";
import { useDestination } from "./destination";
import type { Deck, Note } from "./model";
import { columns, download, exportNotes, prepare, readTable, tsv, type Sheet } from "./transfer";

export function ExportPanel({ notes }: { notes: Note[] }) {
  const [header, setHeader] = useState(false);
  return <div className="grid gap-4 text-sm">
    <p>Xuất {notes.length} ghi chú dưới dạng TSV UTF-8. Chỉ xuất nội dung chữ và nhãn, không kèm lịch FSRS, lịch sử, tệp nghe hoặc ảnh.</p>
    <p>Khi nhập vào Anki, chọn dấu tab, tắt HTML, ghép cột 1–5 với các trường văn bản và cột 6 với Tags. Bỏ qua cột không dùng.</p>
    <ol className="grid grid-cols-2 gap-2 rounded-xl bg-soft p-3">
      {columns.map((c, i) => <li key={c}>{i + 1}. {c}</li>)}
    </ol>
    <label className="flex min-h-11 items-center gap-2"><input className="size-5 shrink-0 accent-primary" type="checkbox" checked={header}
      onChange={(e) => setHeader(e.target.checked)} /> Thêm tiêu đề để nhập lại vào Hanami</label>
    <Button onClick={() => download(exportNotes(notes, header), "Hanami.tsv")}><Download /> Tải tệp TSV</Button>
  </div>;
}

type Submit = (input: Record<string, unknown>) => void;
export function ImportPanel({ notes, decks, parent, submit }: { notes: Note[]; decks: Deck[]; parent: string; submit: Submit }) {
  const destination = useDestination(decks,parent);
  const [moving,setMoving] = useState(false);
  const [file, setFile] = useState<{ bytes: Uint8Array; name: string }>();
  const [header, setHeader] = useState(true);
  const [sheet, setSheet] = useState<Sheet>();
  const [mapping, setMapping] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [duplicates, setDuplicates] = useState("skip");
  const [reverse, setReverse] = useState(false);
  const plan = useMemo(() => sheet && prepare(sheet, mapping, notes), [sheet, mapping, notes]);
  function parse(source: typeof file, withHeader: boolean) {
    setError("");
    setSheet(undefined);
    if (!source) return;
    try {
      const result = readTable(source.bytes, source.name, withHeader);
      setSheet(result);
      setMapping(result.mapping);
    } catch (e) { setError(e instanceof Error ? e.message : "Không đọc được tệp."); }
  }
  return <div className="grid min-w-0 gap-4 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label className="min-w-0 flex-1 font-semibold">CSV hoặc TSV · UTF-8 · tối đa 1 MB và 1.000 dòng
        <input className="mt-2 block min-h-11 w-full rounded-lg border p-2 file:mr-3 file:text-accent"
          type="file" accept=".csv,.tsv,.txt" onChange={async (e) => {
            const f = e.currentTarget.files?.[0];
            setSheet(undefined);
            setFile(undefined);
            setMoving(false);
            if (!f) return;
            destination.setName(f.name.replace(/\.[^.]+$/, "").slice(0,80));
            if (f.size > 1048576) return setError("Tệp vượt 1 MB.");
            try {
              const next = { bytes: new Uint8Array(await f.arrayBuffer()), name: f.name };
              setFile(next);
              parse(next, header);
            } catch { setError("Không đọc được tệp."); }
          }} />
      </label>
      <Button variant="outline" onClick={() => download(tsv([columns]), "Mau-Hanami.tsv")}>Tải mẫu</Button>
    </div>
    <label className="flex min-h-11 items-center gap-2">
      <input className="size-5 shrink-0 accent-primary" type="checkbox" checked={header} onChange={(e) => {
        setHeader(e.target.checked); parse(file, e.target.checked);
      }} /> Dòng đầu là tiêu đề
    </label>
    {destination.fields}
    {error && <p role="alert">{error}</p>}
    {sheet && plan && <>
      <div className="account grid grid-cols-2 gap-3 sm:grid-cols-3">
        {columns.map((label, i) => <label key={label}>{label}{i < 3 && " *"}
          <select value={mapping[i]} onChange={(e) => setMapping(mapping.map((x, j) => j === i ? Number(e.target.value) : x))}>
            <option value={-1}>{i < 3 ? "Chọn cột" : "Bỏ qua"}</option>
            {sheet.headers.map((name, j) => <option value={j} key={j}>{j + 1} · {name}</option>)}
          </select>
        </label>)}
      </div>
      {!plan.valid ? <p role="alert">Chọn đủ ba trường bắt buộc và dùng mỗi cột một lần.</p> : <>
        <p className="text-xs text-muted sm:hidden">Vuốt ngang bảng để xem các cột còn lại.</p>
        <div className="max-h-64 overflow-auto rounded-xl border" tabIndex={0}>
          <table className="w-full text-left text-sm">
            <caption className="p-2 text-left">Xem trước {plan.preview.length} dòng đầu</caption>
            <thead className="sticky top-0 bg-soft"><tr>{["Dòng", "Kết quả", ...columns].map((name) =>
              <th key={name} className="p-2 whitespace-nowrap">{name}</th>)}</tr></thead>
            <tbody>{plan.preview.map((r) => <tr key={r.line} className="border-t">
              <td className="p-2">{r.line}</td><td className="min-w-28 p-2">{r.status}</td>
              {r.fields.map((v, i) => <td className="min-w-28 p-2 wrap-anywhere" key={i}
                lang={[0, 1, 3].includes(i) ? "ja" : "vi"}>{v}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
        <p role="status">{plan.rows.length - plan.duplicates} mới · {plan.duplicates} đã có · {plan.repeated} lặp trong tệp (giữ dòng đầu) · {plan.errors.length} lỗi</p>
        {!!plan.errors.length && <Button variant="outline" onClick={() =>
          download(tsv([["Dòng", "Lỗi"], ...plan.errors]), "Hanami-loi.tsv")}>Tải danh sách dòng lỗi</Button>}
        <p>{(plan.rows.length - plan.duplicates) * (reverse ? 2 : 1)} thẻ mới dự kiến.</p>
        {!!plan.matches.length && <details>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">Đối chiếu {plan.matches.length} ghi chú đã có</summary>
          <ul className="max-h-48 overflow-auto rounded-lg bg-soft p-3">{plan.matches.map(n =>
            <li className="wrap-anywhere py-1" key={n.id}><span lang="ja">{n.surface}</span> · {deckPath(decks,n.deck)}
              {n.cards.some(c => c.trashed) && " · Có thẻ trong thùng rác"}</li>)}</ul>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={moving} onChange={e => setMoving(e.target.checked)} />
            Chỉ chuyển các ghi chú khớp và mọi chiều thẻ sang bộ nhận, giữ nguyên lịch. Bỏ qua dòng mới.
          </label>
          {moving && <Button disabled={!destination.valid} onClick={() => submit({action:"move",ids:plan.matches.map(n => n.id), ...destination.payload})}>
            Xác nhận chuyển {plan.matches.length} ghi chú cũ</Button>}
        </details>}
        <label className="account">Ghi chú tự nhập trùng chữ, cách đọc và nghĩa
          <select value={duplicates} onChange={(e) => setDuplicates(e.target.value)}>
            <option value="skip">Bỏ qua trùng</option>
            <option value="update">Gộp ví dụ và nhãn vào ghi chú cũ</option>
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input className="size-5 shrink-0 accent-primary" type="checkbox" checked={reverse} onChange={(e) => setReverse(e.target.checked)} />
          Tạo thêm chiều Việt → Nhật cho ghi chú mới
        </label>
        <p className="text-muted">{moving && plan.matches.length ? "Chỉ chuyển các ghi chú đã đối chiếu ở trên." :
          "Bỏ qua dòng lỗi. Giữ nguyên bộ, lịch và lượt ôn của thẻ cũ."}</p>
        <Button disabled={!destination.valid || (moving && !!plan.matches.length) || !plan.rows.length || (duplicates === "skip" && plan.duplicates === plan.rows.length)}
          onClick={() => submit({ action: "import", ...destination.payload, duplicates, reverse, rows: plan.rows })}>
          Nhập {plan.rows.length - (duplicates === "skip" ? plan.duplicates : 0)} ghi chú
        </Button>
      </>}
    </>}
  </div>;
}
