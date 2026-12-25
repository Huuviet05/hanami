"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState, type ReactNode } from "react";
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
  PanelLeft,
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
import mark from "@/app/icon.svg";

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
  const path = usePathname();
  const { open, due } = useSession();
  return items.map(([label, Icon, dest]) => {
    const contents = (
      <>
        <Icon size={21} />
        <span>{label}</span>
        {dest === "/on-the" && due > 0 && <b className="badge">{due}</b>}
        {dest === "exam" && <LockKeyhole size={15} className="lock ml-auto" />}
      </>
    );
    return dest.startsWith("/") ? (
      <Link
        key={label}
        className="nav-item"
        title={label}
        aria-label={label}
        aria-description={dest === "/on-the" && due ? `${due} thẻ đến hạn` : undefined}
        aria-current={path === dest ? "page" : undefined}
        href={dest}
      >
        {contents}
      </Link>
    ) : (
      <button
        key={label}
        className="nav-item"
        title={label}
        aria-label={dest === "exam" ? "Luyện đề, sắp có" : label}
        onClick={() => open(dest as Panel)}
      >
        {contents}
      </button>
    );
  });
}

function Topbar() {
  const { open, data, ready, update } = useSession();
  const { resolvedTheme, setTheme } = useTheme();
  const night = ready && resolvedTheme === "dark";
  const home = usePathname() === "/";
  return (
    <header className="topbar">
      {home ? (
        <div className="welcome">
          <div className="mobile-brand">
            <Image src={mark} alt="" width={28} height={28} />
            <span>Hanami</span>
          </div>
          <h1>Xin chào, {learner.name}!</h1>
          <p className="flex items-center gap-2 text-sm text-muted">
            <CalendarDays size={16} />
            {dateLabel(learningDate())}
            <span className="max-md:hidden">· Bản mẫu</span>
            <span aria-hidden="true">·</span>
            <Link className="inline-flex min-h-11 items-center font-semibold text-accent hover:underline" href="/dang-nhap">Đăng nhập</Link>
          </p>
        </div>
      ) : (
        <Link href="/" className="flex min-h-11 items-center gap-2 text-sm text-muted hover:text-accent">
          <House size={18} /> Hôm nay
        </Link>
      )}
      <div className="tools">
        <button
          className="streak press"
          aria-label={`Chuỗi ${learner.streak} ngày học`}
          onClick={() => open("stats")}
        >
          <Flame size={22} strokeWidth={2.5} fill="currentColor" />
          {learner.streak} ngày
        </button>
        <span className="h-6 w-px bg-line max-sm:hidden" />
        <Button
          variant="ghost"
          size="icon"
          aria-label={night ? "Chế độ sáng" : "Chế độ tối"}
          onClick={() => setTheme(night ? "light" : "dark")}
        >
          {night ? <Sun /> : <Moon />}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label="Thông báo"
          aria-description={!data.seen ? "Có thông báo chưa đọc" : undefined}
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
          aria-label="Hồ sơ cá nhân"
          onClick={() => open("personal")}
        >
          <span className="art avatar size-10" />
          <ChevronDown size={16} className="max-sm:hidden" />
        </button>
      </div>
    </header>
  );
}

export function Shell({ children, initialCompact }: { children: ReactNode; initialCompact: boolean }) {
  const { offline } = useSession();
  const [compact, setCompact] = useState(initialCompact);
  function toggleSidebar() {
    document.cookie = `hanami-compact=${compact ? 0 : 1}; Path=/; Max-Age=31536000; SameSite=Lax`;
    setCompact(!compact);
  }
  useEffect(() => {
    const key = () => {
      delete document.documentElement.dataset.pointer;
    };
    const pointer = () => {
      document.documentElement.dataset.pointer = "true";
    };
    document.addEventListener("keydown", key, true);
    document.addEventListener("pointerdown", pointer, true);
    return () => {
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("pointerdown", pointer, true);
    };
  }, []);
  return (
    <div className="shell" data-compact={compact}>
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-panel focus:p-3"
        href="#main"
      >
        Đến nội dung
      </a>
      <aside className="sidebar">
        <div className="brand-row">
          <Link href="/" className="brand" aria-label="Hanami">
            <Image src={mark} alt="" width={38} height={38} />
            Hanami
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label={compact ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
            onClick={toggleSidebar}
          >
            <PanelLeft />
          </Button>
        </div>
        <nav aria-label="Học tập">
          <Navigation items={main} />
        </nav>
        <div className="separator" />
        <nav aria-label="Thư viện">
          <Navigation items={library} />
        </nav>
        <div className="mt-auto pt-10">
          <nav aria-label="Tùy chọn">
            <Navigation items={other} />
          </nav>
        </div>
      </aside>
      <div className="page">
        <Topbar />
        {offline && (
          <p role="alert" className="mb-4 text-sm text-accent">
            Chưa lưu trên thiết bị. Hãy kiểm tra quyền lưu dữ liệu của trình duyệt.
          </p>
        )}
        <main id="main">{children}</main>
      </div>
      <nav className="mobile-nav" aria-label="Điều hướng">
        <Navigation items={[...main, ["Cá nhân", UserRound, "personal"]]} />
      </nav>
      <Panels />
    </div>
  );
}
