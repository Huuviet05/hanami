"use client";
import {useState,useSyncExternalStore} from "react";
import {QRCodeSVG} from "qrcode.react";
import {Check,Copy} from "lucide-react";
import {Button} from "@/components/ui/button";
import {useI18n} from "@/i18n/client";

const subscribe=()=>()=>{};
export function Invite({path,children}:{path:string;children:React.ReactNode}) {
  const tr=useI18n();
  const origin=useSyncExternalStore(subscribe,()=>location.origin,()=>"");
  const [copied,setCopied]=useState(false),[manual,setManual]=useState(false);
  const url=origin+path;
  async function share(){
    try{await navigator.clipboard.writeText(url);setCopied(true);}
    catch{setManual(true);}
  }
  return <section className="surface live-panel live-invite">
    <div className="invite-ticket">
      <div className="invite-qr">{origin && <QRCodeSVG size={164} marginSize={4} level="M" value={url}
        role="img" aria-label={tr("Quét mã QR để tham gia")}/>}
        <p className="live-muted">{tr("Quét mã QR để tham gia")}</p>
      </div>
      <div className="invite-copy">{children}</div>
    </div>
    <Button variant="outline" disabled={!origin} onClick={share}>{copied?<Check/>:<Copy/>}{tr(copied?"Đã sao chép":"Sao chép liên kết mời")}</Button>
    {manual && <input aria-label={tr("Liên kết mời")} value={url} readOnly onFocus={e=>e.target.select()}/>}
  </section>;
}
