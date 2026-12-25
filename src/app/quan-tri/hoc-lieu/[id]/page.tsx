import { notFound } from "next/navigation";
import { z } from "zod";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { lessonSchema } from "@/features/content/schema";
import { publish } from "@/features/content/manage";

export const metadata = { title: "Duyệt học liệu" };
export default async function Inspect({ params }: { params: Promise<{ id: string }> }) {
  const { role, db } = await requireAccount("staff");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [record, check] = await Promise.all([
    db.from("lesson_revisions").select("body,author_id,published_at,approved_by").eq("id", id).maybeSingle(),
    db.rpc("review_issues", { draft_id: id }),
  ]);
  if (!record.data) notFound();
  const { body, author_id, published_at, approved_by } = record.data;
  const lesson = lessonSchema.parse(body);
  const issues = check.data ?? ["Chưa chạy được kiểm tra."];
  return (
    <Frame role={role}>
      <article className="mx-auto grid max-w-3xl gap-6">
        <div>
          <p className="kicker">
            {lesson.id} · {lesson.level} · Bản {lesson.revision}
          </p>
          <h1>{lesson.title_vi}</h1>
        </div>
        <div className="surface grid gap-3 p-5">
          <p>Nguồn · {lesson.source}</p>
          <p>Chủ đề · {lesson.topic ?? "Giao tiếp"}</p>
          {lesson.recommended_before?.length ? (
            <p>Nên học trước · {lesson.recommended_before.join(", ")}</p>
          ) : null}
          <p>Quyền dùng · {lesson.rights_status === "approved" ? "Đã xác nhận" : "Chờ xác nhận"}</p>
          <p className="text-sm text-muted">Phụ trách · {author_id ?? "Tài khoản đã xóa"}</p>
          {published_at ? (
            <p className="text-success">Đã xuất bản · {approved_by}</p>
          ) : issues.length ? (
            <div className="text-accent">
              <b>Chưa thể xuất bản</b>
              {issues.map((issue) => (
                <p key={issue}>{issue}</p>
              ))}
            </div>
          ) : (
            <p className="text-success">Đã qua kiểm tra tự động. Chờ quản trị viên duyệt.</p>
          )}
        </div>
        <section>
          <h2>Hội thoại</h2>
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
          <h2>Từ vựng và ngữ pháp</h2>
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
          <h2>Kiểm tra · Đạt từ {lesson.quiz.pass_min_correct} câu</h2>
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
                <p className="mt-1 text-sm text-muted">Ảnh · {q.image_asset_id}</p>
              )}
              {q.audio_asset_id && (
                <div className="mt-2">
                  <p className="text-sm text-muted">Âm thanh · {q.audio_asset_id}</p>
                  <audio
                    src={"/am-thanh/" + q.audio_asset_id}
                    controls
                    preload="none"
                    aria-label={"Nghe câu " + q.id}
                  />
                </div>
              )}
              {q.sense_id && <p className="mt-1 text-sm text-muted">Liên kết từ · {q.sense_id}</p>}
              {Object.entries(q.choices).map(([key, value]) => (
                <p key={key}>
                  {key}. <span lang={/[ぁ-ヿ一-龯]/.test(value) ? "ja" : "vi"}>{value}</span>
                </p>
              ))}
              {q.particle && (
                <div className="mt-2 rounded-lg bg-soft p-3 text-sm">
                  <p lang="ja">{q.particle.sentence_ja}</p>
                  <p className="text-muted">{q.particle.sentence_vi}</p>
                  <p className="mt-1">Vai trò trợ từ · {q.particle.role_vi}</p>
                  {Object.entries(q.particle.distractor_notes_vi).map(([k, v]) => (
                    <p key={k} className="text-muted">
                      Loại {k}: {v}
                    </p>
                  ))}
                </div>
              )}
              <p className="mt-2 text-sm text-success">
                Đáp án {q.correct_option_id} · {q.explanation_vi}
              </p>
            </div>
          ))}
        </section>
        {role === "admin" && !published_at && !issues.length && (
          <ActionForm className="surface grid gap-3 p-5" action={publish.bind(null, id)}>
            <label className="py-3">
              <input
                className="mr-2 size-5 align-middle accent-primary"
                type="checkbox"
                name="checked"
                required
              />
              Tôi đã kiểm tra nội dung, bản thu, đáp án và quyền sử dụng.
            </label>
            <Submit>Duyệt và xuất bản bản {lesson.revision}</Submit>
          </ActionForm>
        )}
      </article>
    </Frame>
  );
}
