import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpen, MailCheck, Clock3 } from "lucide-react";
import { settings } from "@/lib/supabase/client";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { buttonVariants } from "@/components/ui/button";
import { session } from "@/features/account/session";
import { sendLink } from "@/features/account/actions";
import { googleEnabled } from "@/features/account/google";
import { GoogleSignIn } from "@/features/account/google-sign-in";
import { getLesson } from "@/features/lesson/repository";
import { Frame } from "@/features/account/frame";
import { previewEnabled } from "@/features/shell/preview-enabled";

export const metadata = { title: "Đăng nhập" };

function LessonIllustration() {
  const { word } = getLesson();
  const index = word.example.indexOf(word.word);
  return (
    <figure className="hanami-illustration">
      <figcaption>
        <p lang="ja">
          {index < 0 ? word.example : (
            <>
              {word.example.slice(0, index)}
              <ruby>{word.word}<rt>{word.reading}</rt></ruby>
              {word.example.slice(index + word.word.length)}
            </>
          )}
        </p>
        <p>{word.translation}</p>
      </figcaption>
    </figure>
  );
}

function googleMessage(reason?: string) {
  if (reason === "google-huy") return "Bạn đã hủy đăng nhập Google. Hãy chọn lại tài khoản hoặc dùng email.";
  if (reason === "google-het-han") return "Phiên Google đã hết hạn hoặc được mở ở trình duyệt khác. Hãy đăng nhập lại.";
  if (reason === "google") return "Chưa đăng nhập được với Google. Hãy thử lại hoặc dùng liên kết qua email.";
}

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
  const google = !user && googleEnabled() && config && host === new URL(config.origin).host;
  const notice = googleMessage(query.loi);
  const signOutError = user && query.loi === "dang-xuat";
  const info = deletedCode
    ? `Đã khóa tài khoản và thu hồi mọi phiên đăng nhập. Mã theo dõi yêu cầu xóa: ${deletedCode}.${deletedPartial ? " Một bước dọn nền đang được thử lại tự động." : " Dữ liệu hoạt động đã được xóa."}`
    : query.loi === "da-xoa"
      ? "Tài khoản này đang chờ hoặc đã hoàn tất xóa dữ liệu nên không thể đăng nhập lại."
      : expired
        ? "Liên kết đã được dùng, quá 15 phút hoặc mở trên trình duyệt khác. Hãy yêu cầu một liên kết mới."
        : query.loi === "phien"
          ? "Không thể tạo phiên học. Hãy đăng nhập lại."
          : query["da-thoat"]
            ? "Bạn đã đăng xuất trên thiết bị này."
            : notice ?? (google
                ? "Dùng cùng địa chỉ email để học tiếp với tiến độ đã lưu."
                : "Nhập email để nhận liên kết đăng nhập hoặc tạo tài khoản lần đầu.");
  return (
    <Frame role={user?.role}>
      <div className="surface login-panel">
        <LessonIllustration />
        <div className="flex min-w-0 flex-col justify-center p-5 sm:p-9 lg:p-12">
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
                Đổi email hoặc xin liên kết mới
              </Link>
              {google && <GoogleSignIn />}
            </div>
          ) : (
            <>
              <p className="mb-5 mt-2 text-sm leading-relaxed text-muted" role={query.loi ? "alert" : undefined}>{info}</p>
              {!config ? (
                <p role="status">Chưa cấu hình đăng nhập.</p>
              ) : host !== new URL(config.origin).host ? (
                <a className={buttonVariants()} href={config.origin + "/dang-nhap"}>
                  {expired ? "Xin liên kết mới" : "Mở trang đăng nhập"}
                  <ArrowRight />
                </a>
              ) : (
                <>
                  {google && (
                    <>
                      <GoogleSignIn />
                      <div className="login-divider">hoặc</div>
                    </>
                  )}
                  <ActionForm action={sendLink} className="grid gap-4">
                    <label>
                      Email
                      <input
                        type="email"
                        name="email"
                        placeholder="ban@example.com"
                        autoComplete="email"
                        autoCapitalize="none"
                        spellCheck={false}
                        aria-describedby="email-hint"
                        maxLength={254}
                        required
                      />
                    </label>
                    <Submit>
                      {expired ? "Xin liên kết mới" : "Gửi liên kết đăng nhập"}
                      <ArrowRight />
                    </Submit>
                    <p id="email-hint" className="flex items-start gap-2 text-xs leading-5 text-muted">
                      <Clock3 size={16} className="mt-0.5" aria-hidden="true" />
                      Mở liên kết trên trình duyệt này trong 15 phút. Mỗi liên kết chỉ dùng được một lần.
                    </p>
                  </ActionForm>
                </>
              )}
            </>
          )}
          {!user && !sent && (
            <Link href="/bo-tu-vung" className={buttonVariants({ variant: "soft", className: "mt-5" })}>
              <BookOpen aria-hidden="true" /> Học từ vựng không cần đăng nhập
            </Link>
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
