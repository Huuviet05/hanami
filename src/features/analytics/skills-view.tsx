"use client";
import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, BarChart3, Clock3, Layers, NotebookPen, RotateCcw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { formatDurationVi } from "@/features/dashboard/today-model";
import { modeLabels, skillLabel } from "@/features/quiz/model";
import { useActivity } from "@/features/study/workspace";
import { formatAccuracy, type SkillAnalytics } from "./model";

const dayOptions = [
  { value: "7", label: "7 ngày" },
  { value: "30", label: "30 ngày" },
  { value: "90", label: "90 ngày" },
  { value: "", label: "Tất cả" },
];

export function SkillsAnalyticsView({ initial }: { initial: SkillAnalytics }) {
  useActivity();
  const [data, setData] = useState(initial);
  const [days, setDays] = useState(initial.filters.days ? String(initial.filters.days) : "");
  const [skill, setSkill] = useState(initial.filters.skill ?? "");
  const [topic, setTopic] = useState(initial.filters.topic ?? "");
  const [mode, setMode] = useState(initial.filters.mode ?? "");
  const [includeRetry, setIncludeRetry] = useState(initial.filters.include_retry);
  const [includeHinted, setIncludeHinted] = useState(initial.filters.include_hinted);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function apply(next: {
    days: string;
    skill: string;
    topic: string;
    mode: string;
    includeRetry: boolean;
    includeHinted: boolean;
  }) {
    setDays(next.days);
    setSkill(next.skill);
    setTopic(next.topic);
    setMode(next.mode);
    setIncludeRetry(next.includeRetry);
    setIncludeHinted(next.includeHinted);
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams();
      if (next.days) qs.set("days", next.days);
      if (next.skill) qs.set("skill", next.skill);
      if (next.topic) qs.set("topic", next.topic);
      if (next.mode) qs.set("mode", next.mode);
      if (next.includeRetry) qs.set("include_retry", "1");
      if (next.includeHinted) qs.set("include_hinted", "1");
      const res = await fetch("/api/v1/analytics/skills?" + qs.toString(), { cache: "no-store" });
      if (!res.ok) throw Error();
      setData((await res.json()) as SkillAnalytics);
    } catch {
      setError("Chưa tải được thống kê theo bộ lọc mới. Hãy thử lại.");
    } finally {
      setLoading(false);
    }
  }

  const weakest = data.by_skill[0];
  const hasFilters = Boolean(skill || topic || mode || includeRetry || includeHinted || days !== "30");

  return (
    <div className="analytics-layout grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="kicker">Đánh giá tiến bộ</p>
          <h1>Thống kê theo kỹ năng</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Tỷ lệ đúng tính theo tổng trọng số (đúng / tổng câu hợp lệ), không lấy trung bình cộng từng nhóm.
            Mặc định tách riêng lượt luyện lại, câu dùng gợi ý, lượt lỗi kỹ thuật và câu đã hủy.
          </p>
        </div>
        <Link href="/so-loi" className={buttonVariants({ variant: "outline" })}>
          <NotebookPen />
          Mở sổ lỗi
        </Link>
      </div>

      <section className="analytics-filters surface grid gap-4 p-4 sm:p-6" aria-label="Bộ lọc thống kê">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Khoảng ngày">
          {dayOptions.map((opt) => (
            <button
              key={opt.value || "all"}
              type="button"
              className="filter-tab"
              aria-pressed={days === opt.value}
              onClick={() => void apply({ days: opt.value, skill, topic, mode, includeRetry, includeHinted })}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="setup-field">
            Kỹ năng
            <select
              value={skill}
              onChange={(e) =>
                void apply({ days, skill: e.target.value, topic, mode, includeRetry, includeHinted })
              }
            >
              <option value="">Tất cả kỹ năng</option>
              {data.available_filters.skills.map((s) => (
                <option key={s} value={s}>
                  {skillLabel(s)}
                </option>
              ))}
            </select>
          </label>
          <label className="setup-field">
            Chủ đề
            <select
              value={topic}
              onChange={(e) =>
                void apply({ days, skill, topic: e.target.value, mode, includeRetry, includeHinted })
              }
            >
              <option value="">Tất cả chủ đề</option>
              {data.available_filters.topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="setup-field">
            Loại hoạt động
            <select
              value={mode}
              onChange={(e) =>
                void apply({ days, skill, topic, mode: e.target.value, includeRetry, includeHinted })
              }
            >
              <option value="">Tất cả hoạt động</option>
              {Object.entries(modeLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t pt-3 text-sm">
          <label className="ops-check">
            <input
              type="checkbox"
              className="accent-primary"
              checked={includeRetry}
              onChange={(e) =>
                void apply({ days, skill, topic, mode, includeRetry: e.target.checked, includeHinted })
              }
            />
            <span>Gộp lượt luyện lại ({data.cohorts.retry_items} câu)</span>
          </label>
          <label className="ops-check">
            <input
              type="checkbox"
              className="accent-primary"
              checked={includeHinted}
              onChange={(e) =>
                void apply({ days, skill, topic, mode, includeRetry, includeHinted: e.target.checked })
              }
            />
            <span>Gộp câu dùng gợi ý ({data.cohorts.hinted_items} câu)</span>
          </label>
          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="small"
              className="ml-auto"
              onClick={() =>
                void apply({ days: "30", skill: "", topic: "", mode: "", includeRetry: false, includeHinted: false })
              }
            >
              <RotateCcw size={14} />
              Đặt lại bộ lọc
            </Button>
          )}
        </div>
      </section>

      {error && (
        <p role="alert" className="rounded-xl bg-tint p-4 text-sm text-accent">
          {error}
        </p>
      )}

      {loading ? (
        <p role="status" className="surface p-8 text-center text-sm text-muted">
          Đang tổng hợp số liệu…
        </p>
      ) : (
        <>
          <div className="result-metrics" aria-label="Tổng quan kết quả">
            <div className="result-metric" data-tone="blue">
              <strong>{formatAccuracy(data.summary.percent, data.summary.total)}</strong>
              <span>
                Tỷ lệ chính xác ({data.summary.correct}/{data.summary.total})
              </span>
            </div>
            <div className="result-metric" data-tone="success">
              <strong>{data.summary.correct}</strong>
              <span>Câu đúng</span>
            </div>
            <div className="result-metric" data-tone="accent">
              <strong>{data.summary.wrong}</strong>
              <span>Câu sai</span>
            </div>
            <div className="result-metric">
              <strong>{data.summary.blank}</strong>
              <span>Bỏ trống</span>
            </div>
          </div>

          <section className="analytics-cohorts surface grid gap-3 p-5" aria-label="Phân tách nhóm dữ liệu">
            <h2 className="text-base">Độ tin cậy số liệu</h2>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="status-badge" data-tone="correct">
                Lần đầu: {data.cohorts.first_attempt_items} câu
              </span>
              <span className="status-badge" data-tone="consolidating">
                Luyện lại: {data.cohorts.retry_items} câu ({includeRetry ? "đang tính" : "đã tách"})
              </span>
              <span className="status-badge" data-tone="blank">
                Có gợi ý: {data.cohorts.hinted_items} câu ({includeHinted ? "đang tính" : "đã tách"})
              </span>
              {(data.cohorts.excluded_technical > 0 || data.cohorts.excluded_cancelled > 0) && (
                <span className="status-badge" data-tone="wrong">
                  <AlertCircle size={13} />
                  Đã loại: {data.cohorts.excluded_technical} lỗi kỹ thuật · {data.cohorts.excluded_cancelled}{" "}
                  câu đã hủy
                </span>
              )}
            </div>
          </section>

          {data.summary.total === 0 ? (
            <section className="surface grid justify-items-center gap-3 p-10 text-center">
              <BarChart3 className="text-accent" size={32} />
              <h2>Chưa có dữ liệu</h2>
              <p className="max-w-md text-sm text-muted">
                Chưa có câu hỏi hợp lệ trong bộ lọc hiện tại. Hoàn thành một bài kiểm tra hoặc luyện nhanh để
                hệ thống tổng hợp theo kỹ năng.
              </p>
              <Link href="/luyen-tap" className={buttonVariants({ variant: "soft" })}>
                Bắt đầu luyện tập <ArrowRight />
              </Link>
            </section>
          ) : (
            <div className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
              <section className="surface grid content-start gap-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2>Độ chính xác theo kỹ năng</h2>
                  {weakest && weakest.total > 0 && (
                    <span className="text-xs text-muted">Xếp từ kỹ năng cần cải thiện nhất</span>
                  )}
                </div>
                <div className="grid gap-4">
                  {data.by_skill.map((row) => {
                    const pct = row.percent ?? 0;
                    const tone = pct >= 80 ? "success" : pct >= 55 ? "blue" : "accent";
                    return (
                      <div key={row.skill} className="grid gap-1.5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                          <strong>{skillLabel(row.skill)}</strong>
                          <span className="tabular text-muted">
                            <b className="text-foreground">
                              {row.correct}/{row.total}
                            </b>{" "}
                            · {formatAccuracy(row.percent, row.total)}
                          </span>
                        </div>
                        <div className="skill-bar-track" aria-hidden="true">
                          <div
                            className="skill-bar-fill"
                            data-tone={tone}
                            style={{ transform: `scaleX(${pct / 100})` }}
                          />
                        </div>
                        <p className="text-xs text-muted tabular">
                          Đúng {row.correct} · Sai {row.wrong} · Bỏ trống {row.blank}
                        </p>
                      </div>
                    );
                  })}
                </div>
                {weakest && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-sky p-4 text-sm">
                    <p>
                      <strong>Gợi ý hành động:</strong> Ưu tiên luyện thêm{" "}
                      <strong>{skillLabel(weakest.skill)}</strong> ({weakest.correct}/{weakest.total} ·{" "}
                      {formatAccuracy(weakest.percent, weakest.total)}).
                    </p>
                    <Link href="/so-loi" className={buttonVariants({ variant: "soft", size: "small" })}>
                      Ôn lại lỗi <ArrowRight size={14} />
                    </Link>
                  </div>
                )}
              </section>

              <div className="grid content-start gap-6">
                <section className="surface grid gap-3 p-5">
                  <h2>Chủ đề đã luyện</h2>
                  <div className="divide-y">
                    {data.by_topic.map((t) => (
                      <div key={t.topic} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                        <span className="font-medium">{t.topic}</span>
                        <span className="tabular text-muted">
                          <strong className="text-foreground">
                            {t.correct}/{t.total}
                          </strong>{" "}
                          · {formatAccuracy(t.percent, t.total)}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="surface grid gap-3 p-5">
                  <h2>Theo loại bài</h2>
                  <div className="divide-y">
                    {data.by_mode.map((m) => (
                      <div key={m.mode} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                        <span className="font-medium">
                          {modeLabels[m.mode as keyof typeof modeLabels] ?? m.mode}
                        </span>
                        <span className="tabular text-muted">
                          <strong className="text-foreground">
                            {m.correct}/{m.total}
                          </strong>{" "}
                          · {formatAccuracy(m.percent, m.total)}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {data.trend_days.length >= 2 && (
            <section className="surface grid gap-4 p-5 sm:p-6">
              <h2>Xu hướng theo ngày</h2>
              <div className="trend-grid" role="group" aria-label="Xu hướng tỷ lệ đúng theo ngày">
                {data.trend_days.map((d) => (
                  <div key={d.day} className="trend-col">
                    <span className="tabular text-xs font-semibold">
                      {formatAccuracy(d.percent, d.total)}
                    </span>
                    <div className="trend-bar-wrap" aria-hidden="true">
                      <span
                        className="trend-bar"
                        style={{ transform: `scaleY(${Math.max(4, d.percent ?? 0) / 100})` }}
                      />
                    </div>
                    <small className="text-xs text-muted">
                      {new Date(d.day + "T12:00:00Z").toLocaleDateString("vi-VN", {
                        day: "2-digit",
                        month: "2-digit",
                      })}
                    </small>
                    <small className="tabular text-[11px] text-muted">
                      {d.correct}/{d.total}
                    </small>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <section className="surface flex items-center gap-4 p-5">
              <Layers className="text-ink-blue" size={24} />
              <div>
                <p className="text-sm text-muted">Ôn thẻ Flashcard</p>
                <p className="text-lg font-bold tabular">
                  {data.flashcards.reviews_in_range === 0
                    ? "Chưa có dữ liệu"
                    : `${data.flashcards.remembered_in_range}/${data.flashcards.reviews_in_range} lượt nhớ (${formatAccuracy(data.flashcards.retention_percent, data.flashcards.reviews_in_range)})`}
                </p>
              </div>
            </section>
            <section className="surface flex items-center gap-4 p-5">
              <Clock3 className="text-accent" size={24} />
              <div>
                <p className="text-sm text-muted">Thời gian học chủ động</p>
                <p className="text-lg font-bold tabular">{formatDurationVi(data.study_seconds)}</p>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
