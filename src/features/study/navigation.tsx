"use client";
import { useEffect, useRef, useState, type ReactNode, type KeyboardEvent } from "react";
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
  House,
  Languages,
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
  ["/bo-the", "Bộ thẻ", Layers],
  ["/jlpt", "JLPT N5 rút gọn", Target],
  ["/bang-chu", "Bảng chữ", Grid2X2],
  ["/tra-tu", "Tra từ", Search],
  ["/ngu-phap", "Ngữ pháp", Languages],
  ["/cai-dat", "Cài đặt", Settings],
] as const;

const mobilePrimary = primaryDesktop.slice(0, 4);
const mobileMore = [primaryDesktop[4], primaryDesktop[5], ...secondaryItems] as const;

function isRouteActive(path: string, href: string) {
  if (href === "/") return path === "/";
  if (href === "/bai-hoc" && path.startsWith("/luot-hoc/")) return true;
  if (href === "/luyen-tap" && path === "/jlpt") return true;
  if (href === "/on-the" && path === "/bo-the") return true;
  return path === href || path.startsWith(href + "/");
}

const closed = { opacity: 0, y: -4, scale: 0.985 };

function menuItems(wrapper: HTMLDivElement) {
  return Array.from(wrapper.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]')).filter(
    (link) => link.getClientRects().length,
  );
}

function ToolsPanel({ children }: { children: ReactNode }) {
  const present = useIsPresent();
  const animate = usePointerMotion();
  return (
    <motion.div
      id="nav-tools-menu"
      className="nav-menu-panel surface"
      role="menu"
      aria-label="Công cụ học tập"
      inert={!present}
      initial={animate ? closed : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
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
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(path);
  const wrapRef = useRef<HTMLDivElement>(null);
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
      <nav aria-label="Không gian học" className="learn-nav learn-nav-desktop">
        {primaryDesktop.map(([href, title, Icon]) => (
          <Link href={href} key={href} aria-current={isRouteActive(path, href) ? "page" : undefined}>
            <Icon size={18} />
            {title}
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
          <ChevronDown size={18} />
          Công cụ
        </button>
      </nav>

      <nav aria-label="Điều hướng di động" className="learn-nav learn-nav-mobile">
        {mobilePrimary.map(([href, title, Icon]) => (
          <Link href={href} key={href} aria-current={isRouteActive(path, href) ? "page" : undefined}>
            <Icon size={18} />
            <span>{title}</span>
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
          <span>Thêm</span>
        </button>
      </nav>

      <AnimatePresence initial={false} custom={animate}>
        {open && (
          <ToolsPanel key="tools">
            <div className="nav-menu-desktop-list">
              {secondaryItems.map(([href, title, Icon]) => (
                <Link
                  key={href}
                  href={href}
                  role="menuitem"
                  aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}
                  onClick={() => setOpen(false)}
                >
                  <Icon size={17} />
                  {title}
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
                  {title}
                </Link>
              ))}
            </div>
          </ToolsPanel>
        )}
      </AnimatePresence>
    </div>
  );
}
