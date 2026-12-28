"use client";

import { serviceErrorKey } from "../../i18n/service-errors";
import { useI18n } from "@/i18n/client";
import { useMemo, useState } from "react";
import { IMPORT_LIMITS, ImportParseError } from "../content/import/parsers/csv";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { deckPath } from "./tree";
import { useDestination } from "./destination";
import type { Deck, Note } from "./model";
import { columns, download, exportNotes, prepare, readTable, tsv, type Sheet } from "./transfer";

function tableError(tr: ReturnType<typeof useI18n>, error: string | ImportParseError) {
  if (typeof error === "string") return tr(error);
  switch (error.code) {
    case "UNCLOSED_QUOTE": return tr('Dòng {0}: dấu ngoặc kép (") mở chưa được đóng lại.', error.line);
    case "TOO_MANY_COLUMNS": return tr("Dòng {0}: vượt quá {1} cột cho phép.", error.line, IMPORT_LIMITS.MAX_COLUMNS);
    case "CELL_TOO_LONG": return tr("Dòng {0}: một ô vượt quá {1} ký tự.", error.line, IMPORT_LIMITS.MAX_CELL_CHARS);
    case "TOO_MANY_ROWS": return tr("Mỗi lần nhập tối đa 1.000 ghi chú.");
    default: return tr(error.message);
  }
}

export function ExportPanel({ notes }: { notes: Note[] }) {
  const tr = useI18n();
  const [header, setHeader] = useState(false);
  return <div className="grid gap-4 text-sm">
    <p>{tr("Xuất {0} ghi chú dưới dạng TSV UTF-8. Chỉ xuất nội dung chữ và nhãn, không kèm lịch FSRS, lịch sử, tệp nghe hoặc ảnh.", notes.length)}</p>
    <p>{tr("Khi nhập vào Anki, chọn dấu tab, tắt HTML, ghép cột 1–5 với các trường văn bản và cột 6 với Tags. Bỏ qua cột không dùng.")}</p>
    <ol className="grid grid-cols-2 gap-2 rounded-xl bg-soft p-3">
      {columns.map((c, i) => <li key={c}>{i + 1}. {tr(c)}</li>)}
    </ol>
    <label className="flex min-h-11 items-center gap-2"><input className="size-5 shrink-0 accent-primary" type="checkbox" checked={header}
      onChange={(e) => setHeader(e.target.checked)} /> {tr("Thêm tiêu đề để nhập lại vào Hanami")}</label>
    <Button onClick={() => download(exportNotes(notes, header, columns.map((key) => tr(key))), "Hanami.tsv")}><Download /> {tr("Tải tệp TSV")}</Button>
  </div>;
}

