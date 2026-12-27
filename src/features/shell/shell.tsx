"use client";

import { useI18n } from "@/i18n/client";
import { AppChrome } from "./app-chrome";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { type ReactNode } from "react";
import {
  BarChart3,
  Bell,
  BookOpen,
  Bookmark,
  CalendarDays,
  ChevronDown,
  CircleHelp,
  ClipboardList,
  Flame,
  House,
  Layers,
  LockKeyhole,
  Moon,
  NotebookPen,
  Search,
  Settings,
  Sun,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import { dateLabel, learner, learningDate } from "@/features/dashboard/data";
import { lessonPath } from "@/features/lesson/model";
import { useSession, type Panel } from "@/features/progress/store";
import { Button } from "@/components/ui/button";
import { Panels } from "./panels";
import { LanguageMenu } from "@/i18n/language-menu";

type Nav = [string, LucideIcon, NonNullable<Panel> | `/${string}`];
const main: Nav[] = [
  ["Hôm nay", House, "/"],
  ["Học", BookOpen, lessonPath],
  ["Ôn thẻ", Layers, "/on-the"],
  ["Luyện đề", ClipboardList, "exam"],
];
const library: Nav[] = [
  ["Tra từ", Search, "search"],
  ["Đã lưu", Bookmark, "saved"],
  ["Sổ lỗi", NotebookPen, "mistakes"],
  ["Thống kê", BarChart3, "stats"],
];
const other: Nav[] = [
  ["Trợ giúp", CircleHelp, "help"],
  ["Cài đặt", Settings, "settings"],
];

function Navigation({ items }: { items: Nav[] }) {
  const tr = useI18n();
  const path = usePathname();
  const { open, due } = useSession();
  return items.map(([label, Icon, dest]) => {
    const contents = (
      <>
        <Icon size={21} />
        <span>{tr(label)}</span>
        {dest === "/on-the" && due > 0 && <b className="badge">{due}</b>}
        {dest === "exam" && <LockKeyhole size={15} className="lock ml-auto" />}
      </>
    );
    return dest.startsWith("/") ? (
      <Link
        key={label}
        className="nav-item"
        title={tr(label)}
        aria-label={tr(label)}
        aria-description={dest === "/on-the" && due ? tr("{0} thẻ đến hạn", due) : undefined}
        aria-current={path === dest ? "page" : undefined}
        href={dest}
      >
        {contents}
      </Link>
    ) : (
      <button
        key={label}
        className="nav-item"
        title={tr(label)}
        aria-label={dest === "exam" ? tr("Luyện đề, sắp có") : tr(label)}
        onClick={() => open(dest as Panel)}
      >
        {contents}
      </button>
    );
  });
}

function Topbar() {
  const tr = useI18n();
  const { open, data, ready, update } = useSession();
  const { resolvedTheme, setTheme } = useTheme();
  const night = ready && resolvedTheme === "dark";
  return (
    <>
      <button
        className="streak press"
        aria-label={tr("Chuỗi {0} ngày học", learner.streak)}
        onClick={() => open("stats")}
      >
        <Flame size={22} strokeWidth={2.5} fill="currentColor" />
        <b>{learner.streak}</b><span>{tr("ngày")}</span>
      </button>
      <span className="tool-divider" />
      <LanguageMenu />
      <Button
        variant="ghost"
        size="icon"
        aria-label={night ? tr("Chế độ sáng") : tr("Chế độ tối")}
        onClick={() => setTheme(night ? "light" : "dark")}
      >
        {night ? <Sun /> : <Moon />}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="relative"
        aria-label={tr("Thông báo")}
        aria-description={!data.seen ? tr("Có thông báo chưa đọc") : undefined}
        onClick={() => {
          open("updates");
          update({ seen: true });
        }}
      >
        <Bell />
        {!data.seen && (
          <span className="absolute top-2.5 right-2.5 size-2 rounded-full bg-primary ring-2 ring-background" />
        )}
      </Button>
      <button
        className="press flex min-h-11 min-w-11 items-center justify-center gap-2"
        aria-label={tr("Hồ sơ cá nhân")}
        onClick={() => open("personal")}
      >
        <span className="art avatar size-10" />
        <ChevronDown size={16} className="max-sm:hidden" />
      </button>
    </>
  );
}

export function Shell({ children, initialCompact }: { children: ReactNode; initialCompact: boolean }) {
  const tr = useI18n();
  const { offline } = useSession();
  const home = usePathname() === "/";
  return (
    <AppChrome preview initialCompact={initialCompact} actions={<Topbar />}
      sidebar={<div className="preview-rail">
        <div className="rail-scroll">
          <nav aria-label={tr("Học tập")}><Navigation items={main} /></nav>
          <div className="separator" />
          <nav aria-label={tr("Thư viện")}><Navigation items={library} /></nav>
        </div>
        <nav className="rail-footer" aria-label={tr("Tùy chọn")}><Navigation items={other} /></nav>
      </div>}
      mobile={<nav className="mobile-nav" aria-label={tr("Điều hướng")}>
        <Navigation items={[...main, ["Thêm", UserRound, "personal"]]} />
      </nav>}
      intro={home && (
        <div className="welcome">
          <h1>{tr("Xin chào,")} {learner.name}!</h1>
          <p className="flex items-center gap-2 text-sm text-muted">
            <CalendarDays size={16} />
            {dateLabel(learningDate(), tr.locale)}
            <span className="max-md:hidden">{tr("· Bản mẫu")}</span>
            <span aria-hidden="true">·</span>
            <Link className="inline-flex min-h-11 items-center font-semibold text-accent hover:underline" href="/dang-nhap">{tr("Đăng nhập")}</Link>
          </p>
        </div>
      )}>
      {offline && (
        <p role="alert" className="mb-4 text-sm text-accent">
          {tr("Chưa lưu trên thiết bị. Hãy kiểm tra quyền lưu dữ liệu của trình duyệt.")}
        </p>
      )}
      {children}
      <Panels />
    </AppChrome>
  );
}
