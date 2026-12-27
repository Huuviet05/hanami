"use client";
import { useI18n } from "@/i18n/client";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type KeyboardEvent, type RefObject } from "react";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { usePointerMotion } from "@/components/ui/motion-provider";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  Grid2X2,
  LayoutGrid,
  House,
  Headphones,
  Languages,
  Library,
  Layers,
  Menu,
  NotebookPen,
  Search,
  Settings,
  Target,
  X,
} from "lucide-react";

const primaryDesktop = [
  ["/", "Hôm nay", House],
  ["/bai-hoc", "Bài học", BookOpen],
  ["/on-the", "Ôn thẻ", Layers],
  ["/luyen-tap", "Luyện tập", ClipboardCheck],
  ["/so-loi", "Sổ lỗi", NotebookPen],
  ["/thong-ke", "Thống kê", BarChart3],
] as const;

const secondaryItems = [
  ["/bo-tu-vung", "Bộ từ vựng", BookOpen],
  ["/bang-chu", "Bảng chữ", Grid2X2],
  ["/bo-the", "Bộ thẻ", Layers],
  ["/tra-tu", "Tra từ", Search],
  ["/lo-trinh/n3", "Lộ trình N3", Headphones],
  ["/ngu-phap", "Ngữ pháp", Languages],
  ["/thu-vien", "Thư viện cá nhân", Library],
  ["/jlpt", "JLPT N5 rút gọn", Target],
  ["/cai-dat", "Cài đặt", Settings],
] as const;

const mobilePrimary = primaryDesktop.slice(0, 4);
const mobileMore = [primaryDesktop[4], primaryDesktop[5], ...secondaryItems] as const;

function isRouteActive(path: string, href: string) {
  if (href === "/lo-trinh/n3" && path.startsWith("/luyen-nghe/")) return true;
  if (href === "/") return path === "/";
  if (href === "/bai-hoc" && path.startsWith("/luot-hoc/")) return true;
  if (href === "/luyen-tap" && path === "/jlpt") return true;
  if (href === "/on-the" && path === "/bo-the") return true;
  if (href === "/bai-hoc" && path.startsWith("/bo-tu-vung")) return false;
  return path === href || path.startsWith(href + "/");
}

type Ink = { x: number; w: number };
const lastInk: Record<string, Ink | undefined> = {};

/**
 * Thanh chỉ báo mục đang chọn trượt từ vị trí của trang trước sang trang này.
 * Thanh điều hướng được dựng lại ở mỗi trang nên vị trí cũ được nhớ ở cấp module.
 */
function useNavInk(ref: RefObject<HTMLElement | null>, key: string, path: string) {
  const { locale } = useI18n();
  useLayoutEffect(() => {
    const nav = ref.current;
    const ink = nav?.querySelector<HTMLElement>(".nav-ink");
    if (!nav || !ink) return;
    nav.dataset.ink = "1";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function place(animateFrom: Ink | undefined) {
      const active = nav!.querySelector<HTMLElement>('a[aria-current="page"], .learn-nav-more[data-active="true"]');
      if (!active || !active.offsetWidth) {
        ink!.style.opacity = "0";
        return;
      }
      const target = { x: active.offsetLeft, w: active.offsetWidth };
      ink!.style.opacity = "1";
      const at = (v: Ink) => `translateX(${v.x}px) scaleX(${v.w})`;
      const pointer = document.documentElement.hasAttribute("data-pointer");
      if (animateFrom && pointer && !reduce && (animateFrom.x !== target.x || animateFrom.w !== target.w)) {
        ink!.style.transition = "none";
        ink!.style.transform = at(animateFrom);
        void ink!.offsetWidth;
        ink!.style.transition = "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)";
      } else {
        ink!.style.transition = "none";
      }
      ink!.style.transform = at(target);
      lastInk[key] = target;
    }
    place(lastInk[key]);
    const observer = new ResizeObserver(() => place(undefined));
    observer.observe(nav);
    return () => observer.disconnect();
  }, [ref, key, path, locale]);
}
const closed = { opacity: 0, y: -8, scale: 0.96 };

function menuItems(wrapper: HTMLDivElement) {
  return Array.from(wrapper.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]')).filter(
    (link) => link.getClientRects().length,
  );
}

