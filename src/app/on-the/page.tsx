import { getDeck } from "@/features/lesson/repository";
import { Review } from "@/features/review/review";
import { Preview } from "@/features/shell/preview";
import { Frame } from "@/features/account/frame";
import { session } from "@/features/account/session";
import { learner } from "@/features/study/repository";
import { Practice } from "@/features/cards/practice";
import { practiceSet } from "@/features/cards/plan";
import { getLibrary, getQueue } from "@/features/cards/repository";
import { StudyCards } from "@/features/cards/session";

export const metadata = { title: "Ôn thẻ" };

export default async function ReviewPage({ searchParams }: PageProps<"/on-the">) {
  if (await session()) {
    const user = await learner();
    const { practice, forgotten } = await searchParams;
    if (typeof practice === "string") {
      const data = await getLibrary(user);
      return <Frame role={user.role}>{data ?
        <Practice key={practice + String(forgotten)} cards={practiceSet(data, practice, forgotten === "1")} /> :
        <p role="alert">Chưa tải được thẻ. Hãy thử lại.</p>}</Frame>;
    }
    const batch = await getQueue(user);
    return (
      <Frame role={user.role}>
        {batch ? (
          <StudyCards initial={batch} />
        ) : (
          <p role="alert">Chưa tải được thẻ ôn. Hãy tải lại trang.</p>
        )}
      </Frame>
    );
  }
  const deck = getDeck();
  return (
    <Preview>
      <Review cards={deck.map(({ id, word }) => ({ id, word }))} savedId={deck.at(-1)!.id} />
    </Preview>
  );
}
