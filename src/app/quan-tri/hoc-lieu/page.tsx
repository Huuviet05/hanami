import { getAdminI18n } from "@/i18n/admin";
import Link from "next/link";
import { z } from "zod";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { roles } from "@/features/account/model";
import { AdminSubnav } from "@/features/content/admin-subnav";
import { ContentSubnav } from "@/features/content/content-subnav";
import { CmsCatalog } from "@/features/content/cms-catalog";
import { cmsAssetSchema, cmsRevisionSummarySchema } from "@/features/content/cms-types";
import { contentLibraryOverviewSchema } from "@/features/content/shared/types";

export async function generateMetadata() {
  const tr = await getAdminI18n();
  return { title: tr("Kho học liệu") };
}

export default async function Library({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const tr = await getAdminI18n();
  const { role, db } = await requireAccount("staff");
  const [query, revisionsRes, assetsRes, reportsRes, overviewRes] = await Promise.all([
    searchParams,
    db.rpc("list_cms_revisions"),
    db.rpc("list_cms_assets"),
    db.rpc("report_summary"),
    db.rpc("content_library_overview"),
  ]);

  const revisions = z.array(cmsRevisionSummarySchema).safeParse(revisionsRes.data);
  const assets = z.array(cmsAssetSchema).safeParse(assetsRes.data);
  const summary = z
    .array(z.object({ revision: z.string(), line: z.string(), total: z.number() }))
    .safeParse(reportsRes.data);
  const overview = contentLibraryOverviewSchema.safeParse(overviewRes.data);

  const message = query["da-duyet"]
    ? tr("Đã duyệt và xuất bản.")
    : query["am-thanh"]
      ? tr("Đã thêm bản thu.")
      : query["hinh-anh"]
        ? tr("Đã thêm hình ảnh minh họa.")
        : query.nhap && /^\d{1,2}$/.test(query.nhap)
          ? (tr("Đã nhập") + " ") + query.nhap + (" " + tr("bản nháp."))
          : null;

  return (
    <Frame role={role}>
      <AdminSubnav />
      <p className="kicker">{tr(roles[role])}</p>
      <h1>{tr("Kho học liệu")}</h1>
      <p className="my-3 text-sm leading-6 text-muted">
        {tr("Quản lý tập trung bài học, từ vựng, Kanji, ngữ pháp, câu hỏi và hội thoại; nhập hàng loạt bằng Excel/CSV/JSON, gắn tài nguyên media và kiểm duyệt từng phiên bản trước khi xuất bản.")}
      </p>
      <ContentSubnav />
      {role === "admin" && <Link href="/quan-tri/hoc-lieu/luyen-n3" className="inline-flex min-h-11 items-center font-medium text-accent">{tr("Duyệt câu luyện N3")}</Link>}
      {message && (
        <p role="status" className="mb-4 rounded-xl bg-sky p-3.5 text-sm font-semibold text-ink-blue">
          {message}
        </p>
      )}
      <CmsCatalog
        initialItems={revisions.success ? revisions.data : []}
        initialAssets={assets.success ? assets.data : []}
        initialOverview={overview.success ? overview.data : null}
        loadFailed={Boolean(revisionsRes.error || !revisions.success)}
        audioReportCounts={summary.success ? summary.data : []}
      />
    </Frame>
  );
}
