import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowRight, MailCheck, Clock3 } from "lucide-react";
import { settings } from "@/lib/supabase/client";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { buttonVariants } from "@/components/ui/button";
import { session } from "@/features/account/session";
import { sendLink } from "@/features/account/actions";
import { Frame } from "@/features/account/frame";
import { previewEnabled } from "@/features/shell/preview-enabled";

export const metadata = { title: "Đăng nhập" };
export default async function Login({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const query = await searchParams;
  const expired = query.loi === "lien-ket";
  const deletedCode = query["da-xoa"] && /^DEL-[A-Z0-9]{6,12}$/.test(query["da-xoa"]) ? query["da-xoa"] : null;
  const deletedPartial = query["dang-xu-ly"] === "1";
  const sent = query["da-gui"] === "1";
  const user = await session();
  if (user && !query.loi && !sent && !deletedCode) redirect("/");
  const config = settings();
  const host = (await headers()).get("host");
  const signOutError = user && query.loi === "dang-xuat";
  const info = deletedCode
    ? `Đã khóa tài khoản và thu hồi mọi phiên đăng nhập. Mã theo dõi yêu cầu xóa: ${deletedCode}.${deletedPartial ? " Một bước dọn nền đang được thử lại tự động." : " Dữ liệu hoạt động đã được xóa."}`
    : query.loi === "da-xoa"
      ? "Tài khoản này đang chờ hoặc đã hoàn tất xóa dữ liệu nên không thể đăng nhập lại."
      : expired
        ? "Liên kết đã được dùng, quá 15 phút hoặc mở trên trình duyệt khác. Hãy yêu cầu một liên kết mới."
        : query.loi === "phien"
          ? "Không thể tạo phiên học. Hãy yêu cầu một liên kết mới."
          : query["da-thoat"]
            ? "Bạn đã đăng xuất trên thiết bị này."
            : "Nhập email để nhận liên kết đăng nhập hoặc tạo tài khoản lần đầu.";
  return (
    <Frame role={user?.role}>
      <div className="surface login-panel">
        <div aria-hidden="true" className="hanami-illustration" />
        <div className="flex flex-col justify-center p-6 sm:p-10 md:p-12">
          <p className="kicker">{sent ? "Liên kết đăng nhập" : "Tài khoản Hanami"}</p>
          <h1>
            {deletedCode
              ? "Đã tiếp nhận xóa tài khoản"
              : expired
                ? "Liên kết đã hết hạn"
                : sent
                  ? "Kiểm tra hộp thư"
                  : signOutError
                    ? "Chưa đăng xuất được"
                    : "Đăng nhập"}
          </h1>
          {signOutError ? (
            <p className="mt-5">Hãy kiểm tra kết nối và thử đăng xuất lại.</p>
          ) : sent ? (
            <div role="status" className="mt-4 grid gap-5">
              <MailCheck className="text-success" size={32} />
              <p>
                Nếu địa chỉ hợp lệ, bạn sẽ nhận được thư từ Hanami. Mở liên kết trên trình duyệt này trong
                vòng 15 phút.
              </p>
              <Link className={buttonVariants({ variant: "outline" })} href="/dang-nhap">
                Xin liên kết mới
              </Link>
            </div>
          ) : (
            <>
              <p className="mt-3 mb-7 text-sm leading-6 text-muted">{info}</p>
              {!config ? (
                <p role="status">Chưa cấu hình đăng nhập.</p>
              ) : host !== new URL(config.origin).host ? (
                <a className={buttonVariants()} href={config.origin + "/dang-nhap"}>
                  {expired ? "Xin liên kết mới" : "Mở trang đăng nhập"}
                  <ArrowRight />
                </a>
              ) : (
                <ActionForm action={sendLink} className="grid gap-4">
                  <label>
                    Email
                    <input
                      type="email"
                      name="email"
                      placeholder="ban@example.com"
                      autoComplete="email"
                      maxLength={254}
                      required
                    />
                  </label>
                  <Submit>
                    {expired ? "Xin liên kết mới" : "Gửi liên kết đăng nhập"}
                    <ArrowRight />
                  </Submit>
                  <p className="flex items-start gap-2 text-xs leading-5 text-muted">
                    <Clock3 size={16} />
                    Liên kết dùng một lần trong 15 phút. Mở trên cùng trình duyệt.
                  </p>
                </ActionForm>
              )}
            </>
          )}
          {user ? (
            <Link href="/" className={buttonVariants({ variant: "ghost", className: "mt-3" })}>
              Về trang học
            </Link>
          ) : (
            previewEnabled() && (
              <Link
                href="/"
                className="mt-5 flex min-h-11 items-center text-sm font-semibold text-accent hover:underline"
              >
                Xem thử Hanami
              </Link>
            )
          )}
        </div>
      </div>
    </Frame>
  );
}
