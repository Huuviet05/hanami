import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { ExamError, type Api } from "../exam/client";
import { subjects } from "../workbook/plan";
import { label } from "../session/cache";
import { Asset, Question } from "../session/question";
import type { Item } from "../exam/model";
import { StudyTools } from "./study-tools";
import { Explanation } from "./explanation";
import type { Mistake } from "./filters";
import e from "../exam/exam.module.css";
import s from "./review.module.css";

type Props = { api: Api; list: Mistake[]; reveal: boolean; back: () => void };
type Saved = { streak: number; correct: number; revision: number };
type Loaded = { item: Item; original?: number; correct?: number };

export function Practice(props: Props) {
  const [at, move] = useState(0);
  return <Entry {...props} key={at} at={at} next={() => move(at+1)}/>;
}

function Entry({ api, list, reveal, back, at, next }: Props & { at: number; next: () => void }) {
  const tr = useI18n();
  const row = list[at];
  const { id, idx, period, revision } = row;
  const [data, load] = useState<Loaded>();
  const [mark, choose] = useState(0);
  const [saved, set] = useState<Saved>();
  const [busy, wait] = useState(false);
  const [error, fail] = useState(0);
  const lock = useRef(false);
  const title = useRef<HTMLHeadingElement>(null);
  const book = useMemo(() => ({ asset: (name: string) => api.asset(id,name) }), [api,id]);
  useEffect(() => {
    let live = true;
    title.current?.focus();
    title.current?.scrollIntoView({block:"start"});
    api.review<Loaded>({op:"question",id,index:idx,reveal})
      .then(data => { if (live) load(data); })
      .catch(() => { if (live) fail(404); });
    return () => { live = false; };
  }, [api,id,idx,reveal]);

  async function grade() {
    if (lock.current || !mark || reveal || saved) return;
    lock.current = true; wait(true); fail(0);
    try {
      set(await api.review<Saved>({op:"retry",id,index:idx,revision,mark}));
    } catch (err) {
      fail(err instanceof ExamError ? err.status : 503);
    } finally { wait(false); lock.current = false; }
  }
  const locked = reveal || !!saved;
  const value = reveal ? data?.original ?? 0 : mark;
  const answer = saved?.correct ?? data?.correct;
  const item = data?.item;
  return <div className={e.root}>
    <div className={e.head}>
      <Button variant="ghost" disabled={busy} onClick={back}><ArrowLeft/>{tr("Về Sổ lỗi N3")}</Button>
      <strong>{label(period)} · {tr(subjects[row.subject])}</strong>
    </div>
    <h1 className={s.title} ref={title} tabIndex={-1}>
      {reveal ? tr("Xem lời giải") : tr("Luyện lại câu sai") + " · " + (at+1) + "/" + list.length}
    </h1>
    {!!error && <p role="alert" className={s.warning}>{error === 409 ? tr("Tiến độ đã thay đổi trên thiết bị khác. Hãy mở lại từ sổ.") :
      error === 503 ? tr("Chưa xác nhận được kết quả. Thử lại hoặc mở sổ để kiểm tra.") :
        tr("Chưa mở được câu này. Hãy quay lại sổ để cập nhật.")}</p>}
    {!item && !error && <p role="status">{tr("Đang tải…")}</p>}
    {item && <div className={e.workspace}>
      <div className={e.main}>
        <StudyTools api={api} id={id} period={period} item={item} enabled={locked}>
        {item.sound && <Asset name={item.sound} book={book}/>}
        <Question book={book} item={item} mark={value} locked={locked || busy} correct={answer} choose={choose}/>
        {!locked && !item.options.some(Boolean) && <div className={e.numbers}>
          {Array.from({length:item.choices},(_,i) => <button key={i} aria-pressed={value === i+1}
            disabled={busy} onClick={() => choose(i+1)}>{i+1}</button>)}
        </div>}
        {locked && <div className={s.result} role="status">
          <b className={value === answer ? "text-success" : "text-accent"}>
            {value ? value === answer ? tr("Chính xác") : tr("Trả lời sai") : tr("Bỏ trống")}
          </b> · {value ? tr("Đã chọn {0}",value) : tr("Chưa trả lời")} · {tr("Đáp án {0}",answer!)}
          {saved && <p>{tr("Đã lưu")} · {saved.streak === 2 ? tr("Đã khắc phục") : tr("Đúng {0}/2 ngày",saved.streak)}</p>}
        </div>}
        {locked && <Explanation api={api} item={item} id={id} period={period} mark={value} single/>}
        </StudyTools>
      </div>
      <aside className={e.aside}>
        <b>{tr("Câu {0}",row.num)} · {tr("{0} lần",row.misses)}</b>
        <p className={e.muted}>{tr("Điểm thi ban đầu được giữ nguyên.")}</p>
        {!locked ? <Button disabled={!mark || busy || (!!error && error !== 503)} onClick={grade}><CheckCircle2/>{tr("Chấm câu này")}</Button> :
          saved && at+1 < list.length ? <Button onClick={next}>{tr("Câu tiếp theo")}<ArrowRight/></Button> :
            <Button variant="outline" onClick={back}>{tr("Quay lại danh sách")}</Button>}
      </aside>
    </div>}
  </div>;
}
