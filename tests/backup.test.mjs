import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdir, mkdtemp, readFile, rm, readdir, utimes, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { REQUIRED_TABLES, verifyBackupManifest } from "../scripts/backup-verify.mjs";
import { archive, destination, validateArchive } from "../scripts/backup/archive.mjs";
import { reconcileFirebaseExport } from "../scripts/backup/firebase-audit.mjs";
import { checkConnection } from "../scripts/backup/job.mjs";
import { runPreflight } from "../scripts/backup/preflight.mjs";
import { restoreCheck } from "../scripts/backup/restore.mjs";
import { validDailyTask } from "../scripts/release/backup-status.mjs";
import { planRetention } from "../scripts/backup/retention.mjs";
import { checkObject, probeStorage, storageSource } from "../scripts/backup/storage.mjs";
import { unpackMedia } from "../scripts/backup/media-archive.mjs";
import { analyzeBackupHealth, formatBytes, formatDurationMs } from "../src/features/monitoring/backup-analysis.ts";

const execFileAsync = promisify(execFile);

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

test("OPS-06 · báo lịch bị tắt, lỡ ngày, chạy lỗi hoặc thiếu bản của đúng lượt", () => {
  const now = Date.parse("2026-12-26T02:00:00Z");
  const task = { enabled: true, daily: true, retry: true, result: 0,
    last: "2026-12-26T01:00:00Z", next: "2026-12-27T01:00:00Z" };
  const at = "2026-12-26T01:00:05Z";
  assert.equal(validDailyTask(task, at, now), true);
  for (const change of [{ enabled: false }, { result: 1 }, { retry: false }, { daily: false },
    { next: "2026-12-26T01:00:00Z" }, { last: "2026-12-26T01:55:00Z" }]) {
    assert.equal(validDailyTask({ ...task, ...change }, at, now), false);
  }
  assert.equal(validDailyTask(task, at, now + 86400000), false);
});

test("OPS-06 · phiên Storage chỉ gửi tới đúng dự án và không theo chuyển hướng", async () => {
  const env = {
    SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
    SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
    PGHOST: "db.abcdefghijklmnopqrst.supabase.co",
    PGUSER: "hanami_backup_role",
  };
  const token = "c".repeat(64);
  const item = { bucket: "lesson-audio", name: "sample.wav", size: 2, mime: "audio/wav", etag: '"id"' };
  let calls = 0;
  const download = storageSource(env, async (url, options) => {
    calls++;
    assert.equal(url, env.SUPABASE_URL + "/storage/v1/object/authenticated/lesson-audio/sample.wav");
    assert.equal(options.headers.apikey, env.SUPABASE_PUBLISHABLE_KEY);
    assert.equal(options.headers["x-hanami-backup"], token);
    assert.equal(options.redirect, "error");
    return new Response(Buffer.from([0, 1]), { headers: { "content-type": item.mime, etag: item.etag } });
  }, token);
  assert.deepEqual(await download(item), Buffer.from([0, 1]));
  const buckets = [];
  await probeStorage(env, token, async (url, options) => {
    buckets.push(new URL(url).pathname);
    assert.equal(options.headers["x-hanami-backup"], token);
    return Response.json([]);
  });
  assert.deepEqual(buckets, ["/storage/v1/object/list/private-library", "/storage/v1/object/list/lesson-audio", "/storage/v1/object/list/lesson-media"]);
  await assert.rejects(probeStorage(env, token, async () => new Response(null, { status: 403 })), /bucket/);
  env.PGHOST = "db.zyxwvutsrqponmlkjihg.supabase.co";
  await assert.rejects(download(item), /Sai dự án/);
  assert.equal(calls, 1);
});

