import {CircleCheck,CircleX,Crown,TimerOff} from "lucide-react";
import {motion} from "motion/react";
import {useMotionPreference} from "@/components/ui/use-motion-preference";
import {Avatar} from "./mascot";
export {Avatar};
import {useI18n} from "@/i18n/client";
import type {Score} from "./model";
import {podiumOutcome} from "./report";

const messages={
  "win":"Bạn đã chiến thắng!","tie":"Bạn đồng hạng nhất!",
  "team-win":"Đội của bạn chiến thắng!","team-tie":"Hai đội hòa nhau",
  sakura:"Đội Sakura chiến thắng",fuji:"Đội Fuji chiến thắng",complete:"Bục vinh danh",
};

function Petals({small=false}:{small?:boolean}){
  return <span className="festival-petals" aria-hidden>
    {Array.from({length:small?6:18},(_,i)=><i key={i} style={{
      left:((i*37+5)%96)+"%",animationDelay:(i%5)*.065+"s",
    }}/>)}
  </span>;
}

type Reaction={avatar?:number;result:"right"|"wrong"|"skip";gain:number};
export function AnswerReaction({avatar,result,gain}:Reaction){
  const tr=useI18n();
  const reduce=useMotionPreference();
  const right=result==="right";
  const skip=result==="skip";
  const Icon=right?CircleCheck:skip?TimerOff:CircleX;
  return <div className="answer-reaction" data-reaction={result} data-revealed="true">
    <span className="reaction-figure">
      {right&&!reduce&&<Petals small/>}
      <motion.span className="reaction-pose" initial={reduce||skip?false:{y:0,rotate:0}}
        animate={reduce||skip?{y:0,rotate:0}:right?
          {y:[0,3,-11,0,-3,0],rotate:[0,-6,7,0,-3,0]}:
          {y:[0,3,2,0],rotate:[0,-9,-6,0]}}
        transition={{duration:reduce||skip ? 0 : right ? .56 : .46,ease:"easeOut"}}>
        <Avatar value={avatar}/>
      </motion.span>
    </span>
    <div>
      <div className="reaction-title"><Icon aria-hidden size={21}/>
        {right?tr("Chính xác"):skip?tr("Bỏ trống"):tr("Chưa đúng")}
        {right&&gain>0&&<b className="festival-gain">+{gain}</b>}
      </div>
      {!right&&<small>{tr("Xem lại đáp án có dấu tích nhé.")}</small>}
    </div>
  </div>;
}

export function Podium({players,me,teams}:{players:Score[];me:string;teams?:boolean}){
  const tr=useI18n();
  const reduced=useMotionPreference();
  const winners=players.filter(p=>p.rank<=3);
  const result=podiumOutcome(players,me,teams);
  const win=result==="win"||result==="team-win"||result==="tie";
  return <section className="surface live-panel live-awards" data-outcome={result}>
    {win&&!reduced&&<Petals/>}
    <h1 aria-live="polite"><Crown aria-hidden/>{tr(messages[result])}</h1>
    {result!=="complete"&&<p className="podium-label">{tr("Bục vinh danh")}</p>}
    <ol className="live-podium" data-many={winners.length>3}>
      {winners.map(p=><li key={p.id} data-rank={p.rank} data-self={p.id===me}>
        <Avatar value={p.avatar}/>
        <strong>{p.name}</strong>
        <span>{tr("{0} điểm",p.points)}</span>
        <b>#{p.rank}</b>
      </li>)}
    </ol>
  </section>;
}
