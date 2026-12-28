import {z} from "zod";
import {notFound} from "next/navigation";
import {requireAccount} from "@/features/account/session";
import {readRun} from "@/features/quiz-journal/repository";
import {visible} from "@/features/quiz-journal/visible";
import {canRetry} from "@/features/quiz-journal/model";
import {Retry} from "@/features/quiz-journal/practice";
import "@/app/luyen-tap/bo-the/quiz.css";
import "../../journal.css";

export default async function Page({params,searchParams}:PageProps<"/quiz/luot-lam/[id]/luyen-lai">){
  await requireAccount();
  const {id}=await params;
  if(!z.uuid().safeParse(id).success)notFound();
  const includeBlank=(await searchParams).blank==="1";
  const report=await readRun(id);
  const items=report?.items.filter(q=>canRetry(q,includeBlank));
  if(!items?.length)notFound();
  return <Retry key={id+":"+includeBlank} id={id} includeBlank={includeBlank} first={visible(items[0])} total={items.length}/>;
}
