"use client";
import {QuizReceipt} from "@/features/live-quiz/rewards";
import {useFocus} from "../quiz-journal/use-focus";
import {base} from "../quiz-journal/model";
import Link from "next/link";
import { useRef, useState, useEffect } from "react";
import { ArrowLeft, ArrowRight, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { Dialog } from "@/components/ui/dialog";
import { Setup } from "./setup";
import { Answers } from "./answers";
import { Feedback, Results, type Entry } from "./review";
import { quizStep } from "./actions";
import { capacity, labels, type Config, type Outcome, type Request, type Round, type Source } from "./model";

export function DeckQuiz(props: { sources: Source[]; initial: string; unavailable: boolean; signedIn: boolean }) {
  const tr = useI18n();
  const source = props.sources.find(s => s.id === props.initial)!;
  const [config, setConfig] = useState<Config>({ source: source.id, kind: source.choices ? "single" : "pairs",
    direction: "ja", count: 5, guided: true });
  const [round, setRound] = useState<Round>();
  const [selected, setSelected] = useState<number[]>([]);
  const [outcome, setOutcome] = useState<Outcome>();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [original, setOriginal] = useState<Entry[]>();
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const top = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const [step,setStep]=useState(0);
  const finish=useFocus(round?String(step):"",busy||!!outcome||leaving||finished);
  const pairs = config.kind === "pairs";
  const current = props.sources.find(s => s.id === config.source)!;

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: "nearest", behavior: "instant" });
  }, [round?.number, finished, outcome]);

  function move(next?: Round) {
    setOutcome(undefined);
    setSelected(pairs ? [-1,-1,-1,-1] : []);
    setStep(n=>n+1);
    setRound(next);
    setError("");
  }
  function reset() {
    move();
    setFinished(false);
    setLeaving(false);
    setOriginal(undefined);
    setEntries([]);
  }
  async function run(input: Request) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const data = await quizStep(input,input.action==="check"?await finish():[]);
      if ("error" in data) return setError(data.error);
      if ("review" in data && round) {
        setEntries(prev => [...prev, { question: round.question, review: data.review }]);
        setOutcome(data);
      } else if ("question" in data) {
        if (input.action === "start") {
          setOriginal(undefined);
          setEntries([]);
          setFinished(false);
          move(data);
        } else setRound(data);
      }
    } catch {
      setError("Kết nối bị gián đoạn. Thử lại khi có mạng.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function start() {
    const max = capacity(current, config.kind);
    void run({ action: "start", config: { ...config, count: Math.min(config.count, max) } });
  }
  const clue = round?.clues;
  return <div className="dq">
    {round && !finished
      ? <button className="dq-back" disabled={busy} onClick={() => setLeaving(true)}><ArrowLeft size={17}/>{tr("Dừng lượt luyện")}</button>
      : <Link href={props.signedIn ? "/luyen-tap" : "/bo-tu-vung"} className="dq-back">
        <ArrowLeft size={17}/>{tr(props.signedIn ? "Luyện tập" : "Từ vựng Nhật – Việt")}</Link>}
    <div ref={top} tabIndex={-1} className="dq-stage">
      {!round ? <Setup {...props} config={config} update={v => { setConfig(v); setError(""); }} busy={busy} start={start} />
        : finished ? <>
          {outcome?.reportId&&<QuizReceipt event={outcome.reportId} kind="solo"/>}
          {outcome?.reportId&&<Link href={base+"/"+outcome.reportId} className="studio-link text-accent font-semibold">{tr("Xem báo cáo chi tiết")}</Link>}
          <Results entries={entries} original={original} config={config} reset={reset} again={start} busy={busy}
          retry={outcome?.retry ? () => {
            setOriginal(original ?? entries);
            setEntries([]);
            setFinished(false);
            move(outcome.retry);
          } : undefined} /></>
        : <section className="surface dq-form">
          <div className="dq-counter">
            <strong>{tr("Câu {0}", round.number)} / {round.total}</strong>
            <span>{tr(labels[config.kind])}</span>
          </div>
          <progress aria-label={tr("Tiến độ")} value={entries.length} max={round.total}/>
          <h1>{tr(pairs ? "Ghép từ với nghĩa" : config.kind === "multi" ? "Chọn hai đáp án phù hợp" : "Chọn đáp án đúng")}</h1>
          {outcome ? <>
            <Feedback entry={entries[entries.length - 1]} config={config}/>
            <Button onClick={() => outcome.next ? move(outcome.next) : setFinished(true)}>
              {tr(outcome.next ? "Câu tiếp theo" : "Xem kết quả")} <ArrowRight />
            </Button>
          </> : <>
            <Answers key={round.number} question={round.question} config={config} selected={selected} select={setSelected} disabled={busy} />
            {clue && clue.length > 0 && <p role="status" className="dq-clue">
              {tr("Đáp án đầu tiên có {0} ký tự.", clue[0])}
              {clue.length > 1 && (clue[0] !== "1" ? " " + tr("Bắt đầu bằng “{0}”.", clue[1]) : " " + tr("Đáp án đầu tiên không phải “{0}”.", clue[1]))}
            </p>}
            <div className="dq-actions">
              {config.guided && <Button variant="ghost" disabled={busy || round.clues.length >= 2} onClick={() => run({ action:"hint", ticket: round.ticket })}>
                <Lightbulb/>{tr("Gợi ý")} {round.clues.length}/2
              </Button>}
              <Button disabled={busy} onClick={() => run({ action:"check", ticket:round.ticket, selected })}>
                {tr(selected.some(v => v >= 0) ? "Kiểm tra đáp án" : "Bỏ qua")} <ArrowRight />
              </Button>
            </div>
          </>}
        </section>}
      {error && <p className="text-sm text-accent mt-3" role="alert">{tr(error)}</p>}
    </div>
    <Dialog open={leaving} title={tr("Dừng lượt luyện?")} onClose={() => setLeaving(false)}>
      <p className="mb-4">{tr("Nếu dừng, kết quả lượt này sẽ mất. Lịch ôn vẫn giữ nguyên.")}</p>
      <div className="dq-actions">
        <Button variant="outline" onClick={() => setLeaving(false)}>{tr("Tiếp tục")}</Button>
        <Button onClick={reset}>{tr("Dừng lượt luyện")}</Button>
      </div>
    </Dialog>
  </div>;
}
