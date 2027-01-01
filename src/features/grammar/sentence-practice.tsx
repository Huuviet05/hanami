"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Languages, Lightbulb, PenLine, RotateCcw, TextCursorInput } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { ExampleSentence, GrammarFormula, LevelBadge, RubyPart, SpeakJapaneseButton, spokenExample } from "./ui-parts";
import { grammarUnitHref, grammarDetailHref, grammarPracticeHref, type GrammarEntry, type GrammarUnitSummary } from "./model";
import { compareGaps, type SentencePrompt, type WritingPrompt } from "./practice-model";
import { WritingItem } from "./writing-item";
import { getUsageHint, revealExample } from "./practice-answer";

type Prompt = SentencePrompt | WritingPrompt;

export function SentencePractice({ unit, prompts, initialId, defaultFurigana, owner }: {
  unit: GrammarUnitSummary;
  prompts: Prompt[];
  owner?: string;
  initialId?: string;
  defaultFurigana: boolean;
}) {
  const tr = useI18n();
  const [show, setShow] = useState(defaultFurigana);
  const [round, setRound] = useState(() => {
    const at = Math.max(0, prompts.findIndex(row => row.id === initialId));
    return [...prompts.slice(at), ...prompts.slice(0, at)];
  });
  const [index, setIndex] = useState(0);
  const [again, setAgain] = useState<Prompt[]>([]);
  const [matching, setMatching] = useState(0);
  const prompt = round[index];
  const writing = "formula" in prompts[0];
  const home = grammarUnitHref(unit.level, unit.unit);
  const heading = useRef<HTMLHeadingElement>(null);

  function moveTo(next: number, items = round) {
    setIndex(next);
    if (items[next]) {
      window.history.replaceState(null, "", grammarPracticeHref(unit.level, unit.unit, items[next].id, writing));
    }
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }
  function start(next: Prompt[]) {
    setRound(next);
    setAgain([]);
    setMatching(0);
    moveTo(0, next);
  }
  function advance(repeat: boolean, matches = false) {
    if (repeat) setAgain(items => [...items, prompt]);
    if (matches) setMatching(value => value + 1);
    moveTo(index + 1);
  }

  return (
    <div className="grm-root grm-practice">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold hover:text-accent" href={home} prefetch={false}>
          <ArrowLeft size={16} /> <LevelBadge level={unit.level} />
          <span>Unit {String(unit.unit).padStart(2, "0")}<span className="max-sm:sr-only"> · {unit.unit_title_vi}</span></span>
        </Link>
        <button className="grm-filter-chip" aria-pressed={show} onClick={() => setShow(!show)}>
          <Languages size={16} />{tr("Furigana")}
        </button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 tabIndex={-1} ref={heading} className="text-2xl font-bold outline-none sm:text-3xl">{tr("Luyện đặt câu")}</h1>
        <nav className="grm-modes" aria-label={tr("Cách luyện câu")}>
          <Link href={grammarPracticeHref(unit.level, unit.unit, prompt?.id)} aria-current={writing ? "page" : undefined}
            onClick={event => { if (writing) event.preventDefault(); }} prefetch={false}>
            <PenLine size={16} aria-hidden="true" />{tr("Tự đặt câu")}
          </Link>
          <Link href={grammarPracticeHref(unit.level, unit.unit, prompt?.id, false)} aria-current={!writing ? "page" : undefined}
            onClick={event => { if (!writing) event.preventDefault(); }} prefetch={false}>
            <TextCursorInput size={16} aria-hidden="true" />{tr("Điền khuyết")}
          </Link>
        </nav>
      </div>
      <div className="flex items-center gap-3">
        <div className="grm-steps min-w-0 flex-1" aria-hidden="true">
          {round.map((row, i) => <span key={row.id} data-step={i < index ? "done" : i === index ? "now" : ""} />)}
        </div>
        <span className="tabular text-sm font-semibold text-muted" aria-live="polite">
          {tr("Câu {0}/{1}", Math.min(index + 1, round.length), round.length)}
        </span>
      </div>
      {prompt ? "formula" in prompt ? (
        <WritingItem key={prompt.id} prompt={prompt} owner={owner} show={show}
          last={index === round.length - 1} onNext={advance} />
      ) : (
        <PracticeItem key={prompt.id} prompt={prompt} show={show} last={index === round.length - 1} onNext={advance} />
      ) : (
        <section className="surface grid justify-items-center gap-5 px-4 py-10 text-center" aria-live="polite">
          <Check size={32} className="text-success" />
          <h2 className="text-2xl font-bold">{tr("Đã luyện xong {0} câu", round.length)}</h2>
          <p className="text-muted">{writing ? tr("Bạn đã đánh dấu {0} câu để luyện lại.", again.length)
            : tr("{0} câu khớp với mẫu · {1} câu bạn muốn luyện lại", matching, again.length)}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {again.length > 0 && <Button onClick={() => start(again)}><RotateCcw size={16} />{tr("Luyện lại {0} câu", again.length)}</Button>}
            <Button variant="outline" onClick={() => start(prompts)}>{tr("Làm lại cả Unit")}</Button>
            <Link className={buttonVariants({ variant: "ghost" })} href={home}>{tr("Quay lại Unit")}</Link>
          </div>
        </section>
      )}
    </div>
  );
}

