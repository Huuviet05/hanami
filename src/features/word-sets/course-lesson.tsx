"use client";

import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronRight, Clock3, Layers, List, RotateCw, Square, Undo2, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Flashcard } from "@/components/ui/flashcard";
import { intervalLabel } from "../cards/fsrs";
import { isUndoKey } from "../cards/shortcuts";
import { courseLink, levels, unitLabel, type Term, type Unit } from "./course";
import { byDue, choices, dueTime, lessonQueue, type Grade, type Review } from "./course-review";
import { sectionLabel, sectionLink, type Section } from "./sections";
import { useCourseProgress } from "./use-course-progress";
import { useAccountCourse } from "./use-account-course";
import { useJapaneseSpeech } from "../lesson/speech";
import { CourseTree } from "./course-tree";
import { exampleFocus, exampleParts, spokenExample, type CourseExample } from "./course-example";

function Meaning({ term }: { term: Term }) {
  const tr = useI18n();
  return (
    <>
      <span lang="vi">{term.meaning_vi}</span>
      {term.dictionary_form && term.dictionary_form !== term.word && (
        <span className="block text-sm text-muted">{tr("Dạng từ điển ·")} <span lang="ja">{term.dictionary_form}</span></span>
      )}
      {term.is_proper_name && <span className="block text-xs text-muted">{tr("Tên riêng")}</span>}
    </>
  );
}

function pronounce(term: Term) {
  return [...new Set(term.kana.replace(/[～〜]/g, "").split("／"))].join("、");
}

function AnswerWord({ term: { word, kana }, parts }: { term: Term; parts: ReturnType<typeof exampleParts> }) {
  if (word === kana) return word;
  // A single ruby cannot wrap. Reuse the sentence's readings only when
  // both the written form and the reading match the complete headword.
  const matched = parts.filter(p => p.highlight);
  const prefix = word.startsWith("～") ? "～" : "";
  if (prefix + matched.map(p => p.base).join("") === word &&
      prefix + matched.map(p => p.reading ?? p.base).join("") === kana) {
    return <>{prefix}{matched.map(({ base, reading }, i) =>
      reading ? <ruby key={i}>{base}<rt>{reading}</rt></ruby> : base)}</>;
  }
  if (word.length > 7) return <><span className="vocab-reading">{kana}</span>{word}</>;
  return <ruby>{word}<rt>{kana}</rt></ruby>;
}

