// Offline check by default. --stage requires a time-limited private release on the destination.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";

const hash = bytes => createHash("sha256").update(bytes).digest("hex");
const editions = [
  ["--base", "HANAMI_N3_SESSIONS", "n3-sessions", 306451325, 2855, 1160,
    "d87c04bdfdff2325d1914003d1fdf5f92077ee7b871db96c43d2e266fb21d214"],
  ["--supplement", "HANAMI_N3_SUPPLEMENT", "n3-exam", 9725773, 363, 65,
    "7570dd631bddc7169516623869d2df8191de8622d327e6a3e872d3097a131dc0"],
  ["--errata", "HANAMI_N3_ERRATA", "n3-errata", 48795, 73, 6,
    "2e57bd55c848633d61eb6fff1911570815e5f126ada64bab93983bbdee901090"],
  ["--reading", "HANAMI_N3_READING", "n3-reading", 59161, 16, 3,
    "ce16c0969e7646038696f3c98144e30a42e1e6d235a1dc9a3a44f66a00e98b5e"],
  ["--solutions", "HANAMI_N3_SOLUTIONS", "n3-solutions", 6235775, 3350, 34,
    "01704d6a9bc17115181a4e20f9204a1ef77698b6fe51dc0ca28172f7ef3855fb"],
];
const args = process.argv.slice(2).filter(a => a !== "--stage");
const version = editions.findIndex(([flag]) => flag === (args[0] ?? "--base")) + 1;
assert.ok(args.length <= 1 && version > 0);
const [, env, bucket, start, count, objects, expected] = editions[version - 1];
const pack = await readFile(process.env[env]);
assert.equal(hash(pack), expected);
const directory = pack.subarray(start);
const index = JSON.parse(directory);
const files = new Map([[hash(directory), directory]]);
let questions = 0;
for (const [name, [offset, size, digest]] of Object.entries(index)) {
  const body = pack.subarray(offset, offset + size);
  assert.equal(hash(body), digest);
  files.set(digest, body);
  if (version === 3 && name === "2013-07/L.key") {
    assert.equal(body.length, 28);
    assert.ok(body.every(x => x >= 1 && x <= 4));
    questions += size;
  }
  if (!name.endsWith(".json")) continue;
  const rows = JSON.parse(body);
  if (version === 5) {
    assert.match(name, /^20\d\d-(07|12)\.[134]\.json$/);
    assert.ok(rows.every(r => r.reason && r.key >= 1 && r.key <= 4 && ["go", "lw", "hanami"].includes(r.source)));
    questions += rows.length;
    continue;
  }
  const [at, count] = index[name.replace(".json", ".key")];
  assert.equal(rows.length, count);
  for (const [i, row] of rows.entries()) {
    assert.ok(pack[at + i] >= 1 && pack[at + i] <= row.choices && row.choices === row.options.length);
    assert.ok(!("answer" in row || "correct" in row || "key" in row));
    for (const asset of [row.sound, ...(row.images ?? [])].filter(Boolean)) assert.ok(index[asset] || version === 2); // v2 references validated v1 assets too
  }
  questions += count;
}
assert.equal(questions, count);
assert.equal(files.size, objects);
console.log("N3", questions, "questions,", files.size, "unique objects verified");
if (!process.argv.includes("--stage")) process.exit(0);

const { SUPABASE_URL: base, SUPABASE_PUBLISHABLE_KEY: apikey, DB_SESSION_KEY: issuer } = process.env;
assert.ok(issuer?.length >= 32 && apikey && /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(base));
const proof = createHash("sha256").update("n3-stage-v" + version).update(Buffer.from(hash(issuer), "hex")).digest("hex");
const headers = { apikey, "x-hanami-n3": proof, "Content-Type": "application/octet-stream", "Cache-Control": "no-store" };
const endpoint = base + "/storage/v1/object/";
async function stage([digest, body]) {
  const name = bucket + "/" + digest + ".bin";
  for (let i = 0; i < 6; i++) {
    try {
      const write = await fetch(endpoint + name, {
        headers, method: "POST", body, redirect: "error", signal: AbortSignal.timeout(45000),
      });
      const duplicate = !write.ok && (write.status === 409 || /Duplicate|already exists/i.test(await write.text()));
      if (!write.ok && !duplicate) throw Error("Storage insert " + write.status);
      if (write.ok) await write.arrayBuffer();
      // No upsert. A duplicate only counts after comparing the bytes read back.
      const read = await fetch(endpoint + "authenticated/" + name, {
        headers, redirect: "error", signal: AbortSignal.timeout(45000),
      });
      if (!read.ok) throw Error("Storage read " + read.status);
      assert.equal(hash(Buffer.from(await read.arrayBuffer())), digest);
      return;
    } catch (error) {
      if (i === 5 || / (401|403)$/.test(error.message)) throw error;
      await delay(600 * 2 ** i);
    }
  }
}
const pending = files.entries();
let verified = 0;
await Promise.all(Array.from({ length: 5 }, async () => {
  for (const file of pending) {
    await stage(file);
    if (++verified % 100 === 0) console.log("Verified", verified);
  }
}));
console.log("Storage verified", verified);
