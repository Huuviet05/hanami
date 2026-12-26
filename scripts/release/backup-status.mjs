import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { join, isAbsolute } from "node:path";
import { parseEnv, promisify } from "node:util";
import { pathToFileURL } from "node:url";
import { validateArchive } from "../backup/archive.mjs";
import { planRetention } from "../backup/retention.mjs";
import { checkConnection } from "../backup/job.mjs";
import { validScopedStorage } from "../backup/storage.mjs";

const exec = promisify(execFile);
const taskQuery = `
$ErrorActionPreference='Stop'
$t=Get-ScheduledTask -TaskName HanamiDailyBackup -TaskPath '\\'
$i=Get-ScheduledTaskInfo -InputObject $t
@{ enabled=$t.Settings.Enabled; daily=($t.Triggers.DaysInterval -eq 1)
   retry=$t.Settings.StartWhenAvailable; result=$i.LastTaskResult
   next=$i.NextRunTime.ToUniversalTime().ToString('o')
   last=$i.LastRunTime.ToUniversalTime().ToString('o') } | ConvertTo-Json -Compress
`;

export function validDailyTask(task, created, now = Date.now()) {
  const started = Date.parse(task.last);
  const snapshot = Date.parse(created);
  const next = Date.parse(task.next);
  return task.enabled === true && task.daily === true && task.retry === true && task.result === 0
    && started <= snapshot + 60000 && snapshot <= started + 3600000
    && snapshot <= now + 60000 && snapshot >= now - 86400000
    && next > now && next <= now + 86400000;
}

export async function backupStatus({ live = false, projectUrl } = {}) {
  let stage = "configuration";
  try {
    const env = parseEnv(await readFile(join(process.env.LOCALAPPDATA, "Hanami", "ops-06", "backup.env"), "utf8"));
    checkConnection(env);
    if (!validScopedStorage(env) || !isAbsolute(env.HANAMI_PG_BIN)
        || (projectUrl && env.SUPABASE_URL !== projectUrl)) throw Error();
    stage = "schedule";
    const shell = join(process.env.SystemRoot, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
    const task = JSON.parse((await exec(shell, ["-NoProfile", "-NonInteractive", "-Command", taskQuery],
      { windowsHide: true, timeout: 20000 })).stdout);
    stage = "archive";
    const root = env.HANAMI_BACKUP_DIR;
    const pair = (await planRetention(root)).recoverable_pair;
    if (pair.status !== "full") throw Error();
    const { manifest } = await validateArchive(join(root, pair.database), "database");
    const summary = { last: manifest.created_at, next: task.next, storage_objects: manifest.storage_manifest.object_count };
    if (!validDailyTask(task, summary.last)) return { ok: false, stage: "schedule", ...summary };
    if (!live) return { ok: true, verified: false, ...summary };

    // Only this opt-in path reads server status. No credentials enter command arguments.
    stage = "database";
    const query = `select json_build_object(
      'published_n5',(select count(distinct lesson_id) from public.lesson_revisions
        where published_at is not null and withdrawn_at is null and body->>'level'='N5'),
      'published_n3_v1',(select count(distinct lesson_id) from public.lesson_revisions
        where published_at is not null and withdrawn_at is null and body->>'level'='N3'
          and lesson_id ~ '^LES-N3-0(0[1-9]|10)$'),
      'latest',(select checksum_sha256 from hanami_private.backup_runs
        where kind='full' and created_by='hanami-backup'
        order by started_at desc,id desc limit 1),
      'verified_at',(select max(restore_verified_at) from hanami_private.backup_runs
        where kind='full' and status='verified' and created_by='hanami-backup'
          and restore_verified_at between now()-interval '30 days' and now())
      );`;
    const pg = Object.fromEntries(["PGHOST","PGPORT","PGDATABASE","PGUSER","PGSSLMODE","PGSSLROOTCERT",
      "PGCONNECT_TIMEOUT","PGPASSFILE"].map(k => [k, env[k]]));
    const { stdout } = await exec(join(env.HANAMI_PG_BIN, "psql.exe"), ["-X", "-qAtw", "-c", query], {
      windowsHide: true, timeout: 20000,
      env: { SystemRoot: process.env.SystemRoot, ...pg, PGOPTIONS: "-c default_transaction_read_only=on" },
    });
    const server = JSON.parse(stdout);
    if (server.latest !== manifest.checksum_sha256) throw Error();
    return { ok: true, verified: !!server.verified_at, verified_at: server.verified_at,
      published_n5: server.published_n5, published_n3_v1: server.published_n3_v1, ...summary };
  } catch {
    return { ok: false, stage };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await backupStatus({ live: true });
  console.log(JSON.stringify(result, null, 2));
  if (!result.ok || !result.verified) process.exitCode = 1;
}
