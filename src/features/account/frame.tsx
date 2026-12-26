import Link from "next/link";
import Image from "next/image";
import { Activity, LibraryBig, Settings } from "lucide-react";
import mark from "@/app/icon.svg";
import { buttonVariants } from "@/components/ui/button";
import { LogoutButton } from "./logout-button";
import { ThemeSwitch } from "./theme";
import { editorial, type Role } from "./model";
import { StudyNav } from "@/features/study/navigation";

export function Frame({ children, role }: { children: React.ReactNode; role?: Role }) {
  return (
    <div className="account mx-auto max-w-6xl px-4 pb-16 sm:px-8">
      <a className="sr-only focus:not-sr-only" href="#main">
        Đến nội dung
      </a>
      <header className="flex min-h-20 flex-wrap items-center gap-0.5 border-b sm:gap-2">
        <Link href="/" className="brand mr-auto min-h-11 gap-1.5 sm:gap-2.5" aria-label="Hanami · Trang chủ">
          <Image src={mark} alt="" width={34} height={34} className="shrink-0" />
          <span className={role ? "max-[440px]:hidden" : undefined}>Hanami</span>
          {!role && <span className="text-xs font-medium tracking-normal text-muted">Beta</span>}
        </Link>
        {role && editorial(role) && (
          <>
            <Link
              className={buttonVariants({ variant: "soft", size: "small" })}
              href="/quan-tri/hoc-lieu"
              aria-label="Quản lý học liệu"
            >
              <LibraryBig />
              <span className="max-md:hidden">Học liệu</span>
            </Link>
            <Link
              className={buttonVariants({ variant: "ghost", size: "small" })}
              href="/quan-tri/he-thong"
              aria-label="Giám sát hệ thống"
            >
              <Activity />
              <span className="max-md:hidden">Hệ thống</span>
            </Link>
          </>
        )}
        {role && (
          <Link
            className={buttonVariants({ variant: "ghost", size: "small" })}
            href="/cai-dat"
            aria-label="Cài đặt tài khoản"
          >
            <Settings />
            <span className="max-md:hidden">Cài đặt</span>
          </Link>
        )}
        <ThemeSwitch />
        {role && <LogoutButton />}
      </header>
      {role && <StudyNav />}
      <main id="main" className="page-enter pt-7 sm:pt-9">
        {children}
      </main>
    </div>
  );
}
