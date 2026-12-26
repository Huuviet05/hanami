import { spawn } from "node:child_process";
import { pipeline } from "node:stream/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";

// Never forward libpq credentials to age or Docker. Never log child stderr in live jobs.
function environment(local) {
  const env = { ...process.env };
  delete env.HANAMI_STORAGE_KEY_FILE;
  if (local) {
    for (const key of Object.keys(env))
      if (/^(PG|DATABASE_|SUPABASE_|DB_|FIREBASE_|LOGIN_)/i.test(key)) delete env[key];
  }
  return env;
}

export function start(cmd, args, debug = false) {
  const portable =
    process.platform === "win32" &&
    process.env.LOCALAPPDATA &&
    cmd.startsWith("age") &&
    join(process.env.LOCALAPPDATA, "Hanami", "tools", "age-v1.4.0", cmd + ".exe");
  const pgBin = process.env.HANAMI_PG_BIN;
  const executable = pgBin && ["psql", "pg_dump", "pg_restore"].includes(cmd)
    ? join(pgBin, cmd)
    : portable && existsSync(portable) ? portable : cmd;
  const child = spawn(executable, args, {
    windowsHide: true,
    env: environment(cmd === "docker" || cmd.startsWith("age")),
    stdio: ["pipe", "pipe", debug ? "inherit" : "ignore"],
  });
  child.done = new Promise((resolve, reject) => {
    child.once("error", () => reject(new Error("Không thể chạy " + cmd)));
    child.once("close", (code) =>
      code === 0 ? resolve() : reject(new Error(cmd + " thất bại (" + code + ")")),
    );
  });
  // Register rejection handlers before attaching a pipeline to a possibly missing executable.
  child.done.catch(() => {});
  child.stdin.on("error", () => {});
  return child;
}

export async function run(cmd, args, input = "", debug = false) {
  const child = start(cmd, args, debug);
  const chunks = [];
  child.stdout.on("data", (chunk) => chunks.push(chunk));
  child.stdin.end(input);
  await child.done;
  return Buffer.concat(chunks).toString("utf8").trim();
}

export async function transfer(from, to, ...output) {
  from.stdin.end();
  const tasks = [from.done, to.done, pipeline(from.stdout, to.stdin)];
  if (output.length) tasks.push(pipeline(to.stdout, ...output));
  else to.stdout.resume();
  try {
    await Promise.all(tasks);
  } catch (error) {
    from.kill();
    to.kill();
    await Promise.allSettled(tasks);
    throw error;
  }
}

export function postgres(container, db, debug = false, role = "postgres") {
  const command = (tool, args) =>
    container
      ? ["docker", ["exec", "-i", container, tool, "-h", "/tmp", "-U", role, "-d", db, ...args]]
      : [tool, args];
  const psql = command("psql", ["-X", "-w", "-qAt", "-v", "ON_ERROR_STOP=1"]);
  return {
    restricted: (container ? role : process.env.PGUSER?.split(".")[0]) === "hanami_backup_role",
    sql: (input) => run(...psql, input, debug),
    session: () => start(...psql, debug),
    tool: (name, args) => start(...command(name, args), debug),
  };
}
