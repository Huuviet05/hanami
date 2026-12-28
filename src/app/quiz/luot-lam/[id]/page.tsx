import {z} from "zod";
import {notFound} from "next/navigation";
import {requireAccount} from "@/features/account/session";
import {readClassic} from "@/features/quiz-journal/classic";
import {readRun} from "@/features/quiz-journal/repository";
import {Details} from "@/features/quiz-journal/details";
import "../journal.css";

export default async function Page({params,searchParams}:PageProps<"/quiz/luot-lam/[id]">){
  await requireAccount();
  const {id}=await params;
  if(!z.uuid().safeParse(id).success)notFound();
  const classic=(await searchParams).classic==="1";
  const report=await (classic?readClassic(id):readRun(id));
  if(!report)notFound();
  return <Details key={id} report={report} classic={classic}/>;
}
