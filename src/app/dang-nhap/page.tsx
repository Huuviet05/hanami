import { getI18n } from "@/i18n/server";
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

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Đăng nhập") };
}

function LessonIllustration() {
  const { word } = getLesson();
  const index = word.example.indexOf(word.word);
  return (
    <figure className="hanami-illustration">
      <div className="login-art-layer" aria-hidden="true">
        <div className="login-art-bg" />
        <svg className="hero-atmosphere" viewBox="0 0 480 510" preserveAspectRatio="xMidYMid slice" fill="none">
          <defs>
            <radialGradient id="login-lantern-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffc270" stopOpacity="0.44" />
              <stop offset="32%" stopColor="#ff8444" stopOpacity="0.24" />
              <stop offset="65%" stopColor="#ff5d3a" stopOpacity="0.08" />
              <stop offset="100%" stopColor="#e8423f" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="login-mote-gold" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
              <stop offset="26%" stopColor="#fff0a6" stopOpacity="0.92" />
              <stop offset="58%" stopColor="#ffb84d" stopOpacity="0.44" />
              <stop offset="100%" stopColor="#ff8836" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="login-steam-outer" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#fffdf9" stopOpacity="0" />
              <stop offset="38%" stopColor="#fffdf9" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#fffaf4" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="login-steam-inner" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#fffdf9" stopOpacity="0" />
              <stop offset="38%" stopColor="#fffdf9" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#fffaf4" stopOpacity="0" />
            </linearGradient>
          </defs>
          <ellipse
            className="hero-lantern-glow"
            cx="438"
            cy="152"
            rx="96"
            ry="132"
            fill="url(#login-lantern-glow)"
          />
          <g strokeLinecap="round">
            <g className="hero-steam-wisp wisp-1">
              <path d="M132 365c-11-18 10-32 1-54-7-14 6-26 11-38" stroke="url(#login-steam-outer)" strokeWidth="13" />
              <path d="M132 365c-11-18 10-32 1-54-7-14 6-26 11-38" stroke="url(#login-steam-inner)" strokeWidth="5.5" />
            </g>
            <g className="hero-steam-wisp wisp-2">
              <path d="M168 358c10-20-9-34 3-56 7-14-5-26 4-40" stroke="url(#login-steam-outer)" strokeWidth="14" />
              <path d="M168 358c10-20-9-34 3-56 7-14-5-26 4-40" stroke="url(#login-steam-inner)" strokeWidth="6" />
            </g>
            <g className="hero-steam-wisp wisp-3">
              <path d="M202 364c-9-17 11-31 2-50-6-13 5-24 9-36" stroke="url(#login-steam-outer)" strokeWidth="12" />
              <path d="M202 364c-9-17 11-31 2-50-6-13 5-24 9-36" stroke="url(#login-steam-inner)" strokeWidth="5" />
            </g>
          </g>
          <g>
            {[
              { cx: 386, cy: 236, r: 7.4, dx: -18, dy: -22, driftDur: "15.7s", driftDelay: "-2.6s", glowDur: "11.3s", glowDelay: "-0.9s", path: "a", glow: "a" },
              { cx: 422, cy: 194, r: 8.2, dx: -20, dy: -24, driftDur: "19.3s", driftDelay: "-8.2s", glowDur: "13.7s", glowDelay: "-3.6s", path: "b", glow: "b" },
              { cx: 344, cy: 162, r: 6.2, dx: 16, dy: -18, driftDur: "16.7s", driftDelay: "-11.5s", glowDur: "9.7s", glowDelay: "-4.8s", path: "c", glow: "c" },
              { cx: 404, cy: 112, r: 6.8, dx: -15, dy: -17, driftDur: "14.9s", driftDelay: "-4.4s", glowDur: "14.9s", glowDelay: "-1.7s", path: "a", glow: "d" },
              { cx: 292, cy: 218, r: 5.6, dx: 18, dy: -20, driftDur: "21.1s", driftDelay: "-14.0s", glowDur: "12.7s", glowDelay: "-5.2s", path: "b", glow: "b" },
              { cx: 360, cy: 298, r: 7.0, dx: -16, dy: -24, driftDur: "17.9s", driftDelay: "-6.8s", glowDur: "8.9s", glowDelay: "-2.8s", path: "c", glow: "a" },
              { cx: 242, cy: 274, r: 5.2, dx: 14, dy: -16, driftDur: "15.1s", driftDelay: "-1.9s", glowDur: "10.9s", glowDelay: "-4.1s", path: "a", glow: "c" },
              { cx: 438, cy: 274, r: 6.4, dx: -18, dy: -20, driftDur: "22.7s", driftDelay: "-9.1s", glowDur: "15.1s", glowDelay: "-6.0s", path: "b", glow: "d" },
              { cx: 318, cy: 118, r: 5.8, dx: 15, dy: -15, driftDur: "18.1s", driftDelay: "-13.1s", glowDur: "11.9s", glowDelay: "-7.3s", path: "c", glow: "b" },
              { cx: 372, cy: 188, r: 6.6, dx: -14, dy: -19, driftDur: "20.3s", driftDelay: "-5.3s", glowDur: "13.1s", glowDelay: "-1.1s", path: "a", glow: "b" },
              { cx: 276, cy: 154, r: 5.0, dx: 13, dy: -14, driftDur: "16.3s", driftDelay: "-9.8s", glowDur: "9.3s", glowDelay: "-6.5s", path: "b", glow: "a" },
              { cx: 412, cy: 332, r: 6.8, dx: -17, dy: -22, driftDur: "23.3s", driftDelay: "-3.7s", glowDur: "16.3s", glowDelay: "-10.4s", path: "c", glow: "c" },
            ].map((m, idx) => (
              <g
                key={idx}
                className={`hero-mote-drift firefly-path-${m.path}`}
                style={{
                  ["--mdx" as string]: `${m.dx}px`,
                  ["--mdy" as string]: `${m.dy}px`,
                  ["--drift-dur" as string]: m.driftDur,
                  ["--drift-delay" as string]: m.driftDelay,
                }}
              >
                <circle
                  className={`hero-light-mote firefly-glow-${m.glow}`}
                  cx={m.cx}
                  cy={m.cy}
                  r={m.r}
                  fill="url(#login-mote-gold)"
                  style={{
                    ["--glow-dur" as string]: m.glowDur,
                    ["--glow-delay" as string]: m.glowDelay,
                  }}
                />
              </g>
            ))}
          </g>
        </svg>
      </div>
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
  const tr = await getI18n();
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
    ? tr("Đã khóa tài khoản và thu hồi mọi phiên đăng nhập. Mã theo dõi yêu cầu xóa: {0}.{1}", deletedCode, deletedPartial ? " " + tr("Một bước dọn nền đang được thử lại tự động.") : " " + tr("Dữ liệu hoạt động đã được xóa."))
    : query.loi === "da-xoa"
      ? tr("Tài khoản này đang chờ hoặc đã hoàn tất xóa dữ liệu nên không thể đăng nhập lại.")
      : expired
        ? tr("Liên kết đã được dùng, quá 15 phút hoặc mở trên trình duyệt khác. Hãy yêu cầu một liên kết mới.")
        : query.loi === "phien"
          ? tr("Không thể tạo phiên học. Hãy đăng nhập lại.")
          : query["da-thoat"]
            ? tr("Bạn đã đăng xuất trên thiết bị này.")
            : notice ? tr(notice) : (google
                ? tr("Dùng cùng địa chỉ email để học tiếp với tiến độ đã lưu.")
                : tr("Nhập email để nhận liên kết đăng nhập hoặc tạo tài khoản lần đầu."));
  return (
    <Frame role={user?.role}>
      <div className="surface login-panel">
        <LessonIllustration />
        <div className="flex min-w-0 flex-col justify-center p-5 sm:p-9 lg:p-12">
          <h1>
            {deletedCode
              ? tr("Đã tiếp nhận xóa tài khoản")
              : expired
                ? tr("Liên kết đã hết hạn")
                : sent
                  ? tr("Kiểm tra hộp thư")
                  : signOutError
                    ? tr("Chưa đăng xuất được")
                    : tr("Đăng nhập")}
          </h1>
          {signOutError ? (
            <p className="mt-5">{tr("Hãy kiểm tra kết nối và thử đăng xuất lại.")}</p>
          ) : sent ? (
            <div role="status" className="mt-4 grid gap-5">
              <MailCheck className="text-success" size={32} />
              <p>
                {tr("Nếu địa chỉ hợp lệ, bạn sẽ nhận được thư từ Hanami. Mở liên kết trên trình duyệt này trong vòng 15 phút.")}
              </p>
              <Link className={buttonVariants({ variant: "outline" })} href="/dang-nhap">
                {tr("Đổi email hoặc xin liên kết mới")}
              </Link>
              {google && <GoogleSignIn />}
            </div>
          ) : (
            <>
              <p className="mb-5 mt-2 text-sm leading-relaxed text-muted" role={query.loi ? "alert" : undefined}>{info}</p>
              {!config ? (
                <p role="status">{tr("Chưa cấu hình đăng nhập.")}</p>
              ) : host !== new URL(config.origin).host ? (
                <a className={buttonVariants()} href={config.origin + "/dang-nhap"}>
                  {expired ? tr("Xin liên kết mới") : tr("Mở trang đăng nhập")}
                  <ArrowRight />
                </a>
              ) : (
                <>
                  {google && (
                    <>
                      <GoogleSignIn />
                      <div className="login-divider">{tr("hoặc")}</div>
                    </>
                  )}
                  <ActionForm action={sendLink} className="grid gap-4">
                    <label>
                      {tr("Email")}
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
                      {expired ? tr("Xin liên kết mới") : tr("Gửi liên kết đăng nhập")}
                      <ArrowRight />
                    </Submit>
                    <p id="email-hint" className="flex items-start gap-2 text-xs leading-5 text-muted">
                      <Clock3 size={16} className="mt-0.5" aria-hidden="true" />
                      {tr("Mở liên kết trên trình duyệt này trong 15 phút. Mỗi liên kết chỉ dùng được một lần.")}
                    </p>
                  </ActionForm>
                </>
              )}
            </>
          )}
          {!user && !sent && (
            <Link href="/bo-tu-vung" className={buttonVariants({ variant: "soft", className: "mt-5" })}>
              <BookOpen aria-hidden="true" /> {tr("Học từ vựng không cần đăng nhập")}
            </Link>
          )}
          {user ? (
            <Link href="/" className={buttonVariants({ variant: "ghost", className: "mt-3" })}>
              {tr("Về trang học")}
            </Link>
          ) : (
            previewEnabled() && (
              <Link
                href="/"
                className="mt-5 flex min-h-11 items-center text-sm font-semibold text-accent hover:underline"
              >
                {tr("Xem thử Hanami")}
              </Link>
            )
          )}
        </div>
      </div>
    </Frame>
  );
}
