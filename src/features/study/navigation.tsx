"use client";

import { Menu } from "@base-ui/react/menu";
import { Popover } from "@base-ui/react/popover";
import {
  BarChart3, BookOpen, BookOpenText, ChevronRight, CircleHelp, ClipboardCheck, Grid2X2,
  Headphones, House, Languages, Layers, LayoutGrid, Library, LibraryBig, Menu as MenuIcon,
  NotebookPen, Search, Settings, Target, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useI18n } from "@/i18n/client";

type Destination = readonly [string, string, LucideIcon];
const primary: Destination[] = [
  ["/", "Hôm nay", House],
  ["/bai-hoc", "Bài học", BookOpen],
  ["/on-the", "Ôn thẻ", Layers],
  ["/luyen-tap", "Luyện tập", ClipboardCheck],
];
const listening: Destination = ["/lo-trinh/n3", "Luyện nghe", Headphones];
const exam: Destination = ["/jlpt", "Tra cứu JLPT", Target];
const vocabulary: Destination = ["/bo-tu-vung", "Bộ từ vựng", BookOpenText];
const lookup: Destination = ["/tra-tu", "Tra từ", Search];
const library: Destination = ["/thu-vien", "Thư viện cá nhân", Library];
const mistakes: Destination = ["/so-loi", "Sổ lỗi", NotebookPen];
const stats: Destination = ["/thong-ke", "Thống kê", BarChart3];
const settings: Destination = ["/cai-dat", "Cài đặt", Settings];
const admin: Destination = ["/quan-tri/hoc-lieu", "Quản lý học liệu", LibraryBig];
const tools: Destination[] = [
  ["/bang-chu", "Bảng chữ", Grid2X2],
  ["/ngu-phap", "Ngữ pháp", Languages],
  ["/bo-the", "Bộ thẻ", Layers],
];
const mobileMore = [vocabulary, lookup, ...tools, listening, exam, library, mistakes, stats, settings];
const guest: Destination[] = [vocabulary, ["/ngu-phap", "Ngữ pháp", Languages], primary[2], ["/bo-tu-vung#lookup", "Tra từ", Search]];

function current(path: string, href: string) {
  if (href === "/lo-trinh/n3" && path.startsWith("/luyen-nghe/")) return true;
  if (href === "/bai-hoc" && path.startsWith("/luot-hoc/")) return true;
  if (href === "/quan-tri/hoc-lieu") return path.startsWith("/quan-tri/");
  return path === href || path.startsWith(href + "/");
}

function Links({ items, due }: { items: Destination[]; due?: number }) {
  const path = usePathname();
  const tr = useI18n();
  return items.map(([href, name, Icon]) => href === path + "#lookup" ? (
    <a className="nav-item" key={href} href="#lookup" title={tr(name)} aria-label={tr(name)}>
      <Icon size={21} /><span>{tr(name)}</span>
    </a>
  ) : (
    <Link className="nav-item" key={href} href={href} prefetch={false}
      aria-current={current(path, href) ? "page" : undefined}
      title={tr(name)} aria-label={tr(name)}
      aria-description={href === "/on-the" && due ? tr("{0} thẻ đến hạn", due) : undefined}>
      <Icon size={21} />
      <span>{tr(name)}</span>
      {href === "/on-the" && !!due && <b className="badge">{due}</b>}
      {href === "/lo-trinh/n3" && <small className="rail-level">N3</small>}
    </Link>
  ));
}

function Toolbox({ mobile = false, staff }: { mobile?: boolean; staff?: boolean }) {
  const tr = useI18n();
  const path = usePathname();
  const items = mobile ? (staff ? [...mobileMore, admin] : mobileMore) : tools;
  const label = mobile ? tr("Thêm") : tr("Công cụ");
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className="nav-item learn-nav-more" title={label} aria-label={label}
        data-active={items.some(([href]) => current(path, href)) || undefined}>
        {mobile ? <MenuIcon size={21} /> : <LayoutGrid size={21} />}
        <span>{label}</span>
        {!mobile && <ChevronRight className="rail-arrow" size={16} />}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner side={mobile ? "top" : "right"} align={mobile ? "end" : "start"}
          sideOffset={mobile ? 10 : 16} collisionPadding={10} className="z-40">
          <Menu.Popup className={"chrome-panel nav-menu-panel" + (mobile ? " mobile-more" : "")}
            aria-label={tr("Công cụ học tập")}>
            {items.map(([href, name, Icon]) => (
              <Menu.LinkItem key={href} render={<Link href={href} prefetch={false} />}
                aria-current={current(path, href) ? "page" : undefined} className="panel-row">
                <Icon size={19} />{tr(name)}{href === "/lo-trinh/n3" && " N3"}
              </Menu.LinkItem>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

function Help() {
  const tr = useI18n();
  return (
    <Popover.Root>
      <Popover.Trigger className="nav-item" aria-label={tr("Trợ giúp")} title={tr("Trợ giúp")}>
        <CircleHelp size={21} /><span>{tr("Trợ giúp")}</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={10} collisionPadding={12} className="z-40">
          <Popover.Popup className="chrome-panel help-panel">
            <Popover.Title>{tr("Trợ giúp")}</Popover.Title>
            <p>{tr("Chọn một bài trong Bộ từ vựng để học. Lật thẻ trước khi tự chấm.")}</p>
            <p>{tr("Nhấn phím cách để lật, phím 1–4 để tự chấm. Nhấn Esc để đóng bảng đang mở.")}</p>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

type NavProps = { signedIn: boolean; staff: boolean; due?: number };

export function StudyNav({ signedIn, staff, due }: NavProps) {
  const tr = useI18n();
  return (
    <nav className="learn-nav-desktop" aria-label={tr("Không gian học")}>
      <div className="rail-scroll">
        <Links items={signedIn ? [...primary, listening, exam] : guest} due={due} />
        {signedIn && <>
          <div className="separator" />
          <Links items={[vocabulary, lookup, library, mistakes, stats]} />
          <Toolbox />
          {staff && <Links items={[admin]} />}
        </>}
      </div>
      <div className="rail-footer">
        <Help />
        {signedIn && <Links items={[settings]} />}
      </div>
    </nav>
  );
}

export function MobileNav({ signedIn, staff, due }: NavProps) {
  const tr = useI18n();
  return (
    <nav className="mobile-nav learn-nav-mobile" aria-label={tr("Điều hướng di động")}>
      <Links items={signedIn ? primary : guest} due={due} />
      {signedIn ? <Toolbox mobile staff={staff} /> : <Help />}
    </nav>
  );
}
