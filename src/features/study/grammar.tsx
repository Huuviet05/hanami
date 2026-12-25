import type { Pattern } from "./model";
export function Grammar({ item }: { item: Pattern }) {
  return (
    <article className="surface p-5 sm:p-8">
      <h2 lang="ja">{item.pattern}</h2>
      <dl className="grammar-info">
        <dt>Cấu trúc</dt>
        <dd>{item.formula ?? item.pattern}</dd>
        <dt>Ý nghĩa</dt>
        <dd>{item.explanation_vi}</dd>
        <dt>Ngữ cảnh</dt>
        <dd>{item.context_vi ?? "Chưa có ngữ cảnh."}</dd>
        <dt>Lưu ý</dt>
        <dd>{item.note_vi ?? "Chưa có lưu ý bổ sung."}</dd>
        <dt>Ví dụ</dt>
        <dd>
          <p lang="ja">{item.example_ja}</p>
          <p className="text-muted">{item.example_vi ?? "Chưa có ví dụ đã duyệt."}</p>
        </dd>
      </dl>
    </article>
  );
}
