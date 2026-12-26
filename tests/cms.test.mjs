import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildPrePublishChecklist,
  createEmptyLessonTemplate,
  revisionStatusMeta,
} from "../src/features/content/cms-types.ts";
import { parsePackage } from "../src/features/content/schema.ts";
import { runReleaseCheck } from "../scripts/release/check.mjs";

test("CMS · createEmptyLessonTemplate tạo bản nháp hợp lệ schema", () => {
  const tpl = createEmptyLessonTemplate("LES-N5-011");
  const parsed = parsePackage(tpl);
  assert.equal("lessons" in parsed, true);
  assert.equal(tpl.rights_status, "pending_editor_review");
  assert.equal(tpl.dialogue[0].audio_asset_id, null);
});

test("CMS · buildPrePublishChecklist đủ 10 nhóm và chỉ xanh toàn bộ khi đủ quyền + tài nguyên", () => {
  const draft = createEmptyLessonTemplate("LES-N5-020");
  const initial = buildPrePublishChecklist(draft, [], ["Chưa xác nhận quyền sử dụng.", "Thiếu âm thanh ở s-01."]);
  assert.equal(initial.length, 10);
  assert.equal(initial.find((i) => i.id === "audio")?.status, "error");
  assert.equal(initial.find((i) => i.id === "rights")?.status, "warn");
  assert.equal(initial.find((i) => i.id === "review")?.status, "warn");

  const ready = structuredClone(draft);
  ready.rights_status = "approved";
  ready.dialogue[0].audio_asset_id = "greet.wav";
  const finalChecklist = buildPrePublishChecklist(
    ready,
    [{ bucket: "lesson-audio", name: "greet.wav", mimetype: "audio/wav", size: 4096, created_at: null }],
    [],
  );
  assert.equal(finalChecklist.every((i) => i.status === "ok"), true);
});

test("CMS · revisionStatusMeta phân biệt đúng 5 trạng thái phiên bản", () => {
  assert.equal(
    revisionStatusMeta({ published_at: null, withdrawn_at: null, withdrawal_mode: null, issues: ["x"] }).key,
    "draft",
  );
  assert.equal(
    revisionStatusMeta({ published_at: null, withdrawn_at: null, withdrawal_mode: null, issues: [] }).key,
    "ready",
  );
  assert.equal(
    revisionStatusMeta({ published_at: "2026-01-01", withdrawn_at: null, withdrawal_mode: null, issues: [] }).key,
    "published",
  );
  assert.equal(
    revisionStatusMeta({ published_at: "2026-01-01", withdrawn_at: "2026-01-02", withdrawal_mode: "hide", issues: [] }).key,
    "hidden",
  );
  assert.equal(
    revisionStatusMeta({ published_at: "2026-01-01", withdrawn_at: "2026-01-02", withdrawal_mode: "purge", issues: [] }).key,
    "purged",
  );
});

test("BETA · release:check báo BLOCKED/NOT VERIFIED trung thực và không lộ bí mật", async () => {
  const secretVal = "SUPER_SECRET_TOKEN_XYZ_999";
  const result = await runReleaseCheck({
    cwd: process.cwd(),
    env: { DB_SESSION_KEY: secretVal, LOGIN_SECRET: secretVal },
    probes: {
      drillPreflight: async () => ({ ok: true }),
      backupPreflight: async () => ({ ok: false }),
    },
  });
  assert.equal(result.beta_ready, false);
  assert.equal(result.groups.operations.find(c => c.id === "backup_live_ops").status, "BLOCKED");
  assert.equal(result.groups.content.find(c => c.id === "content_reviewed").status, "PASS");
  assert.equal(result.groups.content.find(c => c.id === "content_published").status, "NOT VERIFIED");
  assert.equal(result.groups.content.find(c => c.id === "content_n3_reviewed").status, "PASS");
  assert.equal(result.groups.content.find(c => c.id === "content_n3_published").status, "NOT VERIFIED");
  assert.equal(result.groups.application.find((c) => c.id === "firebase_live")?.status, "NOT VERIFIED");
  assert.equal(result.groups.database.find((c) => c.id === "database_live")?.status, "NOT VERIFIED");
  assert.equal(result.groups.quality.find((c) => c.id === "quality_run_status")?.status, "NOT VERIFIED");
  assert.equal(JSON.stringify(result).includes(secretVal), false);
});

test("BETA · phân biệt duyệt quyền và số bài đang xuất bản của từng cấp", async () => {
  for (const [count, status, n3Count, n3Status] of [[0, "BLOCKED", 10, "PASS"], [1, "PASS", 9, "BLOCKED"], [10, "PASS", 10, "PASS"]]) {
    const result = await runReleaseCheck({
      cwd: process.cwd(),
      probes: {
        drillPreflight: async () => ({ ok: true }),
        backupPreflight: async () => ({ ok: true, verified: true, published_n5: count, published_n3_v1: n3Count }),
      },
    });
    assert.equal(result.groups.content.find(c => c.id === "content_published").status, status);
    assert.equal(result.groups.content.find(c => c.id === "content_n3_published").status, n3Status);
    if (count === 0 || n3Count !== 10) assert.equal(result.beta_ready, false);
  }
});
