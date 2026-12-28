import { z } from "zod";
import { cookies } from "next/headers";
import { createHmac, randomBytes, randomInt } from "node:crypto";
import { client, cookieOptions, settings, serverDb } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database";
import { session } from "@/features/account/session";
import { change, createGame, present, materialize, type RoomSnapshot } from "@/features/live-quiz/game";
import {freeLooks} from "@/features/live-quiz/outfit";
import {accountOutfit} from "@/features/live-quiz/outfit-store";
import { makeCards } from "@/features/live-quiz/cards";
import { command, type Reply, type Failure } from "@/features/live-quiz/model";

const extra=z.union([
  z.strictObject({action:z.literal("rooms")}),
  z.strictObject({action:z.literal("signal"),pin:z.string().regex(/^\d{8}$/),match:z.uuid()}),
  z.strictObject({action:z.literal("save-result"),pin:z.string().regex(/^\d{8}$/),match:z.uuid()}),
]);
type Stored = RoomSnapshot | { error: Failure | "conflict" };
const reply = (value: Reply) => Response.json(value, { headers:{ "Cache-Control":"private, no-store" } });

export async function POST(req: Request) {
  const settingsNow = settings();
  if (!settingsNow) return reply({error:"unavailable"});
  if (req.headers.get("origin") !== settingsNow.origin ||
      !req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length")) > 2048) return reply({error:"denied"});
  const parsed = command.or(extra).safeParse(await req.json().catch(()=>null));
  if (!parsed.success) return reply({error:"invalid"});
  const cmd = parsed.data;
  const db = (await serverDb()) ?? client(settingsNow);
  async function store(payload: Record<string, Json>): Promise<Stored> {
    const { data, error } = await db.rpc("live_quiz",{ payload: { ...payload, issuer:settingsNow!.issuer } })
      .abortSignal(AbortSignal.timeout(6500));
    if (error || !data) return {error:"unavailable"};
    return data as unknown as Stored;
  }
  try {
    const user = await session();
    const jar = await cookies();
    let guest = jar.get("hanami-player")?.value;
    if (!user && cmd.action === "create") return reply({error:"signin"});
    if (!user && cmd.action==="join") {
      if (!guest || !/^[0-9a-f]{64}$/.test(guest)) guest = randomBytes(32).toString("hex");
      jar.set("hanami-player",guest,cookieOptions(settingsNow, 24*3600));
    }
    if (!user && (!guest || !/^[0-9a-f]{64}$/.test(guest))) return reply({error:"needJoin"});
    const key = createHmac("sha256",settingsNow.secret)
      .update(user ? "live:member:"+user.id : "live:guest:"+guest).digest("hex");
    // Premium looks must match the signed-in player's server-validated wardrobe.
    if(cmd.action==="dress"&&cmd.avatar>=freeLooks&&(!user||(await accountOutfit(user))?.avatar!==cmd.avatar))
      return reply({error:"denied"});
    if(cmd.action==="rooms"||cmd.action==="signal"||cmd.action==="save-result"){
      if(!user&&cmd.action!=="signal")return reply({error:"signin"});
      const result=await store(cmd.action==="rooms"?{op:"rooms",key}:{op:cmd.action,pin:cmd.pin,match:cmd.match,key});
      if("error" in result)return reply({error:result.error==="conflict"?"changed":result.error});
      if("game" in result)return reply({error:"unavailable"});
      return Response.json(result,{headers:{"Cache-Control":"private, no-store"}});
    }
    if(cmd.action==="replay"){
      if(!user)return reply({error:"signin"});
      const read=await store({op:"load",pin:cmd.pin,key});
      if("error" in read)return reply({error:"expired"});
      const game=read.game;
      if(game.host!==key||game.phase!=="finished"||game.matchId!==cmd.match)return reply({error:"denied"});
      const host=game.players.find(p=>p.key===key)!;
      const saved=await accountOutfit(user);
      const next=createGame(key,{action:"create",name:host.name,avatar:saved?.avatar??host.avatar,teams:game.teams,source:"",
        count:game.cards.length,seconds:game.seconds as 10|20|30|60,bonus:game.bonus},game.title,game.cards,Date.now());
      return create(next);
    }
    if (cmd.action === "create") {
      const [built,saved]=await Promise.all([makeCards(cmd,key,settingsNow.secret),user?accountOutfit(user):null]);
      if(!built) return reply({error:"changed"});
      if(!saved&&(cmd.avatar??0)>=freeLooks)return reply({error:"denied"});
      const {cards,title}=built;
      const game = createGame(key,{...cmd,avatar:saved?.avatar??cmd.avatar},title,cards,Date.now());
      return create(game);
    }
    async function create(game:RoomSnapshot["game"]){
      for (let i=0;i<4;i++) {
        const pin = String(randomInt(100_000_000)).padStart(8,"0");
        const made = await store({op:"create",pin,game:game as unknown as Json});
        if ("error" in made) {
          if (made.error === "conflict") continue;
          return reply({error:made.error});
        }
        return reply({view:present(made.game,pin,key,made.now)});
      }
      return reply({error:"unavailable"});
    }
    const { pin } = cmd;
    if (cmd.action==="read" || cmd.action==="answer" || cmd.action==="join") {
      const saved=cmd.action==="join"&&user?await accountOutfit(user):null;
      if(cmd.action==="join"&&!saved&&(cmd.avatar??0)>=freeLooks)return reply({error:"denied"});
      const data=await store(cmd.action==="join"
        ? {op:"join",pin,key,name:cmd.name,avatar:saved?.avatar??cmd.avatar??0}
        : cmd.action==="answer" ? {op:"answer",pin,key,turn:cmd.turn,choice:cmd.choice,activeMs:cmd.activeMs??null}
        : {op:"watch",pin,key});
      if ("error" in data) return reply({error:data.error==="conflict"?"changed":data.error});
      return reply({view:present(materialize(data),pin,key,data.now)});
    }
    for (let i=0;i<10;i++) {
      const before = await store({op:"load",pin,key});
      if ("error" in before) return reply({error:before.error==="conflict" ? "changed" : before.error});
      const result = change(materialize(before),key,cmd,before.now);
      if (result === "read") return reply({view:present(before.game,pin,key,before.now)});
      if (result !== "write") return reply({error:result});
      const after = await store({op:"write",pin,revision:before.revision,game:before.game as unknown as Json});
      if ("error" in after) {
        if (after.error === "conflict") {
          await new Promise(r=>setTimeout(r,randomInt(15,100)));
          continue;
        }
        return reply({error:after.error});
      }
      if (cmd.action==="leave") return reply({error:"needJoin"});
      return reply({view:present(after.game,pin,key,after.now)});
    }
    return reply({error:"changed"});
  } catch {
    return reply({error:"unavailable"});
  }
}
