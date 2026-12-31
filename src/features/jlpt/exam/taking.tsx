import { useMemo } from "react";
import { Check, Clock3, Flag, LayoutGrid, Send } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { Question } from "../session/question";
import { label } from "../session/cache";
import { subjects } from "../workbook/plan";
import { clock, parts, range, type Item } from "./model";
import { useExam } from "./use-exam";
import type { Api, PageData } from "./client";
import { Listening } from "./listening";
import { jumpTo, WrittenPaper } from "./written-paper";
import { usePaperNav } from "./use-paper-nav";
import s from "./exam.module.css";

export function Taking({ api, initial, items, display, home }: {
  api: Api; initial: PageData; items: Item[]; display: (p: PageData) => void; home: () => void;
}) {
  const tr = useI18n();
  const [start] = range(initial.run.period, initial.run.stage);
  const listening = initial.run.stage === 2;
  const { root, timer, active, setActive } = usePaperNav(start, initial.run.pos, listening);
  const exam = useExam(api, initial, display, active-start);
  const { run, seconds, sheet, busy, saving, failure, expired, action, save } = exam;
  const { marks, flags, pos } = sheet;
  const at = pos - start;
  const item = items[at];
  const book = useMemo(() => ({ asset: (name: string) => api.asset(run.id, name) }), [api, run.id]);
  const locked = expired || busy || !!failure || listening && run.played >= items.length;
  const filled = marks.filter(Boolean).length;
  const move = (i: number) => {
    if (locked || listening) return;
    save({ pos: start + i });
    setActive(start + i);
    jumpTo("question-" + (start + i));
  };
  function choose(value: number) {
    if (!locked) save({ marks: marks.map((m,i) => i === at ? m === value ? 0 : value : m) });
  }
  return (
    <div ref={root} className={s.root}>
      <div ref={timer} className={s.timer}>
        <div><small>N3 · {label(run.period)}　/　{run.stage+1} / 3</small><h1>{tr(parts[run.stage])}</h1></div>
        {!listening && <button type="button" className={s.shortcut} aria-label={tr("Phiếu trả lời")}
          onClick={() => jumpTo("exam-sheet")}><LayoutGrid size={18} aria-hidden/>{filled}/{marks.length}</button>}
        <strong role="timer" data-low={seconds <= 300}><Clock3 aria-hidden/>{clock(seconds)}</strong>
        {exam.offline && !failure && <p role="alert" className={s.error}>{tr("Hãy kết nối lại. Đồng hồ vẫn chạy, chỉ đáp án đã lưu trước hạn được chấm.")}</p>}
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
        <progress value={filled} max={marks.length} aria-label={tr("Phiếu trả lời")}/>
      </div>
      <div className={s.save} role="status">
        <span>{tr("Đã chọn {0}/{1} câu", filled, marks.length)}</span>
        {expired ? tr("Hết giờ. Máy chủ chốt các lựa chọn đã lưu.") : failure ? tr("Cần kiểm tra lượt thi") :
          saving ? tr("Đang lưu…") : tr("Đã lưu lúc {0}", new Date(run.saved).toLocaleTimeString("vi-VN"))}
      </div>
      <div className={s.workspace}>
        <div className={s.main}>
          {!listening ? <WrittenPaper items={items} sheet={sheet} locked={locked} save={save}/> : <>
            <Listening key={run.played} exam={exam} api={api} name={item.sound!}/>
            <Question key={pos} item={item} book={book} mark={marks[at]} locked={locked} choose={choose}/>
            {!item.options.some(Boolean) && <div className={s.numbers}>
              {Array.from({ length: item.choices }, (_,i) =>
                <button key={i} disabled={locked} aria-pressed={marks[at] === i+1} onClick={() => choose(i+1)}>{i+1}</button>)}
            </div>}
          </>}
        </div>
        <aside className={s.aside} id="exam-sheet" tabIndex={-1} aria-label={tr("Phiếu trả lời")}>
          <div className={s.sheetTop}>
            <strong>{tr("Phiếu trả lời")}</strong><span>{filled} / {marks.length}</span>
          </div>
          {!listening && [...new Set(items.map(i => i.subject))].map(subject =>
            <div key={subject}>
              <h3>{tr(subjects[subject])}</h3>
              <div className={s.numbers}>{items.map((row,i) => row.subject !== subject ? null :
                <button key={i} disabled={locked} aria-current={active === row.index ? "step" : undefined}
                  aria-label={tr("Câu hỏi {0}", i+1) + " · " + (marks[i] ? tr("Đã chọn {0}", marks[i]) : tr("Chưa trả lời")) + (flags.includes(row.index) ? " · " + tr("Xem lại") : "")}
                  data-answered={!!marks[i]} onClick={() => move(i)}>
                  {i+1}{flags.includes(row.index) ? <Flag aria-hidden size={13}/> : !!marks[i] && <Check aria-hidden size={12}/>}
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
