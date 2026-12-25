"use client";
import { LogOut } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { clearAllHanamiDrafts } from "@/features/sync/draft-storage";
import { logout } from "./actions";

export function LogoutButton() {
  return (
    <form action={logout} onSubmit={() => clearAllHanamiDrafts()}>
      <button aria-label="Đăng xuất" className={buttonVariants({ size: "small", variant: "ghost" })}>
        <LogOut />
        <span className="max-md:hidden">Đăng xuất</span>
      </button>
    </form>
  );
}
