import { getAdminI18n } from "@/i18n/admin";
import { z } from "zod";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { AdminSubnav } from "@/features/content/admin-subnav";
import { cmsAssetSchema, createEmptyLessonTemplate } from "@/features/content/cms-types";
import { LessonEditor } from "@/features/content/editor/lesson-editor";

export async function generateMetadata() {
  const tr = await getAdminI18n();
  return { title: tr("Tạo bài nháp mới") };
}

export default async function CreateLessonPage() {
  const tr = await getAdminI18n();
  const { role, db } = await requireAccount("staff");
  const assetsRes = await db.rpc("list_cms_assets");
  const assets = z.array(cmsAssetSchema).safeParse(assetsRes.data);

  return (
    <Frame role={role}>
      <AdminSubnav />
      <Link href="/quan-tri/hoc-lieu" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-accent">
        <ArrowLeft size={16} /> {tr("Về kho học liệu")}
      </Link>
      <LessonEditor
        mode="create"
        initialLesson={createEmptyLessonTemplate("LES-N5-011")}
        initialAssets={assets.success ? assets.data : []}
      />
    </Frame>
  );
}
