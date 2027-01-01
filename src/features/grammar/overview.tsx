"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LayoutGroup, motion } from "motion/react";
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Layers,
  PenLine,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { usePointerMotion } from "@/components/ui/motion-provider";
import { spring } from "@/lib/motion";
import {
  GRAMMAR_LEVELS,
  LEVEL_DESCRIPTIONS,
  courseProgressStats,
  grammarDetailHref,
  grammarFocusHref,
  grammarPracticeHref,
  grammarUnitHref,
  levelProgress,
  parseGrammarLevel,
  unitProgress,
  type GrammarEntry,
  type GrammarLevel,
  type GrammarLevelSummary,
  type GrammarStatus,
  type GrammarUnitSummary,
} from "./model";
import { useGrammarProgress } from "./use-grammar-progress";
import { GuestGrammarImport } from "./guest-grammar-import";
import {
  FavoriteButton,
  ExampleSentence,
  GrammarFormula,
  HighlightText,
  LevelBadge,
  MasteredButton,
  NotationDialog,
  StatusPill,
} from "./ui-parts";

export type LessonPatternSummary = {
  id: string;
  pattern: string;
  explanation_vi: string;
};

type MainTab = "jlpt" | "lessons" | "saved";
type StatusFilter = "all" | "unseen" | "learning" | "mastered" | "favorite";

type SearchPayload = {
  items: GrammarEntry[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
};

const SCROLL_KEY = "hanami:grammar:overview:scroll";

function parseTab(raw: string | null): MainTab {
  if (raw === "bai-hoc" || raw === "lessons") return "lessons";
  if (raw === "da-luu" || raw === "saved") return "saved";
  return "jlpt";
}

function parseStatusFilter(raw: string | null): StatusFilter {
  if (raw === "unseen" || raw === "chua-hoc") return "unseen";
  if (raw === "learning" || raw === "dang-hoc") return "learning";
  if (raw === "mastered" || raw === "da-thuoc") return "mastered";
  if (raw === "favorite" || raw === "da-luu") return "favorite";
  return "all";
}

async function fetchMatches(params: URLSearchParams, ids: string | null, signal: AbortSignal): Promise<SearchPayload> {
  const response = await fetch(`/api/v1/grammar/search?${params}`, {
    signal,
    cache: "no-store",
    ...(ids !== null && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ids ? ids.split(",") : []),
    }),
  });
  if (!response.ok) throw new Error("search");
  return response.json();
}

