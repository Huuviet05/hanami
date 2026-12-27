import { getAdminI18n } from "@/i18n/admin";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { AdminSubnav } from "@/features/content/admin-subnav";
import { lessonSchema } from "@/features/content/schema";
import { DraftPreview } from "@/features/content/draft-preview";

export async function generateMetadata() {
  const tr = await getAdminI18n();
  return { title: tr("Xem trước bản nháp") };
}

export default async function PreviewDraftPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { role, db } = await requireAccount("staff");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const record = await db
    .from("lesson_revisions")
    .select("id,body")
    .eq("id", id)
    .maybeSingle();
  if (!record.data) notFound();

  const lesson = lessonSchema.parse(record.data.body);

  return (
    <Frame role={role}>
      <AdminSubnav />
      <DraftPreview id={record.data.id} lesson={lesson} />
    </Frame>
  );
}
