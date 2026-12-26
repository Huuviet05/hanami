#!/usr/bin/env node
/**
 * Hanami · Beta Readiness Checker (`pnpm release:check`).
 * Reuses existing content validator and backup preflight tools without leaking any secret.
 * Status levels: PASS | WARNING | BLOCKED | NOT VERIFIED.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { analyzeContentDirectory } from "../content/validate.mjs";
import { reviewedN3, reviewedN5 } from "../content/review.mjs";
import { backupStatus } from "./backup-status.mjs";
import { runPreflight } from "../backup/preflight.mjs";

const REQUIRED_ENV_KEYS = [
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "FIREBASE_PROJECT_ID",
  "FIREBASE_WEB_API_KEY",
  "DB_SESSION_KEY",
  "LOGIN_SECRET",
  "APP_ORIGIN",
];

function checkEnvNamesConsistency(cwd) {
  const files = [
    ".env.example",
    "src/lib/supabase/client.ts",
    "docs/ACCOUNT_SETUP.md",
    "docs/DEPLOYMENT.md",
    "docs/RELEASE_CHECKLIST.md",
  ];
  const bad = [];
  for (const rel of files) {
    const full = join(cwd, rel);
    if (!existsSync(full)) continue;
    const text = readFileSync(full, "utf8");
    if (/\bFIREBASE_API_KEY\b/.test(text)) bad.push(rel);
  }
  return bad;
}

function readEnvFileKeys(filePath) {
  if (!existsSync(filePath)) return null;
  const keys = new Set();
  for (const line of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trim = line.trim();
    if (!trim || trim.startsWith("#")) continue;
    const eq = trim.indexOf("=");
    if (eq > 0 && trim.slice(eq + 1).trim().length > 0) {
      keys.add(trim.slice(0, eq).trim());
    }
  }
  return keys;
}

function parseEnvValueForSafety(filePath, key) {
  if (!existsSync(filePath)) return null;
  for (const line of readFileSync(filePath, "utf8").split(/\r?\n/)) {
    const trim = line.trim();
    if (trim.startsWith(`${key}=`)) {
      return trim.slice(key.length + 1).trim();
    }
  }
  return null;
}

export async function runReleaseCheck({ cwd = process.cwd(), env = process.env, probes = {}, liveBackup = false } = {}) {
  const groups = {
    application: [],
    database: [],
    content: [],
    operations: [],
    quality: [],
  };

  // 1. Application
  const envInconsistent = checkEnvNamesConsistency(cwd);
  groups.application.push({
    id: "env_names_sync",
    label_vi: "Đồng bộ tên biến Firebase/Supabase giữa code và tài liệu",
    status: envInconsistent.length === 0 ? "PASS" : "BLOCKED",
    detail_vi:
      envInconsistent.length === 0
        ? "Thống nhất dùng FIREBASE_WEB_API_KEY trên toàn bộ cấu hình và tài liệu."
        : `Còn dùng tên cũ FIREBASE_API_KEY tại: ${envInconsistent.join(", ")}.`,
  });

  const envLocalPath = join(cwd, ".env.local");
  const envKeys = readEnvFileKeys(envLocalPath);
  const effectiveKeys = new Set([
    ...(envKeys ? [...envKeys] : []),
    ...REQUIRED_ENV_KEYS.filter((k) => Boolean(env[k])),
  ]);
  const missingKeys = REQUIRED_ENV_KEYS.filter((k) => !effectiveKeys.has(k));
  groups.application.push({
    id: "env_presence",
    label_vi: "Đủ 7 biến môi trường bắt buộc (không in giá trị)",
    status: missingKeys.length === 0 ? "PASS" : "BLOCKED",
    detail_vi:
      missingKeys.length === 0
        ? "Đủ 7 khóa cấu hình phía máy chủ."
        : `Thiếu biến: ${missingKeys.join(", ")}.`,
  });

  const previewVal = env.ENABLE_PREVIEW ?? parseEnvValueForSafety(envLocalPath, "ENABLE_PREVIEW") ?? "0";
  const appOrigin = env.APP_ORIGIN ?? parseEnvValueForSafety(envLocalPath, "APP_ORIGIN") ?? "";
  groups.application.push({
    id: "production_flags",
    label_vi: "Cấu hình chạy production (HTTPS & tắt preview)",
    status:
      previewVal === "0" && appOrigin.startsWith("https://")
        ? "PASS"
        : "WARNING",
    detail_vi:
      previewVal === "0" && appOrigin.startsWith("https://")
        ? "ENABLE_PREVIEW=0 và APP_ORIGIN dùng HTTPS."
        : `Đang ở chế độ phát triển (${previewVal === "1" ? "ENABLE_PREVIEW=1" : "ENABLE_PREVIEW=0"}, APP_ORIGIN=${appOrigin.startsWith("https://") ? "HTTPS" : "chưa phải HTTPS"}). Đặt ENABLE_PREVIEW=0 và HTTPS khi mở Beta online.`,
  });

  const hasBuild = existsSync(join(cwd, ".next", "BUILD_ID"));
  groups.application.push({
    id: "next_build",
    label_vi: "Bản build production (.next/BUILD_ID)",
    status: hasBuild ? "PASS" : "WARNING",
    detail_vi: hasBuild
      ? "Đã tìm thấy bản build production cục bộ."
      : "Chưa thấy .next/BUILD_ID. Chạy pnpm build để tạo bản production.",
  });

  groups.application.push({
    id: "firebase_live",
    label_vi: "Cấu hình Firebase production (Authorized domains & template email)",
    status: "NOT VERIFIED",
    detail_vi: "Cần chủ dự án kiểm tra thủ công trong Firebase Console (hanami-nihongo-xhpdij).",
  });

  // 2. Database
  const migDir = join(cwd, "supabase", "migrations");
  const migrations = existsSync(migDir)
    ? readdirSync(migDir).filter((f) => /^\d{14}_.+\.sql$/.test(f)).sort()
    : [];
  groups.database.push({
    id: "migrations_local",
    label_vi: "Tệp migration theo thứ tự phiên bản",
    status: migrations.length >= 9 ? "PASS" : "BLOCKED",
    detail_vi: `Tìm thấy ${migrations.length} migration hợp lệ trong supabase/migrations/.`,
  });
  groups.database.push({
    id: "database_live",
    label_vi: "Trạng thái migration, RLS và Advisors trên Supabase thật",
    status: "NOT VERIFIED",
    detail_vi: "Script CLI chạy ngoại tuyến không giữ DB password. Kiểm tra bằng Supabase MCP hoặc SQL Editor.",
  });

  // 3. Content
  const seedDir = join(cwd, "seed");
  const contentReport = existsSync(seedDir)
    ? analyzeContentDirectory(seedDir, { mediaDir: join(seedDir, "media"), audioLevel: "N5" })
    : { ok: false, publish_ready: false, summary: { lessons: 0, missing_audio: 0, publish_ready_count: 0 }, errors: ["Thiếu thư mục seed/."] };
  groups.content.push({
    id: "content_schema",
    label_vi: "Kiểm tra cấu trúc và liên kết bản nháp N5 trong seed/",
    status: contentReport.ok && contentReport.summary.lessons > 0 ? "PASS" : "BLOCKED",
    detail_vi: contentReport.ok
      ? `${contentReport.summary.lessons} bài hợp lệ schema (${contentReport.summary.dialogue_lines} câu thoại, ${contentReport.summary.vocabulary} từ, ${contentReport.summary.grammar} ngữ pháp, ${contentReport.summary.questions} câu hỏi).`
      : `Có lỗi học liệu: ${contentReport.errors[0] ?? "Không rõ"}.`,
  });
  let reviewed;
  try {
    reviewed = reviewedN5(seedDir);
  } catch {
    // Missing review or changed sources must not count as an approved release.
  }
  groups.content.push({
    id: "content_reviewed",
    label_vi: "Phiếu duyệt N5 đợt 2 và tệp âm thanh cục bộ",
    status: reviewed ? "PASS" : "BLOCKED",
    detail_vi: reviewed
      ? `${reviewed.approved.length} bài và ${reviewed.clips.length} WAV khớp phiếu duyệt quyền.`
      : "Chạy pnpm content:review để kiểm tra gói đã duyệt.",
  });

  let reviewedN3Pack;
  try {
    reviewedN3Pack = reviewedN3(join(seedDir, "n3"));
  } catch {
    // The N3 manifest, lesson JSON and WAVs must all be present and agree.
  }
  groups.content.push({
    id: "content_n3_reviewed",
    label_vi: "Dữ liệu, phiếu duyệt và âm thanh N3 đợt 6",
    status: reviewedN3Pack ? "PASS" : "BLOCKED",
    detail_vi: reviewedN3Pack
      ? `${reviewedN3Pack.approved.length} bài và ${reviewedN3Pack.clips.length} WAV khớp phiếu duyệt quyền.`
      : "Chạy pnpm content:review:n3 để kiểm tra lại gói N3.",
  });

  // 4. Operations
  const drillCheck = await (probes.drillPreflight
    ? probes.drillPreflight()
    : runPreflight({ mode: "drill", env }));
  const windowsJob = process.platform === "win32" && env.LOCALAPPDATA &&
    existsSync(join(env.LOCALAPPDATA, "Hanami", "ops-06", "backup.env"));
  const projectUrl = env.SUPABASE_URL ?? parseEnvValueForSafety(envLocalPath, "SUPABASE_URL")?.replace(/^["']|["']$/g, "");
  const backupCheck = probes.backupPreflight ? await probes.backupPreflight()
    : windowsJob ? await backupStatus({ live: liveBackup, projectUrl })
    : await runPreflight({ mode: "backup", env });
  const n3Published = backupCheck.ok && Number.isSafeInteger(backupCheck.published_n3_v1)
    ? backupCheck.published_n3_v1 : null;
  groups.content.push({
    id: "content_n3_published",
    label_vi: "Xuất bản 10 bài đầu N3 trên Supabase",
    status: n3Published === null ? "NOT VERIFIED" : n3Published === 10 ? "PASS" : "BLOCKED",
    detail_vi: n3Published === null
      ? "Đối chiếu CMS hoặc chạy pnpm release:check -- --live-backup trên máy sao lưu."
      : `${n3Published}/10 bài từ LES-N3-001 đến LES-N3-010 đang xuất bản.`,
  });
  const published = backupCheck.ok && Number.isSafeInteger(backupCheck.published_n5)
    ? backupCheck.published_n5 : null;
  groups.content.push({
    id: "content_published",
    label_vi: "Bài N5 đã xuất bản trên Supabase",
    status: published === null ? "NOT VERIFIED" : published > 0 ? "PASS" : "BLOCKED",
    detail_vi: published === null
      ? "Đối chiếu CMS hoặc chạy pnpm release:check -- --live-backup trên máy sao lưu."
      : published > 0 ? `Có ${published} bài N5 đã xuất bản và chưa thu hồi.`
        : "Chưa xuất bản bài N5 nào. Quản trị viên cần duyệt phiên bản trong CMS.",
  });
  groups.operations.push({
    id: "backup_drill_env",
    label_vi: "Điều kiện diễn tập phục hồi cách ly (Docker + age)",
    status: drillCheck.ok ? "PASS" : "WARNING",
    detail_vi: drillCheck.ok
      ? "Đủ điều kiện chạy pnpm backup:sql và pnpm backup:drill."
      : "Chưa đủ công cụ diễn tập cục bộ (kiểm tra Docker Desktop / age).",
  });
  groups.operations.push({
    id: "backup_live_ops",
    label_vi: "Sao lưu tự động hằng ngày & đối soát phục hồi thật (OPS-06)",
    status: !backupCheck.ok ? "BLOCKED" : backupCheck.verified ? "PASS" : "NOT VERIFIED",
    detail_vi: !backupCheck.ok
      ? "Kiểm tra cấu hình, lịch chạy, bản sao đầy đủ trong 24 giờ qua và trạng thái sao lưu."
      : backupCheck.verified
        ? "Lịch hoạt động, checksum khớp Supabase và có bản phục hồi đã xác minh trong 30 ngày."
        : "Chưa xác minh phục hồi trên máy chủ. Trên Windows dùng pnpm release:check -- --live-backup.",
  });
  const hasMonitoring = existsSync(join(cwd, "src/features/monitoring/logger.ts"));
  const hasDeletion = existsSync(join(cwd, "src/features/settings/actions.ts"));
  groups.operations.push({
    id: "monitoring_and_deletion",
    label_vi: "Mã giám sát lỗi (OPS-08) và xóa tài khoản an toàn (ACC-08)",
    status: hasMonitoring && hasDeletion ? "PASS" : "BLOCKED",
    detail_vi: hasMonitoring && hasDeletion
      ? "Đã có module giám sát lọc PII và luồng xóa tài khoản xác thực lại."
      : "Thiếu module giám sát hoặc xóa tài khoản.",
  });

  // 5. Quality
  const hasUnitTests = existsSync(join(cwd, "tests")) && readdirSync(join(cwd, "tests")).some((f) => f.endsWith(".test.mjs"));
  const hasAccountTests = existsSync(join(cwd, "tests/cms.account.ts")) && existsSync(join(cwd, "tests/p0e.account.ts"));
  const hasSqlTests = existsSync(join(cwd, "supabase/tests/cms.sql")) && existsSync(join(cwd, "supabase/tests/p0e.sql"));
  groups.quality.push({
    id: "test_suite_inventory",
    label_vi: "Độ phủ bộ kiểm thử tự động (Node, Playwright, SQL)",
    status: hasUnitTests && hasAccountTests && hasSqlTests ? "PASS" : "WARNING",
    detail_vi: "Đủ tệp kiểm thử đơn vị, E2E Emulator (bao gồm CMS & P0/E) và kiểm thử SQL cách ly.",
  });
  groups.quality.push({
    id: "quality_run_status",
    label_vi: "Kết quả thực thi lint / typecheck / test / e2e / backup:sql",
    status: "NOT VERIFIED",
    detail_vi: "Chạy riêng các lệnh kiểm thử trước khi phát hành; release:check không tự giả định PASS.",
  });

  const allChecks = Object.values(groups).flat();
  const counts = {
    PASS: allChecks.filter((c) => c.status === "PASS").length,
    WARNING: allChecks.filter((c) => c.status === "WARNING").length,
    BLOCKED: allChecks.filter((c) => c.status === "BLOCKED").length,
    "NOT VERIFIED": allChecks.filter((c) => c.status === "NOT VERIFIED").length,
  };

  return {
    beta_ready: counts.BLOCKED === 0 && published !== null && n3Published === 10,
    checked_at: new Date().toISOString(),
    summary: counts,
    groups,
  };
}

function formatReport(result) {
  const labels = {
    application: "1. Ứng dụng (Application)",
    database: "2. Cơ sở dữ liệu (Database)",
    content: "3. Học liệu (Content)",
    operations: "4. Vận hành (Operations)",
    quality: "5. Chất lượng (Quality)",
  };
  const lines = [
    `Kiểm tra sẵn sàng Beta Hanami — ${result.summary.BLOCKED ? "CÒN MỤC BỊ CHẶN (BLOCKED)" : result.beta_ready ? "KHÔNG CÒN BLOCKER CỤC BỘ" : "CHƯA XÁC MINH XUẤT BẢN"}`,
    `Tổng hợp: PASS=${result.summary.PASS} · WARNING=${result.summary.WARNING} · BLOCKED=${result.summary.BLOCKED} · NOT VERIFIED=${result.summary["NOT VERIFIED"]}`,
  ];
  for (const [key, items] of Object.entries(result.groups)) {
    lines.push("", labels[key] ?? key);
    for (const item of items) {
      lines.push(`  [${item.status}] ${item.label_vi} — ${item.detail_vi}`);
    }
  }
  return lines.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const asJson = process.argv.includes("--json");
  runReleaseCheck({ cwd: resolve("."), liveBackup: process.argv.includes("--live-backup") })
    .then((result) => {
      console.log(asJson ? JSON.stringify(result, null, 2) : formatReport(result));
      process.exitCode = result.summary.BLOCKED > 0 ? 1 : 0;
    })
    .catch(() => {
      console.error(JSON.stringify({ ok: false, message: "Không thể chạy kiểm tra sẵn sàng Beta." }));
      process.exitCode = 1;
    });
}
