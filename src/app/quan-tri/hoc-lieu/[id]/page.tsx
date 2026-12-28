import { diagnostic } from "@/features/content/diagnostics";
import { getAdminI18n } from "@/i18n/admin";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Eye, Pencil } from "lucide-react";
import { Frame } from "@/features/account/frame";
import { buttonVariants } from "@/components/ui/button";
import { requireAccount } from "@/features/account/session";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { lessonSchema } from "@/features/content/schema";
import { AdminSubnav } from "@/features/content/admin-subnav";
import {
  createCorrection,
  publish,
  withdrawQuestion,
  withdrawRevision,
} from "@/features/content/manage";
import { formatDateTime } from "@/features/quiz/model";

const auditActionLabels: Record<string, string> = {
  publish: "Xuất bản",
  hide: "Ẩn khẩn cấp",
  purge: "Gỡ hoàn toàn",
  cancel_question: "Hủy/thu hồi câu hỏi",
  create_correction: "Tạo bản đính chính",
};

export async function generateMetadata() {
  const tr = await getAdminI18n();
  return { title: tr("Duyệt học liệu") };
}
export default async function Inspect({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const tr = await getAdminI18n();
  const { role, db } = await requireAccount("staff");
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  const [record, check] = await Promise.all([
    db
      .from("lesson_revisions")
      .select("lesson_id,body,author_id,published_at,approved_by,withdrawn_at,withdrawal_mode,withdrawal_reason")
      .eq("id", id)
      .maybeSingle(),
    db.rpc("review_issues", { draft_id: id }),
  ]);
  if (!record.data) notFound();
  const { body, author_id, published_at, approved_by, withdrawn_at, withdrawal_mode, withdrawal_reason } =
    record.data;
  const lesson = lessonSchema.parse(body);
  const issues = check.data ?? ["Chưa chạy được kiểm tra."];
  const auditRes = await db.rpc("content_audit_history", { lesson_code: lesson.id });
  const auditRows = z
    .array(
      z.object({
        id: z.string(),
        target_type: z.string(),
        revision: z.number().nullable(),
        action: z.string(),
        reason: z.string().nullable(),
        occurred_at: z.string(),
      }),
    )
    .safeParse(auditRes.data);
  const notice = query["ban-sua"]
    ? tr("Đã tạo bản nháp đính chính mới. Chỉnh sửa nội dung rồi gửi duyệt lại.")
    : query["da-thu-hoi"]
      ? query["da-thu-hoi"] === "purge"
        ? tr("Đã gỡ hoàn toàn phiên bản này. Học liệu không còn xuất hiện trong lượt mới hay đường dẫn cũ.")
        : tr("Đã ẩn khẩn cấp phiên bản này khỏi lượt học và quiz mới.")
      : query["huy-cau"]
        ? tr("Đã thu hồi/hủy câu hỏi khỏi ngân hàng và loại khỏi mẫu thống kê hợp lệ.")
        : null;
  return (
    <Frame role={role}>
      <AdminSubnav />
      <article className="mx-auto grid max-w-3xl gap-6">
        {notice && (
          <p role="status" className="rounded-xl bg-sky p-4 text-sm font-semibold text-ink-blue">
            {notice}
          </p>
        )}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="kicker">
              {lesson.id} · {lesson.level} {tr("· Bản")} {lesson.revision}
            </p>
            <h1>{lesson.title_vi}</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {!published_at && !withdrawn_at && (
              <Link
                href={`/quan-tri/hoc-lieu/${id}/sua`}
                className={buttonVariants({ variant: "soft", size: "small" })}
              >
                <Pencil size={15} /> {tr("Chỉnh sửa bản nháp")}
              </Link>
            )}
            <Link
              href={`/quan-tri/hoc-lieu/${id}/xem-truoc`}
              className={buttonVariants({ variant: "outline", size: "small" })}
            >
              <Eye size={15} /> {tr("Xem trước bài học")}
            </Link>
          </div>
        </div>
        <div className="surface grid gap-3 p-5">
          <p>{tr("Nguồn ·")} {lesson.source}</p>
          <p>{tr("Chủ đề ·")} {lesson.topic ?? tr("Giao tiếp")}</p>
          {lesson.recommended_before?.length ? (
            <p>{tr("Nên học trước ·")} {lesson.recommended_before.join(", ")}</p>
          ) : null}
          <p>{tr("Quyền dùng ·")} {lesson.rights_status === "approved" ? tr("Đã xác nhận") : tr("Chờ xác nhận")}</p>
          <p className="text-sm text-muted">{tr("Phụ trách ·")} {author_id ?? tr("Tài khoản đã xóa")}</p>
          {withdrawn_at ? (
            <div className="removed-notice">
              <div>
                <b className="text-accent">
                  {withdrawal_mode === "purge" ? tr("Đã gỡ hoàn toàn") : tr("Đã ẩn khẩn cấp")} ·{" "}
                  {formatDateTime(withdrawn_at, "Asia/Ho_Chi_Minh")}
                </b>
                {withdrawal_reason && <p className="mt-1">{tr("Lý do:")} {withdrawal_reason}</p>}
                <p className="mt-1 text-xs">
                  {tr("Phiên bản bị thu hồi không vào lượt học/quiz mới và không tự động khôi phục.")}
                </p>
              </div>
            </div>
          ) : published_at ? (
            <p className="text-success">{tr("Đã xuất bản ·")} {approved_by}</p>
          ) : issues.length ? (
            <div className="text-accent">
              <b>{tr("Chưa thể xuất bản")}</b>
              {issues.map((issue) => (
                <p key={issue}>{diagnostic(tr, issue)}</p>
              ))}
            </div>
          ) : (
            <p className="text-success">{tr("Đã qua kiểm tra tự động. Chờ quản trị viên duyệt.")}</p>
          )}
        </div>
        <section>
          <h2>{tr("Hội thoại")}</h2>
          {lesson.dialogue.map((line) => (
            <div key={line.id} className="mt-4 border-t pt-3">
              <p>
                {line.id} · {line.speaker_vi}
              </p>
              <p lang="ja" className="text-xl">
                {line.ja}
              </p>
              <p className="mb-3 text-muted">{line.vi}</p>
              {line.audio_asset_id && (
                <>
                  <p className="text-sm">{line.audio_asset_id}</p>
                  <audio
                    src={"/am-thanh/" + line.audio_asset_id}
                    controls
                    preload="none"
                    aria-label={"Nghe " + line.id}
                  />
                </>
              )}
            </div>
          ))}
        </section>
        <section className="grid gap-4">
          <h2>{tr("Từ vựng và ngữ pháp")}</h2>
          {lesson.vocabulary.map((v) => (
            <div key={v.sense_id}>
              <ruby lang="ja" className="text-xl">
                {v.surface}
                <rt>{v.reading}</rt>
              </ruby>{" "}
              · {v.gloss_vi}
              <p>
                <span lang="ja">{v.example_ja}</span> · {v.example_vi}
              </p>
            </div>
          ))}
          {lesson.grammar.map((g) => (
            <div key={g.id} className="border-t pt-3">
              <span lang="ja">{g.pattern}</span> · {g.explanation_vi}
              <p>{g.formula}</p>
              <p>{g.context_vi}</p>
              <p>{g.note_vi}</p>
              <p lang="ja">{g.example_ja}</p>
              <p>{g.example_vi}</p>
            </div>
          ))}
        </section>
        <section className="grid gap-4">
          <h2>{tr("Kiểm tra · Đạt từ")} {lesson.quiz.pass_min_correct} {tr("câu")}</h2>
          {lesson.quiz.questions.map((q) => (
            <div className="border-t pt-4" key={q.id}>
              <h3 className="font-semibold">
                {q.id} · {q.prompt}
              </h3>
              {q.prompt_ja && (
                <p lang="ja" className="mt-1 text-lg">
                  {q.prompt_ja}
                </p>
              )}
              {q.image_asset_id && (
                <p className="mt-1 text-sm text-muted">{tr("Ảnh ·")} {q.image_asset_id}</p>
              )}
              {q.audio_asset_id && (
                <div className="mt-2">
                  <p className="text-sm text-muted">{tr("Âm thanh ·")} {q.audio_asset_id}</p>
                  <audio
                    src={"/am-thanh/" + q.audio_asset_id}
                    controls
                    preload="none"
                    aria-label={(tr("Nghe câu") + " ") + q.id}
                  />
                </div>
              )}
              {q.sense_id && <p className="mt-1 text-sm text-muted">{tr("Liên kết từ ·")} {q.sense_id}</p>}
              {Object.entries(q.choices).map(([key, value]) => (
                <p key={key}>
                  {key}. <span lang={/[ぁ-ヿ一-龯]/.test(value) ? "ja" : "vi"}>{value}</span>
                </p>
              ))}
              {q.particle && (
                <div className="mt-2 rounded-lg bg-soft p-3 text-sm">
                  <p lang="ja">{q.particle.sentence_ja}</p>
                  <p className="text-muted">{q.particle.sentence_vi}</p>
                  <p className="mt-1">{tr("Vai trò trợ từ ·")} {q.particle.role_vi}</p>
                  {Object.entries(q.particle.distractor_notes_vi).map(([k, v]) => (
                    <p key={k} className="text-muted">
                      {tr("Loại")} {k}: {v}
                    </p>
                  ))}
                </div>
              )}
              <p className="mt-2 text-sm text-success">
                {tr("Đáp án")} {q.correct_option_id} · {q.explanation_vi}
              </p>
            </div>
          ))}
        </section>
        {role === "admin" && !published_at && !withdrawn_at && !issues.length && (
          <ActionForm className="surface grid gap-3 p-5" action={publish.bind(null, id)}>
            <label className="py-3">
              <input
                className="mr-2 size-5 align-middle accent-primary"
                type="checkbox"
                name="checked"
                required
              />
              {tr("Tôi đã kiểm tra nội dung, bản thu, đáp án và quyền sử dụng.")}
            </label>
            <Submit>{tr("Duyệt và xuất bản bản")} {lesson.revision}</Submit>
          </ActionForm>
        )}

        <section className="surface grid gap-4 p-5" aria-label={tr("Tạo bản đính chính")}>
          <h2>{tr("Tạo phiên bản chỉnh sửa (đính chính)")}</h2>
          <p className="text-sm text-muted">
            {tr("Nhân bản thành bản nháp số phiên bản kế tiếp. Điểm đã chốt của các lượt cũ không bị thay đổi.")}
          </p>
          <ActionForm className="grid gap-3" action={createCorrection.bind(null, id)}>
            <label>
              {tr("Lý do đính chính")}
              <textarea
                className="ops-textarea"
                name="reason"
                rows={2}
                required
                minLength={3}
                maxLength={1000}
                placeholder={tr("Ví dụ: Sửa cách đọc câu d-02 theo báo lỗi RP-...")}
              />
            </label>
            <Submit variant="outline">{tr("Tạo bản nháp mới")}</Submit>
          </ActionForm>
        </section>

        {role === "admin" && (
          <section className="danger-zone grid gap-4" aria-label={tr("Ẩn khẩn cấp hoặc thu hồi phiên bản")}>
            <h2>{tr("Thu hồi phiên bản học liệu")}</h2>
            <p className="text-sm text-muted">
              {tr("Chọn “Ẩn khẩn cấp” để ngừng phát cho lượt học/quiz mới, hoặc “Gỡ hoàn toàn” để thay thế nội dung ở các đường dẫn xem lại và Flashcard liên kết bằng thông báo gỡ.")}
            </p>
            <ActionForm className="grid gap-3" action={withdrawRevision.bind(null, id)}>
              <label className="setup-field">
                {tr("Chế độ thu hồi")}
                <select name="mode" defaultValue="hide">
                  <option value="hide">{tr("Ẩn khẩn cấp (ngừng cấp lượt mới)")}</option>
                  <option value="purge">{tr("Gỡ hoàn toàn (thay nội dung bằng thông báo)")}</option>
                </select>
              </label>
              <label>
                {tr("Lý do thu hồi")}
                <textarea
                  className="ops-textarea"
                  name="reason"
                  rows={2}
                  required
                  minLength={3}
                  maxLength={1000}
                  placeholder={tr("Ghi rõ lý do chuyên môn hoặc bản quyền…")}
                />
              </label>
              <label className="ops-check">
                <input
                  type="checkbox"
                  name="confirm_withdraw"
                  className="accent-primary"
                  required
                />
                <span>{tr("Tôi xác nhận thu hồi phiên bản")} {lesson.revision} {tr("của")} {lesson.id}.</span>
              </label>
              <Submit variant="outline">{tr("Thực hiện thu hồi")}</Submit>
            </ActionForm>
            {query.qrev && z.uuid().safeParse(query.qrev).success && (
              <ActionForm
                className="grid gap-3 border-t pt-4"
                action={withdrawQuestion.bind(null, id, query.qrev)}
              >
                <p className="text-sm font-semibold">{tr("Thu hồi câu hỏi đơn lẻ (")}{query.qrev})</p>
                <input type="hidden" name="mode" value="purge" />
                <label>
                  {tr("Lý do hủy câu hỏi")}
                  <input className="ops-input" name="reason" required minLength={3} maxLength={1000} />
                </label>
                <Submit variant="outline">{tr("Hủy/thu hồi câu hỏi")}</Submit>
              </ActionForm>
            )}
          </section>
        )}

        <section className="surface grid gap-3 p-5" aria-label={tr("Lịch sử thay đổi")}>
          <h2>{tr("Lịch sử thay đổi học liệu")}</h2>
          {!auditRows.success || auditRows.data.length === 0 ? (
            <p className="text-sm text-muted">{tr("Chưa có thao tác xuất bản, đính chính hoặc thu hồi.")}</p>
          ) : (
            <div className="divide-y text-sm">
              {auditRows.data.map((row) => (
                <div key={row.id} className="grid gap-1 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>
                      {tr(auditActionLabels[row.action] ?? row.action)}
                      {row.revision ? (" " + tr("· Bản {0}", row.revision)) : ""}
                    </strong>
                    <span className="text-xs text-muted">
                      {formatDateTime(row.occurred_at, "Asia/Ho_Chi_Minh")}
                    </span>
                  </div>
                  {row.reason && <p className="text-muted">{row.reason}</p>}
                </div>
              ))}
            </div>
          )}
        </section>
      </article>
    </Frame>
  );
}
