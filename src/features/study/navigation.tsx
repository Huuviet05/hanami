"use client";
import { useEffect, useRef, useState } from "react";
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

export function StudyNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(path);
  const wrapRef = useRef<HTMLDivElement>(null);

  if (lastPath !== path) {
    setLastPath(path);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const secondaryActive = secondaryItems.some(([href]) => path === href || path.startsWith(href + "/"));
  const mobileMoreActive = mobileMore.some(([href]) => path === href || path.startsWith(href + "/"));

  return (
    <div ref={wrapRef} className="learn-nav-wrap">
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
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={18} /> : <ChevronDown size={18} />}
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
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X size={18} /> : <Menu size={18} />}
          <span>Thêm</span>
        </button>
      </nav>

      {open && (
        <div id="nav-tools-menu" className="nav-menu-panel surface" role="menu">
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
        </div>
      )}
    </div>
  );
}
