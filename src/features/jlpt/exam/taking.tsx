import { useMemo } from "react";
import { ArrowLeft, ArrowRight, Check, Clock3, Flag, Send } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { Question } from "../session/question";
import { label } from "../session/cache";
import { subjects } from "../workbook/plan";
import { clock, parts, range, type Item } from "./model";
import { useExam } from "./use-exam";
import type { Api, PageData } from "./client";
import { Listening } from "./listening";
import s from "./exam.module.css";

export function Taking({ api, initial, items, display, home }: {
  api: Api; initial: PageData; items: Item[]; display: (p: PageData) => void; home: () => void;
}) {
  const tr = useI18n();
  const exam = useExam(api, initial, display);
  const { run, seconds, sheet, busy, saving, failure, expired, action, save } = exam;
  const [start] = range(run.period, run.stage);
  const { marks, flags, pos } = sheet;
  const at = pos - start;
  const item = items[at];
  const listening = run.stage === 2;
  const book = useMemo(() => ({ asset: (name: string) => api.asset(run.id, name) }), [api, run.id]);
  const locked = expired || busy || !!failure || listening && run.played >= items.length;
  const filled = marks.filter(Boolean).length;
  const move = (i: number) => {
    if (locked || listening) return;
    save({ pos: start + i });
    window.scrollTo(0, 0);
  };
  function choose(value: number) {
    if (!locked) save({ marks: marks.map((m,i) => i === at ? m === value ? 0 : value : m) });
  }
  const flagged = flags.includes(pos);
  return (
    <div className={s.root}>
      <div className={s.timer}>
        <div><small>N3 · {label(run.period)}　/　{run.stage+1} / 3</small><h1>{tr(parts[run.stage])}</h1></div>
        <strong role="timer" data-low={seconds <= 300}><Clock3/>{clock(seconds)}</strong>
      </div>
      <div className={s.save} role="status">
        <span>{tr("Đã chọn {0}/{1} câu", filled, marks.length)}</span>
        {expired ? tr("Hết giờ. Máy chủ chốt các lựa chọn đã lưu.") : failure ? tr("Cần kiểm tra lượt thi") :
          saving ? tr("Đang lưu…") : tr("Đã lưu lúc {0}", new Date(run.saved).toLocaleTimeString("vi-VN"))}
      </div>
      {exam.offline && <p role="alert" className={s.error}>{tr("Hãy kết nối lại. Đồng hồ vẫn chạy, chỉ đáp án đã lưu trước hạn được chấm.")}</p>}
      {failure && <div className={s.error} role="alert">
        {failure === "network" && !expired ? <>
          {tr("Chưa lưu được. Giữ trang này mở và thử lại.")}
          <Button onClick={() => void exam.flush()}>{tr("Lưu lại")}</Button>
        </> : <>
          {failure === "conflict" ? tr("Lượt thi đã thay đổi. Mở bản máy chủ để tiếp tục.") :
            tr("Hãy kết nối lại. Đồng hồ vẫn chạy, chỉ đáp án đã lưu trước hạn được chấm.")}
          <Button onClick={() => void exam.read(true)}>{tr("Tải bản mới")}</Button>
        </>}
      </div>}
      <div className={s.workspace}>
        <div className={s.main}>
          {listening && <Listening key={run.played} exam={exam} api={api} name={item.sound!}/>}
          <Question key={pos} item={item} book={book} mark={marks[at]} locked={locked} choose={choose}/>
          {!item.options.some(Boolean) && <div className={s.numbers}>
            {Array.from({ length: item.choices }, (_,i) =>
              <button key={i} disabled={locked} aria-pressed={marks[at] === i+1} onClick={() => choose(i+1)}>{i+1}</button>)}
          </div>}
          {!listening && <div className={s.row}>
            <Button variant="outline" disabled={locked || at === 0} onClick={() => move(at-1)}><ArrowLeft/>{tr("Câu trước")}</Button>
            <Button variant="ghost" aria-pressed={flagged} disabled={locked} onClick={() =>
              save({ flags: flagged ? flags.filter(n => n !== pos) : [...flags, pos] })}>
              <Flag fill={flagged ? "currentColor" : "none"}/>{flagged ? tr("Bỏ đánh dấu") : tr("Xem lại")}</Button>
            <Button disabled={locked || at === items.length-1} onClick={() => move(at+1)}>{tr("Câu tiếp theo")}<ArrowRight/></Button>
          </div>}
        </div>
        <aside className={s.aside}>
          <progress value={filled} max={marks.length} aria-label={tr("Phiếu trả lời")}/>
          {!listening && [...new Set(items.map(i => i.subject))].map(subject =>
            <div key={subject}>
              <h3>{tr(subjects[subject])}</h3>
              <div className={s.numbers}>{items.map((row,i) => row.subject !== subject ? null :
                <button key={i} disabled={locked} aria-current={at === i ? "step" : undefined}
                  aria-label={tr("Câu {0}", i+1) + " · " + (marks[i] ? tr("Đã chọn {0}", marks[i]) : tr("Chưa trả lời")) + (flags.includes(row.index) ? " · " + tr("Xem lại") : "")}
                  data-answered={!!marks[i]} onClick={() => move(i)}>
                  {i+1}{flags.includes(row.index) ? <Flag size={13}/> : !!marks[i] && <Check size={12}/>}
                </button>)}</div>
            </div>)}
          {listening && <p>{tr("Nghe một lượt theo thứ tự. Chọn đáp án ngay khi nghe. Không thể tua hoặc quay lại.")}</p>}
          <Button className="w-full" disabled={!!failure || expired || busy || saving} onClick={() => {
            if (confirm(tr("Còn {0} câu trống và {1} câu đánh dấu. Nộp ngay và khóa phần này?", marks.length-filled, flags.length)))
              void action("finish");
          }}><Send/>{listening ? tr("Nộp bài thi") : tr("Nộp phần này")}</Button>
          <div className={s.row}>
            <button className={s.minor} disabled={saving || !!failure || busy} onClick={home}>{tr("Về phòng thi")}</button>
            <button className={s.minor} disabled={busy || saving || !!failure} onClick={() => {
              if (confirm(tr("Bỏ lượt thi này? Bạn sẽ không nhận được điểm."))) void action("abort");
            }}>{tr("Bỏ lượt thi")}</button>
          </div>
        </aside>
      </div>
    </div>
  );
}