type Submit = (input: Record<string, unknown>) => void;
export function ImportPanel({ notes, decks, parent, submit }: { notes: Note[]; decks: Deck[]; parent: string; submit: Submit }) {
  const tr = useI18n();
  const destination = useDestination(decks,parent);
  const [moving,setMoving] = useState(false);
  const [file, setFile] = useState<{ bytes: Uint8Array; name: string }>();
  const [header, setHeader] = useState(true);
  const [sheet, setSheet] = useState<Sheet>();
  const [mapping, setMapping] = useState<number[]>([]);
  const [error, setError] = useState<string | ImportParseError>("");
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
    } catch (e) { setError(e instanceof ImportParseError ? e : serviceErrorKey(e, "Không đọc được tệp.")); }
  }
  return <div className="grid min-w-0 gap-4 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <label className="min-w-0 flex-1 font-semibold">{tr("CSV hoặc TSV · UTF-8 · tối đa 1 MB và 1.000 dòng")}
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
      <Button variant="outline" onClick={() => download(tsv([columns.map((key) => tr(key))]), "Mau-Hanami.tsv")}>{tr("Tải mẫu")}</Button>
    </div>
    <label className="flex min-h-11 items-center gap-2">
      <input className="size-5 shrink-0 accent-primary" type="checkbox" checked={header} onChange={(e) => {
        setHeader(e.target.checked); parse(file, e.target.checked);
      }} /> {tr("Dòng đầu là tiêu đề")}
    </label>
    {destination.fields}
    {error && <p role="alert">{tableError(tr, error)}</p>}
    {sheet && plan && <>
      <div className="account grid grid-cols-2 gap-3 sm:grid-cols-3">
        {columns.map((label, i) => <label key={label}>{tr(label)}{i < 3 && " *"}
          <select value={mapping[i]} onChange={(e) => setMapping(mapping.map((x, j) => j === i ? Number(e.target.value) : x))}>
            <option value={-1}>{i < 3 ? tr("Chọn cột") : tr("Bỏ qua")}</option>
            {sheet.headers.map((name, j) => <option value={j} key={j}>{j + 1} · {name || tr("Cột {0}", j + 1)}</option>)}
          </select>
        </label>)}
      </div>
      {!plan.valid ? <p role="alert">{tr("Chọn đủ ba trường bắt buộc và dùng mỗi cột một lần.")}</p> : <>
        <p className="text-xs text-muted sm:hidden">{tr("Vuốt ngang bảng để xem các cột còn lại.")}</p>
        <div className="max-h-64 overflow-auto rounded-xl border" tabIndex={0}>
          <table className="w-full text-left text-sm">
            <caption className="p-2 text-left">{tr("Xem trước {0} dòng đầu", plan.preview.length)}</caption>
            <thead className="sticky top-0 bg-soft"><tr>{["Dòng", "Kết quả", ...columns].map((name) =>
              <th key={name} className="p-2 whitespace-nowrap">{tr(name)}</th>)}</tr></thead>
            <tbody>{plan.preview.map((r) => <tr key={r.line} className="border-t">
              <td className="p-2">{r.line}</td><td className="min-w-28 p-2">{tr(r.status)}</td>
              {r.fields.map((v, i) => <td className="min-w-28 p-2 wrap-anywhere" key={i}
                lang={[0, 1, 3].includes(i) ? "ja" : "vi"}>{v}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
        <p role="status">{tr("{0} mới · {1} đã có · {2} lặp trong tệp (giữ dòng đầu) · {3} lỗi", plan.rows.length - plan.duplicates, plan.duplicates, plan.repeated, plan.errors.length)}</p>
        {!!plan.errors.length && <Button variant="outline" onClick={() =>
          download(tsv([[tr("Dòng"), tr("Lỗi")], ...plan.errors.map(([line, issue]) => [line, tr(issue)])]), "Hanami-loi.tsv")}>{tr("Tải danh sách dòng lỗi")}</Button>}
        <p>{tr("{0} mới dự kiến.", tr.cards((plan.rows.length - plan.duplicates) * (reverse ? 2 : 1)))}</p>
        {!!plan.matches.length && <details>
          <summary className="min-h-11 cursor-pointer py-3 font-semibold">{tr("Đối chiếu")} {plan.matches.length} {tr("ghi chú đã có")}</summary>
          <ul className="max-h-48 overflow-auto rounded-lg bg-soft p-3">{plan.matches.map(n =>
            <li className="wrap-anywhere py-1" key={n.id}><span lang="ja">{n.surface}</span> · {deckPath(decks,n.deck, tr("Chưa phân bộ"))}
              {n.cards.some(c => c.trashed) && (" " + tr("· Có thẻ trong thùng rác"))}</li>)}</ul>
          <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={moving} onChange={e => setMoving(e.target.checked)} />
            {tr("Chỉ chuyển các ghi chú khớp và mọi chiều thẻ sang bộ nhận, giữ nguyên lịch. Bỏ qua dòng mới.")}
          </label>
          {moving && <Button disabled={!destination.valid} onClick={() => submit({action:"move",ids:plan.matches.map(n => n.id), ...destination.payload})}>
            {tr("Xác nhận chuyển {0} ghi chú cũ", plan.matches.length)}</Button>}
        </details>}
        <label className="account">{tr("Ghi chú tự nhập trùng chữ, cách đọc và nghĩa")}
          <select value={duplicates} onChange={(e) => setDuplicates(e.target.value)}>
            <option value="skip">{tr("Bỏ qua trùng")}</option>
            <option value="update">{tr("Gộp ví dụ và nhãn vào ghi chú cũ")}</option>
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2">
          <input className="size-5 shrink-0 accent-primary" type="checkbox" checked={reverse} onChange={(e) => setReverse(e.target.checked)} />
          {tr("Tạo thêm chiều Việt → Nhật cho ghi chú mới")}
        </label>
        <p className="text-muted">{moving && plan.matches.length ? tr("Chỉ chuyển các ghi chú đã đối chiếu ở trên.") :
          tr("Bỏ qua dòng lỗi. Giữ nguyên bộ, lịch và lượt ôn của thẻ cũ.")}</p>
        <Button disabled={!destination.valid || (moving && !!plan.matches.length) || !plan.rows.length || (duplicates === "skip" && plan.duplicates === plan.rows.length)}
          onClick={() => submit({ action: "import", ...destination.payload, duplicates, reverse, rows: plan.rows })}>
          {tr("Nhập {0} ghi chú", plan.rows.length - (duplicates === "skip" ? plan.duplicates : 0))}
        </Button>
      </>}
    </>}
  </div>;
}
