import {Crown} from "lucide-react";
import {Avatar} from "./mascot";
export {Avatar};
import {useI18n} from "@/i18n/client";
import type {Score} from "./model";

export function Podium({players}:{players:Score[]}){
  const tr=useI18n();
  const winners=players.filter(p=>p.rank<=3);
  return <section className="surface live-panel live-awards">
    <h1><Crown aria-hidden/>{tr("Bục vinh danh")}</h1>
    <ol className="live-podium" data-many={winners.length>3}>
      {winners.map(p=><li key={p.id} data-rank={p.rank}>
        <Avatar value={p.avatar}/>
        <strong>{p.name}</strong>
        <span>{tr("{0} điểm",p.points)}</span>
        <b>#{p.rank}</b>
      </li>)}
    </ol>
  </section>;
}
