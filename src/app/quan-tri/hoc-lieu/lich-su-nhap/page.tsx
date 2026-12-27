import { getAdminI18n } from "@/i18n/admin";
import { z } from "zod";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { roles } from "@/features/account/model";
import { AdminSubnav } from "@/features/content/admin-subnav";
import { ContentSubnav } from "@/features/content/content-subnav";
import { HistoryView } from "@/features/content/history/history-view";
import { importBatchSchema } from "@/features/content/shared/types";
import type { Json } from "@/lib/supabase/database";

export async function generateMetadata() {
  const tr = await getAdminI18n();
  return { title: tr("Lịch sử nhập học liệu") };
}

const resSchema = z.object({
  items: z.array(importBatchSchema),
  total: z.number(),
});

export default async function ImportHistoryPage() {
  const tr = await getAdminI18n();
  const { role, db } = await requireAccount("staff");
  const res = await db.rpc("list_import_batches", {
    filters: { page: 1, page_size: 20 } as unknown as Json,
  });
  const parsed = resSchema.safeParse(res.data);

  return (
    <Frame role={role}>
      <AdminSubnav />
      <p className="kicker">{tr(roles[role])}</p>
      <h1>{tr("Lịch sử nhập hàng loạt")}</h1>
      <p className="my-3 text-sm leading-6 text-muted">
        {tr("Theo dõi toàn bộ các đợt nhập Excel/CSV/JSON, tải lại báo cáo lỗi và hoàn tác an toàn (chỉ dành cho quản trị viên).")}
      </p>
      <ContentSubnav />
      <HistoryView
        initialItems={parsed.success ? parsed.data.items : []}
        initialTotal={parsed.success ? parsed.data.total : 0}
        isAdmin={role === "admin"}
      />
    </Frame>
  );
}
