"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Gamepad2, Plus } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { buttonVariants } from "@/components/ui/button";

export function StudioNav({signedIn,admin}:{signedIn:boolean;admin:boolean}){
  const tr=useI18n();
  const path=usePathname(), tab=useSearchParams().get("tab");
  return <>
    <div className="studio-head">
      <Link className="studio-title" href="/quiz">{tr("Thư viện quiz")}</Link>
      <div className="studio-actions">
        <Link className={buttonVariants({variant:"outline"})} href="/phong"><Gamepad2/>{tr("Phòng quiz")}</Link>
        <Link className={buttonVariants()} href={signedIn?"/quiz/soan":"/dang-nhap"}><Plus/>{tr(signedIn?"Soạn quiz":"Đăng nhập để soạn quiz")}</Link>
      </div>
    </div>
    <nav aria-label={tr("Thư viện quiz")} className="studio-tabs">
      <Link href="/quiz" aria-current={path==="/quiz"&&!tab?"page":undefined}>{tr("Khám phá")}</Link>
      {signedIn && <>
        <Link href="/quiz?tab=mine" aria-current={tab==="mine"?"page":undefined}>{tr("Quiz của tôi")}</Link>
        <Link href="/quiz/luot-lam" aria-current={path.startsWith("/quiz/luot-lam")?"page":undefined}>{tr("Lượt làm của tôi")}</Link>
        <Link href="/quiz/bai-giao" aria-current={path==="/quiz/bai-giao"?"page":undefined}>{tr("Bài đã giao")}</Link>
        <Link href="/quiz/bao-cao" aria-current={path.startsWith("/quiz/bao-cao")?"page":undefined}>{tr("Báo cáo trận")}</Link>
      </>}
      {admin && <Link href="/quiz?tab=queue" aria-current={tab==="queue"?"page":undefined}>{tr("Chờ duyệt")}</Link>}
    </nav>
  </>;
}
