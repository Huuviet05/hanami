import { randomUUID } from "node:crypto";
import { archive } from "./archive.mjs";

// A direct PostgreSQL job can update the existing run ledger without the application's session issuer.
// Never put libpq/age stderr or environment values in a database log.
export async function daily(db, root, recipient) {
  const id = randomUUID();
  await db.sql(`insert into hanami_private.backup_runs(id,kind,status,created_by)
  values ('${id}','database','running','hanami-backup');`);
  try {
    const copy = await archive(db, root, recipient);
    const latest = await archive(db, root, recipient, true);
    const { checksum_sha256, size_bytes, row_counts } = copy.manifest;
    const counts = Buffer.from(JSON.stringify(row_counts)).toString("hex");
    const status = await db.sql(`update hanami_private.backup_runs
    set status='succeeded',finished_at=now(),checksum_sha256='${checksum_sha256}',size_bytes=${size_bytes},
    row_counts=convert_from(decode('${counts}','hex'),'UTF8')::jsonb
    where id='${id}' and status='running' returning status;`);
    if (status !== "succeeded") throw Error("Không xác nhận được lần sao lưu");
    return { copy, latest };
  } catch (error) {
    await db
      .sql(
        `update hanami_private.backup_runs set status='failed',finished_at=now(),error_summary='DB_ARCHIVE_FAILED'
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
