import { getAdminI18n } from "@/i18n/admin";
import Link from "next/link";
import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { Submit, ActionForm } from "@/components/ui/action-form";

export async function generateMetadata() {
  const tr = await getAdminI18n();
  return { title: tr("Duyệt câu luyện N3") };
}

async function publish(_: unknown, form: FormData) {
  "use server";
  const { db } = await requireAccount("admin");
  const file = form.get("file");
  if (!(file instanceof File) || file.size > 150000 || !form.has("approved"))
    return "Chọn đúng gói JSON và xác nhận đã kiểm duyệt.";
  let batch: string;
  try {
    batch = JSON.stringify(JSON.parse(await file.text()));
    if (createHash("sha256").update(batch).digest("hex") !== "a5a88856c539f55ec324c512a8fa8099fb7070fd58340fa284edbc5241f645c4")
      throw Error();
  } catch {
    return "Nội dung khác gói N3 đã kiểm tra. Chưa xuất bản.";
  }
  const { data, error } = await db.rpc("publish_n3_practice", { batch });
  if (error || ![0, 50].includes(data)) return "Không thể xác nhận xuất bản. Kiểm tra các bản nguồn và nhật ký trước khi thử lại.";
  redirect("/quan-tri/hoc-lieu/luyen-n3?ket-qua=" + data);
}

export default async function PublishN3({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const tr = await getAdminI18n();
  const { role } = await requireAccount("admin");
  const result = (await searchParams)["ket-qua"];
  return <Frame role={role}>
    <Link className="inline-flex min-h-11 text-sm text-accent" href="/quan-tri/hoc-lieu">{tr("Về kho học liệu")}</Link>
    <h1>{tr("Ngân hàng luyện tập N3")}</h1>
    <section className="surface mt-6 max-w-2xl space-y-5 p-5 sm:p-8">
      <h2>{tr("50 câu bổ sung · Phiên bản 1")}</h2>
      <p>{tr("10 câu từ vựng, 10 câu ngữ pháp, 10 câu đọc và 20 câu nghe. Gói dùng các bản thu VOICEVOX Nemo của LES-N3-001 đến LES-N3-010, giữ nguyên đề cuối bài.")}</p>
      {result === "50" || result === "0" ? (
        <p role="status">{result === "50" ? tr("Đã xuất bản 50 câu luyện N3.") : tr("Gói đã xuất bản trước đó. Không thêm câu trùng.")}</p>
      ) : (
        <ActionForm action={publish} className="grid gap-4">
          <label>{tr("Gói đã kiểm tra · n3-v1.json")}<input type="file" name="file" accept=".json" required /></label>
          <label className="flex items-center gap-2">
            <input style={{ width: 22, height: 22, margin: 0, verticalAlign: "middle" }} name="approved" type="checkbox" required /> {tr("Tôi đã kiểm tra nội dung, đáp án và quyền sử dụng.")}
          </label>
          <Submit>{tr("Duyệt và xuất bản 50 câu")}</Submit>
        </ActionForm>
      )}
    </section>
  </Frame>;
}
