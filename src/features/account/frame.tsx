import Link from "next/link";
import Image from "next/image";
import { LogOut, LibraryBig } from "lucide-react";
import mark from "@/app/icon.svg";
import { buttonVariants } from "@/components/ui/button";
import { logout } from "./actions";
import { ThemeSwitch } from "./theme";
import { editorial, type Role } from "./model";
import { StudyNav } from "@/features/study/navigation";

export function Frame({ children, role }: { children: React.ReactNode; role?: Role }) {
  return (
    <div className="account mx-auto max-w-5xl px-4 pb-14 sm:px-8">
      <a className="sr-only focus:not-sr-only" href="#main">
        Đến nội dung
      </a>
      <header className="flex min-h-20 flex-wrap items-center gap-1 border-b sm:gap-3">
        <Link href="/" className="brand mr-auto min-h-11" aria-label="Hanami · Trang chủ">
          <Image src={mark} alt="" width={36} height={36} />
          Hanami
        </Link>
        {role && editorial(role) && (
          <Link
            className={buttonVariants({ variant: "soft", size: "small" })}
            href="/quan-tri/hoc-lieu"
            aria-label="Quản lý học liệu"
          >
            <LibraryBig />
            <span className="max-sm:hidden">Học liệu</span>
          </Link>
        )}
        <ThemeSwitch />
        {role && (
          <form action={logout}>
            <button aria-label="Đăng xuất" className={buttonVariants({ size: "small", variant: "ghost" })}>
              <LogOut />
              <span className="max-sm:hidden">Đăng xuất</span>
            </button>
          </form>
        )}
      </header>
      {role && <StudyNav />}
      <main id="main" className="pt-7 sm:pt-9">
        {children}
      </main>
    </div>
  );
}
