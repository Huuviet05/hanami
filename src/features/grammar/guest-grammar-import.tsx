"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, CloudUpload } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { buttonVariants } from "@/components/ui/button";
import { grammarDetailHref } from "./model";
import { importGuestGrammarProgress } from "./use-grammar-progress";

export function GuestGrammarImport({ owner, onGrammar = false }: { owner: string; onGrammar?: boolean }) {
  const tr = useI18n();
  const [message, setMessage] = useState("");
  const [doneHref, setDoneHref] = useState("");

  useEffect(() => {
    let mounted = true;
    let running = false;
    let finished = false;
    let delay = 3000;
    let timer: number;

    async function transfer() {
      if (!mounted || finished || running) return;
      running = true;
      clearTimeout(timer);
      try {
        const result = await importGuestGrammarProgress(owner, () => {
          if (mounted) setMessage("Đang đồng bộ tiến độ ngữ pháp trên máy này…");
        });
        finished = true;
        if (!mounted) return;
        setMessage("");
        if (!result) return;
        setDoneHref(result.last ? grammarDetailHref(result.last) : "/ngu-phap");
      } catch (err) {
        if (!mounted) return;
        if (err instanceof Error && err.message === "expired") {
          finished = true;
          setMessage("Phiên đăng nhập đã thay đổi. Tiến độ ngữ pháp vẫn còn trên máy.");
          return;
        }
        setMessage("Tiến độ ngữ pháp vẫn còn trên máy. Hanami sẽ tự thử đồng bộ lại.");
        timer = window.setTimeout(transfer, delay);
        delay = Math.min(delay * 2, 60000);
      } finally {
        running = false;
      }
    }

    timer = window.setTimeout(transfer, 0);
    window.addEventListener("online", transfer);
    window.addEventListener("focus", transfer);
    return () => {
      mounted = false;
      clearTimeout(timer);
      window.removeEventListener("online", transfer);
      window.removeEventListener("focus", transfer);
    };
  }, [owner]);

  if (!message && !doneHref) return null;
  return (
    <div className="surface mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 p-4 text-sm" role="status">
      {doneHref ? (
        <CheckCircle2 size={19} className="text-success" aria-hidden="true" />
      ) : (
        <CloudUpload size={19} className="text-accent" aria-hidden="true" />
      )}
      <span className="flex-1 basis-52">
        {doneHref ? tr("Đã đồng bộ tiến độ ngữ pháp vào tài khoản.") : tr(message)}
      </span>
      {doneHref && !onGrammar && (
        <Link className={buttonVariants({ variant: "outline", size: "small" })} href={doneHref}>
          {tr("Mở ngữ pháp")}
        </Link>
      )}
    </div>
  );
}
