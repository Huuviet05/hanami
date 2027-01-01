import { getI18n } from "@/i18n/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  Grid2X2,
  Languages,
  Layers,
  NotebookPen,
  Play,
  Search,
  Target,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { FujiBackdrop } from "@/components/ui/fuji-backdrop";
import { HeroBanner } from "@/components/ui/hero-banner";
import { HomePetals } from "@/components/ui/home-petals";
import { begin } from "@/features/content/study";
import { ShortcutArt } from "@/features/dashboard/shortcut-art";
import { GuestCourseImport } from "@/features/word-sets/guest-course-import";
import { GuestGrammarImport } from "@/features/grammar/guest-grammar-import";
import { todayDashboardSchema } from "@/features/dashboard/today-model";
import { TodayActivityChart, TodayGoalCard } from "@/features/dashboard/today-widgets";
import { formatDateTime, modeLabels } from "@/features/quiz/model";
import { Frame } from "./frame";
import { label } from "./model";
import { profile, type session } from "./session";

const quickLinks = [
  { href: "/bo-the", label: "Bộ thẻ", artIndex: 0 },
  { href: "/luyen-tap", label: "Luyện tập", artIndex: 3 },
  { href: "/jlpt", label: "Tra cứu JLPT", artIndex: 1 },
  { href: "/thong-ke", label: "Thống kê", artIndex: 4 },
];

const toolLinks = [
  { href: "/bo-tu-vung", label: "Bộ từ vựng", Icon: BookOpen },
  { href: "/so-loi", label: "Sổ lỗi", Icon: NotebookPen },
  { href: "/bang-chu?tab=luyen", label: "Bảng chữ", Icon: Grid2X2 },
  { href: "/tra-tu", label: "Tra từ", Icon: Search },
  { href: "/ngu-phap", label: "Ngữ pháp", Icon: Languages },
];

function greetingFor(timezone: string) {
  let hour = 12;
  try {
    hour = Number(
      new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: timezone }).format(new Date()),
    );
  } catch {
    hour = new Date().getUTCHours();
  }
  if (hour >= 5 && hour < 11) return { text: "Chào buổi sáng", ja: "おはよう" };
  if (hour >= 11 && hour < 17) return { text: "Chào buổi chiều", ja: "こんにちは" };
  return { text: "Chào buổi tối", ja: "こんばんは" };
}

