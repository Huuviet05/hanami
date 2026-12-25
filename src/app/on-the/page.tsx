import { getDeck } from "@/features/lesson/repository";
import { Review } from "@/features/review/review";
import { Preview } from "@/features/shell/preview";

export const metadata = { title: "Ôn thẻ" };

export default function ReviewPage() {
  const deck = getDeck();
  return (
    <Preview>
      <Review cards={deck.map(({ id, word }) => ({ id, word }))} savedId={deck.at(-1)!.id} />
    </Preview>
  );
}