test("OPS-06 · preflight phân biệt chế độ drill/backup/all và không lộ giá trị bí mật", async () => {
  const secretToken = "sb_secret_DO_NOT_LEAK_12345";
  const pass = {
    nodeVersion: () => "24.0.0",
    ageVersion: async () => "v1.4.0",
    ageKeygenAvailable: async () => "v1.4.0",
    dockerVersion: async () => "29.9.2",
    pgDumpVersion: async () => "pg_dump (PostgreSQL) 17.12",
    pgRestoreVersion: async () => "pg_restore (PostgreSQL) 17.12",
    psqlVersion: async () => "psql (PostgreSQL) 17.12",
    checkFile: async () => ({ ok: true }),
    checkDir: async () => ({ freeBytes: 5 * 1024 ** 3 }),
  };

  const drillOk = await runPreflight({ mode: "drill", env: {}, probes: pass });
  assert.equal(drillOk.ok, true);
  assert.equal(drillOk.checks.find((c) => c.id === "pg_tools")?.status, "skip");

  const drillFail = await runPreflight({
    mode: "drill",
    env: {},
    probes: { ...pass, dockerVersion: async () => null },
  });
  assert.equal(drillFail.ok, false);
  assert.equal(drillFail.checks.find((c) => c.id === "docker_daemon")?.status, "fail");

  const oldPg = await runPreflight({
    mode: "backup",
    env: {
      PGHOST: "db.example.invalid",
      PGUSER: "hanami",
      PGDATABASE: "postgres",
      PGSSLMODE: "verify-full",
      PGSSLROOTCERT: "/ca.crt",
      PGPASSFILE: "/pgpass",
      HANAMI_BACKUP_DIR: "/backups",
      SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
      HANAMI_STORAGE_KEY_FILE: "/storage-key",
      HANAMI_AGE_RECIPIENT: "age1" + "a".repeat(58),
      PGPASSWORD: secretToken,
    },
    probes: { ...pass, pgDumpVersion: async () => "pg_dump (PostgreSQL) 16.4" },
  });
  assert.equal(oldPg.ok, false);
  assert.equal(oldPg.checks.find((c) => c.id === "pg_tools")?.status, "fail");
  assert.equal(oldPg.checks.find((c) => c.id === "db_connection")?.status, "fail");
  assert.equal(JSON.stringify(oldPg).includes(secretToken), false);
});

test("OPS-06 · retention dry-run mặc định, giữ bản hợp lệ mới nhất và không xóa tệp lạ", async (t) => {
  const root = await workspace(t);
  const nowMs = Date.parse("2026-12-26T00:00:00Z");
  const makeArchive = async (kind, id, daysAgo) => {
    const dir = join(root, `hanami-${kind}-${id}`);
    await mkdir(dir);
    await writeFile(join(dir, "backup.age"), "test");
    await writeFile(
      join(dir, "manifest.json"),
      JSON.stringify({
        ...manifest(),
        kind,
        created_at: new Date(nowMs - daysAgo * 86400000).toISOString(),
      }),
    );
    return `hanami-${kind}-${id}`;
  };

  const dbOld1 = await makeArchive("database", "00000000-0000-4000-8000-000000000001", 45);
  const dbOld2 = await makeArchive("database", "00000000-0000-4000-8000-000000000002", 35);
  const ledgerOnlyOld = await makeArchive("deletions", "00000000-0000-4000-8000-000000000003", 50);
  const stalePartial = join(root, "hanami-database-00000000-0000-4000-8000-000000000004.partial");
  await mkdir(stalePartial);
  const twoDaysAgo = new Date(nowMs - 2 * 86400000);
  await utimes(stalePartial, twoDaysAgo, twoDaysAgo);
  await writeFile(join(root, "unrelated.txt"), "keep");

  const dry = await planRetention(root, { retentionDays: 30, nowMs, apply: false });
  assert.equal(dry.mode, "dry-run");
  assert.equal(dry.deleted_count, 0);
  assert.deepEqual(dry.remove.map((r) => r.name), [dbOld1]);
  assert.equal(dry.keep.some((k) => k.name === dbOld2), true);
  assert.equal(dry.keep.some((k) => k.name === ledgerOnlyOld), true);
  assert.equal(dry.recoverable_pair.status, "none");
  assert.equal(dry.warnings.some((w) => w.includes("Không còn cặp bản sao")), true);
  assert.equal(dry.warnings.some((w) => w.includes("chưa có danh sách xóa tương thích")), true);
  assert.equal(dry.warnings.length, 4);
  assert.equal(dry.ignored_count, 1);
  assert.equal((await readdir(root)).includes(dbOld1), true);

  const applied = await planRetention(root, { retentionDays: 30, nowMs, apply: true });
  assert.equal(applied.deleted_count, 2);
  const left = await readdir(root);
  assert.equal(left.includes(dbOld1), false);
  assert.equal(left.includes("hanami-database-00000000-0000-4000-8000-000000000004.partial"), false);
  assert.equal(left.includes(dbOld2), true);
  assert.equal(left.includes(ledgerOnlyOld), true);
  assert.equal(left.includes("unrelated.txt"), true);
});

