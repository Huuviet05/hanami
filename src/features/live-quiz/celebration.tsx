import {Bird,Cat,Crown,Fish,Flower2,MountainSnow,Rabbit} from "lucide-react";
import {useI18n} from "@/i18n/client";
import type {Score} from "./model";

const icons=[Cat,Rabbit,Bird,Fish,Flower2,MountainSnow];
const names=["Mèo","Thỏ","Chim","Cá","Hoa anh đào","Núi Phú Sĩ"];
export function Avatar({value=0}:{value?:number}){
  const Icon=icons[value]??Cat;
  return <span className="live-avatar" data-avatar={value} aria-hidden><Icon/></span>;
}
export function Avatars({value,onChange}:{value:number;onChange:(n:number)=>void}){
  const tr=useI18n();
  return <fieldset>
    <legend>{tr("Ảnh đại diện")}</legend>
    <div className="avatar-line">
      {icons.map((_,i)=><button type="button" key={i} aria-pressed={value===i} aria-label={tr(names[i])}
        onClick={()=>onChange(i)}><Avatar value={i}/></button>)}
    </div>
  </fieldset>;
}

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
