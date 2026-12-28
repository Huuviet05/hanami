import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { ArrowRight, Check, CircleCheck, Layers, Pencil } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { FujiBackdrop } from "@/components/ui/fuji-backdrop";
import { SakuraProgress } from "@/components/ui/sakura-progress";
import { useSession } from "@/features/progress/store";
import { lessonPath, stepLinks } from "@/features/lesson/model";
import { learner } from "./data";

export function Goal({ complete }: { complete: boolean }) {
  const tr = useI18n();
  const { data, due, open } = useSession();
  const fraction = Math.min(learner.minutes / data.goal, 1);
  const errors = data.attempts.at(-1)?.missed.length ?? 0;
  return (
    <section className="surface goal">
      <div className="goal-title">
        <h2>{tr("Mục tiêu hôm nay")}</h2>
        <Button variant="ghost" size="icon" aria-label={tr("Sửa mục tiêu")} onClick={() => open("goal")}>
          <Pencil />
        </Button>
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
              strokeDasharray={fraction + " 1"}
              strokeLinecap="round"
              stroke="var(--sakura)"
              transform="rotate(-90 50 50)"
            />
          </svg>
          {fraction === 1 ? <Check /> : <strong>{Math.round(fraction * 100)}%</strong>}
        </div>
        <div>
          <p>
            <b>{learner.minutes}</b> / {data.goal} {tr("phút")}
          </p>
          <p>{fraction === 1 ? tr("Đã đạt mục tiêu!") : tr("Còn {0} phút nữa", data.goal - learner.minutes)}</p>
        </div>
      </div>
      <SakuraProgress
        percent={Math.round((learner.minutes / data.goal) * 100)}
        dayKey="preview"
      />
      <div className="due-row">
        <p>
          {due ? <Layers size={20} /> : <CircleCheck size={20} className="text-success" />}
          {due ? tr("Thẻ đến hạn") : tr("Đã ôn hết")}
        </p>
        <Link
          href={due ? "/on-the" : errors ? stepLinks[3] : lessonPath}
          className={buttonVariants({ variant: "ink", size: "small" })}
        >
          {due ? tr("Ôn {0} thẻ", due) : errors ? tr("Sửa lỗi") : complete ? tr("Xem lại") : tr("Học tiếp")}
          <ArrowRight />
        </Link>
      </div>
    </section>
  );
}

export function Level({ complete, level }: { complete: boolean; level: string }) {
  const tr = useI18n();
  const done = learner.completed + Number(complete);
  const percent = Math.round((done / learner.lessons) * 100);
  return (
    <section className="jlpt">
      <div className="jlpt-scene">
        <FujiBackdrop panorama />
        <h2>{tr("Tiến độ JLPT")} {level}</h2>
        <div className="level-progress tabular">
          <strong>{percent}%</strong>
          <p>
            {done}/{learner.lessons} {tr("bài đã học")}
          </p>
        </div>
        <div className="track" aria-hidden="true">
          <div style={{ width: percent + "%" }} />
        </div>
      </div>
    </section>
  );
}
