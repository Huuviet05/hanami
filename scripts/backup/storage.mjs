import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

const limits = {
  "private-library": { max: 3 * 1024 * 1024, types: { bin: "application/octet-stream" } },
  "lesson-audio": { max: 8 * 1024 * 1024, types: { mp3: "audio/mpeg", wav: "audio/wav" } },
  "lesson-media": {
    max: 4 * 1024 * 1024,
    types: { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" },
  },
};

export const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function checkObject({ bucket, name, mime, size, etag }) {
  const ext = typeof name === "string" && /^[A-Za-z0-9_-]{1,96}\.([a-z]{3,4})$/.exec(name)?.[1];
  const rule = Object.hasOwn(limits, bucket) && limits[bucket];
  if (
    !rule ||
    !ext ||
    !Object.hasOwn(rule.types, ext) ||
    rule.types[ext] !== mime ||
    !Number.isSafeInteger(size) ||
    size <= 0 ||
    size > rule.max ||
    typeof etag !== "string" ||
    !/^"[a-zA-Z0-9_-]{1,128}"$/.test(etag)
  )
    throw Error("Dữ liệu Storage không đúng quy tắc học liệu");
}

export function validScopedStorage(env) {
  return /^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(env.SUPABASE_URL ?? "")
    && env.PGHOST === "db." + new URL(env.SUPABASE_URL).hostname
    && env.PGUSER === "hanami_backup_role"
    && /^sb_publishable_[\w-]+$/.test(env.SUPABASE_PUBLISHABLE_KEY ?? "");
}

// Empty buckets still have to respond through the Storage API.
export async function probeStorage(env, token, request = fetch) {
  if (!validScopedStorage(env) || !/^[a-f0-9]{64}$/.test(token)) throw Error("Sai phiên Storage");
  for (const bucket of Object.keys(limits)) {
    const response = await request(env.SUPABASE_URL + "/storage/v1/object/list/" + bucket, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(20000),
      headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, "x-hanami-backup": token, "content-type": "application/json" },
      body: JSON.stringify({ prefix: "", limit: 1 }),
    });
    if (!response.ok || !Array.isArray(await response.json()))
      throw Error("Không kết nối được bucket Storage");
  }
}

export function storageSource(env, request = fetch, token) {
  let key;
  return async (item) => {
    checkObject(item);
    const url = env.SUPABASE_URL;
    const scoped = token !== undefined;
    if (scoped) {
      if (!validScopedStorage(env) || !/^[a-f0-9]{64}$/.test(token))
        throw Error("Sai dự án hoặc phiên đọc Storage");
      key = env.SUPABASE_PUBLISHABLE_KEY;
    } else {
      if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url ?? "") || !env.HANAMI_STORAGE_KEY_FILE)
        throw Error("Cần URL dự án Supabase và tệp khóa riêng cho Storage");
      key ??= (await readFile(env.HANAMI_STORAGE_KEY_FILE, "utf8")).trim();
      if (!/^sb_secret_[\w-]+$/.test(key)) throw Error("Sai loại khóa Storage");
    }
    const { bucket, name, size, mime, etag } = item;
    const response = await request(`${url}/storage/v1/object/authenticated/${bucket}/${name}`, {
      headers: { apikey: key, ...(scoped ? { "x-hanami-backup": token } : {}), "accept-encoding": "identity" },
      redirect: "error",
      signal: AbortSignal.timeout(60000),
    });
    if (
      response.status !== 200 ||
      !response.body ||
      response.headers.get("etag") !== etag ||
      response.headers.get("content-type")?.split(";")[0].trim() !== mime ||
      (response.headers.has("content-length") && Number(response.headers.get("content-length")) !== size)
    ) {
      await response.body?.cancel();
      throw Error("Không tải được đúng phiên bản tệp Storage tại mốc sao lưu");
    }
    const bytes = Buffer.alloc(size);
    let offset = 0;
    for await (const chunk of response.body) {
      if (offset + chunk.length > size) throw Error("Sai kích thước tệp Storage");
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    if (offset !== size) throw Error("Sai kích thước tệp Storage");
    return bytes;
  };
}
