import { basename, join } from "node:path";
import { archive, destination, validateArchive } from "./archive.mjs";
import { checkConnection, daily } from "./job.mjs";
import { runPreflight } from "./preflight.mjs";
import { postgres } from "./process.mjs";
import { restoreCheck } from "./restore.mjs";
import { planRetention } from "./retention.mjs";

const args = process.argv.slice(2);
const [mode, folder, ledger, exportRoot] = args;
const {
  HANAMI_BACKUP_DIR: root,
  HANAMI_AGE_RECIPIENT: recipient,
  HANAMI_AGE_IDENTITY: identity,
} = process.env;
async function main() {
  if (mode === "preflight") {
    const scope = args.find((a) => a.startsWith("--mode="))?.slice(7) ?? "all";
    const result = await runPreflight({ mode: scope, env: process.env });
    if (!result.ok) process.exitCode = 1;
    return result;
  }
  if (mode === "retention") {
    const daysArg = args.find((a) => a.startsWith("--days="))?.slice(7);
    const retentionDays = daysArg === undefined ? 30 : Number(daysArg);
    const apply = args.includes("--apply") && !args.includes("--dry-run");
    return planRetention(root, { retentionDays, apply });
  }
  if (mode === "verify-latest") {
    checkConnection(process.env);
    if (!identity) throw Error("Thiếu khóa phục hồi");
    const pair = (await planRetention(root)).recoverable_pair;
    if (pair.status !== "full") throw Error("Thiếu bản đầy đủ gồm database, Storage và danh sách xóa");
    const database = join(root, pair.database);
    const { manifest } = await validateArchive(database, "database");
    const checksum = manifest.checksum_sha256;
    if (!/^[0-9a-f]{64}$/.test(checksum)) throw Error("Sai checksum");
    // Only restore inside Docker. Mark the matching job after all checks, including Storage.
    const result = await restoreCheck(database, join(root, pair.deletions), identity);
    const marked = await postgres().sql(`with marked as (
      update hanami_private.backup_runs set status='verified',restore_verified_at=now()
      where kind='full' and created_by='hanami-backup' and status='succeeded'
        and checksum_sha256='${checksum}' returning id
    ) select exists(select from marked) or exists(select from hanami_private.backup_runs
      where kind='full' and created_by='hanami-backup' and status='verified'
        and checksum_sha256='${checksum}' and restore_verified_at is not null);`);
    if (marked !== "t") throw Error("Không tìm thấy lần sao lưu tương ứng trên máy chủ");
    return { ...result, created_at: manifest.created_at, recorded: true };
  }
  if (mode === "verify") {
    if (!folder || !ledger || !identity) throw Error("Thiếu thư mục lưu, danh sách xóa hoặc khóa phục hồi");
    return restoreCheck(folder, ledger, identity, { exportRoot });
  }
  if (!["daily", "deletions"].includes(mode)) throw Error("Sai tác vụ sao lưu");
  checkConnection(process.env);
  await destination(root);
  const db = postgres();
  if (mode === "deletions") {
    const latest = await archive(db, root, recipient, true);
    return { deletions: basename(latest.folder) };
  }
  const { copy, latest } = await daily(db, root, recipient);
  // Enable only for a dedicated archive directory, never on a failed run.
  const retention = process.env.HANAMI_BACKUP_RETENTION_DAYS === "30"
    ? await planRetention(root, { retentionDays: 30, apply: true }) : null;
  return {
    expired_removed: retention?.deleted_count,
    database: basename(copy.folder),
    deletions: basename(latest.folder),
    created_at: copy.manifest.created_at,
    storage_objects: copy.manifest.storage_manifest.object_count,
  };
}

try {
  const result = await main();
  console.log(JSON.stringify(result.ok === false ? result : { ok: true, ...result }));
} catch (error) {
  // Unknown errors (invalid JSON, filesystem, etc.) may contain confidential values.
  const message =
    error instanceof Error &&
    /^(Cần |Thiếu |Sai |Không |Thư mục |Dữ liệu |Danh sách |pg_dump |psql |age |docker )/.test(error.message)
      ? error.message
      : "Kiểm tra cấu hình, quyền đọc ghi và công cụ sao lưu.";
  console.error(JSON.stringify({ ok: false, message }));
  process.exitCode = 1;
}
