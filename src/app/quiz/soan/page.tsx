import { notFound } from "next/navigation";
import { requireAccount } from "@/features/account/session";
import { readQuiz } from "@/features/quiz-studio/repository";
import { Editor } from "@/features/quiz-studio/editor";

export default async function Page({searchParams}:PageProps<"/quiz/soan">){
  const [user,{id,review}]=await Promise.all([requireAccount(),searchParams]);
  if(id===undefined) return <Editor key="new"/>;
  if(typeof id!=="string") notFound();
  const doc=await readQuiz(id,true);
  if(!doc) notFound();
  return <Editor key={id+":"+doc.revision+":"+review} id={id} doc={doc}
    review={review==="1" && user.role==="admin" && doc.state==="pending"}/>;
}
