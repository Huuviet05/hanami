"use client";

import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, CloudUpload } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { courseLink, levels } from "./course";
import { importGuestCourse } from "./course-transfer";

type Props = { owner: string; onCourse?: boolean };

export function GuestCourseImport({ owner, onCourse = false }: Props) {
  const tr = useI18n();
  const [message, setMessage] = useState("");
  const [done, setDone] = useState("");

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
        const result = await importGuestCourse(owner, () => {
          if (mounted) setMessage("Đang đồng bộ tiến độ từ vựng trên máy này…");
        });
        finished = true;
        if (!mounted) return;
        setMessage("");
        if (!result) return;
        const [cap, unit, stt] = result.last?.split("/") ?? [];
        const level = levels.find(l => l === cap);
        setDone(level ? courseLink({ level, unit: Number(unit) }, Number(stt)) : "/bo-tu-vung");
      } catch (err) {
        if (!mounted) return;
        if (err instanceof Error && err.message === "expired") {
          finished = true;
          setMessage("Phiên đăng nhập đã thay đổi. Tiến độ từ vựng vẫn còn trên máy.");
          return;
        }
        if (err instanceof SyntaxError || err instanceof DOMException && err.name === "SecurityError") {
          finished = true;
          setMessage("Trình duyệt không cho phép đọc tiến độ từ vựng trên máy.");
          return;
        }
        setMessage("Tiến độ vẫn còn trên máy. Hanami sẽ tự thử đồng bộ lại.");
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

  if (!message && !done) return null;
  return (
    <div className="surface mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 p-4 text-sm" role="status">
      {done ? <CheckCircle2 size={19} className="text-success" /> : <CloudUpload size={19} className="text-accent" />}
      <span className="flex-1 basis-52">
        {done ? tr("Đã đồng bộ tiến độ từ vựng. Lịch ôn cũ vẫn được giữ nguyên.") : tr(message)}
      </span>
      {done && !onCourse && <Link className={buttonVariants({ variant: "outline", size: "small" })}
        href={done}>{done === "/bo-tu-vung" ? tr("Mở từ vựng") : tr("Học tiếp")}</Link>}
    </div>
  );
}
