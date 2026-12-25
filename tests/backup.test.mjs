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
