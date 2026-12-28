import {session} from "@/features/account/session";
import { notFound } from "next/navigation";
import { readQuiz } from "@/features/quiz-studio/repository";
import { questionView } from "@/features/quiz-studio/model";
import { Practice } from "@/features/quiz-studio/practice";
export default async function Page({params,searchParams}:PageProps<"/quiz/choi/[id]">){
  const [{id},{draft}]=await Promise.all([params,searchParams]);
  const doc=await readQuiz(id,draft==="1");
  if (!doc || (draft==="1" && !doc.mine)) notFound();
  return <Practice member={!!(await session())} key={id+":"+doc.revision} id={id} draft={draft==="1"} revision={doc.revision}
    title={doc.body.title} count={doc.body.questions.length} first={questionView(doc.body.questions[0])}/>;
}
