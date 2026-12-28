import {useState} from "react";
import {BadgeCheck} from "lucide-react";
import {useI18n} from "@/i18n/client";
import {pinFromText} from "./entry-tools";

export function PinField({value,change}:{value:string;change:(pin:string)=>void}){
  const tr=useI18n();
  const [bad,setBad]=useState(false);
  function update(next:string){
    setBad(false);
    change(next);
  }
  return <div className="pin-field">
    <div className="live-line"><label htmlFor="entry-pin">{tr("Mã PIN")}</label>
      <span id="pin-hint" data-ready={value.length===8}>
        {value.length===8?<><BadgeCheck size={16}/>8/8</>:value?value.length+"/8":tr("Dán PIN hoặc liên kết mời")}
      </span>
    </div>
    <input autoComplete="off" className="live-pin" id="entry-pin" aria-invalid={bad} aria-describedby={bad?"pin-error":"pin-hint"}
      required placeholder="0000 0000" inputMode="numeric" pattern="[0-9]{8}" value={value}
      onPaste={e=>{
        const text=e.clipboardData.getData("text");
        const full=pinFromText(text);
        if(full){e.preventDefault();update(full);return;}
        if(/^\d{1,7}$/.test(text.normalize("NFKC")))return;
        e.preventDefault();change("");setBad(true);
      }}
      onChange={e=>{
        const raw=e.target.value.normalize("NFKC");
        const next=pinFromText(raw)||raw.replace(/\D/g,"");
        if(next.length>8){change("");setBad(true);}
        else update(next);
      }}/>
    {bad&&<p role="alert" id="pin-error">{tr("Dùng mã 8 chữ số hoặc liên kết mời của phòng.")}</p>}
  </div>;
}
