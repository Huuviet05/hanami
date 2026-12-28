import { session } from "@/features/account/session";
import { publicUnits } from "@/features/deck-quiz/repository";
import { catalog } from "@/features/quiz-studio/repository";
import { Library } from "@/features/quiz-studio/library";

export default async function Page({searchParams}:PageProps<"/quiz">) {
  const [{tab},user,items]=await Promise.all([searchParams,session(),catalog()]);
  const mode=tab==="queue"&&user?.role==="admin"?"queue":tab==="mine"&&user?"mine":"public";
  const failed="error" in items;
  const list=failed ? [] : items[mode];
  const course=mode!=="public"?[]:publicUnits().map(u=>({
    id:u.id,revision:0,title:u.name,level:u.group,count:Math.min(10,u.choices),
  }));
  return <Library key={mode} mode={mode} items={[...list,...course]} failed={failed} signedIn={!!user} admin={user?.role==="admin"}/>;
}