export function GrammarOverview({
  levels,
  previews,
  defaultLevel,
  lessonPatterns,
  lessonsAvailable,
  owner,
  signedIn,
}: {
  levels: GrammarLevelSummary[];
  previews: GrammarEntry[];
  defaultLevel: GrammarLevel;
  lessonPatterns: LessonPatternSummary[];
  lessonsAvailable: boolean;
  owner?: string;
  signedIn: boolean;
}) {
  const tr = useI18n();
  const searchParams = useSearchParams();
  const pointer = usePointerMotion();
  const prog = useGrammarProgress(owner);

  const initialTab = parseTab(searchParams.get("tab"));
  const initialLevel = parseGrammarLevel(searchParams.get("cap")) ?? defaultLevel;
  const initialUnitRaw = searchParams.get("unit");
  const initialUnit = initialUnitRaw && /^\d{1,2}$/.test(initialUnitRaw) ? Number(initialUnitRaw) : null;
  const initialStatus = parseStatusFilter(searchParams.get("trangthai"));
  const initialQ = (searchParams.get("q") ?? "").slice(0, 120);
  const initialPageRaw = searchParams.get("trang");
  const initialPage = initialPageRaw && /^\d{1,3}$/.test(initialPageRaw) ? Math.max(1, Number(initialPageRaw)) : 1;

  const [tab, setTab] = useState<MainTab>(initialTab);
  const [selectedLevel, setSelectedLevel] = useState<GrammarLevel>(initialTab === "jlpt" ? initialLevel : defaultLevel);
  const [filterLevel, setFilterLevel] = useState<GrammarLevel | "">(
    initialTab === "jlpt" && searchParams.get("cap") ? initialLevel : "",
  );
  const [filterUnit, setFilterUnit] = useState<number | null>(initialUnit);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatus);
  const [queryInput, setQueryInput] = useState(initialQ);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQ);
  const [page, setPage] = useState(initialTab === "jlpt" ? initialPage : 1);
  const [savedLevel, setSavedLevel] = useState<GrammarLevel | "">(initialTab === "saved" ? parseGrammarLevel(searchParams.get("cap")) ?? "" : "");
  const [savedPage, setSavedPage] = useState(initialTab === "saved" ? initialPage : 1);
  const [filtersOpen, setFiltersOpen] = useState(Boolean(initialUnit || initialStatus !== "all"));
  const [savedRetry, setSavedRetry] = useState(0);
  const [showNotation, setShowNotation] = useState(false);
  const composingRef = useRef(false);

  const [searchRetry, setSearchRetry] = useState(0);
  const [searchState, setSearchState] = useState<{
    key: string;
    data: SearchPayload | null;
    error: boolean;
  } | null>(null);

  const [savedState, setSavedState] = useState<{
    key: string;
    data: SearchPayload | null;
  } | null>(null);

  const [lastEntryState, setLastEntryState] = useState<{
    id: string;
    entry: GrammarEntry | null;
  } | null>(null);

  const rememberScroll = useCallback(() => {
    try {
      sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ url: location.search, y: window.scrollY }));
    } catch {
      /* optional */
    }
  }, []);

  // Debounce search query (respecting IME composition)
  useEffect(() => {
    if (composingRef.current || queryInput === debouncedQuery) return;
    const t = window.setTimeout(() => {
      setDebouncedQuery(queryInput);
      setPage(1);
    }, 180);
    return () => window.clearTimeout(t);
  }, [queryInput, debouncedQuery]);

  // Keep URL synchronized cleanly without adding noisy browser history entries
  const isSearchMode =
    tab === "jlpt" &&
    (debouncedQuery.trim().length > 0 || statusFilter !== "all" || filterUnit !== null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (tab === "lessons") params.set("tab", "bai-hoc");
    else if (tab === "saved") {
      params.set("tab", "da-luu");
      if (savedLevel) params.set("cap", savedLevel);
      if (savedPage > 1) params.set("trang", String(savedPage));
    }
    if (tab === "jlpt") {
      if (isSearchMode) {
        if (filterLevel) params.set("cap", filterLevel);
        if (filterUnit) params.set("unit", String(filterUnit));
        if (statusFilter !== "all") params.set("trangthai", statusFilter);
        if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
        if (page > 1) params.set("trang", String(page));
      } else if (selectedLevel !== defaultLevel || filterLevel) {
        params.set("cap", selectedLevel);
      }
    }
    const next = params.toString();
    const current = window.location.search.replace(/^\?/, "");
    if (next !== current) {
      window.history.replaceState(null, "", next ? `/ngu-phap?${next}` : "/ngu-phap");
    }
  }, [tab, selectedLevel, defaultLevel, isSearchMode, filterLevel, filterUnit, statusFilter, debouncedQuery, page, savedLevel, savedPage]);

  // Lookup last studied pattern entry for the Continue Learning banner
  useEffect(() => {
    const lastId = prog.last;
    if (!lastId) return;
    const ctrl = new AbortController();
    fetch(`/api/v1/grammar/search?ids=${encodeURIComponent(lastId)}&limit=1`, {
      signal: ctrl.signal,
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: SearchPayload | null) => {
        if (!ctrl.signal.aborted) setLastEntryState({ id: lastId, entry: data?.items[0] ?? null });
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [prog.last]);

  const lastEntry = prog.last && lastEntryState?.id === prog.last ? lastEntryState.entry : null;

  const allIds = useMemo(() => levels.flatMap((lv) => lv.units.flatMap((u) => u.ids)), [levels]);

  // Compute matching IDs for status filter when active
  const statusFilteredIds = useMemo(() => {
    if (statusFilter === "all") return null;
    if (statusFilter === "favorite") {
      return Object.entries(prog.progress)
        .filter(([, v]) => v.favorite)
        .map(([id]) => id);
    }
    if (statusFilter === "mastered") {
      return Object.entries(prog.progress)
        .filter(([, v]) => v.status === "mastered")
        .map(([id]) => id);
    }
    if (statusFilter === "learning") {
      return Object.entries(prog.progress)
        .filter(([, v]) => v.status === "learning")
        .map(([id]) => id);
    }
    // "unseen"
    return allIds.filter((id) => {
      const s = prog.progress[id]?.status;
      return !s || s === "unseen";
    });
  }, [statusFilter, prog.progress, allIds]);

  const statusIdsKey = statusFilteredIds ? statusFilteredIds.join(",") : null;
  const searchKey = `${debouncedQuery.trim()}|${filterLevel}|${filterUnit ?? ""}|${statusFilter}|${statusIdsKey ?? ""}|${page}|${searchRetry}`;

  // Fetch paginated search results from server API (never renders 632 DOM nodes!)
  useEffect(() => {
    if (!isSearchMode) return;
    if (statusFilter !== "all" && !prog.ready) return;
    const ctrl = new AbortController();

    const sp = new URLSearchParams();
    if (debouncedQuery.trim()) sp.set("q", debouncedQuery.trim());
    if (filterLevel) sp.set("level", filterLevel);
    if (filterUnit) sp.set("unit", String(filterUnit));
    sp.set("page", String(page));
    sp.set("limit", "20");

    fetchMatches(sp, statusIdsKey, ctrl.signal)
      .then((data) => {
        if (!ctrl.signal.aborted) {
          setSearchState({ key: searchKey, data, error: false });
          if (data.page !== page) setPage(data.page);
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          setSearchState({ key: searchKey, data: null, error: true });
        }
      });
    return () => ctrl.abort();
  }, [isSearchMode, searchKey, debouncedQuery, filterLevel, filterUnit, page, statusFilter, statusIdsKey, prog.ready]);

  const searchBusy = isSearchMode && ((statusFilter !== "all" && !prog.ready) || searchState?.key !== searchKey);
  const searchError = searchState?.key === searchKey && searchState.error;
  const searchResult = searchState?.key === searchKey ? searchState.data : null;

  // Fetch favorited items when Tab 3 ("Đã lưu") is open
  const favoriteIds = useMemo(
    () =>
      Object.entries(prog.progress)
        .filter(([, v]) => v.favorite)
        .map(([id]) => id),
    [prog.progress],
  );
  const favKey = favoriteIds.join(",");
  const savedKey = `${favKey}|${savedLevel}|${savedPage}|${savedRetry}`;

  useEffect(() => {
    if (tab !== "saved" || !prog.ready || !favoriteIds.length) return;
    const ctrl = new AbortController();
    const sp = new URLSearchParams({ page: String(savedPage), limit: "20" });
    if (savedLevel) sp.set("level", savedLevel);
    fetchMatches(sp, favKey, ctrl.signal)
      .then((data: SearchPayload) => {
        if (!ctrl.signal.aborted) {
          setSavedState({ key: savedKey, data });
          if (data.page !== savedPage) setSavedPage(data.page);
        }
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          setSavedState({ key: savedKey, data: null });
        }
      });
    return () => ctrl.abort();
  }, [tab, prog.ready, savedKey, favKey, favoriteIds.length, savedLevel, savedPage]);

  const savedBusy = tab === "saved" && (!prog.ready || (favoriteIds.length > 0 && savedState?.key !== savedKey));
  const savedResult: SearchPayload | null = !favoriteIds.length
    ? { items: [], total: 0, page: 1, limit: 20, total_pages: 1 }
    : savedState?.key === savedKey
      ? savedState.data
      : null;

  const totalStats = useMemo(() => courseProgressStats(levels, prog.progress), [levels, prog.progress]);
  const activeLevelSummary = useMemo(
    () => levels.find((lv) => lv.level === selectedLevel) ?? levels[0]!,
    [levels, selectedLevel],
  );
  const activeLevelStats = useMemo(
    () => levelProgress(activeLevelSummary.units, prog.progress),
    [activeLevelSummary.units, prog.progress],
  );

  const availableUnitsForFilter: GrammarUnitSummary[] = useMemo(() => {
    if (!filterLevel) return levels.flatMap((lv) => lv.units);
    return levels.find((lv) => lv.level === filterLevel)?.units ?? [];
  }, [levels, filterLevel]);

  const resume = lastEntry && (lastEntry.level === selectedLevel || !filterLevel) ? lastEntry : null;
  const preview = resume ?? previews.find((item) => item.level === selectedLevel);
  const restoreReady = prog.ready && !searchBusy && !savedBusy &&
    (tab !== "jlpt" || isSearchMode || !prog.last || lastEntryState?.id === prog.last);

  useEffect(() => {
    if (!restoreReady) return;
    const frame = requestAnimationFrame(() => {
      try {
        const saved = sessionStorage.getItem(SCROLL_KEY);
        if (!saved) return;
        sessionStorage.removeItem(SCROLL_KEY);
        const { url, y } = JSON.parse(saved);
        if (url === location.search && Number.isFinite(y) && y > 0) window.scrollTo(0, y);
      } catch {
        /* Optional browser storage. */
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [restoreReady]);

  function goToPage(next: number) {
    if (tab === "saved") setSavedPage(next);
    else setPage(next);
    document.getElementById("grm-results")?.focus();
    document.getElementById("grm-results")?.scrollIntoView({ block: "start" });
  }

  function clearFilters() {
    setQueryInput("");
    setDebouncedQuery("");
    setFilterLevel("");
    setSelectedLevel(defaultLevel);
    setFilterUnit(null);
    setStatusFilter("all");
    setPage(1);
  }

  return (
    <div className="grm-root grm-overview grid gap-4">
      {owner && <GuestGrammarImport key={owner} owner={owner} onGrammar />}

      {/* Header + quick utilities */}
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-[clamp(1.65rem,3.4vw,2.2rem)] font-bold">{tr("Ngữ pháp")}</h1>
          <p className="mt-1 text-sm text-muted tabular">
            {totalStats.total} {tr("mẫu JLPT N5–N1")} · {totalStats.totalUnits} Unit
            {prog.ready && totalStats.mastered > 0 && (
              <>
                {" · "}
                <strong className="text-success">
                  {totalStats.mastered} {tr("đã thuộc")} ({totalStats.percent}%)
                </strong>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="small" onClick={() => setShowNotation(true)}>
            <HelpCircle size={16} aria-hidden="true" />
            {tr("Ký hiệu")}
          </Button>
          {signedIn && (
            <Link href="/luyen-tap/tro-tu" className={buttonVariants({ variant: "soft", size: "small" })}>
              <PenLine size={16} aria-hidden="true" />
              {tr("Bài tập trợ từ")}
            </Link>
          )}
        </div>
      </header>

      {/* Progress sync error banner */}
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

      {/* 3 Main Tabs with Motion shared layoutId */}
      <LayoutGroup id="grammar-tabs-group">
        <div role="tablist" aria-label={tr("Chế độ ngữ pháp")} className="grm-tabs">
          {(
            [
              ["jlpt", "Ngữ pháp JLPT", totalStats.total],
              ["lessons", "Ngữ pháp theo bài học", lessonPatterns.length],
              ["saved", "Đã lưu", favoriteIds.length],
            ] as const
          ).map(([id, label, count]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={tr(label)}
                tabIndex={active ? 0 : -1}
                onKeyDown={(event) => {
                  const tabs = Array.from(event.currentTarget.parentElement!.querySelectorAll("button"));
                  const i = tabs.indexOf(event.currentTarget);
                  const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[event.key];
                  if (next === undefined) return;
                  event.preventDefault();
                  const target = tabs[(next + tabs.length) % tabs.length]!;
                  target.focus();
                  target.click();
                }}
                className="grm-tab"
                onClick={() => setTab(id)}
              >
                {active && (
                  <motion.span
                    layoutId="grammar-main-tab"
                    className="grm-tab-pill"
                    transition={pointer ? spring.snap : { duration: 0 }}
                    aria-hidden="true"
                  />
                )}
                <span className="grm-tab-full">{tr(label)}</span>
                <span className="grm-tab-short">{id === "jlpt" ? "JLPT" : id === "lessons" ? tr("Bài học") : tr("Đã lưu")}</span>
                <span className="grm-tab-count tabular">{count}</span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      {/* TAB 1: NGỮ PHÁP JLPT */}
      {tab === "jlpt" && (
        <div className="grid min-w-0 gap-4">
          {/* Smart search & filter bar */}
          <section className="grm-search-grid" data-open={filtersOpen || undefined} aria-label={tr("Tìm kiếm và lọc ngữ pháp")}>
              <div className="grm-search-wrap">
                <label htmlFor="grm-search-input" className="sr-only">
                  {tr("Tìm mẫu ngữ pháp")}
                </label>
                <Search size={18} className="grm-search-icon" aria-hidden="true" />
                <input
                  id="grm-search-input"
                  type="search"
                  className="grm-search-input"
                  value={queryInput}
                  placeholder={tr("Tìm mẫu ngữ pháp")}
                  maxLength={120}
                  onCompositionStart={() => {
                    composingRef.current = true;
                  }}
                  onCompositionEnd={(e) => {
                    composingRef.current = false;
                    setQueryInput(e.currentTarget.value);
                    setDebouncedQuery(e.currentTarget.value);
                    setPage(1);
                  }}
                  onChange={(e) => setQueryInput(e.target.value)}
                />
                {queryInput && (
                  <button
                    type="button"
                    aria-label={tr("Xóa từ khóa")}
                    className="grm-search-clear"
                    onClick={() => {
                      setQueryInput("");
                      setDebouncedQuery("");
                      setPage(1);
                    }}
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                )}
              </div>

              <Button
                className="grm-filter-trigger"
                variant={filtersOpen || statusFilter !== "all" || filterUnit ? "soft" : "outline"}
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
                aria-controls="grm-filters"
              >
                <SlidersHorizontal size={17} aria-hidden="true" />{tr("Bộ lọc")}
              </Button>
            <div id="grm-filters" className="grm-filters">
              <div className="min-w-0">
                <select
                  className="grm-select"
                  aria-label={tr("Lọc theo cấp độ")}
                  value={filterLevel}
                  onChange={(e) => {
                    const next = parseGrammarLevel(e.target.value) ?? "";
                    setFilterLevel(next);
                    setFilterUnit(null);
                    setSelectedLevel(next || defaultLevel);
                    setPage(1);
                  }}
                >
                  <option value="">{tr("Tất cả cấp độ")}</option>
                  {GRAMMAR_LEVELS.map((lv) => (
                    <option key={lv} value={lv}>
                      JLPT {lv}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <select
                  className="grm-select"
                  aria-label={tr("Lọc theo Unit")}
                  value={filterUnit ? `${filterLevel || ""}:${filterUnit}` : ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (!val) {
                      setFilterUnit(null);
                    } else {
                      const [lv, u] = val.split(":");
                      if (lv) {
                        setFilterLevel(lv as GrammarLevel);
                        setSelectedLevel(lv as GrammarLevel);
                      }
                      setFilterUnit(Number(u));
                    }
                    setPage(1);
                  }}
                >
                  <option value="">{tr("Tất cả Unit")}</option>
                  {availableUnitsForFilter.map((u) => (
                    <option key={u.key} value={`${u.level}:${u.unit}`}>
                      {filterLevel ? "" : `${u.level} · `}Unit {String(u.unit).padStart(2, "0")} · {u.unit_title_vi}
                    </option>
                  ))}
                </select>
              </div>
            <div className="grm-filter-states flex flex-wrap items-center gap-2" role="group" aria-label={tr("Lọc theo trạng thái học")}>
              {(
                [
                  ["all", "Tất cả"],
                  ["unseen", "Chưa học"],
                  ["learning", "Đang học"],
                  ["mastered", "Đã thuộc"],
                  ["favorite", "Đã lưu"],
                ] as const
              ).map(([st, label]) => (
                <button
                  key={st}
                  type="button"
                  className="grm-filter-chip"
                  aria-pressed={statusFilter === st}
                  onClick={() => {
                    setStatusFilter(st);
                    setPage(1);
                  }}
                >
                  {tr(label)}
                </button>
              ))}
              {isSearchMode && (
                <Button variant="ghost" size="small" className="ml-auto" onClick={clearFilters}>
                  <RotateCcw size={14} aria-hidden="true" />
                  {tr("Xóa bộ lọc")}
                </Button>
              )}
            </div>
            </div>
          </section>

          {/* SEARCH / FILTER RESULTS VIEW */}
          {isSearchMode ? (
            <section id="grm-results" tabIndex={-1} className="surface overflow-hidden" aria-label={tr("Kết quả tìm kiếm ngữ pháp")}>
              <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
                <div>
                  <h2 className="text-base font-bold" aria-live="polite">
                    {searchBusy
                      ? tr("Đang tìm mẫu ngữ pháp…")
                      : tr("{0} kết quả phù hợp", searchResult?.total ?? 0)}
                  </h2>
                  {debouncedQuery.trim() && (
                    <p className="mt-0.5 text-xs text-muted">
                      {tr("Từ khóa:")} “{debouncedQuery.trim()}”
                    </p>
                  )}
                </div>
                <Button variant="ghost" size="small" onClick={clearFilters}>
                  {tr("Quay lại mục lục Unit")}
                </Button>
              </header>

              {searchError ? (
                <div className="grid justify-items-center gap-3 p-10 text-center">
                  <p role="alert" className="text-sm text-accent">
                    {tr("Chưa tìm được dữ liệu ngữ pháp. Hãy thử lại.")}
                  </p>
                  <Button variant="outline" size="small" onClick={() => setSearchRetry((n) => n + 1)}>
                    {tr("Thử lại")}
                  </Button>
                </div>
              ) : searchBusy && !searchResult ? (
                <div className="grid gap-3 p-5">
                  {[0, 1, 2, 3].map((i) => (
                    <div key={i} className="hanami-skeleton h-20 rounded-xl" />
                  ))}
                </div>
              ) : !searchResult || searchResult.items.length === 0 ? (
                <div className="grid justify-items-center gap-3 px-6 py-12 text-center">
                  <Search size={30} className="text-muted" aria-hidden="true" />
                  <h3 className="text-base font-semibold">{tr("Không tìm thấy mẫu ngữ pháp phù hợp")}</h3>
                  <p className="max-w-md text-sm text-muted">
                    {tr("Thử tìm bằng tiếng Nhật, tiếng Việt không dấu, số thứ tự như #25 hoặc xóa bớt bộ lọc.")}
                  </p>
                  <Button variant="soft" size="small" onClick={clearFilters}>
                    {tr("Xóa bộ lọc")}
                  </Button>
                </div>
              ) : (
                <>
                  <div className="divide-y">
                    {searchResult.items.map((item) => {
                      const itemProg = prog.progress[item.id];
                      const itemStatus: GrammarStatus = itemProg?.status ?? "unseen";
                      const isFav = Boolean(itemProg?.favorite);
                      const isBusy = !prog.ready || Boolean(prog.busyIds[item.id]);
                      return (
                        <article
                          key={item.id}
                          className="grm-pattern-row"
                          data-mastered={itemStatus === "mastered" || undefined}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="grid min-w-0 flex-[1_1_20rem] gap-1.5">
                              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                                <LevelBadge level={item.level} />
                                <Link
                                  href={grammarUnitHref(item.level, item.unit)}
                                  onClick={rememberScroll}
                                  className="hover:text-accent hover:underline"
                                >
                                  Unit {String(item.unit).padStart(2, "0")} ·{" "}
                                  <HighlightText text={item.unit_title_vi} query={debouncedQuery} />
                                </Link>
                                <span className="tabular">#{item.stt}</span>
                                <StatusPill state={itemStatus} />
                              </div>
                              <Link
                                href={grammarDetailHref(item.id)}
                                onClick={rememberScroll}
                                className="group inline-block w-fit"
                              >
                                <GrammarFormula
                                  entry={item}
                                  query={debouncedQuery}
                                  className="text-lg font-bold group-hover:text-accent sm:text-xl"
                                />
                              </Link>
                              <p className="text-sm font-medium leading-6 text-foreground">
                                <HighlightText text={item.meaning_vi} query={debouncedQuery} />
                              </p>
                              <div className="grm-example-box mt-1">
                                <ExampleSentence parts={item.sentence} query={debouncedQuery} className="text-sm leading-7 sm:text-base" />
                                <p className="text-xs leading-5 text-muted sm:text-sm">
                                  <HighlightText text={item.example_vi} query={debouncedQuery} />
                                </p>
                              </div>
                            </div>
                            <div className="flex shrink-0 flex-wrap items-center gap-2">
                              <FavoriteButton
                                active={isFav}
                                busy={isBusy}
                                compact
                                onClick={() => void prog.toggleFavorite(item.id)}
                              />
                              <MasteredButton
                                mastered={itemStatus === "mastered"}
                                busy={isBusy}
                                compact
                                onClick={() => void prog.toggleMastered(item.id, { setLast: true })}
                              />
                              <Link
                                href={grammarDetailHref(item.id)}
                                onClick={rememberScroll}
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

                  {searchResult.total_pages > 1 && (
                    <nav
                      aria-label={tr("Phân trang kết quả")}
                      className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3.5 text-sm"
                    >
                      <span className="text-muted tabular">
                        {tr("Trang")} {searchResult.page} / {searchResult.total_pages}
                      </span>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="small"
                          disabled={searchResult.page <= 1}
                          onClick={() => goToPage(searchResult.page - 1)}
                        >
                          <ChevronLeft size={16} aria-hidden="true" />
                          {tr("Trước")}
                        </Button>
                        <Button
                          variant="outline"
                          size="small"
                          disabled={searchResult.page >= searchResult.total_pages}
                          onClick={() => goToPage(searchResult.page + 1)}
                        >
                          {tr("Sau")}
                          <ChevronRight size={16} aria-hidden="true" />
                        </Button>
                      </div>
                    </nav>
                  )}
                </>
              )}
            </section>
          ) : (
            <>
              {/* 5-Level Selector Strip (N5 - N1) */}
              <LayoutGroup id="grammar-level-group">
                <section className="grid gap-3" aria-label={tr("Chọn cấp độ JLPT")}>
                  <div className="grm-level-grid">
                    {levels.map((lv) => {
                      const st = levelProgress(lv.units, prog.progress);
                      const active = selectedLevel === lv.level;
                      return (
                        <button
                          key={lv.level}
                          type="button"
                          className="grm-level-card"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedLevel(lv.level);
                            setFilterLevel(lv.level);
                          }}
                        >
                          {active && (
                            <motion.span
                              layoutId="grammar-level-pill"
                              className="grm-level-active-ring"
                              transition={pointer ? spring.snap : { duration: 0 }}
                              aria-hidden="true"
                            />
                          )}
                          <div className="grm-level-title">
                            <LevelBadge level={lv.level} />
                            <span className="text-xs font-semibold text-muted tabular">
                              {st.mastered}/{lv.count}
                            </span>
                          </div>
                          <div className="grm-level-meta text-xs text-muted tabular">
                            {lv.unit_count} Unit · {st.percent}%
                          </div>
                          <div className="grm-progress-track" aria-hidden="true">
                            <div
                              className="grm-progress-fill"
                              data-level={lv.level}
                              data-complete={st.percent === 100 || undefined}
                              style={{ transform: `scaleX(${st.percent / 100})` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </LayoutGroup>

              {preview && (
                <section
                  className="grm-preview"
                  aria-label={resume ? tr("Tiếp tục học ngữ pháp") : tr("Bắt đầu học ngữ pháp")}
                >
                  <div className="grm-preview-body">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <LevelBadge level={preview.level} />
                      <Link href={grammarUnitHref(preview.level, preview.unit)} onClick={rememberScroll}>
                        Unit {String(preview.unit).padStart(2, "0")} · {preview.unit_title_vi}
                      </Link>
                    </div>
                    <GrammarFormula entry={preview} className="text-2xl font-bold sm:text-[1.9rem]" />
                    <p className="text-sm text-muted">{preview.meaning_vi}</p>
                  </div>
                  <div className="grm-preview-example">
                    <ExampleSentence parts={preview.sentence} className="text-lg font-medium leading-relaxed" />
                    <p className="text-sm text-muted">{preview.example_vi}</p>
                  </div>
                  <div className="grid gap-2">
                    <Link href={grammarFocusHref(preview.level, preview.unit, { id: preview.id })}
                      onClick={rememberScroll} className={buttonVariants()}>
                      <Play size={16} fill="currentColor" aria-hidden="true" />
                      {resume ? tr("Tiếp tục học") : tr("Bắt đầu học")}
                    </Link>
                    <Link href={grammarPracticeHref(preview.level, preview.unit, preview.id)}
                      onClick={rememberScroll} className={buttonVariants({ variant: "outline" })}>
                      <PenLine size={16} aria-hidden="true" />{tr("Luyện đặt câu")}
                    </Link>
                  </div>
                </section>
              )}

              <section className="grid gap-3" aria-label={`JLPT ${selectedLevel}`}>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <div>
                    <h2 className="text-lg font-bold">{tr("Ngữ pháp")} JLPT {selectedLevel}</h2>
                    <p className="text-sm text-muted">{tr(LEVEL_DESCRIPTIONS[selectedLevel])}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 text-sm tabular">
                    <span className="text-muted">{activeLevelStats.completedUnits}/{activeLevelStats.totalUnits} Unit</span>
                    <strong>{activeLevelStats.mastered}/{activeLevelStats.total} {tr("mẫu đã thuộc")}</strong>
                  </div>
                </div>

                <div className="grm-unit-grid">
                  {activeLevelSummary.units.map((u) => {
                    const st = unitProgress(u.ids, prog.progress);
                    const ctaLabel =
                      st.state === "completed"
                        ? tr("Ôn lại")
                        : st.state === "in_progress"
                          ? tr("Học tiếp")
                          : tr("Bắt đầu");
                    const unitUrl = grammarUnitHref(u.level, u.unit);
                    const focusUrl = grammarFocusHref(u.level, u.unit, {
                      mode: st.state === "in_progress" ? "chua-nho" : undefined,
                    });
                    return (
                      <article key={u.key} className="grm-unit-card">
                        <div className="grm-unit-title">
                          <Link href={unitUrl} onClick={rememberScroll}>
                            <span className="text-xs font-semibold text-muted tabular">Unit {String(u.unit).padStart(2, "0")}</span>
                            <h3 className="font-semibold">{u.unit_title_vi}</h3>
                          </Link>
                          <StatusPill state={st.state} />
                        </div>
                        <div className="grid gap-1.5">
                          <span className="text-xs text-muted tabular">
                            {st.mastered}/{st.total} {tr("mẫu đã thuộc")}
                          </span>
                          <div className="grm-progress-track" aria-hidden="true">
                            <div
                              className="grm-progress-fill"
                              data-level={u.level}
                              data-complete={st.state === "completed" || undefined}
                              style={{ transform: `scaleX(${st.percent / 100})` }}
                            />
                          </div>
                        </div>
                        <div className="grm-unit-links">
                          <Link href={unitUrl} onClick={rememberScroll}
                            className={buttonVariants({ variant: "soft", size: "small" })}>
                            {ctaLabel}
                            <ArrowRight size={15} aria-hidden="true" />
                          </Link>
                          <Link href={focusUrl} onClick={rememberScroll}
                            title={tr("Học tập trung")}
                            aria-label={tr("Học tập trung") + " · " + u.unit_title_vi}
                            className={buttonVariants({ variant: "ghost", size: "small" })}>
                            <Layers size={17} aria-hidden="true" />
                            <span>{tr("Học tập trung")}</span>
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>

              {/* Connected published lesson grammar (preserves direct access on /ngu-phap) */}
              {lessonPatterns.length > 0 && (
                <section className="surface grid gap-3 p-5" aria-label={tr("Ngữ pháp theo bài học")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <BookOpen size={18} className="text-accent" aria-hidden="true" />
                      <h2 className="text-base font-bold">{tr("Ngữ pháp theo bài học")}</h2>
                    </div>
                    <Button variant="ghost" size="small" onClick={() => setTab("lessons")}>
                      {tr("Xem tất cả")} ({lessonPatterns.length})
                      <ArrowRight size={15} aria-hidden="true" />
                    </Button>
                  </div>
                  <div className="divide-y">
                    {lessonPatterns.slice(0, 5).map((item) => (
                      <Link
                        key={item.id}
                        href={"/ngu-phap?mau=" + encodeURIComponent(item.id)}
                        className="flex min-h-12 items-center justify-between gap-3 py-3 hover:text-accent"
                      >
                        <div className="min-w-0">
                          <strong lang="ja" className="block">
                            {item.pattern}
                          </strong>
                          <p className="text-sm text-muted">{item.explanation_vi}</p>
                        </div>
                        <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 2: NGỮ PHÁP THEO BÀI HỌC (Legacy preserved 100%) */}
      {tab === "lessons" && (
        <section className="surface overflow-hidden" aria-label={tr("Ngữ pháp theo bài học")}>
          <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
            <div>
              <h2 className="text-base font-bold">{tr("Mẫu câu theo bài học")}</h2>
              <p className="mt-0.5 text-sm text-muted">
                {tr("Các mẫu ngữ pháp gắn trực tiếp với hội thoại và bài kiểm tra của bạn.")}
              </p>
            </div>
            {signedIn && (
              <Link href="/luyen-tap/tro-tu" className={buttonVariants({ variant: "soft", size: "small" })}>
                <PenLine size={15} aria-hidden="true" />
                {tr("Bài tập trợ từ")}
              </Link>
            )}
          </header>
          {!signedIn ? (
            <div className="grid justify-items-center gap-3 px-6 py-12 text-center">
              <BookOpen size={30} className="text-accent" aria-hidden="true" />
              <h3 className="text-base font-semibold">{tr("Đăng nhập để xem ngữ pháp theo bài học")}</h3>
              <p className="max-w-md text-sm text-muted">
                {tr("Ngữ pháp JLPT N5–N1 luôn mở cho mọi người. Đăng nhập để liên kết với bài học hội thoại và đồng bộ tiến độ giữa các thiết bị.")}
              </p>
              <Link href="/dang-nhap" className={buttonVariants({ size: "small" })}>
                {tr("Đăng nhập")}
              </Link>
            </div>
          ) : !lessonsAvailable ? (
            <p role="alert" className="p-6 text-sm text-accent">
              {tr("Chưa tải được ngữ pháp.")}
            </p>
          ) : lessonPatterns.length === 0 ? (
            <p className="p-6 text-sm text-muted">{tr("Chưa có mẫu ngữ pháp đã xuất bản.")}</p>
          ) : (
            <div className="divide-y">
              {lessonPatterns.map((item) => (
                <Link
                  key={item.id}
                  href={"/ngu-phap?mau=" + encodeURIComponent(item.id)}
                  className="flex min-h-14 items-center justify-between gap-3 px-5 py-4 hover:bg-soft/60 hover:text-accent"
                >
                  <div className="min-w-0">
                    <strong lang="ja" className="block text-base">
                      {item.pattern}
                    </strong>
                    <p className="mt-0.5 text-sm text-muted">{item.explanation_vi}</p>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: ĐÃ LƯU */}
      {tab === "saved" && (
        <section id="grm-results" tabIndex={-1} className="surface overflow-hidden" aria-label={tr("Mẫu ngữ pháp đã lưu")}>
          <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
            <div>
              <h2 className="text-base font-bold">
                {tr("Mẫu ngữ pháp đã lưu")} ({savedResult?.total ?? favoriteIds.length})
              </h2>
              <p className="mt-0.5 text-sm text-muted">
                {signedIn
                  ? tr("Đồng bộ theo tài khoản trên mọi thiết bị.")
                  : tr("Lưu tạm trên trình duyệt này. Đăng nhập để đồng bộ dài lâu.")}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={tr("Lọc mẫu đã lưu theo cấp")}>
              <button
                type="button"
                className="grm-filter-chip"
                aria-pressed={savedLevel === ""}
                onClick={() => {
                  setSavedLevel("");
                  setSavedPage(1);
                }}
              >
                {tr("Tất cả")}
              </button>
              {GRAMMAR_LEVELS.map((lv) => (
                <button
                  key={lv}
                  type="button"
                  className="grm-filter-chip"
                  aria-pressed={savedLevel === lv}
                  onClick={() => {
                    setSavedLevel(lv);
                    setSavedPage(1);
                  }}
                >
                  {lv}
                </button>
              ))}
            </div>
          </header>

          {savedBusy ? (
            <div className="grid gap-3 p-5">
              {[0, 1, 2].map((i) => (
                <div key={i} className="hanami-skeleton h-20 rounded-xl" />
              ))}
            </div>
          ) : !savedResult ? (
            <div className="grid justify-items-center gap-3 p-6">
              <p role="alert">{tr("Chưa tìm được dữ liệu ngữ pháp. Hãy thử lại.")}</p>
              <Button variant="outline" onClick={() => setSavedRetry((n) => n + 1)}>{tr("Thử lại")}</Button>
            </div>
          ) : savedResult.items.length === 0 ? (
            <div className="grid justify-items-center gap-3 px-6 py-12 text-center">
              <Bookmark size={30} className="text-muted" aria-hidden="true" />
              <h3 className="text-base font-semibold">{tr("Chưa có mẫu ngữ pháp nào được lưu")}</h3>
              <p className="max-w-md text-sm text-muted">
                {tr("Bấm biểu tượng ngôi sao ở bất kỳ mẫu nào trong Unit hoặc chế độ học tập trung để gom lại ôn nhanh tại đây.")}
              </p>
              <Button variant="soft" size="small" onClick={() => setTab("jlpt")}>
                {tr("Khám phá Ngữ pháp JLPT")}
              </Button>
            </div>
          ) : (
            <>
              <div className="divide-y">
                {savedResult.items.map((item) => {
                  const st = prog.progress[item.id]?.status ?? "unseen";
                  const isBusy = !prog.ready || Boolean(prog.busyIds[item.id]);
                  return (
                    <article key={item.id} className="grm-pattern-row">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="grid min-w-0 flex-[1_1_20rem] gap-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                            <LevelBadge level={item.level} />
                            <Link
                              href={grammarUnitHref(item.level, item.unit)}
                              onClick={rememberScroll}
                              className="hover:text-accent hover:underline"
                            >
                              Unit {String(item.unit).padStart(2, "0")} · {item.unit_title_vi}
                            </Link>
                            <StatusPill state={st} />
                          </div>
                          <Link href={grammarDetailHref(item.id)} onClick={rememberScroll} className="w-fit hover:text-accent">
                            <GrammarFormula entry={item} />
                          </Link>
                          <p className="text-sm font-medium">{item.meaning_vi}</p>
                          <div className="grm-example-box mt-1">
                            <ExampleSentence parts={item.sentence} className="text-sm leading-7 sm:text-base" />
                            <p className="text-xs leading-5 text-muted sm:text-sm">{item.example_vi}</p>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <FavoriteButton
                            active
                            busy={isBusy}
                            compact
                            onClick={() => void prog.toggleFavorite(item.id)}
                          />
                          <MasteredButton
                            mastered={st === "mastered"}
                            busy={isBusy}
                            compact
                            onClick={() => void prog.toggleMastered(item.id, { setLast: true })}
                          />
                          <Link
                            href={grammarFocusHref(item.level, item.unit, { id: item.id })}
                            onClick={rememberScroll}
                            className={buttonVariants({ variant: "soft", size: "small" })}
                          >
                            {tr("Học")}
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
              {savedResult.total_pages > 1 && (
                <nav
                  aria-label={tr("Phân trang mẫu đã lưu")}
                  className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3.5 text-sm"
                >
                  <span className="text-muted tabular">
                    {tr("Trang")} {savedResult.page} / {savedResult.total_pages}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="small"
                      disabled={savedResult.page <= 1}
                      onClick={() => goToPage(savedResult.page - 1)}
                    >
                      <ChevronLeft size={16} aria-hidden="true" />
                      {tr("Trước")}
                    </Button>
                    <Button
                      variant="outline"
                      size="small"
                      disabled={savedResult.page >= savedResult.total_pages}
                      onClick={() => goToPage(savedResult.page + 1)}
                    >
                      {tr("Sau")}
                      <ChevronRight size={16} aria-hidden="true" />
                    </Button>
                  </div>
                </nav>
              )}
            </>
          )}
        </section>
      )}

      <NotationDialog open={showNotation} onClose={() => setShowNotation(false)} />
    </div>
  );
}