export async function AccountHome({ user }: { user: NonNullable<Awaited<ReturnType<typeof session>>> }) {
  const tr = await getI18n();
  const goal = await profile(user);
  if (!goal) redirect("/muc-tieu");
  const { data, error } = await user.db.rpc("today_dashboard");
  const parsed = todayDashboardSchema.safeParse(data);
  if (error || !parsed.success) {
    return (
      <Frame role={user.role}>
        <GuestCourseImport key={user.id} owner={user.id} />
        <GuestGrammarImport key={"g-" + user.id} owner={user.id} />
        <section className="surface grid gap-4 p-6">
          <p className="kicker">{tr("Mục tiêu hôm nay")}</p>
          <h1>
            {tr(label(goal.target_level))} · {goal.daily_minutes} {tr("phút")}
          </h1>
          <p role="alert" className="text-accent">
            {tr("Chưa tải được dữ liệu tổng hợp hôm nay. Hãy tải lại trang hoặc chọn mục học ở thanh điều hướng.")}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/on-the?all=1" className={buttonVariants()}>
              {tr("Ôn thẻ")} <ArrowRight />
            </Link>
            <Link href="/bai-hoc" className={buttonVariants({ variant: "outline" })}>
              {tr("Bài học")}
            </Link>
            <Link href="/bang-chu?tab=luyen" className={buttonVariants({ variant: "outline" })}>
              {tr("Luyện chữ")}
            </Link>
          </div>
        </section>
      </Frame>
    );
  }

  const today = parsed.data;
  const greeting = greetingFor(today.profile.timezone);
  const action = today.next_action;
  const openTitle = today.lessons.open_lesson?.title;
  const nextTitle = today.lessons.next_lesson?.title;
  const [actionLabel, reason] = {
    review_due: [tr("Ôn {0} thẻ", action.count), tr("Bạn có {0} thẻ đã đến hạn ôn hôm nay.", action.count)],
    review_new: [tr("Học {0} thẻ mới", action.count), tr("Hôm nay bạn còn suất học {0} thẻ mới trong bộ thẻ.", action.count)],
    mistakes: [tr("Sửa {0} lỗi", action.count), tr("Ưu tiên ôn lại câu vừa sai hoặc bỏ trống để giữ chuỗi khắc phục.")],
    open_lesson: [openTitle ? tr("Học tiếp {0}", openTitle) : tr("Học tiếp"), tr("Tiếp tục đúng bước học bạn đang dừng ở bài {0}.", openTitle)],
    next_lesson: [nextTitle ? tr("Bắt đầu {0}", nextTitle) : tr("Bắt đầu"), tr("Bài học tiếp theo phù hợp mục tiêu {0} của bạn.", today.profile.target_jlpt)],
    practice_kana: [tr("Luyện nhận mặt chữ"), tr("Kho bài đang chờ cập nhật — bạn vẫn có thể luyện Hiragana và Katakana ngay.")],
  }[action.kind];
  const target = today.lessons.target;
  const levelPercent =
    today.lessons.published_in_target > 0
      ? Math.round((today.lessons.completed_in_target / today.lessons.published_in_target) * 100)
      : null;

  return (
    <Frame role={user.role} today={today}>
      <HomePetals />
      <GuestCourseImport key={user.id} owner={user.id} />
      <GuestGrammarImport key={"g-" + user.id} owner={user.id} />
      <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="kicker today-greeting">
            {tr(greeting.text)}
            {tr.locale !== "ja" && <span lang="ja">{greeting.ja}</span>}
          </p>
          <h1>
            {tr(label(today.profile.target_level))} · {today.profile.daily_minutes} {tr("phút")}
          </h1>
        </div>
        {target==="N3" ? <Link className={buttonVariants({variant:"outline"})} href="/jlpt/n3/lich-on">
          <Target/>{tr("Lịch ôn thi N3")}
        </Link> : <p className="inline-flex items-center gap-2 rounded-full border bg-panel px-3 py-1.5 text-xs font-medium text-muted">
          <Target size={14} className="text-accent" />
          JLPT {target}
        </p>}
      </div>

      <div className="dashboard today-dashboard">
        <div className="learning">
          <HeroBanner ariaLabel={tr("Việc tiếp theo")}>
            <div className="lesson-tag">
              {today.next_action.kind === "review_due" || today.next_action.kind === "review_new" ? (
                <Layers size={17} />
              ) : today.next_action.kind === "mistakes" ? (
                <NotebookPen size={17} />
              ) : (
                <BookOpen size={17} />
              )}
              {tr("Gợi ý tiếp theo")}
              <span>JLPT {target}</span>
            </div>
            <h2>{actionLabel}</h2>
            <p className="hero-phrase" lang="ja">
              {today.next_action.kind === "practice_kana"
                ? "あいうえお · かきくけこ"
                : today.next_action.kind === "review_due" || today.next_action.kind === "review_new"
                  ? "復習は力なり。"
                  : "今日も少しずつ。"}
            </p>
            <p className="mt-2 max-w-md text-sm leading-6 text-[var(--hero-muted)]">
              {reason}
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link prefetch={false} className={buttonVariants()} href={today.next_action.href}>
                <Play size={16} fill="currentColor" />
                {actionLabel}
              </Link>
              <Link className={buttonVariants({ variant: "outline" })} href="/luyen-tap">
                <ClipboardCheck size={16} />
                {tr("Luyện nhanh")}
              </Link>
            </div>
          </HeroBanner>

          <section className="shortcuts" aria-label={tr("Truy cập nhanh")}>
            <h2>{tr("Truy cập nhanh")}</h2>
            <div className="practice-rail">
              {quickLinks.map(({ href, label: name, artIndex }) => (
                <Link key={href} href={target === "N3" && href === "/jlpt" ? "/lo-trinh/n3" : href} className="shortcut">
                  <ShortcutArt index={artIndex} />
                  {target === "N3" && href === "/jlpt" ? tr("Lộ trình N3") : tr(name)}
                </Link>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {toolLinks.map(({ href, label: name, Icon }) => (
                <Link key={href} href={href} className="tool-chip">
                  <Icon size={17} className="text-accent" />
                  <span>{tr(name)}</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="grid gap-3" aria-label={tr("Bài học {0}", target)}>
            <div className="flex items-center justify-between gap-2">
              <h2>{tr("Bài học")} {target}</h2>
              <Link href="/bai-hoc" className={buttonVariants({ variant: "ghost", size: "small" })}>
                {tr("Tất cả bài học")} <ArrowRight />
              </Link>
            </div>
            {today.lessons.items.length === 0 ? (
              <div className="surface flex items-start gap-4 p-5">
                <BookOpen className="mt-1 text-accent" />
                <div className="grid gap-2">
                  <h3 className="font-semibold">{tr("Chưa có bài")} {target} {tr("được xuất bản.")}</h3>
                  <p className="text-sm text-muted">
                    {tr("Đã lưu mục tiêu của bạn. Trong khi chờ bài mới được duyệt, bạn có thể luyện bảng chữ, tạo thẻ từ vựng hoặc xem thống kê cá nhân.")}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <Link href="/bang-chu?tab=luyen" className={buttonVariants({ variant: "soft", size: "small" })}>
                      <Grid2X2 size={15} />
                      {tr("Luyện bảng chữ")}
                    </Link>
                    <Link href="/bo-the" className={buttonVariants({ variant: "outline", size: "small" })}>
                      <Layers size={15} />
                      {tr("Tạo thẻ mới")}
                    </Link>
                    <Link href="/thong-ke" className={buttonVariants({ variant: "ghost", size: "small" })}>
                      <BarChart3 size={15} />
                      {tr("Xem thống kê")}
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <div className="surface divide-y px-5">
                {today.lessons.items.map((item) => (
                  <div key={item.lesson_id} className="flex flex-wrap items-center justify-between gap-4 py-4">
                    <div>
                      <strong>{item.title}</strong>
                      <p className="text-sm text-muted">
                        {item.topic}
                        {item.completed && (" " + tr("· Đã hoàn thành"))}
                      </p>
                    </div>
                    {item.active_attempt_id ? (
                      <Link href={"/luot-hoc/" + item.active_attempt_id} className={buttonVariants()}>
                        {tr("Học tiếp")} <ArrowRight />
                      </Link>
                    ) : (
                      <ActionForm action={begin.bind(null, item.lesson_id)}>
                        <Submit variant={item.completed ? "outline" : "default"}>
                          {item.completed ? tr("Xem lại") : tr("Bắt đầu")}
                          <ArrowRight />
                        </Submit>
                      </ActionForm>
                    )}
                  </div>
                ))}
              </div>
            )}
            {today.lessons.outside_open.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {today.lessons.outside_open.map((a) => (
                  <Link
                    key={a.attempt_id}
                    className={buttonVariants({ variant: "soft", size: "small" })}
                    href={"/luot-hoc/" + a.attempt_id}
                  >
                    {tr("Học tiếp")} {a.title} ({a.level}) <ArrowRight />
                  </Link>
                ))}
              </div>
            )}
          </section>

          {today.open_quizzes.length > 0 && (
            <section className="surface grid gap-3 p-5" aria-label={tr("Bài luyện đang dở")}>
              <h2>{tr("Bài luyện đang dở")}</h2>
              <div className="divide-y">
                {today.open_quizzes.map((q) => (
                  <div key={q.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <strong>{tr(modeLabels[q.mode as keyof typeof modeLabels] ?? q.mode)}</strong>
                      <p className="text-muted">
                        {tr("Đã làm")} {q.answered}/{q.total} {tr("câu ·")} {formatDateTime(q.started_at, today.profile.timezone, tr.locale)}
                      </p>
                    </div>
                    <Link href={"/luyen-tap/" + q.id} className={buttonVariants({ variant: "soft", size: "small" })}>
                      {tr("Tiếp tục")} <ArrowRight />
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="insights">
          <TodayGoalCard data={today} />
          <TodayActivityChart weekDays={today.study.week_days} />

          <section className="jlpt" aria-label={tr("Tiến độ JLPT {0}", target)}>
            <div className="jlpt-scene">
              <FujiBackdrop panorama />
              <h2>{tr("Tiến độ JLPT")} {target}</h2>
              {levelPercent === null ? (
                <p className="mt-3 text-sm">
                  {tr("Chưa có bài")} {target} {tr("đã xuất bản để tính tỷ lệ hoàn thành.")}
                </p>
              ) : (
                <>
                  <div className="level-progress tabular">
                    <strong>{levelPercent}%</strong>
                    <p>
                      {today.lessons.completed_in_target}/{today.lessons.published_in_target} {tr("bài đã hoàn thành")}
                    </p>
                  </div>
                  <div className="track" aria-hidden="true">
                    <div style={{ width: `${levelPercent}%` }} />
                  </div>
                </>
              )}
            </div>
            <div className="jlpt-actions">
              <Link href="/jlpt" className={buttonVariants({ variant: "outline", size: "small" })}>
                <Target size={15} />
                {tr("Tra cứu JLPT")}
              </Link>
              <Link href="/thong-ke" className={buttonVariants({ variant: "outline", size: "small" })}>
                <BarChart3 size={15} />
                {tr("Xem thống kê")}
              </Link>
            </div>
          </section>

          <section className="surface grid gap-3 p-5" aria-label={tr("Hoạt động gần đây")}>
            <div className="flex items-center justify-between gap-2">
              <h2>{tr("Gần đây")}</h2>
              <Link href="/thong-ke" className="text-xs font-semibold text-accent hover:underline">
                {tr("Chi tiết")}
              </Link>
            </div>
            {today.recent_activity.length === 0 ? (
              <p className="text-sm text-muted">{tr("Chưa có hoạt động gần đây.")}</p>
            ) : (
              <div className="divide-y">
                {today.recent_activity.map((item, idx) => (
                  <Link
                    key={item.href + idx}
                    href={item.href}
                    className="flex items-center justify-between gap-3 py-2.5 text-sm hover:text-accent"
                  >
                    <div className="min-w-0">
                      <strong className="block truncate font-semibold">{item.title}</strong>
                      <span className="text-xs text-muted">
                        {formatDateTime(item.at, today.profile.timezone, tr.locale)}
                      </span>
                    </div>
                    {item.total !== null && item.correct !== null && (
                      <span className="shrink-0 font-semibold tabular text-muted">
                        {item.kind === "review"
                          ? item.correct > 0
                            ? tr("Nhớ")
                            : tr("Ôn lại")
                          : `${item.correct}/${item.total}`}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </Frame>
  );
}
