import { z } from "zod";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { getI18n } from "@/i18n/server";
import { Exam } from "@/features/jlpt/exam/exam";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Thi thử JLPT N3") };
}

export default async function ExamPage({searchParams}:PageProps<"/jlpt/n3/thi-thu">) {
  const initial = z.uuid().safeParse((await searchParams).luot).data;
  const user = await requireAccount();
  return <Frame role={user.role}><Exam key={user.id + initial} owner={user.id} initial={initial}/></Frame>;
}
