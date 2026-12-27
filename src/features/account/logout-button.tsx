"use client";
import { LogOut } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { clearAllHanamiDrafts } from "@/features/sync/draft-storage";
import { logout } from "./actions";

export function LogoutButton() {
  return (
    <form action={logout} onSubmit={() => clearAllHanamiDrafts()}>
      <button type="submit" title="Đăng xuất" aria-label="Đăng xuất" className={buttonVariants({ size: "small", variant: "ghost", className: "account-logout" })}>
        <LogOut />
        <span className="max-md:hidden">Đăng xuất</span>
      </button>
    </form>
  );
}
