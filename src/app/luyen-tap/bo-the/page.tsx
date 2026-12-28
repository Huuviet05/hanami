import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { session } from "@/features/account/session";
import { sources } from "@/features/deck-quiz/repository";
import { DeckQuiz } from "@/features/deck-quiz/quiz";
import "./quiz.css";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Quiz từ bộ thẻ") };
}

export default async function DeckQuizPage({ searchParams }: PageProps<"/luyen-tap/bo-the">) {
  const [user, { deck }] = await Promise.all([session(), searchParams]);
  const { listed, unavailable } = await sources(user);
  const initial = listed.find(s => s.id === deck) ?? listed.find(s => s.choices >= 5) ?? listed[0];
  return <Frame role={user?.role}>
    <DeckQuiz key={user?.id ?? "guest"} initial={initial.id} sources={listed}
      signedIn={!!user} unavailable={unavailable || (!!deck && deck !== initial.id)} />
  </Frame>;
}
