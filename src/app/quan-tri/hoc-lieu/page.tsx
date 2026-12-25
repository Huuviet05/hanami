import { z } from "zod";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { roles } from "@/features/account/model";
import { AdminSubnav } from "@/features/content/admin-subnav";
import { CmsCatalog } from "@/features/content/cms-catalog";
import { cmsAssetSchema, cmsRevisionSummarySchema } from "@/features/content/cms-types";

export const metadata = { title: "Quản lý học liệu" };

export default async function Library({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const { role, db } = await requireAccount("staff");
  const [query, revisionsRes, assetsRes, reportsRes] = await Promise.all([
    searchParams,
    db.rpc("list_cms_revisions"),
    db.rpc("list_cms_assets"),
    db.rpc("report_summary"),
  ]);

  const revisions = z.array(cmsRevisionSummarySchema).safeParse(revisionsRes.data);
  const assets = z.array(cmsAssetSchema).safeParse(assetsRes.data);
  const summary = z
    .array(z.object({ revision: z.string(), line: z.string(), total: z.number() }))
    .safeParse(reportsRes.data);

  const message = query["da-duyet"]
    ? "Đã duyệt và xuất bản."
    : query["am-thanh"]
      ? "Đã thêm bản thu."
      : query["hinh-anh"]
        ? "Đã thêm hình ảnh minh họa."
        : query.nhap && /^\d{1,2}$/.test(query.nhap)
          ? "Đã nhập " + query.nhap + " bản nháp."
          : null;

  return (
    <Frame role={role}>
      <AdminSubnav />
      <p className="kicker">{roles[role]}</p>
      <h1>Kho học liệu</h1>
      <p className="my-3 text-sm leading-6 text-muted">
        Tạo, chỉnh sửa, quản lý âm thanh/hình ảnh, xem trước và duyệt từng phiên bản bài học. Bản đã xuất bản
        hoặc đã thu hồi luôn bất biến; dùng bản đính chính để cập nhật.
      </p>
      {message && (
        <p role="status" className="mb-4 rounded-xl bg-sky p-3.5 text-sm font-semibold text-ink-blue">
          {message}
        </p>
      )}
      <CmsCatalog
        initialItems={revisions.success ? revisions.data : []}
        initialAssets={assets.success ? assets.data : []}
        loadFailed={Boolean(revisionsRes.error || !revisions.success)}
        audioReportCounts={summary.success ? summary.data : []}
      />
    </Frame>
  );
}
