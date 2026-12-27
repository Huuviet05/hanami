import { getI18n } from "@/i18n/server";
import { cookies } from "next/headers";
import { Frame } from "@/features/account/frame";
import { profile, requireAccount } from "@/features/account/session";
import {
  deleteLinkCookieName,
  reauthCookieName,
  unsealReauth,
} from "@/features/account/reauth";
import { settings } from "@/lib/supabase/client";
import { SettingsView } from "@/features/settings/settings-view";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Cài đặt tài khoản") };
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const tr = await getI18n();
  const user = await requireAccount();
  const [goal, jar, query] = await Promise.all([profile(user), cookies(), searchParams]);
  const config = settings();
  const rawReauth = jar.get(reauthCookieName)?.value;
  const reauth = config && rawReauth ? unsealReauth(config.secret, rawReauth) : null;
  const validReauth = Boolean(reauth && reauth.email.toLowerCase() === user.email.toLowerCase());
  const pendingLink = Boolean(jar.get(deleteLinkCookieName)?.value);

  const reauthState = validReauth ? "ready" : pendingLink ? "sent" : "none";
  const notice =
    query.loi === "xac-thuc-xoa"
      ? tr("Liên kết xác thực lại không hợp lệ, đã hết hạn hoặc mở trên trình duyệt khác.")
      : query["xac-thuc-xoa"] === "huy"
        ? tr("Đã hủy yêu cầu xóa tài khoản. Dữ liệu của bạn vẫn được giữ nguyên.")
        : null;

  return (
    <Frame role={user.role}>
      <SettingsView
        email={user.email}
        role={user.role}
        targetLevel={goal?.target_level ?? null}
        dailyMinutes={goal?.daily_minutes ?? null}
        timezone={goal?.timezone ?? null}
        reauthState={reauthState}
        notice={notice}
      />
    </Frame>
  );
}
