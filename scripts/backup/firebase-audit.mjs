import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const HEX_SHA256 = /^[a-f0-9]{64}$/i;

/**
 * Reconciles a Firebase Auth JSON export (`firebase auth:export --format=json`)
 * against the SHA-256 UID hashes stored in `hanami_private.deletion_requests`
 * (`sha256(convert_to(firebase_uid, 'UTF8'))`).
 *
 * Privacy guarantee: never returns raw Firebase UIDs, emails, or display names.
 */
export function reconcileFirebaseExport(exportedUsers, deletedUidHashes) {
  let users;
  if (Array.isArray(exportedUsers)) {
    users = exportedUsers;
  } else if (exportedUsers && typeof exportedUsers === "object" && Array.isArray(exportedUsers.users)) {
    users = exportedUsers.users;
  } else if (typeof exportedUsers === "string") {
    const parsed = JSON.parse(exportedUsers);
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.users)) {
      throw Error("Sai định dạng tệp xuất Firebase Auth (thiếu mảng users).");
    }
    users = parsed.users;
  } else {
    throw Error("Sai định dạng danh sách người dùng Firebase Auth.");
  }

  const tombstones = new Set();
  for (const raw of deletedUidHashes ?? []) {
    const normalized = String(raw ?? "").replace(/^\\x/i, "").trim().toLowerCase();
    if (!HEX_SHA256.test(normalized)) {
      throw Error("Sai định dạng mã băm SHA-256 trong danh sách yêu cầu xóa.");
    }
    tombstones.add(normalized);
  }

  const zombieHashes = new Set();
  let totalChecked = 0;
  for (const entry of users) {
    const uid = entry && typeof entry === "object" ? (entry.localId ?? entry.uid) : null;
    if (typeof uid !== "string" || !uid.trim()) {
      throw Error("Thiếu mã định danh localId trong bản xuất Firebase Auth.");
    }
    totalChecked += 1;
    const hash = createHash("sha256").update(uid, "utf8").digest("hex");
    if (tombstones.has(hash)) {
      zombieHashes.add(hash);
    }
  }

  const zombie_hashes = [...zombieHashes].sort();
  return {
    ok: zombie_hashes.length === 0,
    total_checked: totalChecked,
    tombstone_count: tombstones.size,
    zombie_count: zombie_hashes.length,
    zombie_hashes,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [exportPath, hashesPath] = process.argv.slice(2);
  if (!exportPath || !hashesPath) {
    console.error("Cách dùng: node scripts/backup/firebase-audit.mjs <firebase-export.json> <deleted-hashes.json>");
    process.exit(1);
  }
  Promise.all([readFile(exportPath, "utf8"), readFile(hashesPath, "utf8")])
    .then(([exportRaw, hashesRaw]) => {
      const hashes = JSON.parse(hashesRaw);
      const list = Array.isArray(hashes) ? hashes : hashes?.hashes;
      const result = reconcileFirebaseExport(exportRaw, list);
      console.log(JSON.stringify(result, null, 2));
      process.exitCode = result.ok ? 0 : 1;
    })
    .catch((err) => {
      const msg =
        err instanceof Error && /^(Sai |Thiếu )/.test(err.message)
          ? err.message
          : "Không thể đối soát tệp xuất Firebase Auth.";
      console.error(JSON.stringify({ ok: false, message: msg }));
      process.exitCode = 1;
    });
}
