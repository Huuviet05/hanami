import { notFound } from "next/navigation";
import { requireAccount } from "@/features/account/session";
import { historyItem } from "@/features/quiz-studio/repository";
import { report } from "@/features/live-quiz/report";
import { Results } from "@/features/live-quiz/results";

export default async function Page({params}:PageProps<"/quiz/bao-cao/[id]">){
  await requireAccount();
  const data=await historyItem((await params).id);
  if(!data) notFound();
  return <section className="studio-stack">
    <h1>{data.snapshot.title}</h1>
    <Results host archive data={report(data.snapshot)}/>
  </section>;
}
