import Link from "next/link";
import { z } from "zod";
import { FileUp, Image as ImageIcon, Music2, ChevronRight } from "lucide-react";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { roles } from "@/features/account/model";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { importDraft, uploadAudio, uploadMedia } from "@/features/content/manage";
import { AdminSubnav } from "@/features/content/admin-subnav";

export const metadata = { title: "Quản lý học liệu" };
export default async function Library({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { role, db } = await requireAccount("staff");
  const query = await searchParams;
  const reports = await db.rpc("report_summary");
  const summary = z
    .array(z.object({ revision: z.string(), line: z.string(), total: z.number() }))
    .safeParse(reports.data);
  const { data, error } = await db
    .from("lesson_revisions")
    .select(
      "id,lesson_id,revision,published_at,withdrawn_at,withdrawal_mode,title:body->>title_vi,level:body->>level",
    )
    .order("submitted_at", { ascending: false });
  const message = query["da-duyet"]
    ? "Đã duyệt và xuất bản."
    : query["am-thanh"]
      ? "Đã thêm bản thu."
      : query["hinh-anh"]
        ? "Đã thêm hình ảnh minh họa."
        : query.nhap && /^\d{1,2}$/.test(query.nhap)
          ? "Đã nhập " + query.nhap + " bản nháp."
          : null;
  return (
    <Frame role={role}>
      <AdminSubnav />
      <p className="kicker">{roles[role]}</p>
      <h1>Kho học liệu</h1>
      <p className="my-4 text-sm leading-6 text-muted">
        Mỗi bản nháp chờ quản trị viên duyệt. Để sửa bài, giữ nguyên mã và tăng số phiên bản trong tệp.
      </p>
      {message && (
        <p role="status" className="mb-4 font-semibold text-success">
          {message}
        </p>
      )}
      <div className="grid gap-6 md:grid-cols-3">
        <section className="surface grid content-start gap-4 p-5 sm:p-6">
          <h2 className="flex items-center gap-2">
            <FileUp className="text-accent" />
            Nhập bản nháp
          </h2>
          <ActionForm action={importDraft} className="grid gap-4">
            <label>
              Tệp JSON · tối đa 25 bài, 512 KB
              <input type="file" name="package" accept=".json" required />
            </label>
            <Submit>Kiểm tra và nhập</Submit>
          </ActionForm>
          <ActionForm action={importDraft}>
            <input type="hidden" name="seed" value="1" />
            <Submit skip>Nhập mẫu Gọi món</Submit>
          </ActionForm>
        </section>
        <section className="surface grid content-start gap-4 p-5 sm:p-6">
          <h2 className="flex items-center gap-2">
            <Music2 className="text-accent" />
            Bản thu
          </h2>
          <ActionForm action={uploadAudio} className="grid gap-4">
            <label>
              Tệp MP3 hoặc WAV · tối đa 8 MB
              <input type="file" accept=".mp3,.wav" name="audio" required />
            </label>
            <Submit>Tải âm thanh lên</Submit>
          </ActionForm>
          <p className="text-sm leading-6 text-muted">
            Điền đúng tên tệp vào <code>audio_asset_id</code> của câu tương ứng. Bản thu đã tải lên không thể
            ghi đè.
          </p>
        </section>
        <section className="surface grid content-start gap-4 p-5 sm:p-6">
          <h2 className="flex items-center gap-2">
            <ImageIcon className="text-accent" />
            Hình minh họa
          </h2>
          <ActionForm action={uploadMedia} className="grid gap-4">
            <label>
              Tệp PNG, JPEG hoặc WebP · tối đa 4 MB
              <input type="file" accept=".png,.jpg,.jpeg,.webp" name="media" required />
            </label>
            <Submit>Tải hình ảnh lên</Submit>
          </ActionForm>
          <p className="text-sm leading-6 text-muted">
            Điền đúng tên tệp vào <code>image_asset_id</code> của câu hỏi. Ảnh đã tải lên không thể ghi đè.
          </p>
        </section>
      </div>
      <section className="mt-10">
        <h2 className="mb-4">Các phiên bản</h2>
        {!summary.success && <p role="alert">Chưa tải được báo lỗi bản thu.</p>}
        {error ? (
          <p role="alert">Chưa tải được kho học liệu.</p>
        ) : data?.length ? (
          data.map((draft) => (
            <Link
              key={draft.id}
              href={"/quan-tri/hoc-lieu/" + draft.id}
              className="flex items-center justify-between gap-3 border-t py-5 hover:text-accent"
            >
              <div>
                <b>{draft.title}</b>
                {summary.data
                  ?.filter((r) => r.revision === draft.id)
                  .map((r) => (
                    <p key={r.line} className="text-sm text-accent">
                      {r.total} báo lỗi âm thanh · Câu {r.line}
                    </p>
                  ))}
                <p className="mt-1 text-sm text-muted">
                  {draft.lesson_id} · {draft.level} · Bản {draft.revision}
                </p>
              </div>
              <span className="ml-auto text-sm">
                {draft.withdrawn_at
                  ? draft.withdrawal_mode === "purge"
                    ? "Đã gỡ hoàn toàn"
                    : "Đã ẩn khẩn cấp"
                  : draft.published_at
                    ? "Đã xuất bản"
                    : "Chờ duyệt"}
              </span>
              <ChevronRight size={18} />
            </Link>
          ))
        ) : (
          <p className="text-muted">Chưa có học liệu. Nhập tệp đầu tiên để gửi duyệt.</p>
        )}
      </section>
    </Frame>
  );
}
