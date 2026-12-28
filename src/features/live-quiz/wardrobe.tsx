import {useId,useState,useSyncExternalStore} from "react";
import {BadgeCheck,LockKeyhole,ChevronLeft,ChevronRight,CloudCheck,Dices,Shirt,Sparkles} from "lucide-react";
import {motion} from "motion/react";
import {useMotionPreference} from "@/components/ui/use-motion-preference";
import {Button} from "@/components/ui/button";
import {Dialog} from "@/components/ui/dialog";
import {useI18n} from "@/i18n/client";
import {Avatar} from "./mascot";
import {characters,collections,decode,encode,ensembles,eyewear,groupSize,hats,styles,level,prizes,requiredXP,wearableRandom} from "./outfit";
import type {Closet} from "./use-outfit";

// A server-rendered select must wait for React to handle its change event.
const subscribe=()=>()=>{};
const sections=[
  {key:"character",title:"Linh vật",options:characters},
  {key:"style",title:"Trang phục",options:styles},
  {key:"hat",title:"Mũ và nơ",options:hats},
  {key:"glasses",title:"Kính",options:eyewear},
  {key:"ensemble",title:"Trọn bộ",options:ensembles.map(item=>item.title)},
] as const;
type Props={value:number;closet:Closet;onChange?:(value:number)=>void;compact?:boolean;disabled?:boolean};

// Scroll only the collection, never the whole dialog or page.
function showSelected(grid:HTMLDivElement|null){
  const selected=grid?.querySelector<HTMLElement>("[aria-pressed=true]");
  if(!grid||!selected||grid.scrollHeight<=grid.clientHeight)return;
  const gap=selected.getBoundingClientRect().bottom-grid.getBoundingClientRect().bottom;
  if(gap>0)grid.scrollTop+=gap+4;
}

function GroupPicker({group,change}:{group:number;change:(n:number)=>void}){
  const tr=useI18n();
  return <div className="look-groups">
    <button type="button" aria-label={tr("Nhóm trước")} onClick={()=>change((group+collections.length-1)%collections.length)}><ChevronLeft/></button>
    <select value={group} aria-label={tr("Nhóm linh vật")} onChange={e=>change(Number(e.target.value))}>
      {collections.map((name,i)=><option key={name} value={i}>{tr(name)} · {i+1}/{collections.length}</option>)}
    </select>
    <button type="button" aria-label={tr("Nhóm sau")} onClick={()=>change((group+1)%collections.length)}><ChevronRight/></button>
  </div>;
}

function SaveNotice({closet:c,retry,compact}:Pick<Props,"closet"|"compact">&{retry:()=>void}){
  const tr=useI18n();
  if(!c.member)return null;
  const problem=["failed","conflict","expired","unavailable"].includes(c.status);
  if(compact&&!problem&&c.status!=="saving"&&c.status!=="saved")return null;
  const labels={
    ready:"Tự lưu theo tài khoản",loading:"Đang tải tủ đồ…",saving:"Đang lưu trang phục…",
    saved:"Đã lưu vào tài khoản",conflict:"Thiết bị khác vừa đổi trang phục. Hãy kiểm tra bộ mới trước khi chọn lại.",
    failed:"Chưa lưu được trang phục. Bộ trước vẫn đang được dùng.",
    expired:"Phiên đăng nhập đã thay đổi. Hãy tải lại trang.",
    unavailable:"Không tải được tủ đồ tài khoản.",
  };
  return <div className="look-status" role={problem?"alert":"status"}>
    {!problem&&<CloudCheck size={16}/>}<span>{tr(labels[c.status])}</span>
    {["failed","unavailable"].includes(c.status)&&<Button type="button" variant="outline" onClick={retry}>{tr("Thử lại")}</Button>}
    {c.status==="expired"&&<Button type="button" variant="outline" onClick={()=>window.location.reload()}>{tr("Tải lại")}</Button>}
  </div>;
}

