"use client";

import { useI18n } from "@/i18n/client";
import type { Pattern } from "./model";
import { ReportContentButton } from "@/features/reports/report-dialog";

export function Grammar({
  item,
  lessonId,
  lessonRevisionId,
  contentVersion,
}: {
  item: Pattern;
  lessonId?: string;
  lessonRevisionId?: string | null;
  contentVersion?: number;
}) {
  const tr = useI18n();
  return (
    <article className="surface p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 lang="ja">{item.pattern}</h2>
        <ReportContentButton
          contentType="grammar"
          contentId={item.id}
          lessonId={lessonId ?? null}
          lessonRevisionId={lessonRevisionId ?? null}
          contentVersion={contentVersion ?? 1}
          defaultReason="wrong_grammar"
        />
      </div>
      <dl className="grammar-info">
        <dt>{tr("Cấu trúc")}</dt>
        <dd>{item.formula ?? item.pattern}</dd>
        <dt>{tr("Ý nghĩa")}</dt>
        <dd>{item.explanation_vi}</dd>
        <dt>{tr("Ngữ cảnh")}</dt>
        <dd>{item.context_vi ?? tr("Chưa có ngữ cảnh.")}</dd>
        <dt>{tr("Lưu ý")}</dt>
        <dd>{item.note_vi ?? tr("Chưa có lưu ý bổ sung.")}</dd>
        <dt>{tr("Ví dụ")}</dt>
        <dd>
          <p lang="ja">{item.example_ja}</p>
          <p className="text-muted">{item.example_vi ?? tr("Chưa có ví dụ đã duyệt.")}</p>
        </dd>
      </dl>
    </article>
  );
}
