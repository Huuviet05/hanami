import { createWriteStream } from "node:fs";
import { mkdir, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { pipeline } from "node:stream/promises";
import { start } from "./process.mjs";
import { checksum } from "./snapshot.mjs";
import { checkObject, digest } from "./storage.mjs";

// One encrypted stream. Neither object names nor plaintext files enter the backup directory.
export async function packMedia(folder, recipient, objects, download, databaseHash) {
  let bytes = 0;
  async function* records() {
    yield JSON.stringify({ databaseHash, count: objects.length }) + "\n";
    for (const item of objects) {
      checkObject(item);
      const data = await download(item);
      if (!Buffer.isBuffer(data) || data.length !== item.size) throw Error("Sai kích thước tệp Storage");
      bytes += data.length;
      yield JSON.stringify({ ...item, sha256: digest(data), content: data.toString("base64") }) + "\n";
    }
  }
  const path = join(folder, "storage.age");
  const age = start("age", ["-r", recipient]);
  const tasks = [
    pipeline(records(), age.stdin),
    pipeline(age.stdout, createWriteStream(path, { flags: "wx", mode: 0o600 })),
    age.done,
  ];
  try {
    await Promise.all(tasks);
  } catch (error) {
    age.kill();
    await Promise.allSettled(tasks);
    throw error;
  }
  return {
    scope: "encrypted-files",
    object_count: objects.length,
    object_bytes: bytes,
    size_bytes: (await stat(path)).size,
    checksum_sha256: await checksum(path),
  };
}

export async function validateMedia(folder, storage) {
  const path = join(folder, "storage.age");
  if (
    storage.scope !== "encrypted-files" ||
    !Number.isSafeInteger(storage.object_bytes) ||
    storage.object_bytes < 0 ||
    storage.size_bytes <= 0 ||
    (await stat(path)).size !== storage.size_bytes ||
    (await checksum(path)) !== storage.checksum_sha256
  )
    throw Error("Sai kích thước hoặc checksum bản sao Storage");
}

export async function unpackMedia(folder, manifest, identity, output, retained = new Set()) {
  if (manifest.format === 1) {
    if (output) throw Error("Không thể xuất tệp từ bản chỉ lưu metadata");
    return { verified: false, scope: "metadata-count-only" };
  }
  const storage = manifest.storage_manifest;
  const seen = new Set();
  let header = false;
  let bytes = 0;
  const age = start("age", ["-d", "-i", identity, join(folder, "storage.age")]);
  age.stdin.end();
  const lines = createInterface({ input: age.stdout, crlfDelay: Infinity });
  try {
    for await (const line of lines) {
      const record = JSON.parse(line);
      if (!header) {
        if (record.databaseHash !== manifest.checksum_sha256 || record.count !== storage.object_count)
          throw Error("Sai liên kết giữa Storage và database");
        header = true;
        continue;
      }
      checkObject(record);
      const { bucket, name, content, sha256, size } = record;
      const id = bucket + "/" + name;
      if (seen.has(id) || seen.size >= storage.object_count) throw Error("Dữ liệu Storage trùng hoặc thừa");
      const data = Buffer.from(content, "base64");
      if (data.length !== size || digest(data) !== sha256) throw Error("Sai checksum tệp Storage");
      seen.add(id);
      bytes += size;
      // Verify every encrypted object, but never export a purged owner's file.
      if (output && (bucket !== "private-library" || retained.has(name.split("_")[0]))) {
        await mkdir(join(output, bucket), { recursive: true, mode: 0o700 });
        await writeFile(join(output, bucket, name), data, { flag: "wx", mode: 0o600 });
      }
    }
    await age.done;
    if (!header || seen.size !== storage.object_count || bytes !== storage.object_bytes)
      throw Error("Thiếu dữ liệu Storage sau phục hồi");
    return { verified: true, objects: seen.size, bytes };
  } finally {
    lines.close();
    age.kill();
    await age.done.catch(() => {});
  }
}
