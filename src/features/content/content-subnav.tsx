"use client";
import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, FileUp, FolderOpen, History, Library } from "lucide-react";

const TABS = [
  { href: "/quan-tri/hoc-lieu", label: "Bài học", Icon: BookOpen, exact: true },
  { href: "/quan-tri/hoc-lieu/thu-vien", label: "Thư viện", Icon: Library, exact: false },
  { href: "/quan-tri/hoc-lieu/nhap", label: "Nhập hàng loạt", Icon: FileUp, exact: false },
  { href: "/quan-tri/hoc-lieu/lich-su-nhap", label: "Lịch sử nhập", Icon: History, exact: false },
  { href: "/quan-tri/hoc-lieu/tai-nguyen", label: "Tài nguyên", Icon: FolderOpen, exact: false },
];

export function ContentSubnav() {
  const tr = useI18n();
  const pathname = usePathname();
  return (
    <nav className="content-subnav" aria-label={tr("Điều hướng Kho học liệu")}>
      {TABS.map(({ href, label, Icon, exact }) => {
        const active = exact
          ? pathname === href ||
            pathname.startsWith("/quan-tri/hoc-lieu/tao-moi") ||
            (/^\/quan-tri\/hoc-lieu\/[0-9a-f-]{8,}/.test(pathname) &&
              !pathname.startsWith("/quan-tri/hoc-lieu/thu-vien") &&
              !pathname.startsWith("/quan-tri/hoc-lieu/nhap") &&
              !pathname.startsWith("/quan-tri/hoc-lieu/lich-su-nhap") &&
              !pathname.startsWith("/quan-tri/hoc-lieu/tai-nguyen"))
          : pathname === href || pathname.startsWith(href + "/");
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}>
            <Icon size={16} aria-hidden="true" />
            <span>{tr(label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
