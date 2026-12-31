import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getI18n } from "@/i18n/server";
import { Planner } from "@/features/jlpt/planner/planner";

export async function generateMetadata() {
  const tr=await getI18n();
  return {title:tr("Lịch ôn thi N3")};
}

export default async function Page() {
  const user=await learner();
  return <Frame role={user.role}><Planner key={user.id} owner={user.id}/></Frame>;
}
