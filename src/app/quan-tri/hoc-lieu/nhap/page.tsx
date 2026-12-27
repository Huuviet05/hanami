import { getAdminI18n } from "@/i18n/admin";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { roles } from "@/features/account/model";
import { AdminSubnav } from "@/features/content/admin-subnav";
import { ContentSubnav } from "@/features/content/content-subnav";
import { ImportWizard } from "@/features/content/import/components/import-wizard";
import { ENTITY_TYPES, type ImportEntityType } from "@/features/content/shared/types";

export async function generateMetadata() {
  const tr = await getAdminI18n();
  return { title: tr("Nhập hàng loạt") };
}

export default async function BulkImportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const tr = await getAdminI18n();
  const [{ role }, sp] = await Promise.all([requireAccount("staff"), searchParams]);
  const initialType: ImportEntityType = (ENTITY_TYPES as readonly string[]).includes(sp.type ?? "")
    ? (sp.type as ImportEntityType)
    : "vocabulary";

  return (
    <Frame role={role}>
      <AdminSubnav />
      <p className="kicker">{tr(roles[role])}</p>
      <h1>{tr("Nhập hàng loạt")}</h1>
      <p className="my-3 text-sm leading-6 text-muted">
        {tr("Tải lên tệp Excel (.xlsx), CSV/TSV (UTF-8) hoặc JSON để kiểm tra cấu trúc, phát hiện trùng lặp, sửa lỗi trực tiếp và nhập bản nháp an toàn vào Kho học liệu Hanami.")}
      </p>
      <ContentSubnav />
      <ImportWizard initialType={initialType} />
    </Frame>
  );
}
