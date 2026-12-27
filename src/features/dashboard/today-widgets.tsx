"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, CircleCheck, Flame, Layers, NotebookPen, Pencil } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { SakuraProgress } from "@/components/ui/sakura-progress";
import { useActivity } from "@/features/study/workspace";
import { SaveStatusBadge } from "@/features/sync/save-status";
import { formatDurationVi, formatGoalSummary, type TodayDashboard } from "./today-model";

const weekdayNames = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export function TodayGoalCard({ data }: { data: TodayDashboard }) {
  const activityFailed = useActivity();
  const goal = formatGoalSummary(data.study.today_seconds, data.study.daily_goal_minutes);
  return (
    <section className="surface goal" aria-label="Mục tiêu hôm nay">
      <div className="goal-title">
        <h2>Mục tiêu hôm nay</h2>
        <Link
          href="/muc-tieu"
          className={buttonVariants({ variant: "ghost", size: "icon" })}
          aria-label="Sửa mục tiêu"
        >
          <Pencil size={17} />
        </Link>
      </div>
      <div className="time-summary tabular">
        <div className="ring-time" aria-hidden="true">
          <svg viewBox="0 0 100 100" fill="none" strokeWidth="8">
            <circle cx="50" cy="50" r="44" stroke="var(--tint)" />
            <circle
              cx="50"
              cy="50"
              r="44"
              pathLength="1"
              className="draw-ring"
              strokeDasharray={`${goal.barFraction} 1`}
              strokeLinecap="round"
              stroke="var(--sakura)"
              transform="rotate(-90 50 50)"
            />
          </svg>
          {goal.reached ? <Check /> : <strong>{goal.rawPercent}%</strong>}
        </div>
        <div>
          <p>
            <b>{goal.wholeMinutes}</b> / {goal.goalMinutes} phút
          </p>
          <p className={goal.reached ? "font-semibold text-success" : ""}>{goal.statusText}</p>
          <p className="text-xs text-muted">{formatDurationVi(data.study.today_seconds)} học chủ động</p>
        </div>
      </div>

      <SakuraProgress
        percent={goal.rawPercent}
        dayKey={data.study.week_days.at(-1)?.day ?? "today"}
      />

      {data.study.streak_days > 0 && (
        <p className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
          <Flame size={16} className="streak-flame" />
          Chuỗi {data.study.streak_days} ngày học liên tiếp
        </p>
      )}

      <div className="grid gap-2 border-t pt-4 text-sm">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-muted">
            {data.cards.due_review > 0 ? (
              <Layers size={16} className="text-ink-blue" />
            ) : (
              <CircleCheck size={16} className="text-success" />
            )}
            Thẻ đến hạn
          </span>
          <strong className="tabular">{data.cards.due_review}</strong>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted">Thẻ mới còn suất hôm nay</span>
          <strong className="tabular">
            {data.cards.new_available}
            <span className="font-normal text-muted">
              {" "}
              ({data.cards.new_used_today}/{data.cards.daily_new_limit})
            </span>
          </strong>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-muted">
            <NotebookPen size={16} className={data.mistakes.needs_review > 0 ? "text-accent" : "text-success"} />
            Lỗi cần ôn
          </span>
          <strong className="tabular">{data.mistakes.needs_review}</strong>
        </div>
      </div>

      {activityFailed && (
        <div className="mt-3">
          <SaveStatusBadge status="offline" detail="Chưa ghi được nhịp thời gian học." />
        </div>
      )}
    </section>
  );
}

export function TodayActivityChart({
  weekDays,
  timezone,
}: {
  weekDays: TodayDashboard["study"]["week_days"];
  timezone: string;
}) {
  const [selected, setSelected] = useState<number>();
  const totalSeconds = weekDays.reduce((sum, d) => sum + d.seconds, 0);
  const maxMinutes = Math.max(
    15,
    Math.ceil(Math.max(...weekDays.map((d) => d.minutes), 0) / 5) * 5,
  );
  const ticks = [maxMinutes, Math.round(maxMinutes / 2), 0];
  const activeDay = selected !== undefined ? weekDays[selected] : undefined;

  return (
    <section className="surface activity" aria-label="Hoạt động 7 ngày gần nhất">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>Hoạt động 7 ngày</h2>
        <span className="text-xs text-muted">{timezone.replaceAll("_", " ")}</span>
      </div>
      {totalSeconds === 0 ? (
        <p className="mt-4 text-sm text-muted">
          Chưa có thời gian học trong 7 ngày gần đây. Mở bài học, ôn thẻ hoặc luyện chữ để bắt đầu ghi nhận.
        </p>
      ) : (
        <>
          <p className="mt-3 mb-5 text-sm text-muted" aria-live="polite">
            <b className="mr-1.5 text-2xl tracking-tight text-foreground tabular">
              {activeDay ? formatDurationVi(activeDay.seconds) : formatDurationVi(totalSeconds)}
            </b>
            {activeDay
              ? `ngày ${new Date(activeDay.day + "T12:00:00Z").toLocaleDateString("vi-VN")}`
              : "trong 7 ngày"}
          </p>
          <div className="plot" role="group" aria-label="Biểu đồ phút học theo ngày">
            {ticks.map((n) => (
              <div key={n} className="tick" style={{ bottom: `${(n / maxMinutes) * 100}%` }}>
                <span>{n}</span>
              </div>
            ))}
            {weekDays.map((d, i) => {
              const dt = new Date(d.day + "T12:00:00Z");
              const label = weekdayNames[dt.getUTCDay()] ?? "";
              const pct = Math.min(100, (d.minutes / maxMinutes) * 100);
              const isToday = i === weekDays.length - 1;
              return (
                <button
                  key={d.day}
                  type="button"
                  className="bar"
                  aria-pressed={i === selected}
                  aria-label={`${label} (${d.day}), ${formatDurationVi(d.seconds)}`}
                  title={formatDurationVi(d.seconds)}
                  onClick={() => setSelected(i === selected ? undefined : i)}
                  data-current={i === (selected ?? (isToday ? i : -1))}
                >
                  <span style={{ transform: `scaleY(${Math.max(d.seconds > 0 ? 4 : 0, pct) / 100})` }} />
                  <small>{label}</small>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