function ToolsPanel({ children }: { children: ReactNode }) {
  const tr = useI18n();
  const present = useIsPresent();
  const animate = usePointerMotion();
  return (
    <motion.div
      id="nav-tools-menu"
      className="nav-menu-panel surface"
      role="menu"
      aria-label={tr("Công cụ học tập")}
      inert={!present}
      initial={animate ? closed : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
      variants={{
        close: (enabled: boolean) =>
          enabled
            ? { ...closed, transition: { duration: 0.12, ease: "easeOut" } }
            : { opacity: 0, transition: { duration: 0 } },
      }}
      exit="close"
    >
      {children}
    </motion.div>
  );
}

export function StudyNav() {
  const tr = useI18n();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(path);
  const wrapRef = useRef<HTMLDivElement>(null);
  const desktopRef = useRef<HTMLElement>(null);
  const mobileRef = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const animate = usePointerMotion();

  if (lastPath !== path) {
    setLastPath(path);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    if (wrapRef.current && !document.documentElement.dataset.pointer) {
      menuItems(wrapRef.current)[0]?.focus();
    }
    function dismiss(e: Event) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);

  useNavInk(desktopRef, "desktop", path);
  useNavInk(mobileRef, "mobile", path);

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && open) {
      setOpen(false);
      trigger.current?.focus();
      return;
    }
    if (!open || !["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const items = menuItems(event.currentTarget);
    if (!items.length) return;
    event.preventDefault();
    const index = items.findIndex((link) => link === event.target);
    const last = items.length - 1;
    const targets = {
      Home: 0,
      End: last,
      ArrowUp: index <= 0 ? last : index - 1,
      ArrowDown: (index + 1) % items.length,
    };
    items[targets[event.key as keyof typeof targets]].focus();
  }

  function toggle(button: HTMLButtonElement) {
    trigger.current = button;
    setOpen((v) => !v);
  }

  const secondaryActive = secondaryItems.some(([href]) => path === href || path.startsWith(href + "/"));
  const mobileMoreActive = mobileMore.some(([href]) => path === href || path.startsWith(href + "/"));

  return (
    <div ref={wrapRef} className="learn-nav-wrap" onKeyDown={navigate}>
      <nav ref={desktopRef} aria-label={tr("Không gian học")} className="learn-nav learn-nav-desktop">
        {primaryDesktop.map(([href, title, Icon]) => (
          <Link href={href} key={href} aria-current={isRouteActive(path, href) ? "page" : undefined}>
            <Icon size={18} />
            {tr(title)}
          </Link>
        ))}
        <button
          type="button"
          className="learn-nav-more"
          aria-expanded={open}
          aria-controls="nav-tools-menu"
          data-active={secondaryActive ? "true" : undefined}
          aria-haspopup="menu"
          onClick={(e) => toggle(e.currentTarget)}
        >
          <LayoutGrid size={17} />
          {tr("Công cụ")}
          <ChevronDown size={15} />
        </button>
        <span className="nav-ink" aria-hidden="true" />
      </nav>

      <nav ref={mobileRef} aria-label={tr("Điều hướng di động")} className="learn-nav learn-nav-mobile">
        {mobilePrimary.map(([href, title, Icon]) => (
          <Link href={href} key={href} aria-current={isRouteActive(path, href) ? "page" : undefined}>
            <Icon size={18} />
            <span>{tr(title)}</span>
          </Link>
        ))}
        <button
          type="button"
          className="learn-nav-more"
          aria-expanded={open}
          aria-controls="nav-tools-menu"
          data-active={mobileMoreActive ? "true" : undefined}
          aria-haspopup="menu"
          onClick={(e) => toggle(e.currentTarget)}
        >
          {open ? <X size={18} /> : <Menu size={18} />}
          <span>{tr("Thêm")}</span>
        </button>
        {/* Keep the previous marker width inside the bar until ResizeObserver catches up. */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-clip">
          <span className="nav-ink" />
        </span>
      </nav>

      <AnimatePresence initial={false} custom={animate}>
        {open && (
          <ToolsPanel key="tools">
            <div className="nav-menu-desktop-list">
              <div className="nav-menu-titles" aria-hidden="true">
                <span>{tr("Học tập")}</span><span>{tr("Tra cứu & luyện thi")}</span>
              </div>
              {secondaryItems.map(([href, title, Icon]) => (
                <Link
                  key={href}
                  href={href}
                  role="menuitem"
                  aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}
                  onClick={() => setOpen(false)}
                >
                  <span className="nav-tool-icon"><Icon size={18} /></span>
                  {tr(title)}
                </Link>
              ))}
            </div>
            <div className="nav-menu-mobile-list">
              {mobileMore.map(([href, title, Icon]) => (
                <Link
                  key={href}
                  href={href}
                  role="menuitem"
                  aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}
                  onClick={() => setOpen(false)}
                >
                  <Icon size={17} />
                  {tr(title)}
                </Link>
              ))}
            </div>
          </ToolsPanel>
        )}
      </AnimatePresence>
    </div>
  );
}
