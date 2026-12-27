import { getAdminI18n } from "@/i18n/admin";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { roles } from "@/features/account/model";
import { AdminSubnav } from "@/features/content/admin-subnav";
import { contentReportListSchema } from "@/features/reports/model";
import { AdminReportsView } from "@/features/reports/admin-reports";

export async function generateMetadata() {
  const tr = await getAdminI18n();
  return { title: tr("Xử lý báo lỗi học liệu") };
}

export default async function AdminReportsPage() {
  const tr = await getAdminI18n();
  const { role, db } = await requireAccount("staff");
  const { data, error } = await db.rpc("list_content_reports", { payload: {} });
  const parsed = contentReportListSchema.safeParse(data);
  return (
    <Frame role={role}>
      <AdminSubnav />
      <p className="kicker">{tr(roles[role])}</p>
      <h1>{tr("Báo lỗi học liệu")}</h1>
      <p className="my-3 text-sm text-muted">
        {tr("Không hiển thị danh tính, email hay ghi chú riêng của người học. Dùng mã nội dung và phiên bản để tạo bản đính chính hoặc ẩn khẩn cấp khi cần.")}
      </p>
      {error || !parsed.success ? (
        <p role="alert" className="surface p-6 text-accent">
          {tr("Chưa tải được danh sách báo lỗi.")}
        </p>
      ) : (
        <AdminReportsView initial={parsed.data} />
      )}
    </Frame>
  );
}