test("OPS-06 · retention bảo vệ cặp database format-2 + deletion ledger duy nhất còn phục hồi được", async (t) => {
  const root = await workspace(t);
  const nowMs = Date.parse("2026-12-26T00:00:00Z");
  const storageHash = createHash("sha256").update("media").digest("hex");

  const makeDb = async (id, daysAgo, format = 2) => {
    const dir = join(root, `hanami-database-${id}`);
    await mkdir(dir);
    await writeFile(join(dir, "backup.age"), "test");
    if (format === 2) await writeFile(join(dir, "storage.age"), "media");
    await writeFile(
      join(dir, "manifest.json"),
      JSON.stringify({
        ...manifest(),
        format,
        created_at: new Date(nowMs - daysAgo * 86400000).toISOString(),
        storage_manifest:
          format === 2
            ? {
                scope: "encrypted-files",
                object_count: 1,
                object_bytes: 5,
                size_bytes: 5,
                checksum_sha256: storageHash,
              }
            : { object_count: 0 },
      }),
    );
    return `hanami-database-${id}`;
  };
  const makeLedger = async (id, daysAgo) => {
    const dir = join(root, `hanami-deletions-${id}`);
    await mkdir(dir);
    await writeFile(join(dir, "backup.age"), "test");
    await writeFile(
      join(dir, "manifest.json"),
      JSON.stringify({
        ...manifest(),
        kind: "deletions",
        created_at: new Date(nowMs - daysAgo * 86400000).toISOString(),
      }),
    );
    return `hanami-deletions-${id}`;
  };

  // Newest DB (1d ago, format 1, NO newer ledger) + older full DB (40d ago, format 2) + compatible ledger (38d ago)
  const dbFullOld = await makeDb("00000000-0000-4000-8000-000000000010", 40, 2);
  const ledgerCompat = await makeLedger("00000000-0000-4000-8000-000000000011", 38);
  const dbLegacyNew = await makeDb("00000000-0000-4000-8000-000000000012", 1, 1);
  const dbObsolete = await makeDb("00000000-0000-4000-8000-000000000013", 60, 1);

  const plan = await planRetention(root, { retentionDays: 30, nowMs, apply: false });
  assert.equal(plan.recoverable_pair.status, "full");
  assert.equal(plan.recoverable_pair.database, dbFullOld);
  assert.equal(plan.recoverable_pair.deletions, ledgerCompat);
  assert.equal(plan.keep.some((k) => k.name === dbFullOld), true);
  assert.equal(plan.keep.some((k) => k.name === ledgerCompat), true);
  assert.equal(plan.keep.some((k) => k.name === dbLegacyNew), true);
  assert.deepEqual(plan.remove.map((r) => r.name), [dbObsolete]);
  assert.equal(plan.warnings.some((w) => w.includes("chưa có danh sách xóa tương thích")), true);
  assert.equal(plan.warnings.some((w) => w.includes("định dạng cũ thiếu Storage")), true);

  // Also test when ONLY legacy format-1 DB exists without any ledger -> status none
  const emptyLedgerRoot = await workspace(t);
  const dir = join(emptyLedgerRoot, "hanami-database-00000000-0000-4000-8000-000000000020");
  await mkdir(dir);
  await writeFile(join(dir, "backup.age"), "test");
  await writeFile(join(dir, "manifest.json"), JSON.stringify(manifest()));
  const noPair = await planRetention(emptyLedgerRoot, { retentionDays: 30, nowMs });
  assert.equal(noPair.recoverable_pair.status, "none");
  assert.equal(noPair.warnings.some((w) => w.includes("Không còn cặp bản sao")), true);
});

