import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { reviewedN5 } from "./review-n5.mjs";

const bucket = "lesson-audio";
const sha = bytes => createHash("sha256").update(bytes).digest("hex");

async function checked(request, step) {
  const { data, error } = await request;
  if (error) throw Error(step + " · " + (error.code ?? error.statusCode ?? "lỗi kết nối"));
  return data;
}

export function matchDrafts(rows, { drafts, approved }) {
  if (rows.length !== drafts.length) throw Error("Số phiên bản bài trên CMS khác gói đã duyệt.");
  return drafts.map((draft, i) => {
    const row = rows.find(r => r.lesson_id === draft.id);
    if (!row || row.revision !== draft.revision || row.withdrawn_at !== null ||
        row.published_at !== null || row.approved_by !== null)
      throw Error("Phiên bản không còn là bản nháp " + draft.id);
    if (isDeepStrictEqual(row.body, approved[i])) return null;
    if (row.edit_version !== 1 || !isDeepStrictEqual(row.body, draft))
      throw Error("Nội dung CMS đã thay đổi " + draft.id);
    return { draft_id: row.id, expected_edit_version: row.edit_version, doc: approved[i] };
  }).filter(Boolean);
}

export async function syncWaves(storage, clips, existing, folder) {
  let created = 0;
  async function verify(clip) {
    const blob = await checked(storage.download(clip.file), "Đọc " + clip.file);
    if (blob.type !== "audio/wav" || sha(new Uint8Array(await blob.arrayBuffer())) !== clip.sha256)
      throw Error("Tệp Storage khác bản duyệt " + clip.file);
  }
  // Check every name collision before the first write. Storage and PostgreSQL commit separately.
  for (const clip of clips.filter(c => existing.has(c.file))) await verify(clip);
  for (const clip of clips.filter(c => !existing.has(c.file))) {
    const bytes = await readFile(join(folder, clip.file));
    if (sha(bytes) !== clip.sha256) throw Error("WAV đã thay đổi " + clip.file);
    await checked(storage.upload(clip.file, bytes, { contentType: "audio/wav", upsert: false }),
      "Tải lên " + clip.file);
    await verify(clip);
    created++;
  }
  return created;
}

// Server-side only. The caller supplies an existing editor client and manages its lifetime.
// No service key, role management, automatic publication or cleanup of remote files.
export async function syncN5(db) {
  const pack = reviewedN5();
  if (await checked(db.rpc("member_role"), "Kiểm tra vai trò") !== "editor")
    throw Error("Cần phiên biên tập viên.");
  const ids = pack.drafts.map(d => d.id);
  const readDrafts = () => checked(db.from("lesson_revisions")
    .select("id,lesson_id,revision,body,edit_version,withdrawn_at,published_at,approved_by")
    .in("lesson_id", ids), "Đọc bản nháp");
  const before = await readDrafts();
  if (before.length) matchDrafts(before, pack);

  const assets = await checked(db.rpc("list_cms_assets"), "Liệt kê tài nguyên");
  const existing = new Set(assets.filter(a => a.bucket === bucket).map(a => a.name));
  const uploaded = await syncWaves(db.storage.from(bucket), pack.clips, existing, join("seed", "media", bucket));
  let batch = null;
  if (!before.length) {
    batch = await checked(db.rpc("commit_lesson_import_batch", { payload: {
      file_name: "hanami-n5-v1.json", source_format: "json",
      idempotency_key: "n5-v1-" + pack.digest, lessons: pack.drafts,
    } }), "Nhập bản nháp");
    if (batch.status !== "completed" || batch.created_count !== 10 || batch.error_count !== 0)
      throw Error("Cần đối chiếu lịch sử lô N5.");
  }
  // Confirm rights only for an exact, unedited copy of each reviewed document.
  const changes = matchDrafts(await readDrafts(), pack);
  for (const args of changes) {
    const saved = await checked(db.rpc("update_lesson_draft", args), "Duyệt " + args.doc.id);
    if (saved.conflict !== false || saved.issues?.length !== 0) throw Error("Cần kiểm tra " + args.doc.id);
  }
  if (matchDrafts(await readDrafts(), pack).length) throw Error("Thiếu xác nhận quyền.");
  const cms = await checked(db.rpc("list_cms_revisions"), "Đối chiếu CMS");
  const ready = cms.filter(r => ids.includes(r.lesson_id) && !r.published_at && !r.withdrawn_at &&
    r.rights_status === "approved" && !r.issues.length && !r.missing_audio_count && !r.missing_media_count);
  if (new Set(ready.map(r => r.lesson_id)).size !== ids.length) throw Error("CMS còn mục chặn.");
  return { batch: batch?.batch_code, uploaded, verified: pack.clips.length, reviewed: changes.length, ready: ready.length };
}
