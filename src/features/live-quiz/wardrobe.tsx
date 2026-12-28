import {useState} from "react";
import {Dices,Shirt,Sparkles} from "lucide-react";
import {motion,useReducedMotion} from "motion/react";
import {Button} from "@/components/ui/button";
import {Dialog} from "@/components/ui/dialog";
import {useI18n} from "@/i18n/client";
import {Avatar} from "./mascot";
import {characters,decode,encode,eyewear,hats,styles,variants} from "./outfit";

const sections=[
  {key:"character",title:"Linh vật",options:characters},
  {key:"style",title:"Trang phục",options:styles},
  {key:"hat",title:"Mũ và nơ",options:hats},
  {key:"glasses",title:"Kính",options:eyewear},
] as const;
type Props={value:number;onChange:(value:number)=>void;compact?:boolean;disabled?:boolean};
export function Wardrobe({value,onChange,compact,disabled}:Props){
  const tr=useI18n();
  const [draft,set]=useState<number>();
  const [tab,switchTo]=useState(1);
  const selected=decode(value);
  const current=draft??value;
  const look=decode(current);
  const section=sections[tab];
  const reduced=useReducedMotion();
  const trigger=<Button type="button" variant="soft" disabled={disabled} onClick={()=>{set(value);switchTo(1);}}>
    <Shirt/>{tr("Phối đồ")}</Button>;
  return <>
    {compact?trigger:<fieldset className="look-chooser">
      <div className="live-line"><strong>{tr("Linh vật")}</strong>{trigger}</div>
      <div className="avatar-line" role="group" aria-label={tr("Ảnh đại diện")}>
        {characters.map((label,i)=><button type="button" key={label} aria-pressed={selected.character===i}
          aria-label={tr(label)} title={tr(label)} onClick={()=>onChange(encode({...selected,character:i}))}>
          <Avatar value={encode({...selected,character:i})}/>
        </button>)}
      </div>
    </fieldset>}
    <Dialog title={tr("Tủ đồ linh vật")} open={draft!==undefined} onClose={()=>set(undefined)}>
      <div className="look-room">
        <div className="look-mirror">
          <motion.div key={current} initial={reduced?false:{scale:.92,y:4,rotate:-3}} animate={{scale:1,y:0,rotate:0}}
            transition={{type:"spring",stiffness:430,damping:22}}>
            <Avatar value={current}/>
          </motion.div>
          <Button type="button" variant="outline" size="icon" aria-label={tr("Phối ngẫu nhiên")}
            onClick={()=>set((current+1+Math.floor(Math.random()*(variants-1)))%variants)}><Dices/></Button>
        </div>
        <div className="look-tabs" role="group" aria-label={tr("Loại phụ kiện")}>
          {sections.map(({title},i)=><button type="button" key={title} aria-pressed={tab===i} onClick={()=>switchTo(i)}>{tr(title)}</button>)}
        </div>
        <div className="look-grid">
          {section.options.map((label,i)=><button type="button" key={label} aria-pressed={look[section.key]===i}
            onClick={()=>set(encode({...look,[section.key]:i}))}>
            <Avatar value={encode({...look,[section.key]:i})}/><span>{tr(label)}</span>
          </button>)}
        </div>
        <div className="live-line"><Button type="button" variant="ghost" onClick={()=>set(undefined)}>{tr("Hủy")}</Button>
          <Button type="button" disabled={disabled} onClick={()=>{onChange(current);set(undefined);}}><Sparkles/>{tr("Mặc bộ này")}</Button>
        </div>
      </div>
    </Dialog>
  </>;
}
