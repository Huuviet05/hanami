import { cookies } from "next/headers";
import { createHmac, randomBytes, randomInt } from "node:crypto";
import { client, cookieOptions, settings, serverDb } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database";
import { session } from "@/features/account/session";
import { change, createGame, present, type Game } from "@/features/live-quiz/game";
import { makeCards } from "@/features/live-quiz/cards";
import { command, type Reply } from "@/features/live-quiz/model";

type Snapshot = { game: Game; revision: string; now: number };
type Stored = Snapshot | { error: "limit" | "conflict" | "expired" | "unavailable" };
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
    if (!user && (!guest || !/^[0-9a-f]{64}$/.test(guest))) {
      if (cmd.action !== "join") return reply({error:"needJoin"});
      guest = randomBytes(32).toString("hex");
      jar.set("hanami-player",guest,cookieOptions(settingsNow, 3*3600));
    }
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
    let received = 0;
    for (let i=0;i<10;i++) {
      const before = await store({op:"read",pin});
      if ("error" in before) return reply({error:before.error==="conflict" ? "changed" : before.error});
      // Keep the server receipt time across conflicts, never take timestamps from the client.
      received ||= before.now;
      const result = change(before.game,key,cmd,cmd.action==="answer" ? received : before.now);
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
