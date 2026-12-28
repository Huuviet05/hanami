import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { session } from "@/features/account/session";
import { publicUnits } from "@/features/deck-quiz/repository";
import { Live } from "@/features/live-quiz/live";
import "./live.css";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title:tr("Phòng quiz") };
}
export default async function RoomPage({searchParams}: PageProps<"/phong">) {
  const [user,{pin,deck}] = await Promise.all([session(),searchParams]);
  const units = publicUnits();
  return <Frame role={user?.role}>
    <Live key={user?.id ?? "guest"} signedIn={!!user} units={units}
      initialPin={typeof pin==="string" && /^\d{8}$/.test(pin) ? pin : ""}
      source={units.find(u=>u.id===deck)?.id ?? units[0].id}/>
  </Frame>;
}
