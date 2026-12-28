"use client";
import {useState} from "react";
import {Download} from "lucide-react";
import {useI18n} from "@/i18n/client";
import {Button} from "@/components/ui/button";

export function DownloadReport({id}:{id:string}){
  const tr=useI18n();
  const [busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
  async function download(){
    setBusy(true);setFailed(false);
    try{
      const res=await fetch("/api/v1/live/reports/"+id,{cache:"no-store"});
      if(!res.ok||!res.headers.get("content-type")?.includes("spreadsheetml"))throw Error();
      const a=document.createElement("a");
      a.href=URL.createObjectURL(await res.blob());
      a.download="hanami-"+id+".xlsx";
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }catch{setFailed(true);}
    finally{setBusy(false);}
  }
  return <><Button variant="outline" disabled={busy} onClick={download}><Download/>{tr(busy?"Đang xuất…":"Xuất Excel")}</Button>
    {failed&&<p role="alert">{tr("Không xuất được báo cáo. Kiểm tra quyền chủ phòng và thử lại.")}</p>}</>;
}
