"use client";

import { Popover } from "@base-ui/react/popover";
import { Activity, Bell, Check, ChevronDown, Flame, Layers, LibraryBig, NotebookPen,
  Settings, Target, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useI18n } from "@/i18n/client";
import { LanguageMenu } from "@/i18n/language-menu";
import type { TodayDashboard } from "@/features/dashboard/today-model";
import { AppChrome } from "@/features/shell/app-chrome";
import { MobileNav, StudyNav } from "@/features/study/navigation";
import { LogoutButton } from "./logout-button";
import { editorial, roles, type Role } from "./model";
import { ThemeSwitch } from "./theme";

type Summary = {
  days: TodayDashboard["study"]["week_days"];
  streak: number;
  due: number;
  errors: number;
};

function Tool({ label, icon, children, className = "chrome-btn" }: {
  label: string; icon: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger aria-label={label} title={label} className={className + " press"}>
        {icon}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={12} collisionPadding={12} className="z-40">
          <Popover.Popup className="chrome-panel">
            <Popover.Title>{label}</Popover.Title>
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

function StreakTool({ data }: { data: Summary }) {
  const tr = useI18n();
  const { streak, days } = data;
  return <>
    <Tool className="streak" label={tr("Chuỗi {0} ngày học", streak)}
      icon={<><Flame fill="currentColor" /><b>{streak}</b><span>{tr.locale === "en" && streak === 1 ? "day" : tr("ngày")}</span></>}>
      <p className="panel-caption">{tr("Hoạt động 7 ngày")}</p>
      <div className="streak-week">
        {days.map(day => {
          const date = new Date(day.day + "T12:00:00Z");
          return <div key={day.day} data-studied={day.seconds > 0} title={day.day}
            aria-label={day.day + " · " + tr.duration(day.minutes + " phút")}>
            {date.toLocaleDateString(tr.locale, { weekday: "narrow", timeZone: "UTC" })}
            <b>{day.seconds > 0 ? <Check size={15} /> : date.getUTCDate()}</b>
          </div>;
        })}
      </div>
      <Link href="/thong-ke" className="panel-row"><Activity />{tr("Thống kê")}</Link>
    </Tool>
    <span className="tool-divider" />
  </>;
}

function Notices({ data }: { data: Summary }) {
  const tr = useI18n();
  const { due, errors } = data;
  return (
    <Tool label={tr("Thông báo")} icon={<><Bell />{(due > 0 || errors > 0) && <i className="notice-dot" />}</>}>
      {due > 0 && <Link href="/on-the?all=1" className="panel-row" prefetch={false}>
        <Layers />{tr("{0} thẻ đến hạn", due)}
      </Link>}
      {errors > 0 && <Link href="/so-loi" className="panel-row"><NotebookPen />{tr("Sửa {0} lỗi", errors)}</Link>}
      {!errors && !due && <p className="panel-caption">{tr("Bạn đã ôn hết thẻ và lỗi đến hạn.")}</p>}
    </Tool>
  );
}

export function AccountChrome({ children, role, initialCompact, initial, summary }: {
  children: ReactNode; role?: Role; initialCompact: boolean; initial?: string; summary?: Summary;
}) {
  const tr = useI18n();
  const path = usePathname();
  const [progress, setProgress] = useState<Summary>();
  const data = summary ?? progress;
  const staff = !!role && editorial(role);
  const loadProgress = !!role && !summary && path !== "/muc-tieu" && path !== "/dang-nhap";
  const showNav = !!role || path === "/bo-tu-vung" || path === "/on-the" || path === "/ngu-phap" || path.startsWith("/ngu-phap/");
  const nav = { signedIn: !!role, staff, due: data?.due };
  // Keep course rendering independent of the dashboard. Only the signed-in
  // learner can request these counts, and no data is persisted in the browser.
  useEffect(() => {
    if (!loadProgress) return;
    let abort: AbortController | undefined;
    let timer: number | undefined;
    async function refresh() {
      abort?.abort();
      abort = new AbortController();
      const { signal } = abort;
      try {
        const res = await fetch("/api/v1/today", { cache: "no-store", signal });
        if (!res.ok) return;
        const { study, cards, mistakes }: TodayDashboard = await res.json();
        if (!signal.aborted) setProgress({
          days: study.week_days, streak: study.streak_days, due: cards.due_review, errors: mistakes.needs_review,
        });
      } catch { /* Study and navigation remain available offline. */ }
    }
    function afterReview() {
      window.clearTimeout(timer);
      timer = window.setTimeout(refresh, 800);
    }
    void refresh();
    window.addEventListener("hanami:reviewed", afterReview);
    return () => {
      window.clearTimeout(timer);
      abort?.abort();
      window.removeEventListener("hanami:reviewed", afterReview);
    };
  }, [loadProgress, path]);

  return (
    <AppChrome initialCompact={initialCompact}
      sidebar={showNav && <StudyNav {...nav} />}
      mobile={showNav && <MobileNav {...nav} />}
      actions={<>
        {role && data && <StreakTool data={data} />}
        <LanguageMenu />
        <ThemeSwitch />
        {role && data && <Notices data={data} />}
        {loadProgress && !data && <span aria-hidden="true" className="w-11" />}
        {role ? <Tool className="profile-tool" label={tr("Hồ sơ cá nhân")} icon={<>
          <span className="profile-initial">{initial ?? <UserRound />}</span><ChevronDown size={15} />
        </>}>
          <p className="panel-caption">{tr(roles[role])}</p>
          <Link className="panel-row" href="/cai-dat"><Settings />{tr("Cài đặt tài khoản")}</Link>
          <Link className="panel-row" href="/muc-tieu"><Target />{tr("Mục tiêu hôm nay")}</Link>
          {staff && <>
            <Link className="panel-row" href="/quan-tri/hoc-lieu"><LibraryBig />{tr("Quản lý học liệu")}</Link>
            <Link className="panel-row" href="/quan-tri/he-thong"><Activity />{tr("Giám sát hệ thống")}</Link>
          </>}
          <LogoutButton />
        </Tool> : path !== "/dang-nhap" && <Link className="login-link" href="/dang-nhap">{tr("Đăng nhập")}</Link>}
      </>}>
      {children}
    </AppChrome>
  );
}
