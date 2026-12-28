"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { saveQuiz } from "./actions";
import { errors } from "./model";

const labels={submit:"Gửi duyệt",approve:"Duyệt và xuất bản",return:"Trả về chỉnh sửa",withdraw:"Gỡ công khai"};
export function Moderate({action,id,revision}:{action:keyof typeof labels;id:string;revision:number}){
  const [confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const tr=useI18n(),router=useRouter();
  async function act(){
    if (busy) return;
    if(!confirm && (action==="approve" || action==="withdraw")) return setConfirm(true);
    setBusy(true);
    try {
      const result=await saveQuiz({id,revision,action});
      if(result.error) return setError(result.error);
      setConfirm(false);
      router.push(action==="approve"?"/quiz":action==="return"?"/quiz?tab=queue":"/quiz?tab=mine");
      router.refresh();
    } catch { setError(errors.unavailable); }
    finally { setBusy(false); }
  }
  return <>
    <Button type="button" variant={action==="approve"?"default":"outline"} disabled={busy} onClick={act}>
      {(confirm ? tr("Xác nhận")+" · " : "") + tr(labels[action])}
    </Button>
    {confirm && <Button variant="ghost" disabled={busy} onClick={()=>setConfirm(false)}>{tr("Hủy")}</Button>}
    {error && <p role="alert">{tr(error)}</p>}
  </>;
}
