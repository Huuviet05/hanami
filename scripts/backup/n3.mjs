import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Each immutable edition has a separate encrypted backup. Re-downloading it every
// day would exhaust the free network allowance. Check every object name and size.
export async function checkN3(db, root) {
  await edition(db, root, 1, "n3-sessions", "d41db05c20b7d36ad2f6f7cea71a721b7ad573cbb04b6333ba1adb6f8e20ea1d");
  await edition(db, root, 2, "n3-exam", "7a4cd2a368d2d843d0ebea5347772491a15079187a9055417c1f121ec9e7719f");
  await edition(db, root, 3, "n3-errata", "1df80f756f386de1ceb8b603cb397a905c8f6f29fea3912309f205558b267e5b");
  await edition(db, root, 5, "n3-solutions", "79ab27621919272c0c18f030abc79b62a6dfc96f7ea07785fdf1a5b001076457");
  await edition(db, root, 4, "n3-reading", "fd5f5cd996a2b6b6e819e9724505322be8bfe4e1c4439719c089556cc26ad88c");
}

async function edition(db, root, version, bucket, digest) {
  const state = await db.sql(`select case
    when not exists(select from hanami_private.resource_rights where resource='jlpt-n3-periods' and version=${version} and scope='study') then 'inactive'
    when not exists(select from storage.buckets where id='${bucket}') then 'missing'
    else coalesce((select encode(sha256(convert_to(string_agg(name||':'||(metadata->>'size'),',' order by name collate "C"),'UTF8')),'hex')
      from storage.objects where bucket_id='${bucket}'),'missing') end`);
  if (state === "inactive") return;
  if (state !== digest)
    throw Error("Kho N3 thiếu tệp hoặc sai kích thước");
  const source = join(root, "n3-v" + version + ".hanami.age");
  const sha = createHash("sha256");
  for await (const bytes of createReadStream(source)) sha.update(bytes);
  if (sha.digest("hex") !== (await readFile(source + ".sha256", "ascii")).trim())
    throw Error("Sai mã kiểm tra bản sao N3");
}
