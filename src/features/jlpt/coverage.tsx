import { useI18n } from "@/i18n/client";
import { jlptGroup, jlptGroupLabels, type JlptLevel } from "../quiz/model";
import { catalogEntry, total, type Inventory } from "./catalog";
import { formId, forms } from "./forms";

const reasons: Record<string, string> = {
  rights: "Thiếu quyền sử dụng", unclassified: "Chờ phân dạng", withdrawn: "Đã thu hồi",
  audio: "Thiếu âm thanh", image: "Thiếu hình", passage: "Thiếu đoạn đọc",
  block: "Cần kiểm tra cụm câu", incomplete: "Thiếu nội dung",
};

export function Coverage({ bank, level, target }: { bank: Inventory; level: JlptLevel; target: number }) {
  const tr = useI18n();
  const ready = bank.facets.filter((r) => r.level === level);
  const draft = bank.drafts?.find((d) => d.level === level)?.total ?? 0;
  return (
    <details className="mt-6 border-t border-line pt-3">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold">{tr("Độ phủ học liệu {0}", level)}</summary>
      <p className="mb-4 text-sm text-muted">{tr("Mục tiêu mỗi dạng là {0} câu. Có {1} câu nháp chưa tính.", target, draft)}</p>
      <div className="grid gap-5 sm:grid-cols-2">
        {jlptGroup.options.map((skill) => (
          <div key={skill}>
            <strong>{tr(jlptGroupLabels[skill])} · {total(ready.filter((r) => r.skill === skill))}</strong>
            {formId.options.filter((id) => forms[id].skill === skill).map((form) => {
              const n = total(ready.filter((r) => r.form === form));
              return <p className="mt-2 text-sm" key={form}>
                <span className="text-muted">{catalogEntry(level, form).code}</span> · {tr(forms[form].vi)} · {tr("{0} câu", n)}
                {n < target && <span className="text-accent"> · {tr("Thiếu {0}", target - n)}</span>}
              </p>;
            })}
          </div>
        ))}
      </div>
      {bank.reported?.filter((r) => r.level === level).map((r) =>
        <p key={r.skill} className="mt-2 text-accent">
          {tr(jlptGroupLabels[r.skill])} · {tr("{0} câu có báo lỗi đang mở", r.total)}
        </p>)}
      {bank.issues?.filter((r) => r.level === level).map((r) =>
        <p key={[r.skill, r.form, r.issue].join("-")} className="mt-2 text-accent">
          {tr(jlptGroupLabels[r.skill])} · {r.form && tr(forms[r.form].vi) + " · "}
          {tr(reasons[r.issue] ?? "Thiếu nội dung")} · {r.total}
        </p>)}
    </details>
  );
}