function PracticeItem({ prompt, show, last, onNext }: {
  prompt: SentencePrompt;
  show: boolean;
  last: boolean;
  onNext: (repeat: boolean, matches: boolean) => void;
}) {
  const tr = useI18n();
  const [answers, setAnswers] = useState<string[]>(() => prompt.parts.filter(part => part === null).map(() => ""));
  const [entry, setEntry] = useState<GrammarEntry | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [hint, setHint] = useState("");
  const [hintBusy, setHintBusy] = useState(false);
  const [hideTranslation, setHideTranslation] = useState(false);
  const composing = useRef(false);
  const pending = useRef(false);
  const typed = answers.some(v => v.trim());
  const results = entry ? compareGaps(entry.sentence, answers) : [];
  const matches = Boolean(entry) && results.every(result => result.matches);

  async function openHint() {
    setHintBusy(true);
    setError(false);
    try {
      const usage = await getUsageHint(prompt.id);
      if (usage) setHint(usage);
      else setError(true);
    } catch {
      setError(true);
    } finally {
      setHintBusy(false);
    }
  }

  async function check() {
    if (pending.current || composing.current || entry) return;
    pending.current = true;
    setLoading(true);
    setError(false);
    try {
      const sample = await revealExample(prompt.id);
      if (sample?.id !== prompt.id) throw new Error("example");
      setEntry(sample);
    } catch {
      setError(true);
    } finally {
      pending.current = false;
      setLoading(false);
    }
  }

  return (
    <section className="grm-cloze surface">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
        <span className="text-accent">#{prompt.stt} · {entry ? tr("Câu mẫu") : tr("Điền phần còn thiếu")}</span>
        {entry ? <SpeakJapaneseButton text={spokenExample(entry.sentence)} /> :
          <div className="flex flex-wrap gap-1">
            <Button variant="ghost" size="small" onClick={() => setHideTranslation(!hideTranslation)}>
              {hideTranslation ? tr("Hiện bản dịch") : tr("Ẩn bản dịch")}
            </Button>
            <Button variant="soft" size="small" disabled={hintBusy || loading}
              aria-expanded={!!hint} onClick={() => hint ? setHint("") : void openHint()}>
              <Lightbulb size={16} aria-hidden="true" />
              {hintBusy ? tr("Đang tải…") : hint ? tr("Ẩn gợi ý") : tr("Gợi ý")}
            </Button>
          </div>}
      </div>
      <div className="grm-prompt">
        {entry ? <ExampleSentence parts={entry.sentence} show={show} className="grm-complete" /> :
          <div lang="ja" className="grm-complete">
            {prompt.parts.map((part, i) => {
              if (part) return <RubyPart key={i} part={part} show={show} />;
              const n = prompt.parts.slice(0, i).filter(p => p === null).length;
              return (
                <input key={i} className="grm-blank" lang="ja" aria-label={tr("Chỗ trống {0}", n + 1)}
                  placeholder={String(n + 1)} spellCheck={false} autoComplete="off" maxLength={60}
                  readOnly={loading} value={answers[n]}
                  style={{ width: Math.max(3.5, Array.from(answers[n] ?? "").length + 1.5) + "em" }}
                  onChange={e => {
                    const value = e.target.value;
                    setAnswers(old => old.map((v, k) => k === n ? value : v));
                  }}
                  onCompositionStart={() => { composing.current = true; }}
                  onCompositionEnd={() => { composing.current = false; }}
                  onKeyDown={e => {
                    if (e.key !== "Enter" || e.nativeEvent.isComposing || composing.current || e.keyCode === 229 || e.repeat) return;
                    e.preventDefault();
                    const next = e.currentTarget.parentElement?.querySelectorAll("input")[n + 1];
                    if (next) next.focus();
                    else void check();
                  }} />
              );
            })}
          </div>}
        {(entry || !hideTranslation) && <p className="mt-4 text-base text-muted sm:text-lg">{prompt.translation}</p>}
        {!entry && hint && <p className="grm-hint" role="status">{hint}</p>}
      </div>
      {entry ? (
        <div className="grm-trans-reveal grid gap-4">
          <div className="grm-feedback" role="status">
            <p className="font-semibold">
              {!typed ? tr("Cách dùng trong câu") : matches ? tr("Khớp với câu mẫu") : tr("So sánh với câu mẫu")}
            </p>
            {typed && !matches && <div className="grid gap-1">
              {results.map(({ expected, matches: same }, i) => (
                <p key={i} className="break-words text-sm">
                  {tr("Chỗ trống {0}", i + 1)} · <span lang="ja">{answers[i]?.trim() || "…"}</span>
                  {same ? <Check className="ml-2 inline text-success" size={16} /> : <> → <strong lang="ja">{expected}</strong></>}
                </p>
              ))}
              <p className="text-sm text-muted">{tr("Câu khác mẫu vẫn có thể đúng. Hãy đối chiếu nghĩa và cách ghép.")}</p>
            </div>}
            <GrammarFormula entry={entry} show={show} />
            <p>{entry.meaning_vi}</p>
            <Link className="inline-flex min-h-11 w-fit items-center gap-1 text-sm font-semibold text-accent" href={grammarDetailHref(entry.id)} target="_blank" rel="noopener">
              {tr("Xem cách dùng")} <ArrowRight size={15} />
            </Link>
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" onClick={() => onNext(true, matches)}><RotateCcw size={16} />{tr("Ôn lại cuối lượt")}</Button>
            <Button onClick={() => onNext(false, matches)}>{last ? tr("Xem tổng kết") : tr("Câu tiếp theo")}<ArrowRight size={16} /></Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-5">
          <p className="max-w-md flex-1 basis-56 text-sm leading-6 text-muted">
            {tr("Gõ tiếng Nhật hoặc tự điền trong đầu, rồi xem câu mẫu để đối chiếu.")}
          </p>
          <Button disabled={loading || hintBusy} onClick={() => void check()}>
            {loading ? tr("Đang tải…") : typed ? tr("Đối chiếu") : tr("Xem câu mẫu")}<ArrowRight size={16} />
          </Button>
          {error && <p role="alert" className="basis-full text-sm text-accent">{tr("Chưa tải được nội dung. Hãy thử lại.")}</p>}
        </div>
      )}
    </section>
  );
}