export function Wardrobe({value,closet,onChange,compact,disabled}:Props){
  const tr=useI18n();
  const [draft,set]=useState<{code:number;revision:number}>();
  const [tab,switchTo]=useState(1);
  const selected=decode(value);
  const [browse,browseTo]=useState<{from:number;page:number}>();
  const group=browse?.from===value?browse.page:Math.floor(selected.character/groupSize);
  const [page,flip]=useState(group);
  const current=draft?.code??value;
  const look=decode(current);
  const hintId=useId();
  const section=sections[tab];
  const xp=closet.progress?.xp??0;
  const required=requiredXP(look);
  const reduced=useMotionPreference();
  const interactive=useSyncExternalStore(subscribe,()=>true,()=>false);
  const locked=!interactive||disabled||closet.locked;
  const choose=(code:number)=>set(old=>old&&{...old,code});
  const apply=async(code:number,revision:number)=>{
    if(locked)return;
    set(undefined);
    browseTo(undefined);
    if(await closet.save({avatar:code,revision}))onChange?.(code);
  };
  const trigger=<Button type="button" variant="soft" disabled={locked} onClick={()=>{
    set({code:value,revision:closet.revision});switchTo(1);flip(Math.floor(selected.character/groupSize));
  }}><Shirt/>{tr("Phối đồ")}</Button>;
  const notice=<SaveNotice compact={compact} closet={closet} retry={async()=>{
    const saved=await closet.retry();
    if(saved!==undefined)onChange?.(saved);
  }}/>;
  return <>
    {compact?<>{trigger}
      {closet.member&&value!==closet.avatar&&!locked&&<Button type="button" variant="outline"
        onClick={()=>onChange?.(closet.avatar)}>
        <Avatar value={closet.avatar}/>{tr("Dùng bộ đã lưu")}
      </Button>}
      {notice}</>:<fieldset className="look-chooser" disabled={!interactive}>
      <div className="live-line">
        <strong>{tr("Linh vật")} · <span>{tr(characters[selected.character])}</span></strong>{trigger}
      </div>
      <GroupPicker group={group} change={n=>browseTo({from:value,page:n})}/>
      <div className="avatar-line" role="group" aria-label={tr("Ảnh đại diện")}>
        {characters.map((label,i)=>Math.floor(i/groupSize)!==group?null:<button type="button" key={label}
          disabled={locked} aria-pressed={selected.character===i} aria-label={tr(label)} title={tr(label)}
          onClick={()=>apply(encode({...selected,character:i}),closet.revision)}>
          <Avatar value={encode({...selected,character:i})}/>
        </button>)}
      </div>
      {notice}
    </fieldset>}
    <Dialog size="wide" title={tr("Tủ đồ linh vật")} open={!!draft} onClose={()=>set(undefined)}>
      <div className="look-room">
        <div className="look-mirror">
          <motion.div key={current} initial={reduced?false:{scale:.92,y:4,rotate:-3}} animate={{scale:1,y:0,rotate:0}}
            transition={{type:"spring",stiffness:430,damping:22}}>
            <Avatar value={current}/>
          </motion.div>
          <strong aria-live="polite">{tr(characters[look.character])}</strong>
          <Button type="button" variant="outline" size="icon" aria-label={tr("Phối ngẫu nhiên")}
            onClick={()=>{
              const next=wearableRandom(current,xp);
              choose(next);flip(Math.floor(decode(next).character/groupSize));
            }}><Dices/></Button>
        </div>
        <div className="look-tabs" role="group" aria-label={tr("Loại phụ kiện")}>
          {sections.map(({title},i)=><button type="button" key={title} aria-pressed={tab===i} onClick={()=>switchTo(i)}>{tr(title)}</button>)}
        </div>
        {tab===0&&<GroupPicker group={page} change={flip}/>}
        <div key={tab} ref={showSelected} className="look-grid" data-large={tab!==0&&section.options.length>6}>
          {section.options.map((label,i)=>{
            if(tab===0&&Math.floor(i/groupSize)!==page)return null;
            const code=encode(section.key==="ensemble"?{...ensembles[i],character:look.character}:
              {...look,[section.key]:i});
            const prize=prizes.find(item=>item.key===section.key&&item.index===i);
            return <button type="button" key={label} aria-label={tr(label)} aria-describedby={prize?hintId+i:undefined} aria-pressed={current===code} onClick={()=>choose(code)}>
              <Avatar value={code}/><span>{tr(label)}</span>
              {prize&&<small id={hintId+i} className="prize-tier" data-open={xp>=prize.xp}>
                {xp>=prize.xp?<BadgeCheck size={14}/>:<LockKeyhole size={13}/>}
                {tr("Cấp {0}",level(prize.xp))}
              </small>}
            </button>;
          })}
        </div>
        <div className="look-footer">
          {required>xp?<p role="status" className="xp-required"><LockKeyhole size={16}/>{closet.member&&!closet.progress?
            tr("Phần thưởng chưa sẵn sàng trên máy chủ."):closet.member?
            tr("Cấp {0} · Cần thêm {1} XP",level(required),required-xp):
            tr("Đăng nhập và chơi quiz để mở khóa ở cấp {0}.",level(required))}</p>:closet.member&&<p className="live-muted">{tr("Bộ này sẽ dùng khi bạn vào phòng trên mọi thiết bị.")}</p>}
          <div className="live-line">
            <Button type="button" variant="ghost" onClick={()=>set(undefined)}>{tr("Hủy")}</Button>
            <Button type="button" disabled={locked||required>xp} onClick={()=>draft&&apply(current,draft.revision)}><Sparkles/>{tr("Mặc bộ này")}</Button>
          </div>
        </div>
      </div>
    </Dialog>
  </>;
}
