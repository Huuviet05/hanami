"use client";
import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, Flag, LibraryBig } from "lucide-react";

const items = [
  { href: "/quan-tri/hoc-lieu", label: "Kho học liệu", Icon: LibraryBig },
  { href: "/quan-tri/bao-loi", label: "Báo lỗi học liệu", Icon: Flag },
  { href: "/quan-tri/he-thong", label: "Giám sát hệ thống", Icon: Activity },
];

export function AdminSubnav() {
  const tr = useI18n();
  const path = usePathname();
  return (
    <nav className="admin-subnav" aria-label={tr("Khu vực quản trị")}>
      {items.map(({ href, label, Icon }) => {
        const active = path === href || path.startsWith(href + "/");
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}>
            <Icon size={17} />
            {tr(label)}
          </Link>
        );
      })}
    </nav>
  );
}
