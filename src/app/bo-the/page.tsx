import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getLibrary } from "@/features/cards/repository";
import { TrashPage } from "@/features/cards/trash";
import { trashRows } from "@/features/cards/tree";
import { Decks } from "@/features/cards/decks";
import { ActivityTracker } from "@/features/study/activity-tracker";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Bộ thẻ") };
}
export default async function DeckPage({ searchParams }: PageProps<"/bo-the">) {
  const tr = await getI18n();
  const { deck, action } = await searchParams;
  const user = await learner();
  const data = await getLibrary(user);
  return (
    <Frame role={user.role}>
      <ActivityTracker />
      {data && action === "trash" && data.collection ? (
        <TrashPage rows={trashRows(data, tr("Chưa phân bộ"))} revision={data.collection} />
      ) : data ? (
        <Decks
          key={String(deck) + String(action)}
          data={data}
          id={typeof deck === "string" ? deck : undefined}
          initial={action === "import" || action === "export" ? action : undefined}
        />
      ) : (
        <p role="alert">{tr("Chưa tải được bộ thẻ. Hãy tải lại trang.")}</p>
      )}
    </Frame>
  );
}
