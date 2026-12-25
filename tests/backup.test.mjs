import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, readFile, rm, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { REQUIRED_TABLES, verifyBackupManifest } from "../scripts/backup-verify.mjs";
import { archive, destination, validateArchive } from "../scripts/backup/archive.mjs";
import { checkConnection } from "../scripts/backup/job.mjs";
import { restoreCheck } from "../scripts/backup/restore.mjs";
import { checkObject, storageSource } from "../scripts/backup/storage.mjs";
import { unpackMedia } from "../scripts/backup/media-archive.mjs";

function manifest() {
  return {
    format: 1,
    kind: "database",
    created_at: new Date().toISOString(),
    size_bytes: 4,
    checksum_sha256: createHash("sha256").update("test").digest("hex"),
    storage_manifest: { object_count: 0 },
    firebase_export_note: "separate",
    row_counts: Object.fromEntries(REQUIRED_TABLES.map((t) => [t, 0])),
  };
}
async function workspace(t) {
  const dir = await mkdtemp(join(tmpdir(), "hanami-check-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test("OPS-06 · từ chối cấu hình mặc định, kết nối thiếu TLS và lưu trong repo", async () => {
  assert.throws(() => checkConnection({}));
  const pg = {
    PGHOST: "db.example.invalid",
    PGUSER: "backup",
    PGDATABASE: "postgres",
    PGSSLMODE: "verify-full",
    PGSSLROOTCERT: "ca",
    PGPASSFILE: "pass",
  };
  assert.doesNotThrow(() => checkConnection(pg));
  for (const patch of [
    { PGPASSWORD: "password" },
    { PGSSLMODE: "require" },
    { PGHOST: "/tmp" },
    { PGPASSFILE: "" },
  ])
    assert.throws(() => checkConnection({ ...pg, ...patch }));
  await assert.rejects(destination(process.cwd()), /ngoài dự án/);
  await assert.rejects(destination("./tmp"), /tuyệt đối/);
});

test("OPS-06 · từ chối thời điểm tương lai, số dòng và số tệp không hợp lệ", () => {
  const m = manifest();
  assert.equal(
    verifyBackupManifest({ ...m, created_at: new Date(Date.now() + 3600000).toISOString() }).ok,
    false,
  );
  for (const count of [-1, NaN, 1.2, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(verifyBackupManifest({ ...m, row_counts: { ...m.row_counts, cards: count } }).ok, false);
    assert.equal(verifyBackupManifest({ ...m, storage_manifest: { object_count: count } }).ok, false);
  }
});

test("OPS-06 · dọn bản ghi dở nếu không lấy được snapshot", async (t) => {
  const root = await workspace(t);
  const db = {
    session() {
      throw Error("snapshot failed");
    },
  };
  await assert.rejects(archive(db, root, "age1" + "a".repeat(58)), /snapshot failed/);
  assert.deepEqual(await readdir(root), []);
});

test("OPS-06 · mốc 24 giờ, bản cũ và manifest thiếu tệp", async () => {
  const old = manifest();
  const limit = Date.parse(old.created_at) + 86400000;
  assert.equal(verifyBackupManifest(old, null, limit).ok, true);
  assert.equal(verifyBackupManifest(old, null, limit + 1).ok, false);
  assert.equal((await unpackMedia("", old)).verified, false);
  await assert.rejects(unpackMedia("", old, "", "output"), /metadata/);
  assert.equal(verifyBackupManifest({ ...old, format: 2 }).ok, false);
});

const item = { bucket: "lesson-media", name: "photo.png", mime: "image/png", size: 3, etag: '"abc"' };
test("OPS-06 · chặn đường dẫn ngoài bucket, sai loại và quá dung lượng", () => {
  for (const patch of [
    { bucket: "accounts" },
    { name: "../photo.png" },
    { name: "a%2Fphoto.png" },
    { name: "photo.wav" },
    { mime: "text/html" },
    { size: 0 },
    { size: 4194305 },
    { etag: null },
  ])
    assert.throws(() => checkObject({ ...item, ...patch }));
});

test("OPS-06 · tải riêng tư đúng phiên bản và từ chối phản hồi thiếu, thừa hoặc đổi ETag", async (t) => {
  const file = join(await workspace(t), "credential");
  const env = { SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co", HANAMI_STORAGE_KEY_FILE: file };
  await writeFile(file, "sb_secret_test");
  const headers = { "content-type": item.mime, etag: item.etag };
  const read = storageSource(env, async (url, options) => {
    assert.equal(url, env.SUPABASE_URL + "/storage/v1/object/authenticated/lesson-media/photo.png");
    assert.equal(options.redirect, "error");
    assert.equal(options.headers.apikey, "sb_secret_test");
    return new Response("abc", { headers });
  });
  assert.deepEqual(await read(item), Buffer.from("abc"));
  for (const reply of [
    new Response("abc", { headers, status: 403 }),
    new Response("abc", { headers: { ...headers, etag: '"different"' } }),
    new Response("abc", { headers: { ...headers, "content-type": "image/webp" } }),
    new Response("ab", { headers }),
    new Response("abcd", { headers }),
  ])
    await assert.rejects(storageSource(env, async () => reply)(item), /Storage/);
  await assert.rejects(storageSource({ ...env, SUPABASE_URL: "http://example.invalid" })(item), /URL/);
  await writeFile(file, "sb_publishable_test");
  await assert.rejects(storageSource(env)(item), /loại khóa/);
});

test("OPS-06 · kiểm tra checksum, loại bản sao và ngày yêu cầu xóa trước khi khởi động Docker", async (t) => {
  const db = await workspace(t),
    ledger = await workspace(t);
  const m = manifest();
  await writeFile(join(db, "backup.age"), "test");
  await writeFile(join(db, "manifest.json"), JSON.stringify(m));
  await writeFile(join(ledger, "backup.age"), "test");
  await writeFile(
    join(ledger, "manifest.json"),
    JSON.stringify({ ...m, kind: "deletions", created_at: "2025-01-01T00:00:00Z" }),
  );
  await assert.rejects(restoreCheck(db, ledger, "identity"), /cũ hơn/);
  await assert.rejects(validateArchive(db, "deletions"), /checksum/);
  await writeFile(join(db, "backup.age"), "tEst");
  await assert.rejects(validateArchive(db, "database"), /checksum/);
  assert.equal(await readFile(join(db, "backup.age"), "utf8"), "tEst");
});
