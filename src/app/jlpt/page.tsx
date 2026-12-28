import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getPracticeOverview } from "@/features/quiz/repository";
import { JlptSetup } from "@/features/quiz/jlpt-setup";
import { ActivityTracker } from "@/features/study/activity-tracker";
import { inventory, selection } from "@/features/jlpt/catalog";
import { bankVersion } from "@/features/jlpt/forms";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Ngân hàng JLPT") };
}

export default async function JlptPage({ searchParams }: PageProps<"/jlpt">) {
  const user = await learner();
  const [tr, params, overview, response] = await Promise.all([
    getI18n(), searchParams, getPracticeOverview(user),
    user.db.rpc("question_bank_count", { payload: { mode: "jlpt", bank_version: bankVersion } }),
  ]);
  const bank = inventory.safeParse(response.data);
  const open = overview?.open_attempts.filter((item) => item.mode === "jlpt") ?? [];
  return (
    <Frame role={user.role}>
      <ActivityTracker />
      <p className="kicker">{tr("Luyện theo cấp độ, kỹ năng và dạng câu.")}</p>
      <h1 className="mb-6">{tr("Ngân hàng JLPT")}</h1>
      {bank.success ? (
        <JlptSetup bank={bank.data} open={open} initial={selection(bank.data.facets, user.target, params)} />
      ) : (
        <p role="alert">{tr("Chưa tải được ngân hàng JLPT. Hãy tải lại trang.")}</p>
      )}
    </Frame>
  );
}
