import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default async function Missing() {
  const tr = await getI18n();
  return (
    <Frame>
      <div className="mx-auto mt-24 max-w-lg px-6">
        <h1 className="text-2xl font-bold">{tr("Không tìm thấy nội dung")}</h1>
        <p className="my-5 text-muted">{tr("Đường dẫn không tồn tại hoặc bạn chưa được cấp quyền truy cập.")}</p>
        <Link href="/" className={buttonVariants()}>
          {tr("Về trang chủ")}
        </Link>
      </div>
    </Frame>
  );
}
