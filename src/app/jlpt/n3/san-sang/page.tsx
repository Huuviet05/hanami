import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getI18n } from "@/i18n/server";
import { Readiness } from "@/features/jlpt/readiness/readiness";

export async function generateMetadata() {
  const tr=await getI18n();
  return {title:tr("Sẵn sàng thi N3")};
}

export default async function Page() {
  const user=await learner();
  return <Frame role={user.role}><Readiness owner={user.id} key={user.id}/></Frame>;
}
