"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type PanInfo,
} from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  EyeOff,
  HelpCircle,
  Languages,
  RotateCcw,
  Star,
} from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { CompletionSeal } from "@/components/ui/completion-seal";
import { duration, ease } from "@/lib/motion";
import {
  grammarDetailHref,
  grammarFocusHref,
  grammarUnitHref,
  unitProgress,
  type GrammarEntry,
  type GrammarStatus,
  type GrammarUnitSummary,
} from "./model";
import { useGrammarProgress } from "./use-grammar-progress";
import { GuestGrammarImport } from "./guest-grammar-import";
import {
  ExampleSentence,
  GrammarFormula,
  LevelBadge,
  NotationDialog,
  SpeakJapaneseButton,
  StatusPill,
  useGrammarReadings,
} from "./ui-parts";

type RevealState = {
  meaning: boolean;
  example: boolean;
  translation: boolean;
};

const HIDDEN_REVEAL: RevealState = { meaning: false, example: false, translation: false };
const ALL_REVEAL: RevealState = { meaning: true, example: true, translation: true };

export function FocusView({
  unit,
  entries,
  nextUnit,
  initialId,
  initialMode,
  defaultFurigana,
  owner,
}: {
  unit: GrammarUnitSummary;
  entries: GrammarEntry[];
  nextUnit: GrammarUnitSummary | null;
  initialId?: string;
  initialMode?: "chua-nho";
  defaultFurigana: boolean;
  owner?: string;
}) {
  const tr = useI18n();
  const reduced = useReducedMotion();
  const prog = useGrammarProgress(owner);

  // Lock the active deck list once progress is ready (for "chua-nho" mode) so marking mastered mid-session doesn't shift indices underneath the user
  const [deckIds, setDeckIds] = useState<string[] | null>(() =>
    initialMode === "chua-nho" ? null : entries.map((e) => e.id),
  );
  const [unmasteredModeActive, setUnmasteredModeActive] = useState(initialMode === "chua-nho");
  const [fallbackNotice, setFallbackNotice] = useState(false);

  const [index, setIndex] = useState(() => {
    if (!initialId || initialMode === "chua-nho") return 0;
    const found = entries.findIndex((e) => e.id === initialId);
    return found >= 0 ? found : 0;
  });
  const [direction, setDirection] = useState<1 | -1>(1);
  const [completed, setCompleted] = useState(false);
  const [reveal, setReveal] = useState<RevealState>(HIDDEN_REVEAL);
  const [showFurigana, setShowFurigana] = useState(defaultFurigana);
  const [showNotation, setShowNotation] = useState(false);
  const [grades, setGrades] = useState<Record<string, "mastered" | "learning">>({});
  const sessionStats = { mastered: 0, learning: 0 };
  for (const grade of Object.values(grades)) sessionStats[grade]++;

  const { recordPosition } = prog;

  useEffect(() => {
    if (deckIds !== null || !prog.ready) return;
    const frame = requestAnimationFrame(() => {
      const unmastered = entries
        .filter((e) => prog.progress[e.id]?.status !== "mastered")
        .map((e) => e.id);
      if (unmastered.length > 0) {
        setDeckIds(unmastered);
        setUnmasteredModeActive(true);
        if (initialId) {
          const idx = unmastered.indexOf(initialId);
          if (idx >= 0) setIndex(idx);
        }
      } else {
        setDeckIds(entries.map((e) => e.id));
        setUnmasteredModeActive(false);
        setFallbackNotice(true);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [deckIds, prog.ready, prog.progress, entries, initialId]);

  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const deck = useMemo(
    () => (deckIds ?? entries.map((e) => e.id)).map((id) => entryMap.get(id)).filter((e): e is GrammarEntry => Boolean(e)),
    [deckIds, entries, entryMap],
  );
  const safeIndex = Math.min(Math.max(0, index), Math.max(0, deck.length - 1));
  const current = deck[safeIndex] ?? entries[0]!;
  const hasPrev = safeIndex > 0;
  const hasNext = safeIndex < deck.length - 1;

  // Preload Furigana for this Unit's 8-16 entries once on mount so revealing examples renders <ruby><rt> instantly
  const { readings, failed: furiganaFailed, retry: retryFurigana } = useGrammarReadings(entries, showFurigana);

  // Record last studied position after snapshot loads
  useEffect(() => {
    if (!prog.ready || deckIds === null || !current || completed) return;
    recordPosition(current.id);
    const url = grammarFocusHref(unit.level, unit.unit, {
      id: current.id,
      mode: unmasteredModeActive ? "chua-nho" : undefined,
    });
    if (location.pathname + location.search !== url) window.history.replaceState(null, "", url);
  }, [prog.ready, deckIds, current, completed, recordPosition, unit, unmasteredModeActive]);

  const viewport = useRef<HTMLDivElement>(null);
  const translation = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const container = viewport.current;
    if (!container) return;
    if (!reveal.example) container.scrollTop = 0;
    else if (reveal.translation && translation.current) {
      const end = translation.current.getBoundingClientRect().bottom;
      const bottom = container.getBoundingClientRect().bottom;
      if (end > bottom - 12) container.scrollTop += end - bottom + 12;
    }
  }, [current.id, reveal, readings]);

  const x = useMotionValue(0);
  const cardRotate = useTransform(x, [-220, 0, 220], reduced ? [0, 0, 0] : [-2, 0, 2]);
  const cardOpacity = useTransform(x, [-260, 0, 260], [0.76, 1, 0.76]);
  const lastMove = useRef({ t: 0, velocity: 0 });

  const goNext = useCallback(() => {
    setDirection(1);
    setReveal(HIDDEN_REVEAL);
    x.jump(0);
    if (safeIndex + 1 < deck.length) {
      setIndex(safeIndex + 1);
    } else {
      setCompleted(true);
    }
  }, [safeIndex, deck.length, x]);

  const goPrev = useCallback(() => {
    if (safeIndex <= 0) return;
    setDirection(-1);
    setReveal(HIDDEN_REVEAL);
    x.jump(0);
    setIndex(safeIndex - 1);
  }, [safeIndex, x]);

  const isBusy = !prog.ready || deckIds === null || Boolean(prog.busyIds[current.id]);
  const grading = useRef(false);
  const gradeCurrent = useCallback(
    async (nextStatus: "learning" | "mastered") => {
      if (isBusy || grading.current || !reveal.meaning) return;
      grading.current = true;
      try {
        const saved = await prog.setItemStatus(current.id, nextStatus, { setLast: true });
        if (!saved) return;
        setGrades((prev) => ({ ...prev, [current.id]: nextStatus }));
        goNext();
      } finally {
        grading.current = false;
      }
    },
    [current, prog, goNext, isBusy, reveal.meaning],
  );

  // Keyboard navigation (strictly IME-safe and input-safe)
  useEffect(() => {
    if (completed || showNotation) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || e.keyCode === 229 || e.repeat || grading.current || isBusy) return;
      if ((e.key === " " || e.code === "Space") && e.target instanceof Element && e.target.closest("button,a,[role=button]")) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) {
        return;
      }

      if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        setReveal((r) => ({ ...r, meaning: !r.meaning }));
      } else if (e.key.toLowerCase() === "e") {
        e.preventDefault();
        setReveal((r) => ({ ...r, example: !r.example, translation: false }));
      } else if (e.key.toLowerCase() === "t") {
        e.preventDefault();
        setReveal((r) => ({
          ...r,
          example: r.translation ? r.example : true,
          translation: !r.translation,
        }));
      } else if (e.key.toLowerCase() === "a") {
        e.preventDefault();
        setReveal((r) => (r.meaning && r.example && r.translation ? HIDDEN_REVEAL : ALL_REVEAL));
      } else if (e.key === "1") {
        e.preventDefault();
        void gradeCurrent("learning");
      } else if (e.key === "2") {
        e.preventDefault();
        void gradeCurrent("mastered");
      } else if (e.key.toLowerCase() === "s" && current) {
        e.preventDefault();
        void prog.toggleFavorite(current.id);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [completed, showNotation, isBusy, goNext, goPrev, gradeCurrent, current, prog]);

  function handleDrag(_e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    if (!info.delta.x) return;
    const now = performance.now();
    const dt = Math.max(now - lastMove.current.t, 8);
    lastMove.current = { velocity: (info.delta.x / dt) * 1000, t: now };
  }

  function handleDragEnd(e: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    const cancelled = e.type === "pointercancel" || grading.current || isBusy;
    const rested = performance.now() - lastMove.current.t > 50;
    const velocity = cancelled || rested ? 0 : lastMove.current.velocity;
    const offset = info.offset.x;

    // Flick back cancels even if past distance threshold (gestures/SKILL.md)
    const flickedBack =
      offset !== 0 && velocity !== 0 && Math.sign(velocity) !== Math.sign(offset) && Math.abs(velocity) > 200;

    const committedLeft = !cancelled && !flickedBack && (offset < -84 || (offset < -18 && velocity < -520));
    const committedRight = !cancelled && !flickedBack && hasPrev && (offset > 84 || (offset > 18 && velocity > 520));

    if (committedLeft) {
      goNext();
      return;
    }
    if (committedRight) {
      goPrev();
      return;
    }

    // Snap back quickly with physical spring seeded with release velocity (or short ease when reduced)
    animate(
      x,
      0,
      reduced
        ? { duration: 0.14, ease: "easeOut" }
        : { type: "spring", duration: 0.36, bounce: 0, velocity },
    );
  }

  const unitStats = useMemo(() => unitProgress(unit.ids, prog.progress), [unit.ids, prog.progress]);
  const unmasteredIds = useMemo(
    () => entries.filter((e) => prog.progress[e.id]?.status !== "mastered").map((e) => e.id),
    [entries, prog.progress],
  );

  function restartWith(ids: string[], subsetMode: boolean) {
    setDeckIds(ids);
    setUnmasteredModeActive(subsetMode);
    setFallbackNotice(false);
    setIndex(0);
    setDirection(1);
    setReveal(HIDDEN_REVEAL);
    setGrades({});
    setCompleted(false);
    x.jump(0);
  }

  const progressRatio = deck.length > 0 ? (completed ? 1 : (safeIndex + 1) / deck.length) : 0;
  const itemProg = current ? prog.progress[current.id] : undefined;
  const itemStatus: GrammarStatus = itemProg?.status ?? "unseen";
  const isFav = Boolean(itemProg?.favorite);
  const allRevealed = reveal.meaning && reveal.example && reveal.translation;

  const cardVariants = {
    enter: (dir: 1 | -1) =>
      reduced ? { opacity: 0 } : { opacity: 0, x: dir * 36, scale: 0.99 },
    center: { opacity: 1, x: 0, scale: 1 },
    exit: (dir: 1 | -1) =>
      reduced ? { opacity: 0 } : { opacity: 0, x: dir * -28, scale: 0.99 },
  };

  return (
    <div className="grm-root grm-focus-stage">
      {owner && <GuestGrammarImport key={owner} owner={owner} onGrammar />}

      {/* Top Focus Header */}
      <header className="grm-focus-header grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href={grammarUnitHref(unit.level, unit.unit) + "#" + current.id}
            aria-label={tr("Quay lại Unit")}
            className={buttonVariants({ variant: "ghost", size: "small" })}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span className="grm-focus-back">{tr("Quay lại Unit")}</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="grm-filter-chip"
              aria-pressed={showFurigana && !furiganaFailed}
              onClick={() => furiganaFailed ? retryFurigana() : setShowFurigana((v) => !v)}
            >
              <Languages size={14} aria-hidden="true" />
              {furiganaFailed ? tr("Thử lại Furigana") : tr("Furigana")}
            </button>
            <Button variant="ghost" size="small" onClick={() => setShowNotation(true)}>
              <HelpCircle size={15} aria-hidden="true" />
              {tr("Ký hiệu")}
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <LevelBadge level={unit.level} />
            <strong className="font-bold">
              Unit {String(unit.unit).padStart(2, "0")} · {unit.unit_title_vi}
            </strong>
            {unmasteredModeActive && (
              <span className="grm-status-pill" data-state="learning">
                {tr("Ôn mẫu chưa nhớ")}
              </span>
            )}
          </div>
          {!completed && (
            <span className="text-sm font-semibold text-muted tabular" aria-live="polite" aria-atomic="true">
              {safeIndex + 1} / {deck.length}
            </span>
          )}
        </div>

        <div className="grm-progress-track lg" role="progressbar" aria-valuenow={Math.round(progressRatio * 100)} aria-valuemin={0} aria-valuemax={100}>
          <div
            className="grm-progress-fill"
            data-level={unit.level}
            data-complete={completed || undefined}
            style={{ transform: `scaleX(${progressRatio})` }}
          />
        </div>

        {fallbackNotice && (
          <p role="status" className="rounded-xl bg-soft px-3.5 py-2.5 text-xs text-muted">
            {tr("Bạn đã đánh dấu thuộc tất cả mẫu trong Unit này — đang mở ôn lại toàn bộ Unit.")}
          </p>
        )}

        {prog.error && (
          <div role="alert" className="surface flex flex-wrap items-center justify-between gap-3 border-accent/40 bg-tint/60 p-3.5 text-sm">
            <span className="text-accent">{tr(prog.error)}</span>
            <div className="flex gap-2">
              <Button size="small" variant="outline" onClick={prog.retrySync}>
                {tr("Thử lại")}
              </Button>
              <Button size="small" variant="ghost" onClick={prog.dismissError}>
                {tr("Đóng")}
              </Button>
            </div>
          </div>
        )}
      </header>

      {/* COMPLETED SUMMARY VIEW (Choreographed Lead: CompletionSeal -> Support: Stats & CTAs) */}
      {!deckIds && !prog.error ? (
        <div className="hanami-skeleton h-80 rounded-2xl" />
      ) : completed ? (
        <section className="surface grid justify-items-center gap-5 p-6 text-center sm:p-9" aria-label={tr("Tổng kết hoàn thành Unit")}>
          <CompletionSeal
            ratio={unitStats.total > 0 ? unitStats.mastered / unitStats.total : 0}
            passed={unitStats.mastered === unitStats.total}
            play={!reduced}
          />

          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0.14 : duration.content, ease: ease.out, delay: reduced ? 0 : 0.08 }}
            className="grid gap-1.5"
          >
            <h1 className="text-2xl font-bold">
              {unitStats.mastered === unitStats.total
                ? tr("Hoàn thành xuất sắc Unit {0}!", String(unit.unit).padStart(2, "0"))
                : tr("Hoàn thành lượt học Unit {0}", String(unit.unit).padStart(2, "0"))}
            </h1>
            <p className="text-sm text-muted">
              {unit.level} · {unit.unit_title_vi}
            </p>
          </motion.div>

          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0.14 : duration.content, ease: ease.out, delay: reduced ? 0 : 0.14 }}
            className="grid w-full max-w-md grid-cols-3 gap-3"
          >
            <div className="rounded-2xl bg-soft p-3.5">
              <div className="text-2xl font-bold text-success tabular">{unitStats.mastered}</div>
              <div className="mt-0.5 text-xs text-muted">{tr("Đã thuộc")}</div>
            </div>
            <div className="rounded-2xl bg-soft p-3.5">
              <div className="text-2xl font-bold text-blue tabular">{unmasteredIds.length}</div>
              <div className="mt-0.5 text-xs text-muted">{tr("Chưa nhớ")}</div>
            </div>
            <div className="rounded-2xl bg-soft p-3.5">
              <div className="text-2xl font-bold text-foreground tabular">{unitStats.favorites}</div>
              <div className="mt-0.5 text-xs text-muted">{tr("Đã lưu")}</div>
            </div>
          </motion.div>

          <p className="text-sm font-medium">{tr("Đã học {0}/{1} mẫu trong lượt này", Object.keys(grades).length, deck.length)}</p>
          {(sessionStats.mastered > 0 || sessionStats.learning > 0) && (
            <p className="text-xs text-muted tabular">
              {tr("Trong lượt này: {0} đánh dấu đã thuộc · {1} cần ôn lại", sessionStats.mastered, sessionStats.learning)}
            </p>
          )}

          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0.14 : duration.content, ease: ease.out, delay: reduced ? 0 : 0.2 }}
            className="flex flex-wrap items-center justify-center gap-2.5 pt-2"
          >
            {unmasteredIds.length > 0 && (
              <Button onClick={() => restartWith(unmasteredIds, true)}>
                <RotateCcw size={16} aria-hidden="true" />
                {tr("Ôn lại {0} mẫu chưa nhớ", unmasteredIds.length)}
              </Button>
            )}

            {nextUnit && (
              <Link
                href={grammarFocusHref(nextUnit.level, nextUnit.unit)}
                className={buttonVariants({ variant: unmasteredIds.length > 0 ? "soft" : "default" })}
              >
                {tr("Học Unit tiếp theo")} ({nextUnit.level} · U{String(nextUnit.unit).padStart(2, "0")})
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            )}

            <Button variant="outline" onClick={() => restartWith(entries.map((e) => e.id), false)}>
              {tr("Ôn lại cả Unit")}
            </Button>

            <Link
              href={grammarUnitHref(unit.level, unit.unit)}
              className={buttonVariants({ variant: "ghost" })}
            >
              {tr("Quay lại Unit")}
            </Link>
          </motion.div>
        </section>
      ) : (
        <>
          {/* ZEN DRAGGABLE STUDY CARD */}
          <div ref={viewport} className="grm-focus-viewport">
            <AnimatePresence mode="popLayout" initial={false} custom={direction}>
              <motion.div
                key={current.id}
                custom={direction}
                variants={cardVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{
                  duration: reduced ? 0.14 : 0.22,
                  ease: ease.out,
                }}
                className="grm-card-motion"
              >
              <motion.article
                drag={isBusy ? false : "x"}
                dragMomentum={false}
                dragConstraints={{ left: -240, right: hasPrev ? 240 : 0 }}
                dragElastic={0.2}
                style={{ x, rotate: cardRotate, opacity: cardOpacity }}
                onDrag={handleDrag}
                onDragEnd={handleDragEnd}
                className="grm-focus-card"
                aria-label={`${tr("Mẫu ngữ pháp")} ${safeIndex + 1} / ${deck.length}`}
              >
                {/* Card top metadata */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-semibold text-muted tabular">
                    <span>#{current.stt}</span>
                    <span>·</span>
                    <span>
                      {tr("Mẫu")} {current.stt_unit}/{unit.count}
                    </span>
                    <StatusPill state={itemStatus} />
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Link
                      href={grammarDetailHref(current.id)}
                      className={buttonVariants({ variant: "ghost", size: "small" })}
                    >
                      {tr("Chi tiết")}
                    </Link>
                  </div>
                </div>

                {/* Prominent Japanese Pattern */}
                <div className="py-1 text-center" aria-live="polite">
                  <GrammarFormula
                    text={current.structure}
                    className="text-[clamp(1.5rem,4vw,2.2rem)] font-bold"
                  />
                </div>

                {/* Progressive Reveal Sections */}
                <div className="grid gap-3">
                  {/* 1. Meaning */}
                  {reveal.meaning ? (
                    <div className="grm-reveal-panel grm-trans-reveal">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-muted">{tr("Ý nghĩa")}</span>
                        <button
                          type="button"
                          className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-muted hover:text-ink"
                          onClick={() => setReveal((r) => ({ ...r, meaning: false }))}
                        >
                          <EyeOff size={13} aria-hidden="true" />
                          {tr("Ẩn")}
                        </button>
                      </div>
                      <p className="mt-1 text-base font-semibold leading-7 text-ink sm:text-lg">
                        {current.meaning_vi}
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="grm-reveal-placeholder"
                      onClick={() => setReveal((r) => ({ ...r, meaning: true }))}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Eye size={16} aria-hidden="true" />
                        {tr("Hiện ý nghĩa tiếng Việt")}
                      </span>
                      <kbd className="hidden rounded border px-1.5 py-0.5 text-xs sm:inline">Space</kbd>
                    </button>
                  )}

                  {/* 2. Japanese Example */}
                  {reveal.example ? (
                    <div className="grm-reveal-panel grm-trans-reveal grid gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-muted">{tr("Ví dụ tiếng Nhật")}</span>
                        <div className="flex items-center gap-2">
                          <SpeakJapaneseButton text={current.example_ja} label={current.structure} />
                          <button
                            type="button"
                            className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-muted hover:text-ink"
                            onClick={() => setReveal((r) => ({ ...r, example: false, translation: false }))}
                          >
                            <EyeOff size={13} aria-hidden="true" />
                            {tr("Ẩn")}
                          </button>
                        </div>
                      </div>
                      <ExampleSentence
                        text={current.example_ja}
                        parts={readings?.get(current.id)}
                        className="text-lg leading-9 sm:text-xl"
                      />

                      {/* 3. Vietnamese translation */}
                      {reveal.translation ? (
                        <div ref={translation} className="grm-trans-reveal border-t pt-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-muted">{tr("Bản dịch")}</span>
                            <button
                              type="button"
                              className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-muted hover:text-ink"
                              onClick={() => setReveal((r) => ({ ...r, translation: false }))}
                            >
                              {tr("Ẩn")}
                            </button>
                          </div>
                          <p className="mt-1 text-sm leading-6 text-muted sm:text-base">
                            {current.example_vi}
                          </p>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="grm-reveal-placeholder mt-1"
                          onClick={() => setReveal((r) => ({ ...r, translation: true }))}
                        >
                          <span className="inline-flex items-center gap-2">
                            <Eye size={16} aria-hidden="true" />
                            {tr("Hiện bản dịch ví dụ")}
                          </span>
                          <kbd className="hidden rounded border px-1.5 py-0.5 text-xs sm:inline">T</kbd>
                        </button>
                      )}
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="grm-reveal-placeholder"
                      onClick={() => setReveal((r) => ({ ...r, example: true }))}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Eye size={16} aria-hidden="true" />
                        {tr("Hiện ví dụ tiếng Nhật")}
                      </span>
                      <kbd className="hidden rounded border px-1.5 py-0.5 text-xs sm:inline">E</kbd>
                    </button>
                  )}
                </div>

                {/* Reveal all toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs text-muted">
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-accent hover:underline"
                    onClick={() => setReveal(allRevealed ? HIDDEN_REVEAL : ALL_REVEAL)}
                  >
                    {allRevealed ? tr("Ẩn tất cả để tự kiểm tra") : tr("Hiện toàn bộ nội dung")}
                  </button>
                  <span>{tr("Vuốt ngang hoặc dùng phím ← → để chuyển mẫu")}</span>
                </div>
              </motion.article>
              </motion.div>
            </AnimatePresence>
          </div>

          {/* STABLE BOTTOM CONTROL DOCK (>= 44x44px, fixed positions) */}
          <div className="grm-dock surface grid gap-3">
            <p role="status" className="text-center text-xs font-medium text-muted">
              {prog.status === "saving" ? tr("Đang lưu…") : reveal.meaning
                ? tr("Bạn nhớ mẫu này đến đâu?")
                : tr("Mở ý nghĩa để tự chấm.")}
            </p>
            <div className="grm-controls">
              <Button
                variant="outline"
                disabled={isBusy || !hasPrev}
                onClick={goPrev}
                aria-label={tr("Mẫu trước")}
              >
                <ChevronLeft size={18} aria-hidden="true" />
                <span>{tr("Trước")}</span>
              </Button>

              <Button
                variant="soft"
                disabled={isBusy || !reveal.meaning}
                onClick={() => void gradeCurrent("learning")}
              >
                <Clock3 size={16} aria-hidden="true" />
                {tr("Chưa nhớ")}
                <kbd className="ml-1 hidden rounded border px-1 text-[11px] opacity-70 sm:inline">1</kbd>
              </Button>

              <Button
                disabled={isBusy || !reveal.meaning}
                onClick={() => void gradeCurrent("mastered")}
              >
                <Check size={17} aria-hidden="true" />
                {tr("Đã thuộc")}
                <kbd className="ml-1 hidden rounded border border-white/30 px-1 text-[11px] opacity-85 sm:inline">2</kbd>
              </Button>

              <Button
                variant="outline"
                disabled={isBusy}
                aria-pressed={isFav}
                aria-label={isFav ? tr("Bỏ lưu yêu thích") : tr("Lưu yêu thích")}
                onClick={() => void prog.toggleFavorite(current.id)}
              >
                <Star size={16} fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
                <span>{isFav ? tr("Đã lưu") : tr("Lưu")}</span>
              </Button>

              <Button
                variant="outline"
                disabled={isBusy}
                onClick={goNext}
                aria-label={hasNext ? tr("Mẫu tiếp theo") : tr("Hoàn thành lượt học")}
              >
                <span>{hasNext ? tr("Tiếp") : tr("Hoàn thành")}</span>
                <ChevronRight size={18} aria-hidden="true" />
              </Button>
            </div>

            <p className="grm-key-hints text-center text-xs text-muted">
              {tr("Phím tắt: Space hiện nghĩa · E ví dụ · T bản dịch · A hiện hết · 1 chưa nhớ · 2 đã thuộc · S lưu · ←/→ chuyển mẫu")}
            </p>
          </div>
        </>
      )}

      <NotationDialog open={showNotation} onClose={() => setShowNotation(false)} />
    </div>
  );
}
