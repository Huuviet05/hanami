import { randomBytes, randomUUID } from "node:crypto";
import { digest, probeStorage, storageSource, validScopedStorage } from "./storage.mjs";
import { checkN3 } from "./n3.mjs";
import { archive } from "./archive.mjs";

// A direct PostgreSQL job can update the existing run ledger without the application's session issuer.
// Never put libpq/age stderr or environment values in a database log.
export async function daily(db, root, recipient, download) {
  const id = randomUUID();
  const token = db.restricted ? randomBytes(32).toString("hex") : undefined;
  if (token && !download && !validScopedStorage(process.env)) throw Error("Sai cấu hình Storage cho tác vụ");
  const verifier = token ? "decode('" + digest(token) + "','hex')" : "null";
  await db.sql(`insert into hanami_private.backup_runs(id,kind,status,created_by,storage_read_digest)
  values ('${id}','full','running','hanami-backup',${verifier});`);
  try {
    await checkN3(db, root);
    if (token && !download) await probeStorage(process.env, token);
    const copy = await archive(db, root, recipient, false, download ?? storageSource(process.env, fetch, token));
    const latest = await archive(db, root, recipient, true);
    const { checksum_sha256, size_bytes, row_counts } = copy.manifest;
    const storage = copy.manifest.storage_manifest;
    const total = size_bytes + storage.size_bytes + latest.manifest.size_bytes;
    const counts = Buffer.from(
      JSON.stringify({ ...row_counts, storage_objects: storage.object_count }),
    ).toString("hex");
    const status = await db.sql(`update hanami_private.backup_runs
    set status='succeeded',finished_at=now(),checksum_sha256='${checksum_sha256}',size_bytes=${total},
    row_counts=convert_from(decode('${counts}','hex'),'UTF8')::jsonb
    where id='${id}' and status='running' returning status;`);
    if (status !== "succeeded") throw Error("Không xác nhận được lần sao lưu");
    return { copy, latest };
  } catch (error) {
    await db
      .sql(
        `update hanami_private.backup_runs set status='failed',finished_at=now(),error_summary='FULL_ARCHIVE_FAILED'
    where id='${id}' and status='running';`,
      )
      .catch(() => {});
    throw error;
  }
}

export function checkConnection(env) {
  if (
    !env.PGHOST ||
    !env.PGUSER ||
    !env.PGDATABASE ||
    env.PGSSLMODE !== "verify-full" ||
    !env.PGSSLROOTCERT ||
    !env.PGPASSFILE ||
    env.PGPASSWORD ||
    env.PGSERVICE ||
    env.PGHOST.startsWith("/") ||
    env.PGHOST.includes(",")
  )
    throw Error("Cần cấu hình libpq riêng với chứng chỉ và tệp mật khẩu");
}
