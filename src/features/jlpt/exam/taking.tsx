import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Clock3, LayoutGrid, Send } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { Question } from "../session/question";
import { label } from "../session/cache";
import { SheetPanel } from "./sheet-panel";
import { SubmitSection } from "./submit-section";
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
  const [editing,edit] = useState(false);
  const [confirming,confirmSubmit] = useState(false);
  const readingPosition = useRef<{top:number;index:number} | null>(null);
  const [onSheet,setOnSheet] = useState(false);
  const exam = useExam(api, initial, display, onSheet || confirming ? -1 : active-start);
  const { run, seconds, sheet, busy, saving, failure, expired, action, save } = exam;
  const { marks, flags, pos } = sheet;
  const at = pos - start;
  const item = items[at];
  const book = useMemo(() => ({ asset: (name: string) => api.asset(run.id, name) }), [api, run.id]);
  const heardAll = listening && run.played >= items.length;
  const locked = expired || busy || !!failure || heardAll;
  const submit = <Button className="w-full" disabled={!!failure || expired || busy || saving}
    onClick={()=>confirmSubmit(true)}><Send/>{listening ? tr("Nộp bài thi") : tr("Nộp phần này")}</Button>;
  useLayoutEffect(()=>{
    if(heardAll) jumpTo("listening-complete");
  },[heardAll]);
  const filled = marks.filter(Boolean).length;
  const move = (i: number) => {
    if (locked || listening) return;
    readingPosition.current = null;
    edit(false);
    save({ pos: start + i });
    setActive(start + i);
    jumpTo("question-" + (start + i));
  };
  function showSheet() {
    const sheet = document.getElementById("exam-sheet");
    if (!readingPosition.current && sheet && sheet.getBoundingClientRect().top > (timer.current?.offsetHeight ?? 0) + 24) {
      readingPosition.current = {top: window.scrollY, index: active};
    }
    jumpTo("exam-sheet");
  }
  function backToPaper() {
    const saved = readingPosition.current;
    readingPosition.current = null;
    edit(false);
    if (!saved) return jumpTo("question-" + pos);
    document.getElementById("question-" + saved.index)?.focus({preventScroll:true});
    window.scrollTo({top:saved.top,behavior:"instant"});
  }
  function choose(value: number) {
    if (!locked) save({ marks: marks.map((m,i) => i === at ? m === value ? 0 : value : m) });
  }
  return (
    <div ref={root} className={s.root} data-n3-timed="">
      <div ref={timer} className={s.timer}>
        <button type="button" className={s.exit} disabled={saving || !!failure || busy} onClick={home}
          aria-label={tr("Về phòng thi")} title={tr("Về phòng thi")}><ArrowLeft size={20}/></button>
        <div className={s.part}><small>N3 · {label(run.period)} · {run.stage+1}/3</small><h1>{tr(parts[run.stage])}</h1></div>
        {!listening && <button type="button" className={s.shortcut} aria-label={tr("Phiếu trả lời")}
          aria-controls="exam-sheet" onClick={showSheet}><LayoutGrid size={18} aria-hidden/>
          <span>{tr("Phiếu")}</span>{filled}/{marks.length}</button>}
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
        <div className={s.main} onFocusCapture={event=>{
          const target=event.target.closest<HTMLElement>("[data-question]");
          if(target)setActive(Number(target.dataset.question));
        }}>
          {!listening ? <WrittenPaper items={items} sheet={sheet} locked={locked} save={save}/> :
            heardAll ? <section id="listening-complete" tabIndex={-1} className={s.listening}
              style={{scrollMarginTop:"var(--timer-height,78px)"}}>
              <p role="status" className="mb-3 font-semibold">{tr("Đã nghe hết {0} câu. Hãy nộp bài.",items.length)}</p>
              {submit}
            </section> : <>
            <Listening key={run.played} exam={exam} api={api} name={item.sound!}/>
            <Question key={pos} item={item} book={book} mark={marks[at]} locked={locked} choose={choose}/>
            {!item.options.some(Boolean) && <div className={s.numbers}>
              {Array.from({ length: item.choices }, (_,i) =>
                <button key={i} disabled={locked} aria-pressed={marks[at] === i+1} onClick={() => choose(i+1)}>{i+1}</button>)}
            </div>}
          </>}
        </div>
        <aside className={s.aside+" "+s.form} id="exam-sheet" tabIndex={-1}
          onFocus={()=>setOnSheet(true)} onBlur={event=>{
            if(!event.currentTarget.contains(event.relatedTarget))setOnSheet(false);
          }} aria-label={tr("Phiếu trả lời")}>
          <div className={s.sheetTop}>
            <strong>{tr("Phiếu trả lời")}</strong><span>{filled} / {marks.length}</span>
          </div>
          {!listening && <button type="button" className={s.return} onClick={backToPaper}>
            <ArrowLeft size={16}/>{tr("Quay lại đề")}
          </button>}
          {listening && !heardAll && <p className={s.muted}>{tr("Nghe một lượt theo thứ tự. Chọn đáp án ngay khi nghe. Không thể tua hoặc quay lại.")}</p>}
          <SheetPanel items={items} sheet={sheet} current={heardAll ? -1 : listening || editing ? pos : active}
            locked={locked} editing={editing} changeMode={edit} move={move} save={save}/>
          <div className={s.finish}>
            {!heardAll && submit}
            <button className={s.minor} disabled={busy || saving || !!failure} onClick={() => {
              if (confirm(tr("Bỏ lượt thi này? Bạn sẽ không nhận được điểm."))) void action("abort");
            }}>{tr("Bỏ lượt thi")}</button>
          </div>
        </aside>
      </div>
      <SubmitSection open={confirming && !expired && !failure} stage={run.stage} seconds={seconds}
        blank={marks.length-filled} marked={flags.length} disabled={busy || saving || expired || !!failure}
        close={()=>confirmSubmit(false)} submit={()=>{confirmSubmit(false);void action("finish");}}/>
    </div>
  );
}
