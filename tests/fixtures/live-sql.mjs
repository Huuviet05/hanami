// Run only against a fresh, network-isolated PostgreSQL with demo authentication.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { sandbox } from "../../scripts/backup/sandbox.mjs";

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
  // Room and studio RPCs use the real migrations. The rest of the account fixture remains simulated.
  const bridge = createServer(async (req, res) => {
    try {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 1200000) throw Error("Input too large");
      }
      const {rpc,token,payload}=JSON.parse(body);
      if (req.method !== "POST" || payload.issuer !== "b".repeat(64) ||
        !["live_quiz","quiz_studio","quiz_assignment"].includes(rpc) || !["","c".repeat(64),"d".repeat(64)].includes(token))
        throw Error("Invalid test call");
      const hex = Buffer.from(JSON.stringify(payload)).toString("hex");
      const sql = "set role anon; set request.headers = '{\"x-hanami-session\":\""+token+"\"}'; " +
        "select public."+rpc+"(convert_from(decode('" + hex + "','hex'),'UTF8')::jsonb);";
      const result=await db.sql(sql);
      res.end(result);
    } catch {
      res.writeHead(400);
      res.end('{"error":"unavailable"}');
    }
  });
  bridge.listen(3214,"127.0.0.1");
  await once(bridge,"listening");
  try {
    const test = spawn(process.execPath,[cli,"test","tests/live.account.ts","--retries=0",...process.argv.slice(2)],{
      stdio:"inherit", env:{...process.env, TEST_ACCOUNTS:"1", HANAMI_LIVE_SQL:"1"},
    });
    const [code] = await once(test,"exit");
    if (code !== 0) throw Error("Live quiz integration test failed");
  } finally {
    bridge.close();
  }
},{fixture:true});
