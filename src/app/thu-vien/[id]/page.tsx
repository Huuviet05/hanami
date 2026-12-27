import { getI18n } from "@/i18n/server";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getSource } from "@/features/private-library/repository";
import { Player } from "@/features/private-library/player";
import "@/features/private-library/library.css";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Học từ phụ đề") };
}
export default async function ItemPage({ params, searchParams }: PageProps<"/thu-vien/[id]">) {
  const tr = await getI18n();
  const user = await learner();
  const { id } = await params;
  const { cau, ban, trung } = await searchParams;
  const source = await getSource(user, id);
  const active = source?.cues.find((c) => c.id === cau);
  return (
    <Frame role={user.role}>
      <Link
        prefetch={false}
        href="/thu-vien"
        className="mb-3 inline-flex min-h-11 items-center gap-2 font-medium text-accent"
      >
        <ArrowLeft size={18} />
        {tr("Thư viện cá nhân")}
      </Link>
      {source && trung === "1" && (
        <p role="status" className="mb-4 rounded-lg bg-soft p-3">
          {tr("Tệp đã có trong thư viện. Hanami giữ nguyên bản đã lưu. Chọn Chỉnh phụ đề nếu bạn muốn thay lời.")}
        </p>
      )}
      {source && (ban === undefined || ban === String(source.version)) && (!cau || active) ? (
        <Player key={id + String(cau)} initial={source} seek={active?.start} />
      ) : (
        <p role="alert">{tr("Nguồn hoặc phiên bản này không còn khả dụng.")}</p>
      )}
    </Frame>
  );
}
