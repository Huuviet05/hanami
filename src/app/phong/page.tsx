import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { session } from "@/features/account/session";
import { publicUnits } from "@/features/deck-quiz/repository";
import { catalog } from "@/features/quiz-studio/repository";
import {accountOutfit} from "@/features/live-quiz/outfit-store";
import { Live } from "@/features/live-quiz/live";
import "./live.css";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title:tr("Phòng quiz") };
}
export default async function RoomPage({searchParams}: PageProps<"/phong">) {
  const [user,{pin,deck,mode}] = await Promise.all([session(),searchParams]);
  const initialLook=user?accountOutfit(user):null;
  const units = publicUnits();
  if (user && !pin) {
    const sets=await catalog();
    if (!("error" in sets)) {
      for (const q of [...sets.mine,...sets.public]) {
        units.push({id:(q.state?"draft:":"quiz:")+q.id,group:q.level,name:q.title,choices:q.count,pairs:0});
      }
    }
  }
  return <Frame role={user?.role}>
    <Live key={user?.id ?? "guest"} signedIn={!!user} account={user?.id} initialLook={await initialLook??undefined} selfPaced={mode==="self"} units={units}
      initialPin={typeof pin==="string" && /^\d{8}$/.test(pin) ? pin : ""}
      source={units.find(u=>u.id===deck)?.id ?? units[0].id}/>
  </Frame>;
}
