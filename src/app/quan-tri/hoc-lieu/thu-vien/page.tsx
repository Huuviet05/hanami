import { getAdminI18n } from "@/i18n/admin";
import { z } from "zod";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { roles } from "@/features/account/model";
import { AdminSubnav } from "@/features/content/admin-subnav";
import { ContentSubnav } from "@/features/content/content-subnav";
import { LibraryTable } from "@/features/content/library/library-table";
import {
  contentItemSchema,
  JLPT_LEVELS,
  LIBRARY_ENTITY_TYPES,
  type LibraryEntityType,
} from "@/features/content/shared/types";
import type { Json } from "@/lib/supabase/database";

export async function generateMetadata() {
  const tr = await getAdminI18n();
  return { title: tr("Thư viện học liệu") };
}

const listSchema = z.object({
  items: z.array(contentItemSchema),
  total: z.number(),
  topics: z.array(z.string()),
});

export default async function LibraryBrowserPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const tr = await getAdminI18n();
  const [{ role, db }, sp] = await Promise.all([requireAccount("staff"), searchParams]);
  const initialType: LibraryEntityType = (LIBRARY_ENTITY_TYPES as readonly string[]).includes(sp.type ?? "")
    ? (sp.type as LibraryEntityType)
    : "vocabulary";
  const initialLevel = (JLPT_LEVELS as readonly string[]).includes(sp.level ?? "") ? sp.level : "";

  const res = await db.rpc("list_content_items", {
    filters: {
      item_type: initialType,
      ...(initialLevel ? { level: initialLevel } : {}),
      page: 1,
      page_size: 25,
      sort: "updated_desc",
    } as unknown as Json,
  });
  const parsed = listSchema.safeParse(res.data);

  return (
    <Frame role={role}>
      <AdminSubnav />
      <p className="kicker">{tr(roles[role])}</p>
      <h1>{tr("Thư viện học liệu")}</h1>
      <p className="my-3 text-sm leading-6 text-muted">
        {tr("Quản lý từ vựng, Kanji, ngữ pháp, câu hỏi và hội thoại độc lập với bài học. Chỉnh sửa trong thư viện không âm thầm thay đổi nội dung bài học đã xuất bản.")}
      </p>
      <ContentSubnav />
      <LibraryTable
        role={role}
        initialType={initialType}
        initialLevel={initialLevel}
        initialItems={parsed.success ? parsed.data.items : undefined}
        initialTotal={parsed.success ? parsed.data.total : 0}
        initialTopics={parsed.success ? parsed.data.topics : []}
      />
    </Frame>
  );
}
