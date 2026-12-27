"use client";
import { useI18n } from "@/i18n/client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Headphones, ListRestart } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { begin } from "@/features/content/study";
import { isCourse } from "@/features/listening/course";
import { steps, type Entry } from "./model";

export function Start({ code, label }: { code: string; label: string }) {
  return (
    <ActionForm action={begin.bind(null, code)}>
      <Submit>
        {label}
        <ArrowRight />
      </Submit>
    </ActionForm>
  );
}
function Filter({
  label,
  options,
  value,
  change,
}: {
  label: string;
  options: string[];
  value: string;
  change: (s: string) => void;
}) {
  const tr = useI18n();
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value)}>
        <option value="">{tr("Tất cả")}</option>
        {options.map((v) => (
          <option key={v} value={v}>{options === states ? tr(v) : v}</option>
        ))}
      </select>
    </label>
  );
}
const states = ["Chưa học", "Đang học", "Đã hoàn thành"];
export function Catalog({ items, target }: { items: Entry[]; target: string }) {
  const tr = useI18n();
  const [level, setLevel] = useState(target);
  const [topic, setTopic] = useState("");
  const [state, setState] = useState("");
  const status = (x: Entry) => states[x.active ? 1 : x.completed ? 2 : 0];
  const visible = items.filter(
    (x) => (!level || level === x.level) && (!topic || x.topic === topic) && (!state || state === status(x)),
  );
  const reset = () => {
    setLevel("");
    setTopic("");
    setState("");
  };
  return (
    <>
      {items.some(x => isCourse(x.lesson_id)) && <Link href="/lo-trinh/n3" className="mb-6 flex min-h-14 items-center gap-3 rounded-xl bg-tint px-4 py-3 font-semibold text-accent">
        <Headphones size={21} /> {tr("Lộ trình N3 · Nghe và shadowing")} <ArrowRight className="ml-auto" size={18} />
      </Link>}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <Filter label={tr("Cấp độ")} value={level} options={["N5", "N4", "N3", "N2", "N1"]} change={setLevel} />
        <Filter
          label={tr("Chủ đề")}
          value={topic}
          options={[...new Set(items.map((x) => x.topic))]}
          change={setTopic}
        />
        <Filter label={tr("Trạng thái")} value={state} options={states} change={setState} />
      </div>
      <div className="mt-4 flex min-h-12 items-center justify-between text-sm text-muted">
        <p role="status">{visible.length} {tr("bài học")}</p>
        <Button variant="ghost" onClick={reset} size="small">
          <ListRestart />
          {tr("Xóa bộ lọc")}
        </Button>
      </div>
      {!visible.length && (
        <div className="surface mt-4 flex flex-col items-center gap-3 px-5 py-10 text-center">
          <BookOpen className="text-accent" size={30} />
          <h2>{items.length ? tr("Không có bài phù hợp") : tr("Chưa có bài được xuất bản")}</h2>
          <p className="text-sm text-muted">
            {items.length
              ? tr("Xóa bộ lọc để xem các cấp độ khác.")
              : tr("Trong lúc chờ bài mới, bạn có thể luyện bảng chữ.")}
          </p>
          {!items.length && (
            <Link className={buttonVariants({ variant: "soft" })} href="/bang-chu">
              {tr("Mở bảng chữ")}
            </Link>
          )}
        </div>
      )}
      <div className="divide-y border-t">
        {visible.map((item) => (
          <article
            id={item.lesson_id}
            key={item.lesson_id}
            className="flex flex-wrap items-center justify-between gap-4 py-6"
          >
            <div className="min-w-0 flex-1 basis-60">
              <p className="mb-2 text-sm font-semibold text-accent">
                {item.level} · {item.topic}
              </p>
              <h2>{item.title}</h2>
              <p className="mt-2 text-sm text-muted">
                {tr(status(item))}
                {item.active && " · " + tr.step(steps[item.step ?? 0])}
              </p>
              {item.before
                .map((code) => items.find((x) => x.lesson_id === code))
                .map(
                  (x) =>
                    x && (
                      <p key={x.lesson_id} className="mt-2 text-sm">
                        {tr("Nên học trước ·")}{" "}
                        <button
                          className="min-h-11 font-medium text-accent underline"
                          onClick={() => {
                            reset();
                            requestAnimationFrame(() =>
                              document.getElementById(x.lesson_id)?.scrollIntoView({ block: "center" }),
                            );
                          }}
                        >
                          {x.title}
                        </button>
                      </p>
                    ),
                )}
            </div>
            {isCourse(item.lesson_id) && <Link className={buttonVariants({variant: "soft"})} href={"/luyen-nghe/" + item.lesson_id}>
              <Headphones /> {tr("Nghe và nhại")}
            </Link>}
            {item.active ? (
              <Link className={buttonVariants()} href={"/luot-hoc/" + item.active}>
                {tr("Học tiếp")} <ArrowRight />
              </Link>
            ) : (
              <Start code={item.lesson_id} label={item.completed ? tr("Học lại") : tr("Bắt đầu")} />
            )}
          </article>
        ))}
      </div>
    </>
  );
}
