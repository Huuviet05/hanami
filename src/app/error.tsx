"use client";
import { useI18n } from "@/i18n/client";
import { AccountChrome } from "@/features/account/account-chrome";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const tr = useI18n();
  return (
    <AccountChrome initialCompact={false}>
      <div className="account mx-auto grid min-h-[60dvh] max-w-xl content-center gap-4 px-5 py-12">
        <div className="surface grid gap-4 p-6 sm:p-8">
          <p className="kicker flex items-center gap-2 text-accent">
            <AlertTriangle size={17} /> {tr("Có sự cố tạm thời")}
          </p>
          <h1>{tr("Chưa tải được trang này")}</h1>
          <p className="text-sm leading-6 text-muted">
            {tr("Dữ liệu học tập đã lưu của bạn không bị ảnh hưởng. Hãy thử tải lại trang hoặc quay về trang Hôm nay.")}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="button" onClick={reset}>
              <RefreshCw size={16} />
              {tr("Thử lại")}
            </Button>
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              {tr("Về trang Hôm nay")}
            </Link>
          </div>
        </div>
      </div>
    </AccountChrome>
  );
}
