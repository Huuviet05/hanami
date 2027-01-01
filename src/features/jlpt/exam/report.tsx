import Link from "next/link";
import { Analysis } from "../review/analysis";
import { StudyTools } from "../review/study-tools";
import { kinds, type Breakdown } from "../review/breakdown";
import { Explanation } from "../review/explanation";
import { useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ChartNoAxesCombined, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { Asset, Question } from "../session/question";
import { label, reference } from "../session/cache";
import { bookletItem } from "./answer-sheet";
import { supplements, shape } from "./edition";
import { sections, subjects } from "../workbook/plan";
import { clock, stats, type Item, type Run } from "./model";
import type { Api } from "./client";
import s from "./exam.module.css";

export function Report({ run, items, api }: { run: Run; items: Item[]; api: Api }) {
  const tr = useI18n();
  const key = run.key!;
  const { correct, wrong, blank } = stats(run.marks, key, items);
  const [onlyWrong, setOnlyWrong] = useState(false);
  const errors = onlyWrong ? wrong : items.filter(i => run.marks[i.index] !== key[i.index]);
  const [mode, set] = useState<"all" | "wrong" | "blank" | "retry">("all");
  const [group, focus] = useState<Breakdown>();
  const [at, setIndex] = useState(0);
  const content = useRef<HTMLDivElement>(null);
  function move(position: number) {
    setIndex(position);
    requestAnimationFrame(() => {
      content.current?.focus({ preventScroll: true });
      content.current?.scrollIntoView({block:"start"});
    });
  }
  const [answers, mark] = useState<Record<number, number>>({});
  const [graded, grade] = useState(false);
  const book = useMemo(() => ({ asset: (name: string) => api.asset(run.id, name) }), [api, run.id]);
  const retry = mode === "retry";
  const rows = group ? (group.errors.length ? group.errors : group.rows) : retry ? errors : mode === "wrong" ? wrong : mode === "blank" ? blank : items;
  const item = rows[at], index = item.index;
  const value = retry ? answers[index] ?? 0 : run.marks[index];
  const locked = !retry || graded;
  const choose = (n: number) => mark(prev => ({ ...prev, [index]: n }));
  const start = (m: typeof mode, mistakes = false) => { focus(undefined); setOnlyWrong(mistakes); move(0); set(m); grade(false); mark({}); };
  return <>
    <section className={s.summary}>
      <div>
        <p className={s.kicker}>N3 · {label(run.period)} · {clock(run.elapsed.reduce((a,b) => a+b,0))}</p>
        <h1>{tr("Đúng {0}/{1} câu", correct, items.length)} · {Math.round(correct*100/items.length)}%</h1>
        <p>{tr("Sai {0} · Bỏ trống {1}", wrong.length, blank.length)}</p>
        <p className={s.muted}>{tr("Đây là kết quả tự đối chiếu, không quy đổi sang điểm JLPT.")}</p>
        <p className={s.muted}>{tr("Thời gian từng phần")} · {run.elapsed.map(clock).join(" / ")}</p>
        <p className={s.muted}>{tr("Kiến thức ngôn ngữ")} · {stats(run.marks, key, items.filter(i => i.subject === "V" || i.subject === "G")).correct}/{shape(run.period).V + shape(run.period).G}</p>
      </div>
      <div className={s.totals}>
        {sections.map(subject => {
          const list = items.filter(row => row.subject === subject);
          const result = stats(run.marks, key, list);
          return <div key={subject}><span>{tr(subjects[subject])}</span>
            <progress max={list.length} value={result.correct} aria-label={tr(subjects[subject])}/>
            <b>{result.correct}/{list.length}</b><small>{tr("Bỏ trống {0}", result.blank.length)}</small></div>;
        })}
      </div>
    </section>
    {!retry && <Link href={"/jlpt/n3/nang-luc?luot="+run.id}
      className="inline-flex min-h-11 items-center gap-2 font-semibold text-accent hover:underline">
      <ChartNoAxesCombined size={18}/>{tr("So sánh nhiều kỳ và luyện cùng dạng")}<ArrowRight size={16}/>
    </Link>}
    {!retry && <Link href="/jlpt/n3/san-sang" className="inline-flex min-h-11 items-center gap-2 font-semibold text-accent sm:ml-6">
      {tr("Sẵn sàng thi N3")}<ArrowRight size={16}/>
    </Link>}
    {!retry && <Analysis run={run} items={items} open={g => { start("all"); focus(g); }}/>}
    {(wrong.length > 0 || blank.length > 0) && <div className={s.row + " my-4 border-b border-line pb-3"}>
      <p className={s.muted}>{tr("Câu sai và câu bỏ trống đã vào Sổ lỗi N3. Luyện trong sổ để lưu tiến độ.")}</p>
      <Link className="inline-flex min-h-11 items-center gap-2 font-semibold text-accent hover:underline" href={"/so-loi/n3?ky=" + run.period}>
        {tr("Mở Sổ lỗi N3")} <ArrowRight size={17}/>
      </Link>
    </div>}
    <div className={s.row}>
      <Button variant="outline" aria-pressed={!group && mode === "all"} onClick={() => start("all")}>{tr("Tất cả câu hỏi")}</Button>
      <Button variant="outline" aria-pressed={mode === "wrong"} disabled={!wrong.length} onClick={() => start("wrong")}>{tr("Câu sai")} · {wrong.length}</Button>
      <Button variant="outline" aria-pressed={mode === "blank"} disabled={!blank.length} onClick={() => start("blank")}>{tr("Bỏ trống {0}", blank.length)}</Button>
      {!!wrong.length && <Button variant="outline" onClick={() => start("retry", true)}><RotateCcw/>{tr("Luyện lại câu sai")}</Button>}
      <Button disabled={!wrong.length && !blank.length} onClick={() => start("retry")}><RotateCcw/>{tr("Luyện lại câu sai và bỏ trống")}</Button>
    </div>
    {retry && <div className={s.listening} role="status">
      {graded ? tr("Luyện lại đúng {0}/{1} câu", errors.filter(r => answers[r.index] === key[r.index]).length, errors.length) :
        tr("Đã chọn {0}/{1} câu", Object.keys(answers).length, errors.length)}
      {" · "}{tr("Điểm thi ban đầu được giữ nguyên.")} {tr("Lượt luyện nhanh này không tính vào Sổ lỗi.")}
    </div>}
    <div className={s.workspace}>
      <div className={s.main + " scroll-mt-28"} ref={content} tabIndex={-1}>
        {group && <div className={s.row + " mb-3"}><b>{tr(kinds[group.kind] ?? group.kind)} · {at+1}/{rows.length}</b>
          <Link className="inline-flex min-h-11 items-center gap-2 font-semibold text-accent hover:underline"
            href={"/jlpt/n3/nang-luc?luot="+run.id+"&dang="+group.subject+group.rows[0].group}>
            {tr("Luyện câu khác cùng dạng")}<ArrowRight size={16}/></Link>
          <Button variant="ghost" onClick={() => start("all")}>{tr("Bỏ lọc dạng câu")}</Button></div>}
        <StudyTools api={api} id={run.id} period={run.period} item={item} enabled={locked}>
        <Question key={index} item={bookletItem(item,run.period)} book={book} mark={value} correct={locked ? key[index] : undefined} locked={locked} choose={choose}/>
        {item.sound && <Asset name={item.sound} book={book} key={index}/>}
        {locked && <Explanation key={run.id} api={api} id={run.id} period={run.period} item={item} mark={value}/>}
        </StudyTools>
        {!locked && !item.options.some(Boolean) && <div className={s.numbers}>
          {Array.from({length:item.choices},(_,i) => <button key={i} aria-pressed={value === i+1} onClick={() => choose(i+1)}>{i+1}</button>)}
        </div>}
      </div>
      <aside className={s.aside}>
        <strong>{tr(subjects[item.subject])} · {at+1}/{rows.length}</strong>
        {locked && <p role="status">
          {!!value && <b className={value === key[index] ? "text-success" : "text-accent"}>
            {value === key[index] ? tr("Chính xác") : tr("Trả lời sai")} · </b>}
          {value ? tr("Đã chọn {0}", value) : tr("Chưa trả lời")} · {tr("Đáp án {0}", key[index])}</p>}
        <div className={s.row}>
          <Button variant="outline" aria-label={tr("Câu trước")} disabled={!at} onClick={() => move(at-1)}><ArrowLeft/></Button>
          <select aria-label={tr("Chọn câu")} value={at} onChange={e => move(Number(e.target.value))}>
            {rows.map((row,i) => <option key={row.index} value={i}>{tr(subjects[row.subject])} · {tr("Câu {0}",bookletItem(row,run.period).number)}</option>)}
          </select>
          <Button variant="outline" aria-label={tr("Câu tiếp theo")} disabled={at===rows.length-1} onClick={() => move(at+1)}><ArrowRight/></Button>
        </div>
        {!locked && <Button onClick={() => grade(true)}>{tr("Chấm lượt luyện")}</Button>}
        <a className={s.minor} href={reference(run.period, item.subject)} target="_blank" rel="noopener noreferrer">LearnWithSubs · {label(run.period)}</a>
        {(supplements[run.period] === item.subject || (run.edition === 4 && item.subject === "R")) && <a className={s.minor} href={"https://gokakuya.com/en/exams/n3-" + run.period + "/answers"} target="_blank" rel="noopener noreferrer">Gokakuya · {label(run.period)}</a>}
      </aside>
    </div>
  </>;
}
