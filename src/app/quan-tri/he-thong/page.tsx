import { getAdminI18n } from "@/i18n/admin";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { roles } from "@/features/account/model";
import { AdminSubnav } from "@/features/content/admin-subnav";
import { HealthDashboardView, type HealthPayload } from "@/features/monitoring/health-view";

export async function generateMetadata() {
  const tr = await getAdminI18n();
  return { title: tr("Giám sát hệ thống") };
}

export default async function SystemHealthPage() {
  const tr = await getAdminI18n();
  const { role, db } = await requireAccount("staff");
  const [health, backup] = await Promise.all([
    db.rpc("ops_health_summary", { hours: 24 }),
    db.rpc("backup_health"),
  ]);
  const ready = !health.error && !backup.error && health.data && backup.data;
  return (
    <Frame role={role}>
      <AdminSubnav />
      <p className="kicker">{tr(roles[role])}</p>
      <h1>{tr("Giám sát hệ thống")}</h1>
      <p className="my-3 text-sm text-muted">
        {tr("Theo dõi tỷ lệ lỗi thao tác, cảnh báo vượt ngưỡng, tra cứu mã sự cố hỗ trợ và trạng thái sao lưu.")}
      </p>
      {ready ? (
        <HealthDashboardView
          initial={{ health: health.data, backup: backup.data } as unknown as HealthPayload}
        />
      ) : (
        <p role="alert" className="surface p-6 text-accent">
          {tr("Chưa tải được dữ liệu giám sát hệ thống.")}
        </p>
      )}
    </Frame>
  );
}
