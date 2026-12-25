import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getLibrary } from "@/features/cards/repository";
import { Decks } from "@/features/cards/decks";

export const metadata = { title: "Bộ thẻ" };
export default async function DeckPage() {
  const user = await learner();
  const data = await getLibrary(user);
  return (
    <Frame role={user.role}>
      {data ? <Decks data={data} /> : <p role="alert">Chưa tải được bộ thẻ. Hãy tải lại trang.</p>}
    </Frame>
  );
}
