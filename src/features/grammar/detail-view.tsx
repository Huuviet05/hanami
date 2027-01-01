"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Clock3,
  Eye,
  EyeOff,
  Languages,
  Play,
  Star,
} from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { Start } from "@/features/study/catalog";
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
  FavoriteButton,
  GrammarFormula,
  LevelBadge,
  MasteredButton,
  NotationContent,
  SpeakJapaneseButton,
  StatusPill,
  useGrammarReadings,
} from "./ui-parts";

export type RelatedLessonItem = {
  code: string;
  title: string;
  patternId: string;
  pattern: string;
};

export function GrammarDetailView({
  entry,
  unit,
  siblings,
  prevEntry,
  nextEntry,
  relatedLessons,
  defaultFurigana,
  owner,
}: {
  entry: GrammarEntry;
  unit: GrammarUnitSummary;
  siblings: GrammarEntry[];
  prevEntry: GrammarEntry | null;
  nextEntry: GrammarEntry | null;
  relatedLessons: RelatedLessonItem[];
  defaultFurigana: boolean;
  owner?: string;
}) {
  const tr = useI18n();
  const prog = useGrammarProgress(owner);

  const [showFurigana, setShowFurigana] = useState(defaultFurigana);
  const [showTranslation, setShowTranslation] = useState(true);

  const singleList = useMemo(() => [entry], [entry]);
  const { readings, pending: furiganaPending, failed: furiganaFailed, retry: retryFurigana } = useGrammarReadings(singleList, showFurigana);

  const { recordPosition } = prog;

  // Record last studied pattern only once initial progress snapshot has loaded
  useEffect(() => {
    if (!prog.ready) return;
    recordPosition(entry.id);
  }, [prog.ready, entry.id, recordPosition]);

  const itemProg = prog.progress[entry.id];
  const itemStatus: GrammarStatus = itemProg?.status ?? "unseen";
  const isFav = Boolean(itemProg?.favorite);
  const isBusy = !prog.ready || Boolean(prog.busyIds[entry.id]);
  const unitStats = useMemo(() => unitProgress(unit.ids, prog.progress), [unit.ids, prog.progress]);

  return (
    <div className="grm-root grid gap-6">
      {owner && <GuestGrammarImport key={owner} owner={owner} onGrammar />}

      {/* Breadcrumb */}
      <nav aria-label={tr("Đường dẫn ngữ pháp")} className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
        <Link href="/ngu-phap" className="inline-flex min-h-11 items-center gap-1 hover:text-accent">
          <ArrowLeft size={15} aria-hidden="true" />
          {tr("Ngữ pháp")}
        </Link>
        <ChevronRight size={14} aria-hidden="true" />
        <Link
          href={`/ngu-phap?cap=${entry.level}`}
          className="inline-flex min-h-11 items-center hover:text-accent"
        >
          JLPT {entry.level}
        </Link>
        <ChevronRight size={14} aria-hidden="true" />
        <Link
          href={grammarUnitHref(entry.level, entry.unit)}
          className="inline-flex min-h-11 items-center hover:text-accent"
        >
          Unit {String(entry.unit).padStart(2, "0")} · {entry.unit_title_vi}
        </Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span aria-current="page" className="font-semibold text-foreground tabular">
          #{entry.stt}
        </span>
      </nav>

      {/* Progress error banner */}
      {prog.error && (
        <div role="alert" className="surface flex flex-wrap items-center justify-between gap-3 border-accent/40 bg-tint/60 p-4 text-sm">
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

      <div className="grm-detail-layout">
        {/* MAIN COLUMN */}
        <div className="grid gap-6">
          <article className="surface grid gap-6 p-5 sm:p-7">
            <header className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted tabular">
                <LevelBadge level={entry.level} />
                <span>
                  Unit {String(entry.unit).padStart(2, "0")} · {entry.stt_unit}/{unit.count}
                </span>
                <span>·</span>
                <span>#{entry.stt}</span>
                <StatusPill state={itemStatus} />
              </div>
              <FavoriteButton
                active={isFav}
                busy={isBusy}
                onClick={() => void prog.toggleFavorite(entry.id)}
              />
            </header>

            <div className="grid gap-3">
              <h1 className="sr-only">
                {entry.structure} — {entry.meaning_vi}
              </h1>
              <GrammarFormula
                text={entry.structure}
                className="text-[clamp(1.55rem,4vw,2.25rem)] font-bold"
              />
              <div className="rounded-2xl bg-soft/75 px-4 py-3.5">
                <span className="block text-xs font-semibold text-muted">{tr("Ý nghĩa tiếng Việt")}</span>
                <p className="mt-1 text-base font-semibold leading-7 text-ink sm:text-lg">
                  {entry.meaning_vi}
                </p>
              </div>
            </div>

            {/* Bilingual example */}
            <section className="grid gap-3" aria-label={tr("Ví dụ ngữ cảnh")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-muted">{tr("Ví dụ minh họa")}</h2>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="grm-filter-chip"
                    aria-pressed={showFurigana && !furiganaFailed}
                    onClick={() => furiganaFailed ? retryFurigana() : setShowFurigana((v) => !v)}
                  >
                    <Languages size={14} aria-hidden="true" />
                    {furiganaFailed ? tr("Thử lại Furigana") : showFurigana
                      ? furiganaPending
                        ? tr("Đang tạo Furigana…")
                        : tr("Furigana")
                      : tr("Bật Furigana")}
                  </button>
                  <button
                    type="button"
                    className="grm-filter-chip"
                    aria-pressed={!showTranslation}
                    onClick={() => setShowTranslation((v) => !v)}
                  >
                    {showTranslation ? (
                      <>
                        <EyeOff size={14} aria-hidden="true" />
                        {tr("Ẩn bản dịch")}
                      </>
                    ) : (
                      <>
                        <Eye size={14} aria-hidden="true" />
                        {tr("Hiện bản dịch")}
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grm-example-box p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <ExampleSentence
                    text={entry.example_ja}
                    parts={readings?.get(entry.id)}
                    className="text-lg leading-9 sm:text-xl"
                  />
                  <SpeakJapaneseButton text={entry.example_ja} label={entry.structure} />
                </div>
                {showTranslation ? (
                  <p className="grm-trans-reveal mt-1 text-sm leading-7 text-muted sm:text-base">
                    {entry.example_vi}
                  </p>
                ) : (
                  <p className="mt-1 text-xs italic text-muted">
                    {tr("Bấm “Hiện bản dịch” sau khi tự dịch câu tiếng Nhật.")}
                  </p>
                )}
              </div>
            </section>

            {/* Primary study status bar */}
            <div className="flex flex-wrap items-center gap-2.5 border-t pt-5">
              <button
                type="button"
                className="grm-icon-toggle"
                data-active={itemStatus === "learning" ? "learning" : undefined}
                aria-pressed={itemStatus === "learning"}
                disabled={isBusy}
                onClick={() => void prog.setItemStatus(entry.id, "learning", { setLast: true })}
              >
                <Clock3 size={16} aria-hidden="true" />
                <span>{tr("Chưa nhớ")}</span>
              </button>

              <MasteredButton
                mastered={itemStatus === "mastered"}
                busy={isBusy}
                onClick={() => void prog.toggleMastered(entry.id, { setLast: true })}
              />

              <Link
                href={grammarFocusHref(entry.level, entry.unit, { id: entry.id })}
                className={buttonVariants({ variant: "soft", className: "ml-auto" })}
              >
                <Play size={16} fill="currentColor" aria-hidden="true" />
                {tr("Học tập trung từ mẫu này")}
              </Link>
            </div>
          </article>

          {/* Prev / Next pattern navigation */}
          <nav aria-label={tr("Chuyển mẫu ngữ pháp")} className="grid gap-3 sm:grid-cols-2">
            {prevEntry ? (
              <Link
                href={grammarDetailHref(prevEntry.id)}
                className="surface flex min-h-16 items-center gap-3 p-4 hover:border-accent/40"
              >
                <ArrowLeft size={18} className="shrink-0 text-muted" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-muted tabular">
                    <span>{tr("Mẫu trước")}</span>
                    <LevelBadge level={prevEntry.level} />
                    <span>#{prevEntry.stt}</span>
                  </div>
                  <strong lang="ja" className="mt-0.5 block truncate text-sm">
                    {prevEntry.structure}
                  </strong>
                </div>
              </Link>
            ) : (
              <div />
            )}

            {nextEntry && (
              <Link
                href={grammarDetailHref(nextEntry.id)}
                className="surface flex min-h-16 items-center justify-end gap-3 p-4 text-right hover:border-accent/40"
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-end gap-2 text-xs text-muted tabular">
                    <span>#{nextEntry.stt}</span>
                    <LevelBadge level={nextEntry.level} />
                    <span>{tr("Mẫu tiếp theo")}</span>
                  </div>
                  <strong lang="ja" className="mt-0.5 block truncate text-sm">
                    {nextEntry.structure}
                  </strong>
                </div>
                <ArrowRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
              </Link>
            )}
          </nav>

          {/* Verified related published lessons (only when verified data exists) */}
          {relatedLessons.length > 0 && (
            <section className="surface grid gap-3 p-5 sm:p-6" aria-label={tr("Bài học liên quan")}>
              <div className="flex items-center gap-2">
                <BookOpen size={18} className="text-accent" aria-hidden="true" />
                <h2 className="text-base font-bold">{tr("Bài học liên quan")}</h2>
              </div>
              <div className="divide-y">
                {relatedLessons.map((lesson) => (
                  <div
                    key={`${lesson.code}-${lesson.patternId}`}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0">
                      <strong className="block">{lesson.title}</strong>
                      <Link
                        href={"/ngu-phap?mau=" + encodeURIComponent(lesson.patternId)}
                        className="text-sm text-accent hover:underline"
                        lang="ja"
                      >
                        {lesson.pattern}
                      </Link>
                    </div>
                    <Start code={lesson.code} label={tr("Mở bài")} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Notation reference table from nguon-va-ky-hieu.md */}
          <section className="surface grid gap-3 p-5 sm:p-6" aria-label={tr("Bảng giải thích ký hiệu")}>
            <div>
              <h2 className="text-base font-bold">{tr("Bảng giải thích ký hiệu")}</h2>
              <p className="mt-0.5 text-sm text-muted">
                {tr("Quy ước nối động từ, tính từ và danh từ trong bộ ngữ pháp JLPT N5–N1.")}
              </p>
            </div>
            <NotationContent />
          </section>
        </div>

        {/* SIDEBAR: Sibling patterns in the same Unit */}
        <aside className="surface grid gap-4 p-4 sm:p-5 lg:sticky lg:top-20" aria-label={tr("Các mẫu khác trong cùng Unit")}>
          <div className="grid gap-1.5">
            <div className="flex items-center justify-between gap-2 text-xs text-muted tabular">
              <span className="font-semibold">
                {unit.level} · Unit {String(unit.unit).padStart(2, "0")}
              </span>
              <span>
                {unitStats.mastered}/{unitStats.total} {tr("đã thuộc")}
              </span>
            </div>
            <Link
              href={grammarUnitHref(unit.level, unit.unit)}
              className="text-sm font-bold leading-snug text-ink hover:text-accent"
            >
              {unit.unit_title_vi}
            </Link>
            <div className="grm-progress-track" aria-hidden="true">
              <div
                className="grm-progress-fill"
                data-level={unit.level}
                data-complete={unitStats.state === "completed" || undefined}
                style={{ transform: `scaleX(${unitStats.percent / 100})` }}
              />
            </div>
          </div>

          <nav className="grm-sibling-list" aria-label={tr("Danh sách mẫu cùng Unit")}>
            {siblings.map((item) => {
              const current = item.id === entry.id;
              const st = prog.progress[item.id];
              return (
                <Link
                  key={item.id}
                  href={grammarDetailHref(item.id)}
                  aria-current={current ? "page" : undefined}
                  className="grm-sibling-item"
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="w-5 shrink-0 text-xs text-muted tabular">
                      {String(item.stt_unit).padStart(2, "0")}
                    </span>
                    <span lang="ja" className="truncate">
                      {item.structure}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    {st?.favorite && <Star size={13} fill="currentColor" className="text-amber-500" aria-hidden="true" />}
                    {st?.status === "mastered" && <Check size={14} className="text-success" aria-hidden="true" />}
                    {st?.status === "learning" && <Clock3 size={13} className="text-blue" aria-hidden="true" />}
                  </span>
                </Link>
              );
            })}
          </nav>

          <Link
            href={grammarFocusHref(unit.level, unit.unit)}
            className={buttonVariants({ variant: "outline", size: "small", className: "w-full" })}
          >
            <Play size={14} aria-hidden="true" />
            {tr("Học tập trung Unit này")}
          </Link>
        </aside>
      </div>
    </div>
  );
}
