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
    <div className="account hanami-frame mx-auto pb-16">
      <a className="sr-only focus:not-sr-only" href="#main">
        Đến nội dung
      </a>
      <header className="site-header">
        <Link href="/" className="brand min-h-11" aria-label="Hanami · Trang chủ">
          <Image src={mark} alt="" width={34} height={34} className="shrink-0" />
          <span>Hanami</span>
          {!role && <span className="text-xs font-medium tracking-normal text-muted">Beta</span>}
        </Link>
        {role && <StudyNav />}
        <div className="site-actions">
          {role && editorial(role) && (
            <>
              <Link
                className={buttonVariants({ variant: "ghost", size: "small" })}
                href="/quan-tri/hoc-lieu"
                title="Quản lý học liệu"
                aria-label="Quản lý học liệu"
              >
                <LibraryBig />
                <span className="max-md:hidden">Học liệu</span>
              </Link>
              <Link
                className={buttonVariants({ variant: "ghost", size: "small" })}
                href="/quan-tri/he-thong"
                title="Giám sát hệ thống"
                aria-label="Giám sát hệ thống"
              >
                <Activity />
                <span className="max-md:hidden">Hệ thống</span>
              </Link>
            </>
          )}
          {role && (
            <Link
              className={buttonVariants({ variant: "ghost", size: "icon" })}
              href="/cai-dat"
              title="Cài đặt tài khoản"
              aria-label="Cài đặt tài khoản"
            >
              <Settings />
            </Link>
          )}
          <ThemeSwitch />
          {role && <LogoutButton />}
        </div>
      </header>
      <main id="main" className="page-enter pt-7 sm:pt-9">
        {children}
      </main>
    </div>
  );
}