test(
  "OPS-06 · script Windows Task Scheduler dry-run an toàn với đường dẫn có dấu cách và không lộ secret",
  { skip: process.platform !== "win32" },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "hanami backup dir "));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const envFile = join(dir, "backup env.txt");
    await writeFile(envFile, "PGPASSFILE=C:\\secret\\should_not_appear.txt\n");
    const runner = join(process.cwd(), "ops", "windows-run-backup.ps1");
    const register = join(process.cwd(), "ops", "windows-register-backup-task.ps1");

    const runOut = await execFileAsync("powershell.exe", [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      runner,
      "-RepoRoot",
      process.cwd(),
      "-EnvFile",
      envFile,
      "-NodeExe",
      process.execPath,
      "-DryRun",
    ]);
    const parsedRun = JSON.parse(runOut.stdout);
    assert.equal(parsedRun.ok, true);
    assert.equal(parsedRun.dry_run, true);
    assert.equal(parsedRun.args[0], `--env-file=${envFile}`);
    assert.equal(runOut.stdout.includes("should_not_appear"), false);

    const regOut = await execFileAsync("powershell.exe", [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      register,
      "-EnvFile",
      envFile,
      "-NodePath",
      process.execPath,
      "-SkipPreflight",
    ]);
    const parsedReg = JSON.parse(regOut.stdout);
    assert.equal(parsedReg.ok, true);
    assert.equal(parsedReg.dry_run, true);
    assert.equal(parsedReg.arguments.includes(`"${envFile}"`), true);
    assert.equal(regOut.stdout.includes("should_not_appear"), false);
  },
);

test("OPS-06 · đối soát Firebase Auth export phát hiện zombie UID mà không lộ UID hay email", () => {
  const deletedUid = "firebase-uid-deleted-123";
  const deletedHash = createHash("sha256").update(deletedUid, "utf8").digest("hex");
  const clean = reconcileFirebaseExport(
    { users: [{ localId: "active-uid", email: "active@example.invalid" }] },
    [deletedHash],
  );
  assert.equal(clean.ok, true);
  assert.equal(clean.zombie_count, 0);

  const zombie = reconcileFirebaseExport(
    JSON.stringify({
      users: [
        { localId: deletedUid, email: "deleted@example.invalid" },
        { localId: "active-uid", email: "active@example.invalid" },
      ],
    }),
    [`\\x${deletedHash.toUpperCase()}`],
  );
  assert.equal(zombie.ok, false);
  assert.equal(zombie.zombie_count, 1);
  assert.deepEqual(zombie.zombie_hashes, [deletedHash]);
  const serialized = JSON.stringify(zombie);
  assert.equal(serialized.includes(deletedUid), false);
  assert.equal(serialized.includes("deleted@example.invalid"), false);
});

test("OPS-06 · phân tích chẩn đoán lịch sử sao lưu (treo, dừng giữa chừng, thiếu checksum, chưa xác minh)", () => {
  const nowMs = Date.parse("2026-12-26T12:00:00Z");
  const diagnostics = analyzeBackupHealth(
    {
      last_success_at: "2026-12-26T03:00:00Z",
      last_success_checksum: "a".repeat(64),
      last_verified_at: "2026-12-25T03:00:00Z",
      last_failure_at: "2026-12-26T06:00:00Z",
      stale: false,
      pending_deletions: 0,
      recent_runs: [
        {
          id: "1",
          kind: "full",
          status: "running",
          started_at: "2026-12-26T09:00:00Z",
          finished_at: null,
          size_bytes: null,
          checksum_sha256: null,
          restore_verified_at: null,
          error_summary: null,
          created_by: "hanami-backup",
        },
        {
          id: "2",
          kind: "full",
          status: "failed",
          started_at: "2026-12-26T06:00:00Z",
          finished_at: null,
          size_bytes: null,
          checksum_sha256: null,
          restore_verified_at: null,
          error_summary: null,
          created_by: "hanami-backup",
        },
        {
          id: "3",
          kind: "full",
          status: "succeeded",
          started_at: "2026-12-26T03:00:00Z",
          finished_at: "2026-12-26T03:05:00Z",
          size_bytes: 0,
          checksum_sha256: null,
          restore_verified_at: null,
          error_summary: null,
          created_by: "hanami-backup",
        },
      ],
    },
    nowMs,
  );
  assert.equal(diagnostics.stalledRuns.length, 1);
  assert.equal(diagnostics.interruptedRuns.length, 1);
  assert.equal(diagnostics.incompleteRuns.length, 1);
  assert.equal(diagnostics.failureNewerThanSuccess, true);
  assert.equal(diagnostics.restoreUnverified, true);
  assert.equal(diagnostics.warnings.length, 5);
  assert.equal(formatBytes(2048), "2.0 KB");
  assert.equal(formatDurationMs("2026-12-26T03:00:00Z", "2026-12-26T03:02:15Z"), "2 phút 15 giây");
});
