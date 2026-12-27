import { getI18n } from "@/i18n/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Frame } from "@/features/account/frame";
import { buttonVariants } from "@/components/ui/button";
import { Workspace } from "@/features/study/workspace";
import { learner } from "@/features/study/repository";
import { attempt } from "@/features/study/model";
import { Reader } from "@/features/study/reader";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Lượt học") };
}
export default async function Study({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getI18n();
  const { id } = await params;
  const { db, role, prefs, id: userId } = await learner();
  if (!z.uuid().safeParse(id).success) notFound();
  const [{ data, error }, prof] = await Promise.all([
    db.rpc("read_attempt", { attempt_id: id }),
    db.from("profiles").select("timezone").eq("user_id", userId).maybeSingle(),
  ]);
  if (!error && data === null) notFound();
  const removed = z.object({ removed: z.literal(true) }).safeParse(data).success;
  const parsed = attempt.safeParse(data);
  if (error || !parsed.success)
    return (
      <Frame role={role}>
        <h1>{removed ? tr("Bài học đã được gỡ") : tr("Chưa thể tải bài học")}</h1>
        <Link href="/bai-hoc" className={buttonVariants({ className: "mt-5" })}>
          {tr("Về danh sách bài")}
        </Link>
      </Frame>
    );
  const lesson = parsed.data;
  return (
    <Frame role={role}>
      <Workspace initial={prefs} title={lesson.title} eyebrow={lesson.level + (" " + tr("· Bản") + " ") + lesson.revision}>
        <Reader key={id + ":" + lesson.finished} id={id} lesson={lesson} timezone={prof.data?.timezone ?? "Asia/Ho_Chi_Minh"} />
      </Workspace>
    </Frame>
  );
}
