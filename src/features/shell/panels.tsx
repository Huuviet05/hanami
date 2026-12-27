"use client";

import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  BarChart3,
  Bookmark,
  ChevronRight,
  CircleHelp,
  NotebookPen,
  Search,
  Settings,
  Target,
} from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { learner } from "@/features/dashboard/data";
import { useSession, type Panel } from "@/features/progress/store";
import { lookup } from "@/features/lesson/actions";
import { stepLinks, type Card } from "@/features/lesson/model";

const titles = {
  personal: "Cá nhân",
  settings: "Cài đặt",
  goal: "Mục tiêu hôm nay",
  search: "Tra từ",
  updates: "Thông báo",
  mistakes: "Sổ lỗi",
  saved: "Đã lưu",
  exam: "Luyện đề JLPT",
  help: "Trợ giúp",
  stats: "Thống kê",
};
const field = "min-h-12 min-w-0 w-full rounded-xl border border-[var(--edge)] bg-background px-3 text-base";
const icons = {
  goal: Target,
  search: Search,
  saved: Bookmark,
  mistakes: NotebookPen,
  stats: BarChart3,
  settings: Settings,
  help: CircleHelp,
};

function SearchForm() {
  const tr = useI18n();
  const [results, setResults] = useState<Card[] | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <label className="mb-1.5 block font-medium" htmlFor="dictionary-word">
        {tr("Từ tiếng Nhật hoặc tiếng Việt")}
      </label>
      <form
        className="flex gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          if (pending) return;
          const query = String(new FormData(event.currentTarget).get("word"));
          setPending(true);
          setFailed(false);
          try {
            setResults(await lookup(query));
          } catch {
            setFailed(true);
          } finally {
            setPending(false);
          }
        }}
      >
        <input
          className={field}
          id="dictionary-word"
          name="word"
          aria-label={tr("Từ tiếng Nhật hoặc Việt")}
          placeholder={tr("Nhập từ cần tra")}
          maxLength={80}
          required
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.nativeEvent.isComposing || e.keyCode === 229)) e.preventDefault();
          }}
        />
        <Button type="submit" disabled={pending}>
          {pending ? tr("Đang tra…") : tr("Tra")}
        </Button>
      </form>
      <div className="mt-4 divide-y" aria-live="polite">
        {failed ? (
          <p>{tr("Chưa tra được từ. Thử lại khi có mạng.")}</p>
        ) : results === null ? (
          <p>{tr("Tra trong bộ từ mẫu của bài học và thẻ ôn.")}</p>
        ) : results.length ? (
          results.map((card) => (
            <div key={card.id} className="flex items-center justify-between gap-2 py-3">
              <span lang="ja" className="text-xl">
                {card.word}　{card.reading}
              </span>{" "}
              {card.meaning}
            </div>
          ))
        ) : (
          tr("Không tìm thấy từ này trong bộ mẫu.")
        )}
      </div>
    </>
  );
}

function GoalForm() {
  const tr = useI18n();
  const { data, update, open } = useSession();
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        update({ goal: Number(new FormData(e.currentTarget).get("goal")) });
        open(null);
      }}
    >
      <label>
        {tr("Thời gian học mỗi ngày (5–120 phút)")}
        <input
          className={field + " mt-2"}
          type="number"
          min="5"
          max="120"
          required
          name="goal"
          defaultValue={data.goal}
        />
      </label>
      <Button type="submit">{tr("Lưu mục tiêu")}</Button>
    </form>
  );
}

