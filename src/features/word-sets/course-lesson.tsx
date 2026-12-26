"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronRight, Clock3, Layers, List, RotateCw, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Flashcard } from "@/components/ui/flashcard";
import { intervalLabel } from "../cards/fsrs";
import { courseLink, levels, unitLabel, type Term, type Unit } from "./course";
import { byDue, choices, dueTime, lessonQueue, type Grade, type Review } from "./course-review";
import { sectionLabel, sectionLink, type Section } from "./sections";
import { useCourseProgress } from "./use-course-progress";
import { useAccountCourse } from "./use-account-course";

function Meaning({ term }: { term: Term }) {
  return (
    <>
      <span>{term.meaning_vi}</span>
      {term.dictionary_form && term.dictionary_form !== term.word && (
        <span className="block text-sm text-muted">Dạng từ điển · <span lang="ja">{term.dictionary_form}</span></span>
      )}
      {term.is_proper_name && <span className="block text-xs text-muted">Tên riêng</span>}
    </>
  );
}

function ResumeLink({ last }: { last: string | null }) {
  if (!last) return null;
  const [cap, bai, number] = last.split("/");
  const level = levels.find(l => l === cap);
  if (!level || !/^\d{1,2}$/.test(bai) || !/^\d{1,4}$/.test(number)) return null;
  const unit = { level, unit: Number(bai) };
  return (
    <Link href={courseLink(unit, Number(number))} className="vocab-resume">
      Học tiếp {level} · {unitLabel(unit)} · #{number} <ArrowRight size={15} />
    </Link>
  );
}

type Undo = { term: Term; before?: Review; after: Review; event: string };
const positionOf = (word?: Term) => word ? [word.level, word.unit, word.stt].join("/") : null;

