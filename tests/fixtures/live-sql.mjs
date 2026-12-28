// Run only against a fresh, network-isolated PostgreSQL with demo authentication.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { livePool } from "./live-pool.mjs";
import { sandbox } from "../../scripts/backup/sandbox.mjs";

const flags = process.argv.slice(2);
const args = flags.filter(arg=>arg!=="--load" && arg!=="--fast-long");
const loadTest = flags.includes("--load");
const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
await sandbox(async db => {
  await db.sql("insert into hanami_private.session_issuer(digest) values(sha256(convert_to(repeat('b',64),'UTF8')));");
  await db.sql(`
    insert into hanami_private.accounts(firebase_uid,email) values ('studio-a','a@example.invalid'),('studio-b','b@example.invalid');
    insert into hanami_private.sessions(token_hash,account_id)
    select sha256(convert_to(repeat(case firebase_uid when 'studio-a' then 'c' else 'd' end,64),'UTF8')),id
    from hanami_private.accounts where firebase_uid like 'studio-%';
    insert into hanami_private.staff(user_id,role) select id,'admin' from hanami_private.accounts where firebase_uid='studio-a';
  `);
  // Optional acceleration only skips the 2.5s intro of a 188-question load run.
  // Keep both the real answer window and the first 15-question run unchanged.
  if(loadTest && flags.includes("--fast-long")) await db.sql(`
    create function public.fast_intro() returns trigger language plpgsql as $intro$
    begin
      if new.game->>'phase'='playing' and jsonb_array_length(new.game->'cards')=188
        and (old.game->>'phase'='lobby' or old.game->'turn' is distinct from new.game->'turn') then
        new.game:= new.game || jsonb_build_object('start',(new.game->>'start')::bigint-2500,
          'end',(new.game->>'end')::bigint-2500);
      end if;
      return new;
    end $intro$;
    create trigger fast_intro before update of game on hanami_private.live_rooms
      for each row execute function public.fast_intro();
  `);
  const pool=livePool(db);
  // Room and studio RPCs use the real migrations. The rest of the account fixture remains simulated.
  const bridge = createServer(async (req, res) => {
    try {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 4500000) throw Error("Input too large");
      }
      const {rpc,token,payload}=JSON.parse(body);
      if (req.method !== "POST" || payload.issuer !== "b".repeat(64) ||
        !["live_quiz","quiz_wardrobe","quiz_journal","quiz_studio","quiz_assignment"].includes(rpc) || !["","c".repeat(64),"d".repeat(64)].includes(token))
        throw Error("Invalid test call");
      const hex = Buffer.from(JSON.stringify(payload)).toString("hex");
      const sql = "set role anon; set request.headers = '{\"x-hanami-session\":\""+token+"\"}'; " +
        "select public."+rpc+"(convert_from(decode('" + hex + "','hex'),'UTF8')::jsonb);";
      const result=await pool.query(sql);
      res.end(result);
    } catch {
      res.writeHead(400);
      res.end('{"error":"unavailable"}');
    }
  });
  bridge.listen(3214,"127.0.0.1");
  await once(bridge,"listening");
  try {
    const test = spawn(process.execPath,[cli,"test","tests/live.account.ts","--retries=0",...args],{
      stdio:"inherit", env:{...process.env, TEST_ACCOUNTS:"1", HANAMI_LIVE_SQL:"1", HANAMI_LIVE_LOAD:loadTest?"1":"0"},
    });
    const [code] = await once(test,"exit");
    if (code !== 0) throw Error("Live quiz integration test failed");
  } finally {
    bridge.close();
    await pool.end();
  }
},{fixture:true});