function StudyCard({ term, example, revealed, stacked, ready, reveal, speech }: {
  term: Term; example: CourseExample | null; revealed: boolean; stacked: boolean; ready: boolean; reveal: () => void;
  speech: ReturnType<typeof useJapaneseSpeech>;
}) {
  const tr = useI18n();
  const { play, playing } = speech;
  const reading = pronounce(term);
  const [ja, vi] = example ?? ["", ""];
  const focus = exampleFocus(term.word, ja);
  const spoken = spokenExample(ja, focus, term.kana);
  const parts = revealed && example ? exampleParts(example, focus) : [];
  const onAudioKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key.toLowerCase() !== "r" || e.isComposing || e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
      (e.shiftKey && (!revealed || !example)) ||
      (e.target instanceof Element && e.target.closest("input, select, textarea, [contenteditable], [role=dialog], [role=menu]"))) return;
    e.preventDefault();
    play(e.shiftKey ? spoken : reading);
  });
  useEffect(() => {
    function listen(e: KeyboardEvent) { onAudioKey(e); }
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  function audio(text: string, label: string, key: string) {
    const active = playing === text;
    const action = (active ? tr("Dừng") : tr("Nghe")) + " " + tr(label);
    return (
      <button type="button" className="vocab-audio" onClick={() => play(text)} aria-keyshortcuts={key}
        aria-label={action} title={`${action} (${key})`} data-playing={active}>
        {active ? <Square size={17} /> : <Volume2 size={21} />}
      </button>
    );
  }
  return (
    <div className="vocab-card">
      <Flashcard cardKey={term.id} stacked={stacked} flipped={revealed}
        canFlip={ready} onFlip={reveal} label={tr("Từ số {0}", term.stt)}
        front={
          <div className="flash-main">
            <span lang="ja" className={term.word.length > 7 ? "vocab-wide" : "vocab-large"}>{term.word}</span>
          </div>
        }
        back={
          <div className="flash-scroll">
            <div className="card-answer">
              <p lang="ja" className="vocab-answer-word" data-long={term.word.length > 7}>
                <AnswerWord term={term} parts={parts} />
              </p>
              <p className="mt-2 text-lg font-medium sm:text-xl"><Meaning term={term} /></p>
              {example && <div className="vocab-example">
                <div>
                  <span>{tr("Ví dụ")}</span>
                  <p lang="ja" className="example-ja">{parts.map(({ base, reading, highlight }, i) => {
                    const text = highlight ? <mark>{base}</mark> : base;
                    return reading ? <ruby key={i}>{text}<rt>{reading}</rt></ruby>
                      : highlight ? <mark key={i}>{base}</mark> : base;
                  })}</p>
                  <p lang="vi" className="example-vi">{vi}</p>
                </div>
                {audio(spoken, "câu ví dụ", "Shift+R")}
              </div>}
            </div>
          </div>
        } />
      <div className="vocab-pronounce">{audio(reading, "phát âm", "R")}</div>
    </div>
  );
}

function ResumeLink({ last, words, open }: { last: string | null; words: Term[]; open: (word: Term) => void }) {
  const tr = useI18n();
  if (!last) return null;
  const [cap, bai, number] = last.split("/");
  const level = levels.find(l => l === cap);
  if (!level || !/^\d{1,2}$/.test(bai) || !/^\d{1,4}$/.test(number)) return null;
  const unit = { level, unit: Number(bai) };
  return (
    <Link href={courseLink(unit, Number(number))} className="vocab-resume" onNavigate={event => {
      const word = words.find(item => positionOf(item) === last);
      if (word) {
        event.preventDefault();
        open(word);
      }
    }}>
      {tr("Học tiếp")} {level} · {tr.section(unitLabel(unit))} · #{number} <ArrowRight size={15} />
    </Link>
  );
}

type Undo = { term: Term; before?: Review; after: Review; event: string };
const positionOf = (word?: Term) => word ? [word.level, word.unit, word.stt].join("/") : null;

export function CourseLesson({ units, unit, section, words, examples, initialStt, next, storage, owner, branch }: {
  branch?: string;
  units: Unit[]; examples: (CourseExample | null)[];
  unit: Unit; section: Section; words: Term[]; initialStt: number | null; next?: Section; storage: string; owner?: string;
}) {
  const tr = useI18n();
  const local = useCourseProgress(storage, !owner);
  const cloud = useAccountCourse(storage, owner);
  const { now, error } = local;
  const { progress, last, ready } = owner ? cloud : local;
  const [studying, setStudying] = useState(!!branch || initialStt !== null && words.some(w => w.stt === initialStt));
  const queue = lessonQueue(words, progress, now);
  const [chosen, setTerm] = useState<Term | null | undefined>(() => words.find(w => w.stt === initialStt));
  // Pin the first front as soon as the clock and schedule are ready. A due tick
  // must not replace a question the learner has already started reading.
  if (branch && ready && now > 0 && chosen === undefined && queue.first) setTerm(queue.first);
  // A language change streams fresh objects for the same words.
  const term = chosen ? words.find(word => word.id === chosen.id) : undefined;
  const [revealed, setRevealed] = useState(0);
  const speech = useJapaneseSpeech(term?.id);
  const [undo, setUndo] = useState<Undo | null>(null);
  const canUndo = undo && cloud.status !== "conflict" && !cloud.pending;
  const [freeMode, setPractice] = useState(false);
  const [early, setEarly] = useState<Review>();
  const locked = useRef(false);
  const top = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!initialStt || !top.current || window.scrollY > 0) return;
    const controls = top.current.querySelector(".vocab-grades, .vocab-buttons");
    const footer = document.querySelector(".mobile-nav")?.getBoundingClientRect().height ?? 0;
    if (controls && controls.getBoundingClientRect().bottom > window.innerHeight - footer) {
      top.current.scrollIntoView({ block: "start" });
    }
  }, [initialStt]);
  const otherDue = Object.values(progress).filter(r => dueTime(r) <= now &&
    (r.level !== section.level || r.stt < section.from || r.stt > section.to)).sort(byDue);
  const previous = term && progress[term.id];
  const ahead = previous && early && previous.schedule.last_review === early.schedule.last_review &&
    previous.stt === early.stt && queue.ahead === term;
  const practice = freeMode || !!(previous && dueTime(previous) > now && !ahead);
  const options = term && revealed && !practice ? choices(term, previous, revealed) : [];
  const index = term ? words.indexOf(term) : -1;
  const learned = words.length - queue.fresh.length;
  const heading = section.summary ? words[0].section_title_vi : unit.title_vi;
  const reviewLink = otherDue.length > 0 && (
    <Link className="vocab-resume" href={courseLink(otherDue[0], otherDue[0].stt)}>
      <Clock3 size={15} /> {tr("Ôn")} {otherDue.length} {tr("thẻ đến hạn ở bài khác")} <ArrowRight size={14} />
    </Link>
  );
  const nextLink = next && (
    <Link className="vocab-next" href={sectionLink(next)}>{tr.section(sectionLabel(next))} <ArrowRight size={16} /></Link>
  );
  const earlyReview = queue.ahead && (
    <Button variant="outline" disabled={cloud.pending} onClick={() => {
      if (queue.ahead) open(queue.ahead, false, progress[queue.ahead.id]);
    }}>{tr("Ôn sớm thẻ #")}{queue.ahead.stt}</Button>
  );

  function show(word?: Term) {
    setTerm(word ?? null);
    setRevealed(0);
    if (!branch) window.history.replaceState(null, "", sectionLink(section, word?.stt));
  }

  function open(word: Term, free = false, ahead?: Review) {
    setEarly(ahead);
    setPractice(free);
    setStudying(true);
    setUndo(null);
    show(word);
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: "start" });
  }

  function close() {
    setStudying(false);
    show();
    requestAnimationFrame(() => {
      const row = term && document.getElementById(term.id);
      (row || top.current)?.focus();
    });
  }

  function reveal() {
    if ((!ready && !practice) || !term || revealed) return;
    locked.current = false;
    setTerm(term);
    setRevealed(Date.now());
  }

  function grade(rating: Grade) {
    if (!term || !revealed || locked.current || practice || cloud.pending) return;
    locked.current = true;
    const after = choices(term, previous, Date.now())[rating - 1].entry;
    const updated = owner ? { ...progress, [term.id]: after } : local.save(term.id, previous, after);
    if (!updated) { setRevealed(0); return; }
    const upcoming = lessonQueue(words, updated, Date.now()).first;
    const event = owner ? crypto.randomUUID() : "";
    if (owner && !cloud.change({
      action: "grade", owner, event, id: term.id, rating, before: previous ?? null,
      expected: cloud.versions[term.id] ?? 0, since: cloud.version, last: positionOf(upcoming),
    }, updated)) { locked.current = false; return; }
    setUndo({ term, before: previous, after, event });
    if (!owner && !upcoming) local.remember(null);
    show(upcoming);
  }

  function restore() {
    if (!canUndo) return;
    const id = undo.term.id;
    if (owner) {
      const updated = { ...progress };
      if (undo.before) updated[id] = undo.before;
      else delete updated[id];
      if (cloud.change({
        action: "undo", owner, event: crypto.randomUUID(), id, undoEvent: undo.event,
        expected: cloud.versions[id], since: cloud.version, last: positionOf(undo.term),
      }, updated)) show(undo.term);
    } else if (local.save(id, undo.after, undo.before)) show(undo.term);
    setUndo(null);
  }

  const recordPosition = useEffectEvent((word: Term) => {
    if (owner) cloud.position(positionOf(word));
    else local.remember(positionOf(word));
  });
  useEffect(() => {
    if (studying && ready && term && !practice) recordPosition(term);
  }, [studying, term, ready, practice]);

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (studying && canUndo && isUndoKey(e)) {
      e.preventDefault();
      restore();
      return;
    }
    if (!studying || e.isComposing || e.repeat || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey ||
      (e.target instanceof Element && e.target.closest("input, select, textarea, [contenteditable], [role=dialog], [role=menu]"))) return;
    if (/^[1-4]$/.test(e.key) && revealed && !practice) {
      e.preventDefault();
      grade(Number(e.key) as Grade);
    } else if (practice && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      e.preventDefault();
      const target = words[index + (e.key === "ArrowRight" ? 1 : -1)];
      if (target) show(target);
    } else if ((e.key === " " || e.key === "Enter") &&
      !(e.target instanceof Element && e.target.closest("button, a"))) {
      e.preventDefault();
      if (practice && revealed) setRevealed(0);
      else reveal();
    }
  });
  useEffect(() => {
    function keyDown(e: KeyboardEvent) { onKey(e); }
    window.addEventListener("keydown", keyDown);
    return () => window.removeEventListener("keydown", keyDown);
  }, []);

  return (
    <>
    {!branch && <CourseTree units={units} selected={section} progress={progress} now={now} ready={ready} />}
    <section ref={top} tabIndex={-1} className="vocab-lesson min-w-0" aria-labelledby="lesson-title">
      <header>
        <div>
          <p className="mb-1 text-sm font-semibold text-accent">
            {branch ? tr("Giáo trình Hanami") : unit.level + " · " + tr.section(sectionLabel(section))}
          </p>
          <h2 className="text-xl sm:text-2xl" id="lesson-title">{branch ?? <span lang="vi">{heading}</span>}</h2>
          <p className="mt-1 text-sm text-muted tabular">{words.length} {tr("từ · #")}{section.from}–{section.to}</p>
        </div>
        {branch ? <Link className="vocab-resume" href="/on-the"><ArrowLeft size={16} /> {tr("Cây bộ thẻ")}</Link> : studying && <Button variant="outline" size="small" onClick={close}><List /> {tr("Danh sách")}</Button>}
      </header>
      {owner && (
        <div className="mb-3 flex min-h-6 flex-wrap items-center gap-x-3 text-sm text-muted" role="status">
          <span className={["failed", "expired", "conflict"].includes(cloud.status) ? "text-accent" : undefined}>
            {tr(cloud.message)}
          </span>
          {cloud.status === "failed" && (
            <button type="button" className="min-h-11 font-semibold text-accent underline" onClick={cloud.retry}>{tr("Thử lại")}</button>
          )}
          {cloud.status === "expired" && (
            <Link href="/dang-nhap" className="inline-flex min-h-11 items-center font-semibold text-accent">{tr("Đăng nhập")}</Link>
          )}
        </div>
      )}
      {error && <p role="alert" className="mb-3 text-sm text-accent">{tr(error)}</p>}
      {branch && !ready ? <p role="status">{tr("Đang tải lịch ôn…")}</p> : !studying ? (
        <>
          <div className="vocab-overview">
            <div>
              <div className="vocab-counts">
                <span><b>{queue.fresh.length}</b> {tr("mới")}</span>
                <span><b>{queue.due.length}</b> {tr("đến hạn")}</span>
                <span><b>{learned}</b> {tr("đã học")}</span>
              </div>
              <progress value={learned} max={words.length} aria-label={tr("Số từ đã học")} />
            </div>
            <Button disabled={!ready} onClick={() => open(queue.first ?? words[0], !queue.first)}>
              <Layers /> {queue.due.length ? tr("Ôn thẻ") : queue.first ? tr("Học bằng thẻ") : tr("Luyện tự do")}
            </Button>
          </div>
          <div className="vocab-options">
            <ResumeLink last={last} words={words} open={open} />
            {earlyReview}
            {queue.first && <button type="button" onClick={() => open(words[0], true)}>{tr("Luyện tự do")}</button>}
            {nextLink}
          </div>
          {reviewLink}
          <div className="vocab-list surface">
            <div className="vocab-row vocab-columns" aria-hidden="true">
              <span>{tr("STT")}</span><span>{tr("Từ vựng")}</span><span>{tr("Nghĩa tiếng Việt")}</span>
            </div>
            <ol start={section.from}>
              {words.map(t => (
                <li key={t.id} value={t.stt}>
                  <button id={t.id} type="button" className="vocab-row" onClick={() => open(t, !!progress[t.id] && dueTime(progress[t.id]) > now)}>
                    <span className="text-sm text-muted tabular">{t.stt}
                      {progress[t.id] && (dueTime(progress[t.id]) <= now
                        ? <Clock3 size={15} aria-label={tr("Đến hạn")} className="text-accent" />
                        : <CheckCircle2 size={15} aria-label={tr("Đã học")} className="text-success" />)}
                    </span>
                    <span lang="ja">
                      <strong className="block text-lg font-semibold">{t.word}</strong>
                      {t.kana !== t.word && <span className="block text-sm text-muted">{t.kana}</span>}
                    </span>
                    <span className="vocab-meaning"><Meaning term={t} /></span>
                    <ChevronRight size={17} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </>
      ) : (
        <div className="vocab-study">
          {term ? (
            <>
              <div className="study-status" aria-live="polite">
                <span>{practice ? tr("Luyện tự do") : ahead ? tr("Ôn sớm") : previous ? tr("Ôn tập") : tr("Thẻ mới")} · #{term.stt}</span>
                <span>{practice ? (index + 1) + "/" + words.length
                  : queue.due.length + (" " + tr("đến hạn ·") + " ") + queue.fresh.length + (" " + tr("mới"))}</span>
              </div>
              <StudyCard term={term} example={examples[index]} stacked={index < words.length - 1}
                speech={speech}
                ready={ready || practice} revealed={!!revealed} reveal={reveal} />
              {practice ? (
                <div className="vocab-buttons">
                  <Button size="small" variant="outline" onClick={() => show(words[index - 1])} disabled={index === 0}>
                    <ArrowLeft /> {tr("Trước")}
                  </Button>
                  <Button size="small" onClick={() => revealed ? setRevealed(0) : reveal()}>
                    <RotateCw /> {revealed ? tr("Úp thẻ") : tr("Xem nghĩa")}
                  </Button>
                  <Button size="small" variant="outline" onClick={() => index + 1 < words.length ? show(words[index + 1]) : close()}>
                    {index + 1 < words.length ? tr("Sau") : tr("Xong")} <ArrowRight />
                  </Button>
                </div>
              ) : (
                <div className="vocab-grades">
                  {!revealed ? (
                    <Button disabled={!ready} onClick={reveal}><RotateCw /> {tr("Xem nghĩa")}</Button>
                  ) : options.map(({ grade: n, label, interval, exact }) => (
                    <button type="button" key={n} data-grade={n} aria-keyshortcuts={String(n)} disabled={cloud.pending}
                      title={tr("Hẹn sau {0} · Phím {1}", tr.duration(exact), n)}
                      onClick={() => grade(n)}>
                      <span><kbd>{n}</kbd>{tr(label)}</span><small>{tr.duration(interval)}</small>
                    </button>
                  ))}
                </div>
              )}
              {speech.error ? <p role="status" className="study-hint text-accent">{tr(speech.error)}</p> :
              <p className="study-hint">{practice ? tr("Luyện tự do không thay đổi lịch ôn.")
                : !revealed ? tr("Tự nhớ nghĩa rồi lật thẻ để kiểm tra.")
                : options.some(o => o.interval.startsWith("<")) ? tr("Dấu < cho biết bạn có thể ôn sớm khi hết thẻ trong bài.")
                : tr("Chọn mức độ ghi nhớ để hẹn lần ôn tiếp theo.")}
                <span className="hidden sm:inline"> {tr("· R nghe từ")}{!!revealed && examples[index] && (" " + tr("· Shift + R nghe câu ví dụ"))}</span></p>}
            </>
          ) : (
            <div className="vocab-done surface" role="status">
              <CheckCircle2 className="mx-auto text-success" size={36} />
              <h3 className="mt-3 text-xl">{tr("Bạn đã học hết thẻ đến hạn")}</h3>
              {queue.first ? (
                <Button className="mt-4" onClick={() => open(queue.first)}>{tr("Ôn tiếp")}</Button>
              ) : <p className="mt-2 text-muted">{tr("Lần ôn tới sau")} {tr.duration(intervalLabel(queue.upcoming - now))}.</p>}
              {earlyReview && <div className="mt-4">{earlyReview}</div>}
              <div className="mt-3">{nextLink}</div>
            </div>
          )}
          {undo && cloud.status !== "conflict" && (
            <button type="button" onClick={restore} disabled={!canUndo} className="vocab-undo"
              aria-keyshortcuts="Control+Z" title={tr("Hoàn tác lần chấm vừa rồi (Ctrl + Z)")}>
              <Undo2 size={16} /> {tr("Hoàn tác #")}{undo.term.stt}
              <kbd aria-hidden="true" className="hidden text-xs sm:inline">Ctrl + Z</kbd>
            </button>
          )}
        </div>
      )}
      {(!studying || !term) && (
        <div className="study-foot">
          {studying && reviewLink}
          {!owner && <p>{tr("Lịch ôn được lưu trên trình duyệt này.")}</p>}
        </div>
      )}
    </section>
    </>
  );
}
