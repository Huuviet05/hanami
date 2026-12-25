import { basename } from "node:path";
import { archive, destination } from "./archive.mjs";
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
  return {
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
