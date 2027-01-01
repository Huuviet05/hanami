"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Eye,
  EyeOff,
  HelpCircle,
  Languages,
  Layers,
  Play,
  RotateCcw,
  Search,
} from "lucide-react";
import { normalizeJa, stripVietnameseDiacritics } from "@/features/content/shared/text";
import { useI18n } from "@/i18n/client";
import { Button, buttonVariants } from "@/components/ui/button";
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
  NotationDialog,
  SpeakJapaneseButton,
  StatusPill,
  useGrammarReadings,
} from "./ui-parts";

export function UnitView({
  unit,
  entries,
  prevUnit,
  nextUnit,
  defaultFurigana,
  owner,
}: {
  unit: GrammarUnitSummary;
  entries: GrammarEntry[];
  prevUnit: GrammarUnitSummary | null;
  nextUnit: GrammarUnitSummary | null;
  defaultFurigana: boolean;
  owner?: string;
}) {
  const tr = useI18n();
  const prog = useGrammarProgress(owner);

  const [showAllTranslations, setShowAllTranslations] = useState(true);
  const [translationOverrides, setTranslationOverrides] = useState<Record<string, boolean>>({});
  const [showFurigana, setShowFurigana] = useState(defaultFurigana);
  const [showNotation, setShowNotation] = useState(false);

  const { readings, pending: furiganaPending, failed: furiganaFailed, retry: retryFurigana } = useGrammarReadings(entries, showFurigana);
  const stats = useMemo(() => unitProgress(unit.ids, prog.progress), [unit.ids, prog.progress]);
  const unmasteredCount = stats.total - stats.mastered;
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const search = stripVietnameseDiacritics(normalizeJa(query));
  const visibleEntries = entries.filter((entry) => {
    const item = prog.progress[entry.id];
    if (filter === "favorite" ? !item?.favorite : filter !== "all" && (item?.status ?? "unseen") !== filter) return false;
    if (!search) return true;
    if (/^#\d+$/.test(search)) return entry.stt === Number(search.slice(1));
    return [entry.structure, entry.meaning_vi, entry.example_ja, entry.example_vi, entry.id].some(
      (text) => stripVietnameseDiacritics(normalizeJa(text)).includes(search),
    );
  });
  const resumeId = prog.last && unit.ids.includes(prog.last) ? prog.last : undefined;

  function isTranslationVisible(id: string) {
    if (id in translationOverrides) return Boolean(translationOverrides[id]);
    return showAllTranslations;
  }

  function toggleOneTranslation(id: string) {
    setTranslationOverrides((prev) => ({ ...prev, [id]: !isTranslationVisible(id) }));
  }

  function toggleAllTranslations() {
    const next = !showAllTranslations;
    setShowAllTranslations(next);
    setTranslationOverrides({});
  }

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
          href={`/ngu-phap?cap=${unit.level}`}
          className="inline-flex min-h-11 items-center hover:text-accent"
        >
          JLPT {unit.level}
        </Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span aria-current="page" className="font-semibold text-foreground">
          Unit {String(unit.unit).padStart(2, "0")}
        </span>
      </nav>

      {/* Unit Header Card */}
      <section className="grm-unit-header surface grid gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="grid gap-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted tabular">
              <LevelBadge level={unit.level} />
              <span>Unit {String(unit.unit).padStart(2, "0")}</span>
              <span>·</span>
              <span>
                #{unit.stt_start}–#{unit.stt_end}
              </span>
              <StatusPill state={stats.state} />
            </div>
            <h1 className="text-[clamp(1.45rem,3.2vw,2rem)] font-bold leading-tight">
              {unit.unit_title_vi}
            </h1>
            <p className="text-sm text-muted tabular">
              {stats.mastered}/{stats.total} {tr("mẫu đã thuộc")}
              {stats.learning > 0 && ` · ${stats.learning} ${tr("đang học")}`}
              {stats.favorites > 0 && ` · ${stats.favorites} ${tr("đã lưu")}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={grammarFocusHref(unit.level, unit.unit, { id: resumeId })}
              className={buttonVariants()}
            >
              <Play size={16} fill="currentColor" aria-hidden="true" />
              {tr("Học tập trung")}
            </Link>
            {unmasteredCount > 0 && stats.mastered > 0 && (
              <Link
                href={grammarFocusHref(unit.level, unit.unit, { mode: "chua-nho" })}
                className={buttonVariants({ variant: "soft" })}
              >
                <RotateCcw size={16} aria-hidden="true" />
                {tr("Ôn {0} mẫu chưa nhớ", unmasteredCount)}
              </Link>
            )}
          </div>
        </div>

        <div className="grid gap-1.5">
          <div className="flex items-center justify-between text-xs text-muted tabular">
            <span>{tr("Tiến độ Unit")}</span>
            <strong className="text-foreground">{stats.percent}%</strong>
          </div>
          <div className="grm-progress-track lg" aria-hidden="true">
            <div
              className="grm-progress-fill"
              data-level={unit.level}
              data-complete={stats.state === "completed" || undefined}
              style={{ transform: `scaleX(${stats.percent / 100})` }}
            />
          </div>
        </div>

        {/* Study display controls */}
        <div className="grm-display-controls flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="grm-filter-chip"
              aria-label={showAllTranslations ? tr("Ẩn tất cả bản dịch") : tr("Hiện tất cả bản dịch")}
              aria-pressed={!showAllTranslations}
              onClick={toggleAllTranslations}
            >
              {showAllTranslations ? (
                <>
                  <EyeOff size={15} aria-hidden="true" />
                  <span className="grm-long-label">{tr("Ẩn tất cả bản dịch")}</span>
                  <span className="grm-short-label">{tr("Ẩn bản dịch")}</span>
                </>
              ) : (
                <>
                  <Eye size={15} aria-hidden="true" />
                  <span className="grm-long-label">{tr("Hiện tất cả bản dịch")}</span>
                  <span className="grm-short-label">{tr("Hiện bản dịch")}</span>
                </>
              )}
            </button>
            <button
              type="button"
              className="grm-filter-chip"
              aria-pressed={showFurigana && !furiganaFailed}
              onClick={() => furiganaFailed ? retryFurigana() : setShowFurigana((v) => !v)}
            >
              <Languages size={15} aria-hidden="true" />
              <span className="grm-short-label">{furiganaFailed ? tr("Thử lại Furigana") : tr("Furigana")}</span>
              <span className="grm-long-label">{furiganaFailed ? tr("Thử lại Furigana") : showFurigana
                ? furiganaPending
                  ? tr("Đang tạo Furigana…")
                  : tr("Đang bật Furigana")
                : tr("Bật Furigana")}</span>
            </button>
          </div>
          <Button variant="ghost" size="small" aria-label={tr("Ký hiệu")} onClick={() => setShowNotation(true)}>
            <HelpCircle size={15} aria-hidden="true" />
            <span className="grm-long-label">{tr("Ký hiệu")}</span>
          </Button>
        </div>
      </section>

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

      {/* Pattern list for this Unit */}
      <section className="surface overflow-hidden" aria-label={tr("Danh sách mẫu ngữ pháp trong Unit")}>
        <div className="grm-unit-search">
          <div className="grm-search-wrap">
            <Search size={17} className="grm-search-icon" aria-hidden="true" />
            <input
              className="grm-search-input"
              type="search"
              value={query}
              aria-label={tr("Tìm trong Unit")}
              placeholder={tr("Tìm trong Unit")}
              onChange={(event) => setQuery(event.target.value)}
              maxLength={120}
            />
          </div>
          <select
            className="grm-select"
            aria-label={tr("Lọc theo trạng thái học")}
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="all">{tr("Tất cả")}</option>
            <option value="unseen">{tr("Chưa học")}</option>
            <option value="learning">{tr("Đang học")}</option>
            <option value="mastered">{tr("Đã thuộc")}</option>
            <option value="favorite">{tr("Đã lưu")}</option>
          </select>
          {(query || filter !== "all") && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span role="status">{tr("{0} kết quả phù hợp", visibleEntries.length)}</span>
              <Button variant="ghost" size="small" onClick={() => { setQuery(""); setFilter("all"); }}>
                {tr("Xóa bộ lọc")}
              </Button>
            </div>
          )}
        </div>
        {!visibleEntries.length && <p className="p-5 text-sm text-muted">{tr("Không có mẫu nào khớp với bộ lọc trong Unit này.")}</p>}
        <div className="divide-y">
          {visibleEntries.map((entry) => {
            const itemProg = prog.progress[entry.id];
            const itemStatus: GrammarStatus = itemProg?.status ?? "unseen";
            const isFav = Boolean(itemProg?.favorite);
            const isBusy = !prog.ready || Boolean(prog.busyIds[entry.id]);
            const transOpen = isTranslationVisible(entry.id);

            return (
              <article
                key={entry.id}
                id={entry.id}
                className="grm-pattern-row"
                data-mastered={itemStatus === "mastered" || undefined}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="grid min-w-0 flex-1 gap-2">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted tabular">
                      <span className="font-semibold text-foreground">
                        {String(entry.stt_unit).padStart(2, "0")}
                      </span>
                      <span>·</span>
                      <span>#{entry.stt}</span>
                      <StatusPill state={itemStatus} />
                    </div>

                    <Link
                      href={grammarDetailHref(entry.id)}
                      className="group w-fit"
                    >
                      <GrammarFormula
                        text={entry.structure}
                        className="text-xl font-bold group-hover:text-accent sm:text-[1.35rem]"
                      />
                    </Link>

                    <p className="text-[0.98rem] font-medium leading-7 text-foreground">
                      {entry.meaning_vi}
                    </p>

                    {/* Example box */}
                    <div className="grm-example-box mt-1">
                      <div className="flex items-start justify-between gap-2">
                        <ExampleSentence
                          text={entry.example_ja}
                          parts={readings?.get(entry.id)}
                          className="text-base leading-8 sm:text-[1.06rem]"
                        />
                        <SpeakJapaneseButton text={entry.example_ja} label={entry.structure} />
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        {transOpen ? (
                          <p className="grm-trans-reveal text-sm leading-6 text-muted">
                            {entry.example_vi}
                          </p>
                        ) : (
                          <span className="text-xs text-muted italic">
                            {tr("Bản dịch đang ẩn để tự đọc hiểu")}
                          </span>
                        )}
                        <button
                          type="button"
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-accent hover:bg-panel"
                          aria-expanded={transOpen}
                          onClick={() => toggleOneTranslation(entry.id)}
                        >
                          {transOpen ? (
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
                  </div>

                  {/* Row Actions */}
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <FavoriteButton
                      active={isFav}
                      busy={isBusy}
                      compact
                      onClick={() => void prog.toggleFavorite(entry.id)}
                    />
                    <MasteredButton
                      mastered={itemStatus === "mastered"}
                      compact
                      busy={isBusy}
                      onClick={() => void prog.toggleMastered(entry.id, { setLast: true })}
                    />
                    <Link
                      href={grammarFocusHref(entry.level, entry.unit, { id: entry.id })}
                      className={buttonVariants({ variant: "ghost", size: "small" })}
                      title={tr("Học tập trung từ mẫu này")}
                    >
                      <Layers size={15} aria-hidden="true" />
                      {tr("Học")}
                    </Link>
                    <Link
                      href={grammarDetailHref(entry.id)}
                      className={buttonVariants({ variant: "outline", size: "small" })}
                    >
                      {tr("Chi tiết")}
                      <ChevronRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Prev / Next Unit Navigation */}
      <nav aria-label={tr("Chuyển Unit")} className="grid gap-3 sm:grid-cols-2">
        {prevUnit ? (
          <Link
            href={grammarUnitHref(prevUnit.level, prevUnit.unit)}
            className="surface flex min-h-16 items-center gap-3 p-4 hover:border-accent/40"
          >
            <ArrowLeft size={18} className="shrink-0 text-muted" aria-hidden="true" />
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-muted">
                <span>{tr("Unit trước")}</span>
                <LevelBadge level={prevUnit.level} />
                <span>Unit {String(prevUnit.unit).padStart(2, "0")}</span>
              </div>
              <strong className="mt-0.5 block truncate text-sm">{prevUnit.unit_title_vi}</strong>
            </div>
          </Link>
        ) : (
          <div />
        )}

        {nextUnit && (
          <Link
            href={grammarUnitHref(nextUnit.level, nextUnit.unit)}
            className="surface flex min-h-16 items-center justify-end gap-3 p-4 text-right hover:border-accent/40"
          >
            <div className="min-w-0">
              <div className="flex items-center justify-end gap-2 text-xs text-muted">
                <span>Unit {String(nextUnit.unit).padStart(2, "0")}</span>
                <LevelBadge level={nextUnit.level} />
                <span>{tr("Unit tiếp theo")}</span>
              </div>
              <strong className="mt-0.5 block truncate text-sm">{nextUnit.unit_title_vi}</strong>
            </div>
            <ArrowRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
          </Link>
        )}
      </nav>

      <NotationDialog open={showNotation} onClose={() => setShowNotation(false)} />
    </div>
  );
}
