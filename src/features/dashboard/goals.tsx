import Link from "next/link";
import { ArrowRight, Check, CircleCheck, Layers, Pencil } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { FujiBackdrop } from "@/components/ui/fuji-backdrop";
import { SakuraProgress } from "@/components/ui/sakura-progress";
import { useSession } from "@/features/progress/store";
import { lessonPath, stepLinks } from "@/features/lesson/model";
import { learner } from "./data";

export function Goal({ complete }: { complete: boolean }) {
  const { data, due, open } = useSession();
  const fraction = Math.min(learner.minutes / data.goal, 1);
  const errors = data.attempts.at(-1)?.missed.length ?? 0;
  return (
    <section className="surface goal">
      <div className="goal-title">
        <h2>Mục tiêu hôm nay</h2>
        <Button variant="ghost" size="icon" aria-label="Sửa mục tiêu" onClick={() => open("goal")}>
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
            <b>{learner.minutes}</b> / {data.goal} phút
          </p>
          <p>{fraction === 1 ? "Đã đạt mục tiêu!" : `Còn ${data.goal - learner.minutes} phút nữa`}</p>
        </div>
      </div>
      <SakuraProgress
        percent={Math.round((learner.minutes / data.goal) * 100)}
        dayKey="preview"
      />
      <div className="due-row">
        <p>
          {due ? <Layers size={20} /> : <CircleCheck size={20} className="text-success" />}
          {due ? "Thẻ đến hạn" : "Đã ôn hết"}
        </p>
        <Link
          href={due ? "/on-the?all=1" : errors ? stepLinks[3] : lessonPath}
          className={buttonVariants({ variant: "ink", size: "small" })}
        >
          {due ? `Ôn ${due} thẻ` : errors ? "Sửa lỗi" : complete ? "Xem lại" : "Học tiếp"}
          <ArrowRight />
        </Link>
      </div>
    </section>
  );
}

export function Level({ complete, level }: { complete: boolean; level: string }) {
  const done = learner.completed + Number(complete);
  const percent = Math.round((done / learner.lessons) * 100);
  return (
    <section className="jlpt">
      <FujiBackdrop />
      <h2>Tiến độ JLPT {level}</h2>
      <div className="level-progress tabular">
        <strong>{percent}%</strong>
        <p>
          {done}/{learner.lessons} bài đã học
        </p>
      </div>
      <div className="track" aria-hidden="true">
        <div style={{ width: percent + "%" }} />
      </div>
    </section>
  );
}
