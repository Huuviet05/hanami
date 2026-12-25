import { redirect } from "next/navigation";
import Link from "next/link";
import { BookOpen, ArrowRight, Clock3, Pencil, ClipboardCheck, NotebookPen } from "lucide-react";
import { z } from "zod";
import { buttonVariants } from "@/components/ui/button";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { begin } from "@/features/content/study";
import { getQueue } from "@/features/cards/repository";
import { getPracticeOverview } from "@/features/quiz/repository";
import { Frame } from "./frame";
import { roles, label } from "./model";
import { profile, type session } from "./session";

const catalog = z.array(
  z.object({ lesson_id: z.string(), title: z.string(), level: z.string(), revision: z.number() }),
);
export async function AccountHome({ user }: { user: NonNullable<Awaited<ReturnType<typeof session>>> }) {
  const goal = await profile(user);
  if (!goal) redirect("/muc-tieu");
  const [lessons, attempts, time, batch, practice] = await Promise.all([
    user.db.rpc("catalog"),
    user.db.from("attempts").select("id,lesson_id").eq("owner_id", user.id).eq("mode", "lesson").is("submitted_at", null),
    user.db.rpc("today_seconds"),
    getQueue(user),
    getPracticeOverview(user),
  ]);
  const dueMistakes = practice?.mistakes.needs_review ?? 0;
  const items = catalog.safeParse(lessons.data);
  const target = goal.target_level === "beginner" ? "N5" : goal.target_level;
  const list = items.data?.filter((l) => l.level === target);
  const active = (attempts.data ?? []).filter((a) => items.data?.some((l) => l.lesson_id === a.lesson_id));
  const outside = active.filter((a) => !list?.some((l) => l.lesson_id === a.lesson_id));
  return (
    <Frame role={user.role}>
      <p className="mb-5 text-sm text-muted">
        {roles[user.role]} · {user.email}
      </p>
      <section className="goal-view">
        <p className="kicker">Mục tiêu hôm nay</p>
        <h1>
          {label(goal.target_level)} · {goal.daily_minutes} phút
        </h1>
        <p className="mt-3 mb-5 flex items-center gap-2 text-sm">
          <Clock3 size={16} />
          {time.error
            ? "Chưa tải được thời gian"
            : "Đã học " +
              Math.floor((time.data ?? 0) / 60) +
              " phút " +
              ((time.data ?? 0) % 60) +
              " giây"}{" "}
          · {goal.timezone.replaceAll("_", " ")}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            prefetch={false}
            className={buttonVariants()}
            href={batch?.total === 0 ? "/bo-the" : "/on-the"}
          >
            {batch?.total === 0 ? "Bộ thẻ của tôi" : batch ? "Ôn " + batch.total + " thẻ" : "Ôn thẻ"}{" "}
            <ArrowRight />
          </Link>
          <Link className={buttonVariants({ variant: "outline" })} href="/luyen-tap">
            <ClipboardCheck />
            Luyện tập
          </Link>
          <Link className={buttonVariants({ variant: "outline" })} href="/so-loi">
            <NotebookPen />
            {dueMistakes > 0 ? `Sổ lỗi (${dueMistakes} cần ôn)` : "Sổ lỗi"}
          </Link>
          <Link className={buttonVariants({ variant: "outline" })} href="/muc-tieu">
            <Pencil />
            Sửa mục tiêu
          </Link>
        </div>
      </section>
      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between">
          <h2>Bài học {target}</h2>
          <Link href="/bai-hoc" className={buttonVariants({ variant: "ghost", size: "small" })}>
            Tất cả bài học <ArrowRight />
          </Link>
        </div>
        {lessons.error || !items.success || attempts.error ? (
          <p role="alert">Không thể tải danh sách bài học. Hãy tải lại trang.</p>
        ) : !list?.length ? (
          <div className="flex items-start gap-4 border-y py-7">
            <BookOpen className="mt-1 text-accent" />
            <div>
              <h3 className="font-semibold">Chưa có bài {target} được xuất bản.</h3>
              <p className="mt-2 text-sm text-muted">
                Đã lưu mục tiêu của bạn. Bài mới sẽ xuất hiện ở đây sau khi được duyệt.
              </p>
            </div>
          </div>
        ) : (
          list.map((item) => {
            const open = active.find((a) => a.lesson_id === item.lesson_id);
            return (
              <div
                key={item.lesson_id}
                className="flex flex-wrap items-center justify-between gap-4 border-t py-5"
              >
                <div>
                  <strong>{item.title}</strong>
                  <p className="text-sm text-muted">
                    {item.lesson_id}
                    {!open && " · Bản " + item.revision}
                  </p>
                </div>
                {open ? (
                  <Link href={"/luot-hoc/" + open.id} className={buttonVariants()}>
                    Học tiếp <ArrowRight />
                  </Link>
                ) : (
                  <ActionForm action={begin.bind(null, item.lesson_id)}>
                    <Submit>
                      Bắt đầu
                      <ArrowRight />
                    </Submit>
                  </ActionForm>
                )}
              </div>
            );
          })
        )}
        {outside.map((a) => (
          <Link
            key={a.id}
            className={buttonVariants({ variant: "soft", className: "mt-4 mr-2" })}
            href={"/luot-hoc/" + a.id}
          >
            Học tiếp {a.lesson_id}
            <ArrowRight />
          </Link>
        ))}
      </section>
    </Frame>
  );
}