export function CourseLesson({ unit, section, words, initialStt, next, storage, owner }: {
  unit: Unit; section: Section; words: Term[]; initialStt: number | null; next?: Section; storage: string; owner?: string;
}) {
  const local = useCourseProgress(storage, !owner);
  const cloud = useAccountCourse(storage, owner);
  const { now, error } = local;
  const { progress, last, ready } = owner ? cloud : local;
  const [studying, setStudying] = useState(initialStt !== null && words.some(w => w.stt === initialStt));
  const [term, setTerm] = useState<Term | undefined>(() => words.find(w => w.stt === initialStt));
  const [revealed, setRevealed] = useState(0);
  const [undo, setUndo] = useState<Undo | null>(null);
  const [freeMode, setPractice] = useState(false);
  const locked = useRef(false);
  const top = useRef<HTMLElement>(null);
  const queue = lessonQueue(words, progress, now);
  const otherDue = Object.values(progress).filter(r => dueTime(r) <= now &&
    (r.level !== section.level || r.stt < section.from || r.stt > section.to)).sort(byDue);
  const previous = term && progress[term.id];
  const practice = freeMode || !!(previous && dueTime(previous) > now);
  const options = term && revealed && !practice ? choices(term, previous, revealed) : [];
  const index = term ? words.indexOf(term) : -1;
  const learned = words.length - queue.fresh.length;
  const heading = section.summary ? words[0].section_title_vi : unit.title_vi;
  const reviewLink = otherDue.length > 0 && (
    <Link className="vocab-resume" href={courseLink(otherDue[0], otherDue[0].stt)}>
      <Clock3 size={15} /> Ôn {otherDue.length} thẻ đến hạn ở bài khác <ArrowRight size={14} />
    </Link>
  );
  const nextLink = next && (
    <Link className="vocab-next" href={sectionLink(next)}>{sectionLabel(next)} <ArrowRight size={16} /></Link>
  );

  function show(word?: Term) {
    setTerm(word);
    setRevealed(0);
    window.history.replaceState(null, "", sectionLink(section, word?.stt));
  }

  function open(word: Term, free = false) {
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
    if (!undo || cloud.pending) return;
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
    <section ref={top} tabIndex={-1} className="vocab-lesson min-w-0" aria-labelledby="lesson-title">
      <header>
        <div>
          <p className="mb-1 text-sm font-semibold text-accent">
            {unit.level} · {sectionLabel(section)}
          </p>
          <h2 className="text-xl sm:text-2xl" id="lesson-title">{heading}</h2>
          <p className="mt-1 text-sm text-muted tabular">{words.length} từ · #{section.from}–{section.to}</p>
        </div>
        {studying && <Button variant="outline" size="small" onClick={close}><List /> Danh sách</Button>}
      </header>
      {owner && (
        <div className="mb-3 flex min-h-6 flex-wrap items-center gap-x-3 text-sm text-muted" role="status">
          <span className={["failed", "expired", "conflict"].includes(cloud.status) ? "text-accent" : undefined}>
            {cloud.message}
          </span>
          {cloud.status === "failed" && (
            <button type="button" className="min-h-11 font-semibold text-accent underline" onClick={cloud.retry}>Thử lại</button>
          )}
          {cloud.status === "expired" && (
            <Link href="/dang-nhap" className="inline-flex min-h-11 items-center font-semibold text-accent">Đăng nhập</Link>
          )}
        </div>
      )}
      {error && <p role="alert" className="mb-3 text-sm text-accent">{error}</p>}
      {!studying ? (
        <>
          <div className="vocab-overview">
            <div>
              <div className="vocab-counts">
                <span><b>{queue.fresh.length}</b> mới</span>
                <span><b>{queue.due.length}</b> đến hạn</span>
                <span><b>{learned}</b> đã học</span>
              </div>
              <progress value={learned} max={words.length} aria-label="Số từ đã học" />
            </div>
            <Button disabled={!ready} onClick={() => open(queue.first ?? words[0], !queue.first)}>
              <Layers /> {queue.due.length ? "Ôn thẻ" : queue.first ? "Học bằng thẻ" : "Luyện tự do"}
            </Button>
          </div>
          <div className="vocab-options">
            <ResumeLink last={last} />
            {queue.first && <button type="button" onClick={() => open(words[0], true)}>Luyện tự do</button>}
            {nextLink}
          </div>
          {reviewLink}
          <div className="vocab-list surface">
            <div className="vocab-row vocab-columns" aria-hidden="true">
              <span>STT</span><span>Từ vựng</span><span>Nghĩa tiếng Việt</span>
            </div>
            <ol start={section.from}>
              {words.map(t => (
                <li key={t.id} value={t.stt}>
                  <button id={t.id} type="button" className="vocab-row" onClick={() => open(t, !!progress[t.id] && dueTime(progress[t.id]) > now)}>
                    <span className="text-sm text-muted tabular">{t.stt}
                      {progress[t.id] && (dueTime(progress[t.id]) <= now
                        ? <Clock3 size={15} aria-label="Đến hạn" className="text-accent" />
                        : <CheckCircle2 size={15} aria-label="Đã học" className="text-success" />)}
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
                <span>{practice ? "Luyện tự do" : previous ? "Ôn tập" : "Thẻ mới"} · #{term.stt}</span>
                <span>{practice ? (index + 1) + "/" + words.length
                  : queue.due.length + " đến hạn · " + queue.fresh.length + " mới"}</span>
              </div>
              <Flashcard cardKey={term.id} stacked={index < words.length - 1} flipped={!!revealed}
                canFlip={ready || practice} onFlip={reveal} label={`Từ số ${term.stt}`}
                front={
                  <div className="flash-main">
                    <span lang="ja" className={term.word.length > 7 ? "vocab-wide" : "vocab-large"}>{term.word}</span>
                  </div>
                }
                back={
                  <div className="flash-scroll">
                    <div className="card-answer">
                      <p lang="ja" className="text-2xl font-semibold sm:text-3xl">{term.word}</p>
                      {term.kana !== term.word && <p lang="ja" className="mt-1 text-lg text-muted">{term.kana}</p>}
                      <p className="mt-3 text-xl font-medium"><Meaning term={term} /></p>
                    </div>
                  </div>
                } />
              {practice ? (
                <div className="vocab-buttons">
                  <Button size="small" variant="outline" onClick={() => show(words[index - 1])} disabled={index === 0}>
                    <ArrowLeft /> Trước
                  </Button>
                  <Button size="small" onClick={() => revealed ? setRevealed(0) : reveal()}>
                    <RotateCw /> {revealed ? "Úp thẻ" : "Xem nghĩa"}
                  </Button>
                  <Button size="small" variant="outline" onClick={() => index + 1 < words.length ? show(words[index + 1]) : close()}>
                    {index + 1 < words.length ? "Sau" : "Xong"} <ArrowRight />
                  </Button>
                </div>
              ) : (
                <div className="vocab-grades">
                  {!revealed ? (
                    <Button disabled={!ready} onClick={reveal}><RotateCw /> Xem nghĩa</Button>
                  ) : options.map(({ grade: n, label, interval }) => (
                    <button type="button" key={n} data-grade={n} aria-keyshortcuts={String(n)} disabled={cloud.pending}
                      onClick={() => grade(n)}>
                      <span><kbd>{n}</kbd>{label}</span><small>{interval}</small>
                    </button>
                  ))}
                </div>
              )}
              <p className="study-hint">{practice ? "Luyện tự do không thay đổi lịch ôn."
                : revealed ? "Chọn mức độ ghi nhớ để hẹn lần ôn tiếp theo." : "Tự nhớ nghĩa rồi lật thẻ để kiểm tra."}</p>
            </>
          ) : (
            <div className="vocab-done surface" role="status">
              <CheckCircle2 className="mx-auto text-success" size={36} />
              <h3 className="mt-3 text-xl">Bạn đã học hết thẻ đến hạn</h3>
              {queue.first ? (
                <Button className="mt-4" onClick={() => open(queue.first)}>Ôn tiếp</Button>
              ) : <p className="mt-2 text-muted">Lần ôn tới sau {intervalLabel(queue.upcoming - now)}.</p>}
              <div className="mt-3">{nextLink}</div>
            </div>
          )}
          {undo && cloud.status !== "conflict" && (
            <button type="button" onClick={restore} disabled={cloud.pending} className="vocab-undo">
              <Undo2 size={16} /> Hoàn tác #{undo.term.stt}
            </button>
          )}
        </div>
      )}
      {(!studying || !term) && (
        <div className="study-foot">
          {studying && reviewLink}
          {!owner && <p>Lịch ôn được lưu trên trình duyệt này.</p>}
        </div>
      )}
    </section>
  );
}
