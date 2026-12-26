import { access, constants, stat, statfs } from "node:fs/promises";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { destination } from "./archive.mjs";
import { checkConnection } from "./job.mjs";
import { validScopedStorage } from "./storage.mjs";
import { run } from "./process.mjs";

const MIN_NODE_MAJOR = 20;
const MIN_PG_MAJOR = 17;
const WARN_FREE_BYTES = 1024 ** 3; // 1 GiB
const FAIL_FREE_BYTES = 200 * 1024 ** 2; // 200 MiB

const AGE_RECIPIENT_RE = /^age1(?:[a-z0-9]{58}|pq1[a-z0-9]{1000,2500})$/;
const SUPABASE_URL_RE = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/;

async function defaultRunVersion(cmd, args = ["--version"]) {
  try {
    return await run(cmd, args);
  } catch {
    return null;
  }
}

async function defaultCheckFile(filePath, { requirePrivateMode = false, readContentPrefix = null } = {}) {
  try {
    await access(filePath, constants.R_OK);
    const info = await stat(filePath);
    if (!info.isFile()) return { ok: false, reason: "Đường dẫn không phải tệp thường." };
    if (requirePrivateMode && process.platform !== "win32" && (info.mode & 0o077) !== 0) {
      return { ok: false, warnOnly: true, reason: "Nên đặt quyền tệp 600 (chmod 600) để tránh người dùng khác đọc." };
    }
    if (readContentPrefix) {
      const { readFile } = await import("node:fs/promises");
      const content = (await readFile(filePath, "utf8")).trim();
      if (!readContentPrefix.test(content)) {
        return { ok: false, reason: "Định dạng khóa bên trong tệp không hợp lệ." };
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: "Không tìm thấy hoặc không có quyền đọc tệp." };
  }
}

async function defaultCheckDir(root) {
  const target = await destination(root);
  await access(target, constants.R_OK | constants.W_OK);
  const fsInfo = await statfs(target);
  const freeBytes = Number(fsInfo.bavail) * Number(fsInfo.bsize);
  return { freeBytes };
}

function parseMajorVersion(text) {
  if (typeof text !== "string") return null;
  const match = text.match(/(\d+)\.\d+/);
  return match ? Number(match[1]) : null;
}

function formatGiB(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return "không xác định";
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GiB`;
  return `${Math.round(bytes / 1024 ** 2)} MiB`;
}

function createDefaultProbes() {
  return {
    nodeVersion: () => process.versions.node,
    ageVersion: () => defaultRunVersion("age", ["--version"]),
    ageKeygenAvailable: () => {
      const portable =
        process.platform === "win32" &&
        process.env.LOCALAPPDATA &&
        join(process.env.LOCALAPPDATA, "Hanami", "tools", "age-v1.4.0", "age-keygen.exe");
      if (portable && existsSync(portable)) return Promise.resolve("portable");
      return defaultRunVersion("age-keygen", ["--version"]);
    },
    dockerVersion: () => defaultRunVersion("docker", ["info", "--format", "{{.ServerVersion}}"]),
    pgDumpVersion: () => defaultRunVersion("pg_dump", ["--version"]),
    pgRestoreVersion: () => defaultRunVersion("pg_restore", ["--version"]),
    psqlVersion: () => defaultRunVersion("psql", ["--version"]),
    checkFile: defaultCheckFile,
    checkDir: defaultCheckDir,
  };
}

/**
 * Pure/injectable preflight check for Hanami OPS-06 backups.
 * Never prints secrets, keys, passwords, raw file contents, or command stderr.
 */
export async function runPreflight({ mode = "all", env = process.env, probes = {} } = {}) {
  const validModes = ["all", "backup", "restore", "drill"];
  if (!validModes.includes(mode)) {
    throw Error("Sai chế độ kiểm tra. Chọn: all, backup, restore hoặc drill.");
  }
  const p = { ...createDefaultProbes(), ...probes };
  const checks = [];
  const need = (targets) => targets.includes(mode);

  // 1. Node.js runtime
  const nodeVer = String(p.nodeVersion() ?? "");
  const nodeMajor = Number(nodeVer.split(".")[0]);
  checks.push({
    id: "node_version",
    label_vi: "Phiên bản Node.js",
    scope: "all",
    status: Number.isInteger(nodeMajor) && nodeMajor >= MIN_NODE_MAJOR ? "pass" : "fail",
    detail_vi:
      Number.isInteger(nodeMajor) && nodeMajor >= MIN_NODE_MAJOR
        ? `Node.js ${nodeVer} đáp ứng yêu cầu (>= ${MIN_NODE_MAJOR}).`
        : `Cần Node.js >= ${MIN_NODE_MAJOR} (hiện tại: ${nodeVer || "không rõ"}).`,
  });

  // 2. age CLI (always required for drill/backup/restore/all)
  const ageVer = await p.ageVersion();
  const keygenVer = await p.ageKeygenAvailable();
  if (!ageVer) {
    checks.push({
      id: "age_cli",
      label_vi: "Công cụ mã hóa age",
      scope: "all",
      status: "fail",
      detail_vi: "Chưa tìm thấy age trên PATH hoặc thư mục cục bộ Hanami.",
    });
  } else if (!keygenVer && (mode === "all" || mode === "drill")) {
    checks.push({
      id: "age_cli",
      label_vi: "Công cụ mã hóa age",
      scope: "all",
      status: "warn",
      detail_vi: `Tìm thấy age (${ageVer.slice(0, 24)}), nhưng chưa thấy age-keygen để tạo cặp khóa mới.`,
    });
  } else {
    checks.push({
      id: "age_cli",
      label_vi: "Công cụ mã hóa age",
      scope: "all",
      status: "pass",
      detail_vi: `Sẵn sàng (${ageVer.slice(0, 24)}).`,
    });
  }

  // 3. Docker daemon (required for drill/restore/all)
  if (need(["all", "drill", "restore"])) {
    const dockerVer = await p.dockerVersion();
    checks.push({
      id: "docker_daemon",
      label_vi: "Docker daemon (diễn tập cách ly)",
      scope: "drill/restore",
      status: dockerVer ? "pass" : "fail",
      detail_vi: dockerVer
        ? `Docker đang chạy (phiên bản ${dockerVer.slice(0, 24)}).`
        : "Docker chưa chạy hoặc chưa cài đặt. Mở Docker Desktop trước khi diễn tập phục hồi.",
    });
  } else {
    checks.push({
      id: "docker_daemon",
      label_vi: "Docker daemon (diễn tập cách ly)",
      scope: "drill/restore",
      status: "skip",
      detail_vi: "Không bắt buộc khi chỉ chạy tác vụ backup.",
    });
  }

  // 4. PostgreSQL client tools (>= 17)
  if (need(["all", "backup"])) {
    const [dumpVer, restoreVer, psqlVer] = await Promise.all([
      p.pgDumpVersion(),
      p.pgRestoreVersion(),
      p.psqlVersion(),
    ]);
    const versions = [
      ["pg_dump", dumpVer],
      ["pg_restore", restoreVer],
      ["psql", psqlVer],
    ];
    const missing = versions.filter(([, v]) => !v).map(([name]) => name);
    const outdated = versions
      .filter(([, v]) => v && (parseMajorVersion(v) ?? 0) < MIN_PG_MAJOR)
      .map(([name]) => name);
    if (missing.length > 0) {
      checks.push({
        id: "pg_tools",
        label_vi: "Bộ công cụ PostgreSQL 17+",
        scope: "backup",
        status: "fail",
        detail_vi: `Thiếu trên PATH: ${missing.join(", ")}. (Lưu ý: backup:drill và backup:sql dùng công cụ trong Docker.)`,
      });
    } else if (outdated.length > 0) {
      checks.push({
        id: "pg_tools",
        label_vi: "Bộ công cụ PostgreSQL 17+",
        scope: "backup",
        status: "fail",
        detail_vi: `Phiên bản cũ hơn PostgreSQL ${MIN_PG_MAJOR}: ${outdated.join(", ")}.`,
      });
    } else {
      checks.push({
        id: "pg_tools",
        label_vi: "Bộ công cụ PostgreSQL 17+",
        scope: "backup",
        status: "pass",
        detail_vi: "Đủ pg_dump, pg_restore và psql phiên bản >= 17.",
      });
    }
  } else {
    checks.push({
      id: "pg_tools",
      label_vi: "Bộ công cụ PostgreSQL 17+",
      scope: "backup",
      status: "skip",
      detail_vi: "Không bắt buộc ở chế độ hiện tại (Docker đã có sẵn PostgreSQL 17).",
    });
  }

  // 5. Database TLS connection config
  if (need(["all", "backup"])) {
    try {
      checkConnection(env);
      const [caCheck, passCheck] = await Promise.all([
        p.checkFile(env.PGSSLROOTCERT, { requirePrivateMode: false }),
        p.checkFile(env.PGPASSFILE, { requirePrivateMode: true }),
      ]);
      if (!caCheck.ok) {
        checks.push({
          id: "db_connection",
          label_vi: "Kết nối PostgreSQL và TLS verify-full",
          scope: "backup",
          status: "fail",
          detail_vi: "PGSSLROOTCERT: " + caCheck.reason,
        });
      } else if (!passCheck.ok && !passCheck.warnOnly) {
        checks.push({
          id: "db_connection",
          label_vi: "Kết nối PostgreSQL và TLS verify-full",
          scope: "backup",
          status: "fail",
          detail_vi: "PGPASSFILE: " + passCheck.reason,
        });
      } else if (passCheck.warnOnly) {
        checks.push({
          id: "db_connection",
          label_vi: "Kết nối PostgreSQL và TLS verify-full",
          scope: "backup",
          status: "warn",
          detail_vi: "PGPASSFILE: " + passCheck.reason,
        });
      } else {
        checks.push({
          id: "db_connection",
          label_vi: "Kết nối PostgreSQL và TLS verify-full",
          scope: "backup",
          status: "pass",
          detail_vi: "Đủ biến môi trường libpq, chế độ verify-full, chứng chỉ CA và tệp mật khẩu riêng.",
        });
      }
    } catch {
      checks.push({
        id: "db_connection",
        label_vi: "Kết nối PostgreSQL và TLS verify-full",
        scope: "backup",
        status: "fail",
        detail_vi:
          "Chưa cấu hình đầy đủ PGHOST, PGUSER, PGDATABASE, PGSSLMODE=verify-full, PGSSLROOTCERT và PGPASSFILE (không dùng PGPASSWORD).",
      });
    }
  } else {
    checks.push({
      id: "db_connection",
      label_vi: "Kết nối PostgreSQL và TLS verify-full",
      scope: "backup",
      status: "skip",
      detail_vi: "Không bắt buộc ở chế độ hiện tại.",
    });
  }

  // 6. Backup directory & free disk space
  if (need(["all", "backup", "restore"])) {
    if (!env.HANAMI_BACKUP_DIR) {
      checks.push({
        id: "backup_dir",
        label_vi: "Thư mục kho sao lưu & dung lượng",
        scope: "backup/restore",
        status: mode === "restore" ? "warn" : "fail",
        detail_vi: "Chưa đặt HANAMI_BACKUP_DIR (phải là đường dẫn tuyệt đối nằm ngoài repository).",
      });
    } else {
      try {
        const { freeBytes } = await p.checkDir(env.HANAMI_BACKUP_DIR);
        if (freeBytes < FAIL_FREE_BYTES) {
          checks.push({
            id: "backup_dir",
            label_vi: "Thư mục kho sao lưu & dung lượng",
            scope: "backup/restore",
            status: "fail",
            detail_vi: `Dung lượng trống quá thấp (${formatGiB(freeBytes)} < 200 MiB).`,
          });
        } else if (freeBytes < WARN_FREE_BYTES) {
          checks.push({
            id: "backup_dir",
            label_vi: "Thư mục kho sao lưu & dung lượng",
            scope: "backup/restore",
            status: "warn",
            detail_vi: `Kho sao lưu hợp lệ nhưng còn ít dung lượng trống (${formatGiB(freeBytes)}).`,
          });
        } else {
          checks.push({
            id: "backup_dir",
            label_vi: "Thư mục kho sao lưu & dung lượng",
            scope: "backup/restore",
            status: "pass",
            detail_vi: `Kho sao lưu nằm ngoài repo, còn trống ${formatGiB(freeBytes)}.`,
          });
        }
      } catch (error) {
        const safe =
          error instanceof Error && /^(Cần |Thư mục |Đích )/.test(error.message)
            ? error.message
            : "Không thể truy cập hoặc ghi vào HANAMI_BACKUP_DIR.";
        checks.push({
          id: "backup_dir",
          label_vi: "Thư mục kho sao lưu & dung lượng",
          scope: "backup/restore",
          status: "fail",
          detail_vi: safe,
        });
      }
    }
  } else {
    checks.push({
      id: "backup_dir",
      label_vi: "Thư mục kho sao lưu & dung lượng",
      scope: "backup/restore",
      status: "skip",
      detail_vi: "Không bắt buộc khi chỉ chạy diễn tập dữ liệu mẫu.",
    });
  }

  // 7. Supabase Storage secret key file
  if (need(["all", "backup"])) {
    const validUrl = SUPABASE_URL_RE.test(env.SUPABASE_URL ?? "");
    if (env.PGUSER === "hanami_backup_role") {
      const valid = validScopedStorage(env);
      checks.push({
        id: "storage_config", label_vi: "Phiên đọc Storage của tác vụ", scope: "backup",
        status: valid ? "pass" : "fail",
        detail_vi: valid ? "Cùng dự án, dùng khóa công khai và phiên đọc có hạn."
          : "Kiểm tra PGHOST, SUPABASE_URL và SUPABASE_PUBLISHABLE_KEY của cùng dự án.",
      });
    } else if (!validUrl || !env.HANAMI_STORAGE_KEY_FILE) {
      checks.push({
        id: "storage_config",
        label_vi: "Cấu hình sao lưu Supabase Storage",
        scope: "backup",
        status: "fail",
        detail_vi: "Cần SUPABASE_URL (https://<ref>.supabase.co) và HANAMI_STORAGE_KEY_FILE chứa khóa sb_secret_….",
      });
    } else {
      const keyCheck = await p.checkFile(env.HANAMI_STORAGE_KEY_FILE, {
        requirePrivateMode: true,
        readContentPrefix: /^sb_secret_[\w-]+$/,
      });
      checks.push({
        id: "storage_config",
        label_vi: "Cấu hình sao lưu Supabase Storage",
        scope: "backup",
        status: keyCheck.ok ? "pass" : keyCheck.warnOnly ? "warn" : "fail",
        detail_vi: keyCheck.ok
          ? "URL hợp lệ và tệp khóa Storage đúng định dạng sb_secret_…."
          : "HANAMI_STORAGE_KEY_FILE: " + keyCheck.reason,
      });
    }
  } else {
    checks.push({
      id: "storage_config",
      label_vi: "Cấu hình sao lưu Supabase Storage",
      scope: "backup",
      status: "skip",
      detail_vi: "Không bắt buộc ở chế độ hiện tại.",
    });
  }

  // 8. age encryption keys
  if (need(["all", "backup", "restore"])) {
    const needRecipient = need(["all", "backup"]);
    const needIdentity = need(["all", "restore"]);
    const problems = [];
    const warnings = [];
    if (needRecipient && !AGE_RECIPIENT_RE.test(env.HANAMI_AGE_RECIPIENT ?? "")) {
      problems.push("Thiếu hoặc sai định dạng HANAMI_AGE_RECIPIENT (age1…).");
    }
    if (needIdentity) {
      if (!env.HANAMI_AGE_IDENTITY) {
        problems.push("Thiếu HANAMI_AGE_IDENTITY (đường dẫn tệp khóa giải mã riêng).");
      } else {
        const idCheck = await p.checkFile(env.HANAMI_AGE_IDENTITY, { requirePrivateMode: true });
        if (!idCheck.ok && !idCheck.warnOnly) problems.push("HANAMI_AGE_IDENTITY: " + idCheck.reason);
        else if (idCheck.warnOnly) warnings.push("HANAMI_AGE_IDENTITY: " + idCheck.reason);
      }
    }
    checks.push({
      id: "encryption_keys",
      label_vi: "Khóa mã hóa age",
      scope: needRecipient && needIdentity ? "backup/restore" : needRecipient ? "backup" : "restore",
      status: problems.length > 0 ? "fail" : warnings.length > 0 ? "warn" : "pass",
      detail_vi:
        problems.length > 0
          ? problems.join(" ")
          : warnings.length > 0
            ? warnings.join(" ")
            : "Đủ khóa mã hóa cần thiết cho chế độ đã chọn.",
    });
  } else {
    checks.push({
      id: "encryption_keys",
      label_vi: "Khóa mã hóa age",
      scope: "backup/restore",
      status: "skip",
      detail_vi: "Diễn tập cục bộ tự sinh cặp khóa tạm thời trong RAM.",
    });
  }

  return {
    ok: checks.every((c) => c.status !== "fail"),
    mode,
    checked_at: new Date().toISOString(),
    summary: {
      pass: checks.filter((c) => c.status === "pass").length,
      warn: checks.filter((c) => c.status === "warn").length,
      fail: checks.filter((c) => c.status === "fail").length,
      skip: checks.filter((c) => c.status === "skip").length,
    },
    checks,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const modeArg = process.argv.find((a) => a.startsWith("--mode="))?.slice(7) ?? "all";
  runPreflight({ mode: modeArg })
    .then((result) => {
      console.log(JSON.stringify(result, null, 2));
      process.exitCode = result.ok ? 0 : 1;
    })
    .catch((err) => {
      const msg =
        err instanceof Error && /^Sai chế độ/.test(err.message)
          ? err.message
          : "Không thể hoàn tất kiểm tra điều kiện sao lưu.";
      console.error(JSON.stringify({ ok: false, message: msg }));
      process.exitCode = 1;
    });
}
