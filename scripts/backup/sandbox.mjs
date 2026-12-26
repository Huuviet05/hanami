import { randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { postgres, run } from "./process.mjs";

// supabase/postgres:17.12.0.013. Run a fresh cluster without TCP or host mounts.
const image = "supabase/postgres@sha256:1609fec2bcbc10119c7d67684ac7f8e673c32eab4abdf04e3603bb6cfe844138";
const migrations = new URL("../../supabase/migrations/", import.meta.url);
const boot = `set -eu
initdb -D /tmp/cluster -A trust --encoding=UTF8 --locale=C.UTF-8 >/dev/null
exec postgres -D /tmp/cluster -k /tmp -c listen_addresses='' -c log_min_error_statement=panic`;

// Only the Supabase tables and roles referenced by Hanami migrations. No Storage/Auth service.
const prerequisites = `
create role anon;
create role authenticated;
create schema extensions;
create extension pgcrypto with schema extensions;
create schema auth;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean,deleted_at timestamptz,banned_until timestamptz);
create table auth.sessions(id uuid primary key,user_id uuid,not_after timestamptz);
create function auth.uid() returns uuid language sql as 'select null::uuid';
create function auth.jwt() returns jsonb language sql as 'select null::jsonb';
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text,metadata jsonb,primary key(bucket_id,name));
alter table storage.objects enable row level security;
alter table storage.buckets enable row level security;
`;

export async function sandbox(work, { fixture = false, beforeMigration } = {}) {
  const name = "hanami-drill-" + randomUUID();
  const id = await run(
    "docker",
    [
      "run",
      "-d",
      "--rm",
      "--name",
      name,
      "--network",
      "none",
      "--user",
      "postgres",
      "--tmpfs",
      "/tmp:rw,mode=1777",
      "--entrypoint",
      "sh",
      image,
      "-c",
      boot,
    ],
    "",
    true,
  );
  if (!/^[a-f0-9]{64}$/.test(id)) throw Error("Docker không trả mã container");
  try {
    const db = postgres(id, "postgres");
    for (let count = 0; ; count++) {
      if ((await db.sql("select 1;").catch(() => "")) === "1") break;
      if (count >= 25) throw Error("Không khởi động được PostgreSQL cách ly");
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
    const setup = postgres(id, "postgres", true);
    await setup.sql(prerequisites);
    for (const file of (await readdir(migrations)).filter((f) => f.endsWith(".sql")).sort()) {
      if (beforeMigration) await beforeMigration(setup, file);
      await setup.sql(await readFile(new URL(file, migrations), "utf8"));
    }
    return await work(fixture ? setup : db, postgres(id, "postgres", fixture, "hanami_backup_role"));
  } finally {
    await run("docker", ["rm", "-f", id], "", true);
  }
}
