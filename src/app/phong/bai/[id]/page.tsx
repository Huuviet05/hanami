import {notFound} from "next/navigation";
import {z} from "zod";
import {Frame} from "@/features/account/frame";
import {session} from "@/features/account/session";
import {AssignmentRoom} from "@/features/assignments/room";
import "../../live.css";

export default async function Page({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!z.uuid().safeParse(id))notFound();
  const user=await session();
  return <Frame role={user?.role}><AssignmentRoom key={id} id={id} signedIn={!!user}/></Frame>;
}
