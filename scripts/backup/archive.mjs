import { createHash, randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { start, transfer } from "./process.mjs";
import { checksum, withSnapshot } from "./snapshot.mjs";
import { verifyBackupManifest } from "../backup-verify.mjs";

export async function destination(root) {
  if (!root || !isAbsolute(root)) throw Error("Cần thư mục sao lưu riêng có đường dẫn tuyệt đối");
  const target = await realpath(root);
  const rel = relative(await realpath(fileURLToPath(new URL("../../", import.meta.url))), target);
  if (!rel || (!rel.startsWith(".." + sep) && rel !== ".." && !isAbsolute(rel)))
    throw Error("Thư mục sao lưu phải nằm ngoài dự án");
  if (!(await stat(target)).isDirectory()) throw Error("Đích sao lưu không phải thư mục");
  return target;
}

export async function archive(db, root, recipient, ledger = false) {
  const target = await destination(root);
  if (!/^age1(?:[a-z0-9]{58}|pq1[a-z0-9]{1000,2500})$/.test(recipient ?? ""))
    throw Error("Cần khóa công khai age hợp lệ");
  const kind = ledger ? "deletions" : "database";
  const folder = join(target, "hanami-" + kind + "-" + randomUUID());
  const temp = folder + ".partial";
  await mkdir(temp, { mode: 0o700 });
  try {
    const file = join(temp, "backup.age");
    const hash = createHash("sha256");
    let bytes = 0;
    const info = await withSnapshot(db, ledger, async (dump) => {
      await transfer(
        dump,
        start("age", ["-r", recipient]),
        async function* measure(ciphertext) {
          for await (const chunk of ciphertext) {
            hash.update(chunk);
            bytes += chunk.length;
            yield chunk;
          }
        },
        createWriteStream(file, { flags: "wx", mode: 0o600 }),
      );
    });
    const manifest = {
      format: 1,
      kind,
      created_at: info.created_at,
      checksum_sha256: hash.digest("hex"),
      size_bytes: bytes,
      ...info.inventory,
      storage_manifest: { object_count: info.objects, scope: "metadata-count-only" },
      firebase_export_note: "Firebase Auth is outside this PostgreSQL archive.",
    };
    if (!ledger && !verifyBackupManifest(manifest).ok) throw Error("Manifest không hợp lệ");
    await writeFile(join(temp, "manifest.json"), JSON.stringify(manifest, null, 2), {
      flag: "wx",
      mode: 0o600,
    });
    await validateArchive(temp, kind);
    await rename(temp, folder);
    return { folder, manifest };
  } catch (error) {
    await rm(temp, { recursive: true, force: true });
    throw error;
  }
}

export async function validateArchive(folder, kind) {
  const file = resolve(folder, "backup.age");
  const manifest = JSON.parse(await readFile(resolve(folder, "manifest.json"), "utf8"));
  const stamp = Date.parse(manifest.created_at);
  if (
    manifest.format !== 1 ||
    manifest.kind !== kind ||
    !Number.isFinite(stamp) ||
    stamp > Date.now() + 60000 ||
    !Number.isSafeInteger(manifest.size_bytes) ||
    manifest.size_bytes <= 0 ||
    manifest.size_bytes !== (await stat(file)).size ||
    manifest.checksum_sha256 !== (await checksum(file))
  )
    throw Error("Sai loại, kích thước hoặc checksum của bản sao lưu");
  // Historical archives can still be restored. Freshness is a separate alert for the daily job.
  if (kind === "database" && !verifyBackupManifest(manifest, null, stamp).ok)
    throw Error("Thiếu dữ liệu đối soát");
  return { file, manifest };
}
