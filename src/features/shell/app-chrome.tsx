"use client";

import { ArrowUp, Minimize, PanelLeftClose, PanelLeftOpen, Scan } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import mark from "@/app/icon.svg";
import { useI18n } from "@/i18n/client";

function canAnimate() {
  return document.documentElement.hasAttribute("data-pointer") &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// The page can remount on navigation. Retain only the previous marker's
// position, never a copy of the learner's content or their session.
let previous: { y: number; width: number; path: string } | undefined;

function Rail({ children }: { children: ReactNode }) {
  const path = usePathname();
  const rail = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = rail.current!;
    const active = el.querySelector<HTMLElement>('[aria-current="page"], [data-active="true"]');
    const scroller = el.querySelector<HTMLElement>(".rail-scroll");
    if (!active || !el.offsetWidth) {
      previous = undefined;
      return;
    }
    if (scroller?.contains(active)) {
      const rect = active.getBoundingClientRect();
      const view = scroller.getBoundingClientRect();
      if (rect.bottom > view.bottom) scroller.scrollTop += rect.bottom - view.bottom;
      if (rect.top < view.top) scroller.scrollTop -= view.top - rect.top;
    }
    const y = active.getBoundingClientRect().top;
    if (previous && previous.path !== path && previous.width === el.offsetWidth && canAnimate()) {
      const dy = previous.y - y;
      if (dy && Math.abs(dy) < el.clientHeight) {
        active.animate([{ transform: "translateY(" + dy + "px)" }, { transform: "translateY(0)" }],
          { duration: 250, easing: getComputedStyle(el).getPropertyValue("--ease-soft"), pseudoElement: "::before" });
      }
    }
    previous = { y, width: el.offsetWidth, path };
  }, [path]);
  return <aside id="study-rail" ref={rail} className="sidebar">{children}</aside>;
}

export function AppChrome({ children, initialCompact, sidebar, mobile, actions, preview = false, intro }: {
  children: ReactNode;
  initialCompact: boolean;
  sidebar?: ReactNode;
  mobile?: ReactNode;
  actions: ReactNode;
  preview?: boolean;
  intro?: ReactNode;
}) {
  const tr = useI18n();
  const path = usePathname();
  const [compact, setCompact] = useState(initialCompact);
  const [focus, setFocus] = useState(false);
  const main = useRef<HTMLElement>(null);
  const slide = useRef<Animation | null>(null);
  const header = useRef<HTMLElement>(null);
  const top = useRef<HTMLButtonElement>(null);
  const canFocus = /^\/(on-the|bo-tu-vung|luot-hoc|luyen-nghe|luyen-tap|thu-vien|bai-hoc|jlpt|bang-chu|ngu-phap)(\/|$)/.test(path);
  const focused = canFocus && focus;

  useEffect(() => {
    const bar = header.current!;
    const up = top.current!;
    function measure() {
      bar.toggleAttribute("data-scrolled", window.scrollY > 6);
      up.hidden = window.scrollY < Math.max(520, window.innerHeight);
    }
    measure();
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, []);

  function toggleRail() {
    const content = main.current!;
    const left = content.getBoundingClientRect().left;
    slide.current?.cancel();
    content.removeAttribute("data-sliding");
    document.cookie = "hanami-compact=" + (compact ? 0 : 1) + "; Path=/; Max-Age=31536000; SameSite=Lax";
    flushSync(() => setCompact(!compact));
    if (canAnimate()) {
      const dx = left - content.getBoundingClientRect().left;
      content.setAttribute("data-sliding", "");
      slide.current = content.animate([{ transform: "translateX(" + dx + "px)" }, { transform: "none" }],
        { duration: 250, easing: getComputedStyle(content).getPropertyValue("--ease-soft") });
      slide.current.onfinish = () => content.removeAttribute("data-sliding");
    }
  }
  const railLabel = compact ? tr("Mở rộng thanh bên") : tr("Thu gọn thanh bên");
  const focusLabel = focused ? tr("Thoát chế độ tập trung") : tr("Chế độ tập trung");
  return (
    <div className="app-shell" data-compact={compact} data-focus={focused} data-nav={!!sidebar}>
      <a className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-panel focus:p-3" href="#main">
        {tr("Đến nội dung")}
      </a>
      <header className="site-header" ref={header}>
        <div className="brand-row">
          <Link href="/" className="brand" aria-label={tr("Hanami · Trang chủ")}>
            <Image src={mark} alt="" width={35} height={35} />
            <span>Hanami</span>
          </Link>
          {sidebar && <button className="chrome-btn rail-toggle press" aria-controls="study-rail"
            aria-expanded={!compact} aria-label={railLabel} title={railLabel} onClick={toggleRail}>
            {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
          </button>}
        </div>
        <div className="site-actions">
          {canFocus && <button className="chrome-btn focus-toggle press" aria-label={focusLabel}
            title={focusLabel} aria-pressed={focused} onClick={() => setFocus(!focus)}>
            {focused ? <Minimize /> : <Scan />} {focused && <span>{focusLabel}</span>}
          </button>}
          <div className="tools">{actions}</div>
        </div>
      </header>
      {sidebar && <Rail>{sidebar}</Rail>}
      <div className={preview ? "page" : "account hanami-frame"}>
        {intro}
        <main id="main" tabIndex={-1} ref={main} className="page-enter">{children}</main>
      </div>
      {mobile}
      <button hidden className="back-to-top chrome-btn press" ref={top} title={tr("Về đầu trang")}
        aria-label={tr("Về đầu trang")} onClick={() => {
          main.current?.focus({ preventScroll: true });
          window.scrollTo({ top: 0, behavior: canAnimate() ? "smooth" : "instant" });
        }}>
        <ArrowUp />
      </button>
    </div>
  );
}
