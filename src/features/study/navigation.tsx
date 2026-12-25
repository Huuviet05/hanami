"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, BookOpen, Search, Languages, Grid2X2 } from "lucide-react";
const items = [
  ["/", "Hôm nay", House],
  ["/bai-hoc", "Bài học", BookOpen],
  ["/tra-tu", "Tra từ", Search],
  ["/ngu-phap", "Ngữ pháp", Languages],
  ["/bang-chu", "Bảng chữ", Grid2X2],
] as const;
export function StudyNav() {
  const path = usePathname();
  return (
    <nav aria-label="Không gian học" className="learn-nav">
      {items.map(([href, title, Icon]) => (
        <Link
          href={href}
          key={href}
          aria-current={
            path === href ||
            path.startsWith(href + "/") ||
            (href === "/bai-hoc" && path.startsWith("/luot-hoc/"))
              ? "page"
              : undefined
          }
        >
          <Icon size={18} />
          {title}
        </Link>
      ))}
    </nav>
  );
}
