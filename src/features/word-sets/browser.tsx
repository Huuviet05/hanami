"use client";
import { useI18n } from "@/i18n/client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Layers, Play, Search } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  WORD_SET_LEVEL_ORDER,
  formatUnitLessonTitle,
  wordSetCardsResponseSchema,
  wordSetOverviewSchema,
  type WordSetCard,
  type WordSetOverview,
} from "./model";
import { WordSetStudyDeck } from "./study-deck";

type ActiveDeck = {
  title: string;
  subtitle?: string;
  cards: WordSetCard[];
  initialIndex: number;
};

export function WordSetsBrowser({
  initialOverview,
  initialLevel = "N5",
}: {
  initialOverview: WordSetOverview;
  initialLevel?: (typeof WORD_SET_LEVEL_ORDER)[number];
}) {
  const tr = useI18n();
  const [overview, setOverview] = useState(initialOverview);
  const [level, setLevel] = useState<(typeof WORD_SET_LEVEL_ORDER)[number]>(initialLevel);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<WordSetCard[] | null>(null);
  const [searchBusy, setSearchBusy] = useState(false);
  const [deck, setDeck] = useState<ActiveDeck | null>(null);
  const [loadingDeck, setLoadingDeck] = useState(false);
  const [error, setError] = useState("");

  const refreshOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/word-sets", { cache: "no-store" });
      if (!res.ok) return;
      const parsed = wordSetOverviewSchema.safeParse(await res.json());
      if (parsed.success) setOverview(parsed.data);
    } catch {
      // Giữ trạng thái hiện tại nếu làm mới ngầm lỗi.
    }
  }, []);

  function updateQuery(value: string) {
    setQuery(value);
    if (!value.trim()) {
      setSearchResults(null);
      setSearchBusy(false);
    }
  }

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearchBusy(true);
      setError("");
      try {
        const sp = new URLSearchParams({ q: trimmed, limit: "50" });
        const res = await fetch(`/api/v1/word-sets/cards?${sp.toString()}`, { cache: "no-store" });
        if (!res.ok) throw new Error();
        const parsed = wordSetCardsResponseSchema.safeParse(await res.json());
        if (!parsed.success) throw new Error();
        if (!cancelled) setSearchResults(parsed.data.cards);
      } catch {
        if (!cancelled) setError("Chưa tìm được trong bộ từ vựng. Vui lòng thử lại.");
      } finally {
        if (!cancelled) setSearchBusy(false);
      }
    }, 220);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  async function openGroup(params: {
    level: string;
    collection_name: string;
    edition: string;
    unit_number: number;
    group_name: string;
    lesson_number: number | null;
    source_range?: string | null;
    focusPlacementId?: string;
  }) {
    setLoadingDeck(true);
    setError("");
    try {
      const sp = new URLSearchParams({
        level: params.level,
        collection_name: params.collection_name,
        edition: params.edition,
        unit_number: String(params.unit_number),
        group_name: params.group_name,
        lesson_number: params.lesson_number === null ? "null" : String(params.lesson_number),
        limit: "200",
      });
      const res = await fetch(`/api/v1/word-sets/cards?${sp.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error();
      const parsed = wordSetCardsResponseSchema.safeParse(await res.json());
      if (!parsed.success) throw new Error();
      const list = parsed.data.cards;
      const focusIdx = params.focusPlacementId
        ? Math.max(0, list.findIndex((c) => c.placement_id === params.focusPlacementId))
        : Math.max(0, list.findIndex((c) => !c.seen));
      setDeck({
        title: formatUnitLessonTitle(
          params.unit_number,
          params.group_name,
          params.lesson_number,
          params.source_range,
        ),
        subtitle: tr("{0} · {1} · Phiên bản {2}", params.collection_name, params.level, params.edition),
        cards: list,
        initialIndex: focusIdx >= 0 ? focusIdx : 0,
      });
    } catch {
      setError("Chưa tải được thẻ của bài này. Vui lòng thử lại.");
    } finally {
      setLoadingDeck(false);
    }
  }

  const levelSets = useMemo(
    () => overview.sets.filter((s) => s.level === level),
    [overview.sets, level],
  );
  const levelMap = useMemo(
    () => new Map(overview.levels.map((l) => [l.level, l])),
    [overview.levels],
  );

  if (deck) {
    return (
      <WordSetStudyDeck
        title={deck.title}
        subtitle={deck.subtitle}
        cards={deck.cards}
        initialIndex={deck.initialIndex}
        onBack={() => {
          setDeck(null);
          void refreshOverview();
        }}
        onProgress={() => void refreshOverview()}
      />
    );
  }

  const resume = overview.resume;

  return (
    <div className="grid min-w-0 gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel px-4 py-3 text-sm text-muted">
        <div className="flex flex-wrap gap-x-5 gap-y-1 tabular">
          <span>
            <strong className="text-ink">{overview.counts.published_standalone_vocab}</strong> {tr("nghĩa độc lập đã xuất bản")}
            {overview.counts.published_placements !== overview.counts.published_standalone_vocab && (
              <> ({overview.counts.published_placements} {tr("vị trí trong bộ)")}</>
            )}
          </span>
          <span>
            <strong className="text-ink">{overview.counts.published_lesson_vocab}</strong> {tr("mục từ trong bài học đã xuất bản")}
          </span>
        </div>
      </div>

      {resume && (
        <section className="surface flex flex-wrap items-center justify-between gap-4 p-5" aria-label={tr("Tiếp tục học")}>
          <div className="grid gap-1">
            <p className="text-xs font-semibold text-accent">{tr("Học tiếp vị trí gần nhất")}</p>
            <h2 className="text-lg font-semibold">
              {resume.collection_name} · {resume.level} ·{" "}
              {formatUnitLessonTitle(resume.unit_number, resume.group_name, resume.lesson_number)}
            </h2>
            <p className="text-sm text-muted">
              {tr("Từ gần nhất:")} <span lang="ja" className="font-medium text-ink">{resume.surface}</span> (#{resume.source_order})
            </p>
          </div>
          <Button
            type="button"
            disabled={loadingDeck}
            onClick={() =>
              void openGroup({
                level: resume.level,
                collection_name: resume.collection_name,
                edition: resume.edition,
                unit_number: resume.unit_number,
                group_name: resume.group_name,
                lesson_number: resume.lesson_number,
                focusPlacementId: resume.placement_id,
              })
            }
          >
            <Play size={16} fill="currentColor" /> {tr("Học tiếp")}
          </Button>
        </section>
      )}

      <div className="grid gap-3">
        <label className="relative">
          <span className="sr-only">{tr("Tìm từ trong bộ từ vựng đã xuất bản")}</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" size={18} />
          <input
            type="search"
            className="!pl-11"
            placeholder={tr("Tìm theo Kanji, hiragana, katakana hoặc nghĩa tiếng Việt…")}
            value={query}
            onChange={(e) => updateQuery(e.target.value)}
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-line bg-tint p-3.5 text-sm text-accent">
          {tr(error)}
        </p>
      )}

      {searchResults !== null ? (
        <section className="surface grid gap-3 p-5" aria-label={tr("Kết quả tìm kiếm")}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">
              {searchBusy ? tr("Đang tìm…") : tr("{0} kết quả cho “{1}”", searchResults.length, query.trim())}
            </h2>
            <Button variant="ghost" size="small" onClick={() => updateQuery("")}>
              {tr("Xóa tìm kiếm")}
            </Button>
          </div>
          {searchResults.length === 0 ? (
            <p className="text-sm text-muted">
              {tr("Không tìm thấy từ đã xuất bản phù hợp. Thử từ khóa khác hoặc tra trong")} <Link href="/tra-tu" className="text-accent underline">{tr("từ điển bài học")}</Link>.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {searchResults.map((c, idx) => (
                <li key={c.placement_id}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full flex-wrap items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-soft"
                    onClick={() =>
                      setDeck({
                        title: tr("Kết quả tìm “{0}”", query.trim()),
                        cards: searchResults,
                        initialIndex: idx,
                      })
                    }
                  >
                    <span className="min-w-0">
                      <span lang="ja" className="text-base font-semibold">
                        {c.surface}
                      </span>
                      {c.reading && (
                        <span lang="ja" className="ml-2 text-sm text-muted">
                          {c.reading}
                        </span>
                      )}
                      <span className="block text-sm text-muted">{c.gloss_vi}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted tabular">
                      {c.level} · {formatUnitLessonTitle(c.unit_number, c.group_name, c.lesson_number)} · #{c.source_order}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <>
          <div
            role="tablist"
            aria-label={tr("Cấp độ JLPT")}
            className="flex flex-wrap gap-2"
          >
            {WORD_SET_LEVEL_ORDER.map((lv) => {
              const info = levelMap.get(lv);
              const count = info?.placement_count ?? 0;
              const active = level === lv;
              return (
                <button
                  key={lv}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setLevel(lv)}
                  className={
                    "inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors " +
                    (active
                      ? "border-accent bg-tint text-accent"
                      : "border-line bg-panel text-ink hover:bg-soft")
                  }
                >
                  <span>{lv}</span>
                  <span className="text-xs font-normal tabular opacity-80">{count}</span>
                </button>
              );
            })}
          </div>

          {levelSets.length === 0 ? (
            <section className="surface grid justify-items-start gap-3 p-6">
              <div className="flex items-center gap-2 text-muted">
                <Layers size={20} />
                <h2 className="text-lg font-semibold text-ink">{tr("Chưa có bộ từ vựng")} {level} {tr("đã xuất bản")}</h2>
              </div>
              <p className="max-w-xl text-sm leading-6 text-muted">
                {tr("Trong lúc chờ, bạn có thể học theo giáo trình hoặc tra từ trong bài học.")}
              </p>
              <div className="flex flex-wrap gap-2">
                <Link href="/bo-tu-vung" className={buttonVariants({ variant: "soft" })}>
                  <BookOpen size={16} /> {tr("Học theo giáo trình")}
                </Link>
                <Link href="/tra-tu" className={buttonVariants({ variant: "outline" })}>
                  {tr("Tra từ điển")}
                </Link>
              </div>
            </section>
          ) : (
            <div className="grid gap-6">
              {levelSets.map((set) => (
                <section
                  key={`${set.level}-${set.collection_name}-${set.edition}`}
                  className="surface grid gap-4 p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-3">
                    <div>
                      <h2 className="text-xl font-semibold">
                        {set.collection_name} · {set.level}
                      </h2>
                      <p className="mt-1 text-sm text-muted tabular">
                        {tr("Ấn bản")} {set.edition} · {set.unique_senses} {tr("nghĩa duy nhất")}
                        {set.total_placements !== set.unique_senses ? (" " + tr("· {0} vị trí", set.total_placements)) : ""}
                      </p>
                    </div>
                    <p className="text-sm text-muted tabular">
                      {tr("Đã xem")} {set.seen_count}/{set.total_placements} {tr("· Đã lưu")} {set.saved_count}
                    </p>
                  </div>

                  <div className="grid gap-5">
                    {set.units.map((unit) => (
                      <div key={`${unit.unit_number}-${unit.group_name}`} className="grid gap-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="text-base font-semibold">
                            Unit {String(unit.unit_number).padStart(2, "0")} ·{" "}
                            <span lang="ja">{unit.group_name}</span>
                            {unit.source_range && (
                              <span className="ml-2 text-sm font-normal text-muted tabular">
                                ({unit.source_range})
                              </span>
                            )}
                          </h3>
                          <span className="text-xs text-muted tabular">
                            {unit.seen_count}/{unit.total_placements} {tr("đã xem")}
                          </span>
                        </div>
                        <div className="divide-y divide-line rounded-xl border border-line">
                          {unit.lessons.map((ls) => (
                            <div
                              key={ls.lesson_number ?? "unit-direct"}
                              className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                            >
                              <div className="min-w-0">
                                <p className="font-medium">
                                  {ls.lesson_number !== null ? tr("Bài {0}", ls.lesson_number) : tr("Toàn bộ Unit")}
                                  <span className="ml-2 text-xs font-normal text-muted tabular">
                                    #{ls.min_order}–#{ls.max_order}
                                  </span>
                                </p>
                                <p className="text-xs text-muted tabular">
                                  {ls.total_placements} {tr("từ · Đã xem")} {ls.seen_count}/{ls.total_placements} {tr("· Đã lưu")} {ls.saved_count}
                                </p>
                              </div>
                              <Button
                                type="button"
                                variant={ls.seen_count > 0 && ls.seen_count < ls.total_placements ? "default" : "outline"}
                                size="small"
                                className="min-h-11"
                                disabled={loadingDeck}
                                onClick={() =>
                                  void openGroup({
                                    level: set.level,
                                    collection_name: set.collection_name,
                                    edition: set.edition,
                                    unit_number: unit.unit_number,
                                    group_name: unit.group_name,
                                    lesson_number: ls.lesson_number,
                                    source_range: unit.source_range,
                                  })
                                }
                              >
                                {ls.seen_count > 0 && ls.seen_count < ls.total_placements
                                  ? tr("Học tiếp")
                                  : ls.seen_count === ls.total_placements && ls.total_placements > 0
                                    ? tr("Xem lại")
                                    : tr("Học ngay")}
                                <ArrowRight size={15} />
                              </Button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
