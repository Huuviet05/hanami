import { Frame } from "@/features/account/frame";
import { session } from "@/features/account/session";
import { getI18n } from "@/i18n/server";
import { StudioNav } from "@/features/quiz-studio/nav";
import "./studio.css";

export async function generateMetadata(){
  const tr=await getI18n();
  return { title:tr("Thư viện quiz") };
}
export default async function Layout({children}:{children:React.ReactNode}) {
  const user=await session();
  return <Frame role={user?.role}>
    <div className="studio"><StudioNav signedIn={!!user} admin={user?.role==="admin"}/>{children}</div>
  </Frame>;
}
