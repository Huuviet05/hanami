"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpenText, ChevronDown, RotateCcw } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { examApi } from "../exam/client";
import { sections, subjects } from "../workbook/plan";
import { label, sessions } from "../session/cache";
import { filterErrors, rowKey, type Filters, type Mistake, type NotebookData } from "./filters";
import { Practice } from "./practice";
import e from "../exam/exam.module.css";
import s from "./review.module.css";

const size = 20;

export function Notebook({ owner, period }: { owner: string; period: string }) {
  const tr = useI18n();
  const [api] = useState(() => examApi(owner));
  const [data, set] = useState<NotebookData>();
  const [failure, fail] = useState(false);
  const [request, requestAgain] = useState(0);
  const [filters, setFilters] = useState<Filters>({ period, subject: "", type: "", progress: "" });
  const [page, move] = useState(0);
  const [selected, select] = useState<string[]>([]);
  const [round, start] = useState<{ list: Mistake[]; reveal: boolean }>();
  useEffect(() => {
    let live = true;
    api.review<NotebookData>({ op: "errors" })
      .then(value => { if (live) set(value); })
      .catch(() => { if (live) fail(true); });
    return () => { live = false; };
  }, [api, request]);

  function goToPage(next: number) {
    move(next);
    window.scrollTo({ top: 0 });
  }
  function reload() {
    window.scrollTo({ top: 0 });
    start(undefined); select([]); fail(false); set(undefined); requestAgain(n => n + 1);
  }
  function filter(key: keyof Filters, value: string) {
    setFilters({ ...filters, [key]: value }); select([]); move(0);
  }
  const rows = filterErrors(data?.items ?? [], filters);
  const current = Math.min(page, Math.max(0, Math.ceil(rows.length / size) - 1));
  const slice = rows.slice(current*size, (current+1)*size);
  const all = slice.length > 0 && slice.every(r => selected.includes(rowKey(r)));
  const options = [
    ["period", tr("Kỳ thi"), [...sessions].reverse().filter(p => p === period || data?.items.some(r => r.period === p)).map(p => [p,label(p)])],
    ["subject", tr("Kỹ năng"), sections.map(k => [k,tr(subjects[k])])],
    ["type", tr("Kết quả"), [["wrong",tr("Câu sai")],["blank",tr("Bỏ trống")]]],
    ["progress", tr("Tiến độ"), [["open",tr("Cần luyện")],["resolved",tr("Đã khắc phục")]]],
  ] as const;

  if (round) return <Practice api={api} {...round} back={reload}/>;
  return <div className={e.root}>
    <nav className={e.head}>
      <Link href="/so-loi"><ArrowLeft size={17}/>{tr("Sổ lỗi")}</Link>
      <Link href="/jlpt/n3/nang-luc">{tr("Năng lực N3")}</Link>
      <Link href="/jlpt/n3/thi-thu">{tr("Thi thử JLPT N3")}</Link>
    </nav>
    <h1>{tr("Sổ lỗi thi thử N3")}</h1>
    <p className={e.muted + " my-3"}>{tr("Trả lời đúng vào hai ngày khác nhau để khắc phục một lỗi. Sai lại sẽ tính từ đầu.")}</p>
    {failure ? <div role="alert">{tr("Chưa tải được sổ lỗi. Hãy tải lại trang.")} <Button onClick={reload}>{tr("Thử lại")}</Button></div> :
      !data ? <p role="status">{tr("Đang tải…")}</p> : <>
        {data.active && <p className={s.warning}>{tr("Các câu của kỳ {0} đang ẩn trong lúc thi.", label(data.active))}</p>}
        <div className={s.filters}>
          {options.map(([key,title,values]) => <label key={key}>{title}
            <span className={s.select}>
              <select aria-label={title} value={filters[key]} onChange={ev => filter(key,ev.target.value)}>
                <option value="">{tr("Tất cả")}</option>
                {values.map(([value,name]) => <option value={value} key={value}>{name}</option>)}
              </select>
              <ChevronDown size={16} aria-hidden/>
            </span>
          </label>)}
        </div>
        {rows.length > 0 ? <>
          <div className={s.bar}>
            <label className={s.check}>
              <input type="checkbox" checked={all} onChange={() => select(all ?
                selected.filter(key => !slice.some(r => rowKey(r) === key)) : [...new Set([...selected,...slice.map(rowKey)])])}/>
              {tr("Chọn trang này")}
            </label>
            <span role="status">{tr("{0} câu", rows.length)}</span>
            <Button disabled={!selected.length} onClick={() => start({ list: rows.filter(r => selected.includes(rowKey(r))), reveal:false })}>
              <RotateCcw/>{tr("Luyện đã chọn ({0})", selected.length)}
            </Button>
          </div>
          <ul>{slice.map(r => {
            const key = rowKey(r), checked = selected.includes(key);
            return <li key={key} className={s.line}>
              <label className={s.check}>
                <input type="checkbox" checked={checked} onChange={() => select(checked ? selected.filter(k => k !== key) : [...selected,key])}/>
                <span><b>{label(r.period)} · {tr(subjects[r.subject])} · {tr("Câu {0}",r.num)}</b>
                  <small>{r.blank ? tr("Bỏ trống") : tr("Trả lời sai")} · {tr("{0} lần",r.misses)} · {new Date(r.last_seen).toLocaleDateString("vi-VN")}</small>
                </span>
              </label>
              <span className={r.streak === 2 ? "text-success" : e.muted}>{r.streak === 2 ? tr("Đã khắc phục") : tr("Đúng {0}/2 ngày",r.streak)}</span>
              <div className={s.actions}>
                <Button variant="ghost" onClick={() => start({list:[r],reveal:true})}><BookOpenText/>{tr("Xem lời giải")}</Button>
                <Button variant="outline" onClick={() => start({list:[r],reveal:false})}>{tr("Luyện lại")}</Button>
              </div>
            </li>;
          })}</ul>
          {rows.length > size && <div className={e.row + " mt-4"}>
            <Button variant="outline" disabled={!current} onClick={() => goToPage(current-1)}>{tr("Trang trước")}</Button>
            <span>{current+1} / {Math.ceil(rows.length/size)}</span>
            <Button variant="outline" disabled={(current+1)*size>=rows.length} onClick={() => goToPage(current+1)}>{tr("Trang sau")}</Button>
          </div>}
        </> : <p className="py-6">{data.items.length ? tr("Không có câu phù hợp với bộ lọc.") :
          tr("Câu sai và câu bỏ trống sẽ xuất hiện ở đây sau khi nộp bài thi thử N3.")}</p>}
      </>}
  </div>;
}
