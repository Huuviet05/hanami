// Run only against a fresh, network-isolated PostgreSQL with demo authentication.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { sandbox } from "../../scripts/backup/sandbox.mjs";

const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
await sandbox(async db => {
  await db.sql("insert into hanami_private.session_issuer(digest) values(sha256(convert_to(repeat('b',64),'UTF8')));");
  // Only this RPC uses the real migration. The rest of the account fixture remains simulated.
  const bridge = createServer(async (req, res) => {
    try {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 120000) throw Error("Input too large");
      }
      if (req.method !== "POST" || JSON.parse(body).issuer !== "b".repeat(64)) throw Error("Invalid test issuer");
      const hex = Buffer.from(body).toString("hex");
      const result = await db.sql("set role anon; select public.live_quiz(convert_from(decode('" + hex + "','hex'),'UTF8')::jsonb);");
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
