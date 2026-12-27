import { getI18n } from "@/i18n/server";
import Link from "next/link";
import Image from "next/image";
import { Activity, LibraryBig, Settings } from "lucide-react";
import mark from "@/app/icon.svg";
import { buttonVariants } from "@/components/ui/button";
import { LogoutButton } from "./logout-button";
import { ThemeSwitch } from "./theme";
import { editorial, type Role } from "./model";
import { StudyNav } from "@/features/study/navigation";
import { LanguageMenu } from "@/i18n/language-menu";

export async function Frame({ children, role }: { children: React.ReactNode; role?: Role }) {
  const tr = await getI18n();
  return (
    <div className="account hanami-frame mx-auto pb-16">
      <a className="sr-only focus:not-sr-only" href="#main">
        {tr("Đến nội dung")}
      </a>
      <header className="site-header">
        <Link href="/" className="brand min-h-11" aria-label={tr("Hanami · Trang chủ")}>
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
                title={tr("Quản lý học liệu")}
                aria-label={tr("Quản lý học liệu")}
              >
                <LibraryBig />
                <span className="max-md:hidden">{tr("Học liệu")}</span>
              </Link>
              <Link
                className={buttonVariants({ variant: "ghost", size: "small" })}
                href="/quan-tri/he-thong"
                title={tr("Giám sát hệ thống")}
                aria-label={tr("Giám sát hệ thống")}
              >
                <Activity />
                <span className="max-md:hidden">{tr("Hệ thống")}</span>
              </Link>
            </>
          )}
          {role && (
            <Link
              className={buttonVariants({ variant: "ghost", size: "icon" })}
              href="/cai-dat"
              title={tr("Cài đặt tài khoản")}
              aria-label={tr("Cài đặt tài khoản")}
            >
              <Settings />
            </Link>
          )}
          <LanguageMenu />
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
