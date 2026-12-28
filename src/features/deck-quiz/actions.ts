"use server";

import { randomUUID } from "node:crypto";
import { settings } from "@/lib/supabase/client";
import { session } from "@/features/account/session";
import { request, type Reply } from "./model";
import {record} from "../quiz-journal/repository";
import {duration,journalError,windows} from "../quiz-journal/model";
import { loadDeck } from "./repository";
import { play, question,readTicket } from "./engine";

const previewSecret = randomUUID();

export async function quizStep(payload: unknown,timing:unknown=[]): Promise<Reply> {
  const now = Date.now();
  const parsed = request.safeParse(payload);
  if (!parsed.success) return { error: "Lựa chọn không hợp lệ. Hãy thử lại." };
  const input = parsed.data;
  const user = await session();
  const ctx = { owner: user?.id ?? "guest", secret: settings()?.secret ?? previewSecret };
  const options = input.action === "start" ? input.config : readTicket(ctx, input.ticket, now)?.config;
  if (!options) return { error: "Bộ thẻ đã đổi hoặc lượt luyện đã hết hạn. Hãy tạo bài mới." };
  const deck = await loadDeck(user, options.source);
  const pool=deck?.pool;
  if (!pool) return { error: "Không mở được bộ thẻ. Hãy kiểm tra tài khoản và thử lại." };
  const result=play(ctx,input,pool,now);
  if(user&&input.action==="check"&&"review" in result){
    const state=readTicket(ctx,input.ticket,now);
    const spans=windows.safeParse(timing);
    if(!state||!spans.success)return {error:journalError};
    const {review}=result;
    const {item}=question(ctx,{...state,index:state.focus?.[state.index]??state.index},pool);
    const id=state.run??state.nonce;
    const saved=await record({id,source:"deck:"+state.nonce,title:deck.source.name.slice(0,400)||"Bộ thẻ cá nhân",
      turn:state.index,total:options.count,item:{...item,kind:options.kind,direction:options.direction,
        selected:review.selected,correct:review.correct,hints:review.hints,readings:review.readings,explanation:"",
        outcome:review.right?"correct":review.blank?"blank":"wrong",ms:duration(spans.data,now)}});
    if(!saved)return {error:journalError};
    if(!result.next)result.reportId=id;
  }
  return result;
}
