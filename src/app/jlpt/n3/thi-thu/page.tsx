import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { getI18n } from "@/i18n/server";
import { Exam } from "@/features/jlpt/exam/exam";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Thi thử JLPT N3") };
}

export default async function ExamPage() {
  const user = await requireAccount();
  return <Frame role={user.role}><Exam key={user.id} owner={user.id}/></Frame>;
}
