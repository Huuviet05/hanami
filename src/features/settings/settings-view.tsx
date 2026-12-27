import { getI18n } from "@/i18n/server";
import Link from "next/link";
import { ArrowRight, CheckCircle2, MailCheck, ShieldAlert, Trash2 } from "lucide-react";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { label, roles, type Role } from "@/features/account/model";
import {
  cancelDeleteReauth,
  confirmDeleteAccount,
  requestDeleteReauth,
} from "./actions";

export async function SettingsView({
  email,
  role,
  targetLevel,
  dailyMinutes,
  timezone,
  reauthState,
  notice,
}: {
  email: string;
  role: Role;
  targetLevel: string | null;
  dailyMinutes: number | null;
  timezone: string | null;
  reauthState: "none" | "sent" | "ready";
  notice?: string | null;
}) {
  const tr = await getI18n();
  return (
    <div className="settings-layout mx-auto grid gap-6">
      <div>
        <p className="kicker">{tr("Tài khoản và dữ liệu cá nhân")}</p>
        <h1>{tr("Cài đặt tài khoản")}</h1>
      </div>

      {notice && (
        <p role="status" className="rounded-xl bg-sky p-4 text-sm font-semibold text-ink-blue">
          {tr(notice)}
        </p>
      )}

      <section className="surface grid gap-3 p-5 sm:p-6">
        <h2>{tr("Thông tin tài khoản")}</h2>
        <dl className="grammar-info !mt-1">
          <dt>{tr("Email")}</dt>
          <dd>{email}</dd>
          <dt>{tr("Vai trò")}</dt>
          <dd>{tr(roles[role])}</dd>
          <dt>{tr("Mục tiêu")}</dt>
          <dd>
            {targetLevel && dailyMinutes
              ? tr("{0} · {1} phút/ngày", tr(label(targetLevel)), dailyMinutes)
              : tr("Chưa thiết lập")}
          </dd>
          <dt>{tr("Múi giờ học")}</dt>
          <dd>{timezone ? timezone.replaceAll("_", " ") : "Asia/Ho Chi Minh"}</dd>
        </dl>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href="/muc-tieu" className={buttonVariants({ variant: "outline" })}>
            {tr("Sửa mục tiêu và múi giờ")} <ArrowRight />
          </Link>
          <Link href="/bo-the#moi" className={buttonVariants({ variant: "ghost" })}>
            {tr("Giới hạn thẻ mới")}
          </Link>
        </div>
      </section>

      <section className="danger-zone grid gap-4" aria-label={tr("Xóa tài khoản")}>
        <div className="flex items-start gap-3">
          <ShieldAlert className="mt-0.5 text-accent" size={22} />
          <div>
            <h2 className="text-accent">{tr("Xóa tài khoản và dữ liệu cá nhân")}</h2>
            <p className="mt-1 text-sm text-muted">
              {tr("Toàn bộ phiên đăng nhập trên mọi thiết bị sẽ bị thu hồi ngay sau khi bạn xác nhận cuối.")}
            </p>
          </div>
        </div>

        <div className="grid gap-3 rounded-xl bg-panel p-4 text-sm sm:grid-cols-2">
          <div>
            <strong className="text-accent">{tr("Sẽ bị xóa")}</strong>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted">
              <li>{tr("Hồ sơ, mục tiêu và múi giờ")}</li>
              <li>{tr("Tiến độ bài học và thời gian học")}</li>
              <li>{tr("Bộ thẻ, Flashcard và lịch ôn FSRS")}</li>
              <li>{tr("Lượt làm quiz, kết quả và sổ lỗi")}</li>
              <li>{tr("Định danh đăng nhập Firebase Auth")}</li>
            </ul>
          </div>
          <div>
            <strong className="text-success">{tr("Không bị ảnh hưởng")}</strong>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted">
              <li>{tr("Kho học liệu, hội thoại và âm thanh dùng chung")}</li>
              <li>{tr("Ngân hàng câu hỏi và phiên bản đã duyệt")}</li>
              <li>{tr("Báo lỗi học liệu đã ẩn danh (không kèm email)")}</li>
              <li>{tr("Mốc khóa xóa (dữ liệu hoạt động: tối đa 7 ngày; bản sao lưu hết vòng đời trong 30 ngày)")}</li>
            </ul>
          </div>
        </div>

        {reauthState === "none" && (
          <div className="grid gap-3">
            <p className="text-sm">
              {tr("Bước 1/2: Để tránh xóa nhầm bằng phiên cũ, Hanami yêu cầu xác thực lại bằng liên kết gửi về")}{" "}
              <strong>{email}</strong>.
            </p>
            <ActionForm action={requestDeleteReauth}>
              <Submit variant="outline">
                <MailCheck size={17} />
                {tr("Gửi liên kết xác thực lại qua email")}
              </Submit>
            </ActionForm>
          </div>
        )}

        {reauthState === "sent" && (
          <div className="grid gap-3 rounded-xl bg-soft p-4 text-sm">
            <p className="flex items-start gap-2 font-semibold">
              <MailCheck size={18} className="mt-0.5 text-success" />
              {tr("Đã gửi liên kết xác thực lại về")} {email}{tr(". Hãy mở liên kết trên cùng trình duyệt trong vòng 15 phút.")}
            </p>
            <div className="flex flex-wrap gap-2">
              <ActionForm action={requestDeleteReauth}>
                <Submit variant="outline" size="small">
                  {tr("Gửi lại liên kết")}
                </Submit>
              </ActionForm>
              <form action={cancelDeleteReauth}>
                <Button type="submit" variant="ghost" size="small">
                  {tr("Hủy yêu cầu")}
                </Button>
              </form>
            </div>
          </div>
        )}

        {reauthState === "ready" && (
          <div className="grid gap-4 rounded-xl bg-panel p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-success">
              <CheckCircle2 size={18} />
              {tr("Đã xác thực lại thành công. Bạn có thể hủy hoặc xác nhận cuối để xóa tài khoản.")}
            </p>
            <ActionForm action={confirmDeleteAccount} className="grid gap-3">
              <label className="ops-check ops-check-top">
                <input
                  type="checkbox"
                  name="confirm_checkbox"
                  className="accent-primary"
                  required
                />
                <span>
                  {tr("Tôi hiểu tài khoản sẽ bị khóa ngay, toàn bộ dữ liệu học tập cá nhân bị xóa và không thể hoàn tác.")}
                </span>
              </label>
              <label className="setup-field">
                {tr("Nhập chính xác cụm “XÓA TÀI KHOẢN”")}
                <input
                  className="ops-input"
                  name="confirm_phrase"
                  autoComplete="off"
                  placeholder="XÓA TÀI KHOẢN"
                  required
                />
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <Submit>
                  <Trash2 size={16} />
                  {tr("Xác nhận xóa tài khoản")}
                </Submit>
              </div>
            </ActionForm>
            <form action={cancelDeleteReauth}>
              <Button type="submit" variant="outline">
                {tr("Hủy bỏ, giữ nguyên tài khoản")}
              </Button>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
