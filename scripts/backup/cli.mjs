import { basename } from "node:path";
import { archive, destination } from "./archive.mjs";
import { checkConnection, daily } from "./job.mjs";
import { postgres } from "./process.mjs";
import { restoreCheck } from "./restore.mjs";

const [mode, folder, ledger, exportRoot] = process.argv.slice(2);
const {
  HANAMI_BACKUP_DIR: root,
  HANAMI_AGE_RECIPIENT: recipient,
  HANAMI_AGE_IDENTITY: identity,
} = process.env;
async function main() {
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
  console.log(JSON.stringify({ ok: true, ...(await main()) }));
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
