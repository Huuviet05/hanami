import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function Missing() {
  return (
    <main className="mx-auto mt-24 max-w-lg px-6">
      <h1 className="text-2xl font-bold">Không tìm thấy nội dung</h1>
      <p className="my-5 text-muted">Đường dẫn không tồn tại hoặc bạn chưa được cấp quyền truy cập.</p>
      <Link href="/" className={buttonVariants()}>
        Về trang chủ
      </Link>
    </main>
  );
}
