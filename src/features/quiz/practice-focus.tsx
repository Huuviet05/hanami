"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Compass, RefreshCw } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button, buttonVariants } from "@/components/ui/button";
import { practiceSize, type FocusTopic, type PracticeGuide } from "./recommendations";
import s from "./practice-focus.module.css";

type Props = {
  guide: PracticeGuide;
  busy: boolean;
  starting: boolean;
  error: string;
  refresh: () => void;
  change: () => void;
  start: (selection: FocusTopic) => void;
};

export function PracticeFocus({ guide, busy, starting, error, refresh, change, start }: Props) {
  const tr = useI18n();
  const [chosen, choose] = useState("");
  const topics = guide.kind === "topics" ? guide.topics : [];
  const pick = topics.find(row => row.topic === chosen) ?? topics[0];

  if (!pick) {
    return (
      <aside className={s.nudge} aria-label={tr("Gợi ý cho bạn")} id="goi-y">
        {guide.kind === "lesson" ? <>
          <BookOpen aria-hidden />
          <div className="min-w-0 grow">
            <strong>{tr("Học tiếp {0}", guide.title)}</strong>
            <p className="mt-1 text-muted">{tr("Bạn có thể quay lại đúng bước đang học.")}</p>
          </div>
          <Link href={"/luot-hoc/" + guide.attempt} className={buttonVariants({ variant: "outline" })}>
            {tr("Tiếp tục học")} <ArrowRight aria-hidden />
          </Link>
        </> : guide.kind === "error" ? <>
          <span className="grow">{tr("Chưa tải được gợi ý. Bạn vẫn có thể tự chọn bài bên dưới.")}</span>
          <Button variant="outline" onClick={refresh} disabled={busy}><RefreshCw />{tr("Thử lại")}</Button>
        </> : <>
          <Compass aria-hidden />
          <p>{guide.kind === "empty"
            ? tr("Làm ít nhất 5 câu cùng chủ đề trong 14 ngày để nhận gợi ý luyện tập.")
            : tr("Chủ đề đã học chưa có câu luyện phù hợp. Hãy chọn chủ đề khác bên dưới.")}</p>
        </>}
      </aside>
    );
  }

  const size = Math.min(practiceSize, pick.available);
  const accuracy = pick.correct / pick.total * 100;
  return (
    <section className={s.focus} id="goi-y" aria-label={tr("Gợi ý cho bạn")}>
      <div className={s.score} aria-hidden="true">
        <svg viewBox="0 0 80 80">
          <circle cx="40" cy="40" r="35" />
          <circle cx="40" cy="40" r="35" pathLength="100" strokeDasharray={accuracy + " 100"} />
        </svg>
        <b>{Math.round(accuracy)}%</b>
      </div>
      <div className={s.reason} aria-live="polite" aria-atomic="true">
        <p className="text-sm font-semibold text-accent">{tr("Gợi ý cho bạn")}</p>
        <h2>{pick.topic}</h2>
        <p className="text-sm text-muted">{tr("Bạn làm đúng {0}/{1} câu trong 14 ngày qua, tính trên mọi cấp độ.", pick.correct, pick.total)}</p>
      </div>
      <div className={s.actions}>
        {topics.length > 1 && (
          <label>
            {tr("Đổi chủ đề")}
            <select disabled={busy} value={pick.topic} onChange={e => { choose(e.target.value); change(); }}>
              {topics.map(row => <option key={row.topic} value={row.topic}>
                {row.topic} · {row.correct}/{row.total}
              </option>)}
            </select>
          </label>
        )}
        <Button disabled={busy} onClick={() => start(pick)}>
          {starting ? tr("Đang tạo…") : size === 1 ? tr("Luyện 1 câu {0}", pick.level) : tr("Luyện {0} câu {1}", size, pick.level)}
          <ArrowRight aria-hidden />
        </Button>
      </div>
      {error && <div className={s.notice} role="alert">
        <p>{error}</p>
        <Button variant="outline" disabled={busy} onClick={refresh}>{tr("Cập nhật gợi ý")}</Button>
      </div>}
    </section>
  );
}
