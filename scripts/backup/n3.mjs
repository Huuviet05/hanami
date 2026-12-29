import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Immutable catalog v1 has one encrypted source archive. Re-downloading it every
// day would exhaust the free network allowance. Check every object name and size.
export async function checkN3(db, root) {
  const state = await db.sql(`select case
    when not exists(select from hanami_private.resource_rights where resource='jlpt-n3-periods' and version=1 and scope='study') then 'inactive'
    when not exists(select from storage.buckets where id='n3-sessions') then 'missing'
    else coalesce((select encode(sha256(convert_to(string_agg(name||':'||(metadata->>'size'),',' order by name collate "C"),'UTF8')),'hex')
      from storage.objects where bucket_id='n3-sessions'),'missing') end`);
  if (state === "inactive") return;
  if (state !== "d41db05c20b7d36ad2f6f7cea71a721b7ad573cbb04b6333ba1adb6f8e20ea1d")
    throw Error("Kho N3 thiếu tệp hoặc sai kích thước");
  const source = join(root, "n3-v1.hanami.age");
  const sha = createHash("sha256");
  for await (const bytes of createReadStream(source)) sha.update(bytes);
  if (sha.digest("hex") !== (await readFile(source + ".sha256", "ascii")).trim())
    throw Error("Sai mã kiểm tra bản sao N3");
}
