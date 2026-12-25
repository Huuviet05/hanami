"use client";
import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";

export default function AppError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="account mx-auto grid min-h-[60dvh] max-w-xl content-center gap-4 px-5 py-12">
      <div className="surface grid gap-4 p-6 sm:p-8">
        <p className="kicker flex items-center gap-2 text-accent">
          <AlertTriangle size={17} /> Có sự cố tạm thời
        </p>
        <h1>Chưa tải được trang này</h1>
        <p className="text-sm leading-6 text-muted">
          Dữ liệu học tập đã lưu của bạn không bị ảnh hưởng. Hãy thử tải lại trang hoặc quay về trang Hôm nay.
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Button type="button" onClick={reset}>
            <RefreshCw size={16} />
            Thử lại
          </Button>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Về trang Hôm nay
          </Link>
        </div>
      </div>
    </main>
  );
}
