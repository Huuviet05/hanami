"use client";

import { localizedError } from "@/i18n/service-errors";
import { useI18n } from "@/i18n/client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, BookOpen, Filter, Grid2X2, NotebookPen, Play, Sparkles } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  formatDateTime,
  formatPercent,
  modeLabels,
  type BankCountResult,
  type JlptLevel,
  jlptGroupLabels,
  type JlptGroup,
  type PracticeOverview,
} from "./model";

const levels: JlptLevel[] = ["N5", "N4", "N3", "N2", "N1"];
const counts = [5, 10, 20] as const;

export function PracticeSetup({
  overview,
  defaultLevel,
  defaultTopic,
  defaultGroup,
  timezone,
  mode = "quick",
}: {
  overview: PracticeOverview;
  defaultLevel: JlptLevel;
  defaultTopic?: string;
  defaultGroup?: JlptGroup;
  timezone: string;
  mode?: "quick" | "particle";
}) {
  const tr = useI18n();
  const router = useRouter();
  const [level, setLevel] = useState<string>(defaultLevel);
  const [topic, setTopic] = useState(overview.topics.some(t => t.level === defaultLevel && t.topic === defaultTopic) ? defaultTopic! : "");
  const [group, setGroup] = useState<string>(defaultGroup ?? "");
  const [retryCount, retry] = useState(0);
  const [failedKey, setFailedKey] = useState("");
  const [count, setCount] = useState<5 | 10 | 20>(mode === "particle" ? 5 : 10);
  const [available, setAvailable] = useState<number>(() =>
    mode === "particle"
      ? overview.particle_count
      : overview.levels.find((l) => l.level === defaultLevel)?.count ?? 0,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [insufficient, setInsufficient] = useState<{ available: number; requested: number } | null>(null);
  const queryKey = `${mode}|${level}|${topic}|${group}|${retryCount}`;
  const [loadedKey, setLoadedKey] = useState(group || topic || mode === "particle" ? "" : queryKey);
  const loadingCount = loadedKey !== queryKey;

  const topics = [...new Set(overview.topics.filter((t) => !level || t.level === level).map((t) => t.topic))];

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ mode });
    if (group) params.set("jlpt_group", group);
    if (level) params.set("level", level);
    if (topic) params.set("topic", topic);
    fetch("/api/v1/attempts/bank?" + params.toString(), { signal: controller.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = (await r.json()) as BankCountResult;
        if (controller.signal.aborted) return;
        setFailedKey("");
        setAvailable(data.available);
        setLoadedKey(queryKey);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailedKey(queryKey);
      });
    return () => controller.abort();
  }, [mode, level, topic, group, queryKey]);

  async function start(allowFewer = false) {
    if (busy || loadingCount || failedKey === queryKey) return;
    setBusy(true);
    setError("");
    setInsufficient(null);
    try {
      const res = await fetch("/api/v1/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          ...(group ? { jlpt_group: group } : {}),
          ...(level ? { level } : {}),
          ...(topic ? { topic } : {}),
          count,
          allow_fewer: allowFewer,
          request_id: crypto.randomUUID(),
        }),
      });
      const body = (await res.json().catch(() => null)) as
        | { attempt_id?: string; code?: string; available?: number; requested?: number; message_vi?: string }
        | null;
      if (res.status === 409 && body?.code === "INSUFFICIENT_QUESTIONS") {
        setInsufficient({ available: body.available ?? available, requested: body.requested ?? count });
        return;
      }
      if (!res.ok || !body?.attempt_id) {
        setError(body?.message_vi ?? "Chưa tạo được bài luyện. Hãy thử lại.");
        return;
      }
      router.push("/luyen-tap/" + body.attempt_id);
    } catch {
      setError("Mất kết nối khi tạo bài luyện. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-8">
      <div className="mode-tabs" role="navigation" aria-label={tr("Chọn dạng luyện tập")}>
        <Link href="/luyen-tap" aria-current={mode === "quick" ? "page" : undefined}>
          {tr("Luyện nhanh")}
        </Link>
        <Link href="/quiz" prefetch={false}>{tr("Thư viện quiz")}</Link>
        <Link href="/phong" prefetch={false}>{tr("Phòng quiz")}</Link>
        <Link href="/luyen-tap/bo-the" prefetch={false}>{tr("Quiz từ bộ thẻ")}</Link>
        <Link href="/luyen-tap/tro-tu" aria-current={mode === "particle" ? "page" : undefined}>
          {tr("Bài tập trợ từ")}
        </Link>
        <Link href="/lo-trinh/n3">{tr("Nghe và shadowing N3")}</Link>
        <Link href="/jlpt">{tr("JLPT N5 rút gọn")}</Link>
        <Link href="/bang-chu?tab=luyen">{tr("Luyện bảng chữ")}</Link>
      </div>

      <section className="surface grid gap-5 p-5 sm:p-7">
        <div>
          <h2>{mode === "particle" ? tr("Thiết lập bài tập trợ từ") : tr("Tạo bài luyện nhanh")}</h2>
          <p className="mt-1 text-sm text-muted">
            {mode === "particle"
              ? tr("Điền trợ từ theo ngữ cảnh câu. Sau khi nộp, xem vai trò của trợ từ đúng và lý do loại phương án sai.")
              : tr("Chọn cấp độ, chủ đề và số câu để bắt đầu luyện tập.")}
          </p>
        </div>

        <div className={mode === "quick" ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-4" : "grid gap-4 sm:grid-cols-3"}>
          <label className="setup-field grid content-start gap-2">
            {tr("Cấp độ")}
            <select
              value={level}
              onChange={(e) => {
                setLevel(e.target.value);
                setTopic("");
                setInsufficient(null);
              }}
            >
              <option value="">{tr("Tất cả cấp độ")}</option>
              {levels.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </label>
          <label className="setup-field grid content-start gap-2">
            {tr("Chủ đề")}
            <select
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                setInsufficient(null);
              }}
            >
              <option value="">{tr("Tất cả chủ đề")}</option>
              {topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          {mode === "quick" && <label className="setup-field grid content-start gap-2">
            {tr("Kỹ năng")}
            <select value={group} onChange={e => { setGroup(e.target.value); setInsufficient(null); }}>
              <option value="">{tr("Tất cả kỹ năng")}</option>
              {Object.entries(jlptGroupLabels).map(([key, name]) => <option key={key} value={key}>{tr(name)}</option>)}
            </select>
          </label>}
          <div className="grid content-start gap-2">
            <p className="text-sm font-semibold">{tr("Số câu")}</p>
            <div className="grid grid-cols-3 gap-2">
              {counts.map((n) => (
                <Button
                  key={n}
                  type="button"
                  variant={count === n ? "soft" : "outline"}
                  aria-pressed={count === n}
                  onClick={() => {
                    setCount(n);
                    setInsufficient(null);
                  }}
                >
                  {n}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p role="status" className="text-sm text-muted">
            {failedKey === queryKey ? <Button variant="outline" onClick={() => retry(n => n + 1)}>{tr("Chưa đếm được câu hỏi · Thử lại")}</Button> : loadingCount
              ? tr("Đang đếm câu hỏi…")
              : tr("Hiện có {0} câu hỏi đã duyệt phù hợp với bộ lọc.", available)}
          </p>
          <div className="flex flex-wrap gap-2">
            {(level !== "" || topic !== "" || group !== "") && (
              <Button
                type="button"
                variant="ghost"
                size="small"
                onClick={() => {
                  setGroup("");
                  setInsufficient(null);
                  setLevel("");
                  setTopic("");
                }}
              >
                <Filter />
                {tr("Xóa bộ lọc")}
              </Button>
            )}
            <Button
              type="button"
              disabled={busy || loadingCount || available === 0}
              onClick={() => void start(false)}
            >
              <Play />
              {busy ? tr("Đang tạo…") : tr("Bắt đầu ({0} câu)", Math.min(count, available))}
            </Button>
          </div>
        </div>

        {insufficient && (
          <div role="alert" className="grid gap-3 rounded-xl bg-tint p-4 text-sm">
            <p className="flex items-start gap-2 font-medium text-accent">
              <AlertCircle size={18} className="mt-0.5" />
              <span>
                {tr("Chỉ có {0} câu hợp lệ (bạn chọn {1} câu). Hệ thống không lặp câu để bù đủ số lượng.", insufficient.available, insufficient.requested)}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={busy} onClick={() => void start(true)}>
                {tr("Làm {0} câu hiện có", insufficient.available)}
              </Button>
              <Button type="button" variant="outline" onClick={() => setInsufficient(null)}>
                {tr("Đổi bộ lọc")}
              </Button>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm font-medium text-accent">
            {localizedError(tr, error)}
          </p>
        )}

        {!loadingCount && available === 0 && (
          <div className="rounded-xl bg-soft p-5">
            <p className="flex items-center gap-2 font-semibold">
              <BookOpen size={18} className="text-accent" />
              {tr("Chưa đủ học liệu đã duyệt cho bộ lọc này")}
            </p>
            <p className="mt-1 text-sm text-muted">
              {overview.total_questions === 0
                ? tr("Kho chính thức chưa có câu hỏi được xuất bản. Bạn vẫn có thể luyện bảng chữ Hiragana và Katakana ngay bây giờ.")
                : tr("Hãy đổi cấp độ, xóa lọc chủ đề hoặc luyện bảng chữ trong lúc chờ thêm bài mới.")}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/bang-chu?tab=luyen" className={buttonVariants({ variant: "soft" })}>
                <Grid2X2 />
                {tr("Luyện bảng chữ ngay")}
              </Link>
              {overview.total_questions > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setGroup("");
                    setInsufficient(null);
                    setLevel("");
                    setTopic("");
                  }}
                >
                  {tr("Xem tất cả cấp độ")}
                </Button>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="practice-grid">
        <Link href="/so-loi" className="surface grid gap-2 p-5 hover:border-accent">
          <NotebookPen className="text-accent" />
          <strong>{tr("Sổ lỗi cá nhân")}</strong>
          <p className="text-sm text-muted">
            {overview.mistakes.needs_review} {tr("cần ôn ·")} {overview.mistakes.consolidating} {tr("đang củng cố ·")}{" "}
            {overview.mistakes.resolved} {tr("đã khắc phục")}
          </p>
        </Link>
        <Link href="/jlpt" className="surface grid gap-2 p-5 hover:border-accent">
          <Sparkles className="text-ink-blue" />
          <strong>{tr("JLPT N5 rút gọn")}</strong>
          <p className="text-sm text-muted">
            {overview.jlpt_n5.total} {tr("câu N5 sẵn sàng · Từ vựng, ngữ pháp và đọc hiểu.")}
          </p>
        </Link>
        <Link href="/bang-chu?tab=luyen" className="surface grid gap-2 p-5 hover:border-accent">
          <Grid2X2 className="text-accent" />
          <strong>{tr("Luyện nhận mặt chữ")}</strong>
          <p className="text-sm text-muted">{tr("Chọn hàng Hiragana hoặc Katakana, luyện chữ ↔ âm.")}</p>
        </Link>
      </section>

      {overview.open_attempts.length > 0 && (
        <section>
          <h2 className="mb-3">{tr("Lượt đang làm dở")}</h2>
          <div className="divide-y border-t">
            {overview.open_attempts.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div>
                  <strong>{tr(modeLabels[a.mode])}</strong>
                  <p className="text-sm text-muted">
                    {tr("Đã chọn")} {a.answered}/{a.total} {tr("câu ·")} {formatDateTime(a.started_at, timezone, tr.locale)}
                  </p>
                </div>
                <Link href={"/luyen-tap/" + a.id} className={buttonVariants({ size: "small" })}>
                  {tr("Tiếp tục")} <ArrowRight />
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {overview.recent_attempts.length > 0 && (
        <section>
          <h2 className="mb-3">{tr("Lượt luyện gần đây")}</h2>
          <div className="divide-y border-t">
            {overview.recent_attempts.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
                <div>
                  <strong>{tr(modeLabels[a.mode])}</strong>
                  <p className="text-muted">{formatDateTime(a.submitted_at, timezone, tr.locale)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <strong>
                    {a.correct ?? 0}/{a.total ?? 0} ({formatPercent(a.percent, a.total ?? 0)})
                  </strong>
                  <Link href={"/luyen-tap/" + a.id} className={buttonVariants({ variant: "outline", size: "small" })}>
                    {tr("Xem lại")}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
