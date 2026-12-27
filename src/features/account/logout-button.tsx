"use client";
import { useI18n } from "@/i18n/client";
import { LogOut } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { clearAllHanamiDrafts } from "@/features/sync/draft-storage";
import { logout } from "./actions";

export function LogoutButton() {
  const tr = useI18n();
  return (
    <form action={logout} onSubmit={() => clearAllHanamiDrafts()}>
      <button type="submit" title={tr("Đăng xuất")} aria-label={tr("Đăng xuất")} className={buttonVariants({ size: "small", variant: "ghost", className: "account-logout" })}>
        <LogOut />
        <span className="max-md:hidden">{tr("Đăng xuất")}</span>
      </button>
    </form>
  );
}
