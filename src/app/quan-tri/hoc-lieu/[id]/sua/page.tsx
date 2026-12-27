import { getAdminI18n } from "@/i18n/admin";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { Frame } from "@/features/account/frame";
import { buttonVariants } from "@/components/ui/button";
import { requireAccount } from "@/features/account/session";
import { AdminSubnav } from "@/features/content/admin-subnav";
import { lessonSchema } from "@/features/content/schema";
import { cmsAssetSchema } from "@/features/content/cms-types";
import { LessonEditor } from "@/features/content/editor/lesson-editor";

export async function generateMetadata() {
  const tr = await getAdminI18n();
  return { title: tr("Chỉnh sửa bản nháp") };
}

export default async function EditLessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const tr = await getAdminI18n();
  const { role, db } = await requireAccount("staff");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();

  const [record, check, assetsRes] = await Promise.all([
    db
      .from("lesson_revisions")
      .select("id,lesson_id,revision,body,edit_version,published_at,withdrawn_at,withdrawal_mode")
      .eq("id", id)
      .maybeSingle(),
    db.rpc("review_issues", { draft_id: id }),
    db.rpc("list_cms_assets"),
  ]);
  if (!record.data) notFound();

  if (record.data.published_at || record.data.withdrawn_at) {
    return (
      <Frame role={role}>
        <AdminSubnav />
        <section className="surface mx-auto grid max-w-2xl gap-4 p-6">
          <p className="removed-notice">
            <ShieldAlert size={18} className="mt-0.5 shrink-0 text-accent" />
            <span>
              {tr("Phiên bản")} {record.data.lesson_id} {tr("(Bản")} {record.data.revision}{tr(") đã")}{" "}
              {record.data.withdrawn_at ? tr("thu hồi") : tr("xuất bản")} {tr("nên không thể sửa trực tiếp. Hãy tạo bản nháp đính chính mới ở trang chi tiết phiên bản.")}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href={`/quan-tri/hoc-lieu/${id}`} className={buttonVariants()}>
              {tr("Mở trang chi tiết để tạo bản sửa")}
            </Link>
            <Link href="/quan-tri/hoc-lieu" className={buttonVariants({ variant: "outline" })}>
              {tr("Về kho học liệu")}
            </Link>
          </div>
        </section>
      </Frame>
    );
  }

  const lesson = lessonSchema.parse(record.data.body);
  const assets = z.array(cmsAssetSchema).safeParse(assetsRes.data);

  return (
    <Frame role={role}>
      <AdminSubnav />
      <Link href="/quan-tri/hoc-lieu" className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-accent">
        <ArrowLeft size={16} /> {tr("Về kho học liệu")}
      </Link>
      {query.tao === "1" && (
        <p role="status" className="mb-4 rounded-xl bg-sky p-3.5 text-sm font-semibold text-ink-blue">
          {tr("Đã tạo bản nháp mới. Bạn có thể tiếp tục hoàn thiện nội dung và tài nguyên bên dưới.")}
        </p>
      )}
      <LessonEditor
        mode="edit"
        revisionId={record.data.id}
        initialLesson={lesson}
        initialEditVersion={record.data.edit_version}
        initialIssues={check.data ?? []}
        initialAssets={assets.success ? assets.data : []}
      />
    </Frame>
  );
}
