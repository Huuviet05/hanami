import { cookies } from "next/headers";
import { createHmac, randomBytes, randomInt } from "node:crypto";
import { client, cookieOptions, settings, serverDb } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database";
import { session } from "@/features/account/session";
import { change, createGame, present, materialize, type RoomSnapshot } from "@/features/live-quiz/game";
import { makeCards } from "@/features/live-quiz/cards";
import { command, type Reply, type Failure } from "@/features/live-quiz/model";

type Stored = RoomSnapshot | { error: Failure | "conflict" };
const reply = (value: Reply) => Response.json(value, { headers:{ "Cache-Control":"private, no-store" } });

export async function POST(req: Request) {
  const settingsNow = settings();
  if (!settingsNow) return reply({error:"unavailable"});
  if (req.headers.get("origin") !== settingsNow.origin ||
      !req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length")) > 2048) return reply({error:"denied"});
  const parsed = command.safeParse(await req.json().catch(()=>null));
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
    if (cmd.action === "create") {
      const built=await makeCards(cmd,key,settingsNow.secret);
      if(!built) return reply({error:"changed"});
      const {cards,title}=built;
      const game = createGame(key,cmd,title,cards,Date.now());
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
      const data=await store(cmd.action==="join"
        ? {op:"join",pin,key,name:cmd.name,avatar:cmd.avatar??0}
        : cmd.action==="answer" ? {op:"answer",pin,key,turn:cmd.turn,choice:cmd.choice}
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