function PanelBody({ panel }: { panel: NonNullable<Panel> }) {
  const tr = useI18n();
  const { data, due, open, update } = useSession();
  const link = (to: string, text: string) => (
    <Link className={buttonVariants({ className: "w-full mt-4" })} href={to} onClick={() => open(null)}>
      {tr(text)}
    </Link>
  );
  const menu = (...items: (keyof typeof icons)[]) =>
    items.map((item) => {
      const Icon = icons[item];
      return (
        <button
          className="flex min-h-12 w-full items-center gap-3 border-b text-left hover:text-accent"
          key={item}
          onClick={() => open(item)}
        >
          <Icon size={18} className="text-ink-blue" />
          {tr(titles[item])}
          <ChevronRight size={16} className="ml-auto text-muted" />
        </button>
      );
    });
  const line = (title: string, content: ReactNode) => (
    <div className="flex min-h-12 items-center justify-between gap-4 border-b">
      {tr(title)}
      {content}
    </div>
  );
  const last = data.attempts.at(-1);

  switch (panel) {
    case "personal":
      return (
        <>
          <div className="mb-3 flex items-center gap-4">
            <span className="art avatar size-14" />
            <p>
              <b>{learner.fullName}</b>
              <br />
              JLPT {learner.level} {tr("· Hồ sơ mẫu")}
            </p>
          </div>
          <Link href="/dang-nhap" className={buttonVariants({variant:"soft",className:"mb-2 w-full"})}>{tr("Đăng nhập Hanami")}</Link>
          {menu("goal", "search", "saved", "mistakes", "stats", "settings", "help")}
        </>
      );
    case "settings":
      return (
        <>
          {(
            [
              ["furigana", "Hiện furigana"],
              ["large", "Chữ Nhật lớn"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex min-h-12 items-center justify-between border-b">
              {tr(label)}
              <input
                type="checkbox"
                checked={data[key]}
                className="size-5 accent-primary"
                onChange={(e) => update({ [key]: e.target.checked })}
              />
            </label>
          ))}
          {menu("goal")}
          <p className="mt-4 text-muted">
            {tr("Tùy chọn được lưu trên trình duyệt này. Câu kiểm tra luôn ẩn gợi ý cách đọc.")}
          </p>
        </>
      );
    case "goal":
      return <GoalForm />;
    case "search":
      return <SearchForm />;
    case "exam":
      return (
        <>
          <p>{tr("Đề thi thử JLPT đang được chuẩn bị. Bạn có thể làm 5 câu kiểm tra cuối bài trước.")}</p>
          {link(stepLinks[3], "Mở bài kiểm tra")}
        </>
      );
    case "saved":
      return data.saved ? (
        <>
          <p>{tr("Đã lưu một từ kèm câu gốc vào bộ thẻ mẫu.")}</p>
          {link(stepLinks[1], "Xem từ đã lưu")}
        </>
      ) : (
        <>
          <p>{tr("Bạn chưa lưu từ nào.")}</p>
          {link(stepLinks[1], "Mở từ vựng")}
        </>
      );
    case "help":
      return (
        <p>
          {tr("Đọc hai lượt thoại, chạm từ được gạch chân rồi làm bài kiểm tra. Khi ôn thẻ, hãy lật thẻ trước khi dùng phím 1–4 để chấm. Đây là bản học thử với dữ liệu mẫu, tiến độ chỉ lưu trong trình duyệt này.")}
        </p>
      );
    case "mistakes":
      return (
        <>
          <p>
            {last?.missed.length
              ? tr("Cần ôn lại {0} câu ở lượt gần nhất.", last.missed.length)
              : tr("Bạn chưa có câu cần ôn lại.")}
          </p>
          {last?.missed.map((id) => (
            <p key={id} className="mt-2">
              {tr("Câu")} {id.split("-").at(-1)}
            </p>
          ))}
          {last && link(stepLinks[3], "Xem lại bài kiểm tra")}
        </>
      );
    case "updates":
      return due ? (
        <>
          <p>{tr("Bạn còn")} {due} {tr("thẻ cần ôn hôm nay.")}</p>
          {link("/on-the", `Ôn ${due} thẻ`)}
        </>
      ) : (
        <p>{tr("Bạn đã ôn hết thẻ. Không còn thông báo mới.")}</p>
      );
    case "stats":
      return (
        <>
          {line("Chuỗi ngày học", <b>{learner.streak} {tr("ngày")}</b>)}
          {line(
            "Thời gian hôm nay",
            <b>
              {learner.minutes}/{data.goal} {tr("phút")}
            </b>,
          )}
          {line("Thẻ đã tự chấm", <b>{Object.keys(data.ratings).length}</b>)}
          {line("Lượt kiểm tra", <b>{data.attempts.length}</b>)}
          <p className="mt-4 text-muted">{tr("Thời gian và chuỗi ngày học là dữ liệu mẫu.")}</p>
        </>
      );
  }
}

export function Panels() {
  const tr = useI18n();
  const { panel, open, panelHistory, back } = useSession();
  // Keep the same content until Base UI unmounts the closing portal.
  const [content, setContent] = useState<NonNullable<Panel>>("personal");
  if (panel && content !== panel) setContent(panel);
  return (
    <Dialog
      open={panel !== null}
      title={tr(titles[content])}
      onClose={() => open(null)}
      onBack={panelHistory.length ? back : undefined}
    >
      <div className="text-sm leading-6">
        <PanelBody panel={content} />
      </div>
    </Dialog>
  );
}
