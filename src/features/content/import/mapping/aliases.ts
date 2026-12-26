import { stripVietnameseDiacritics } from "../../shared/text";
import type { ImportEntityType } from "../../shared/types";

export type FieldSpec = {
  key: string;
  label_vi: string;
  required: boolean;
  defaultable?: boolean;
  aliases: string[];
};

export const ENTITY_FIELD_SPECS: Record<ImportEntityType, FieldSpec[]> = {
  vocabulary: [
    { key: "collection_name", label_vi: "Tên bộ từ vựng", required: false, defaultable: true, aliases: ["collection_name", "series", "bo tu", "bo tu vung", "ten bo", "set_name", "collection", "教材名"] },
    { key: "edition", label_vi: "Ấn bản", required: false, defaultable: true, aliases: ["edition", "an ban", "phien ban bo", "版"] },
    { key: "unit_number", label_vi: "Số Unit", required: false, aliases: ["unit_number", "unit", "so unit", "chuong", "ユニット"] },
    { key: "group_name", label_vi: "Nhóm từ / Tiêu đề Unit", required: false, aliases: ["group_name", "group", "ten nhom", "nhom tu", "nhom", "unit_title", "分類"] },
    { key: "lesson_number", label_vi: "Số Bài (để trống nếu không chia)", required: false, aliases: ["lesson_number", "lesson", "bai", "so bai", "課"] },
    { key: "source_order", label_vi: "Số thứ tự gốc", required: false, aliases: ["source_order", "position", "so thu tu", "so thu tu goc", "stt goc", "番号"] },
    { key: "source_range", label_vi: "Khoảng số (vd 1~100)", required: false, aliases: ["source_range", "khoang so", "word_range", "range"] },
    { key: "placements", label_vi: "Vị trí trong bộ (JSON)", required: false, aliases: ["placements", "vi tri trong bo (json)"] },
    { key: "word_code", label_vi: "Mã từ gốc", required: false, aliases: ["word_code", "ma tu", "ma tu goc", "word id", "語彙コード"] },
    { key: "sense_id", label_vi: "Mã nghĩa ổn định", required: true, aliases: ["sense_id", "code", "ma", "ma nghia", "ma hoc lieu", "id", "コード", "sense id"] },
    { key: "surface", label_vi: "Từ vựng (Kanji/Kana)", required: true, aliases: ["surface", "tu vung", "tu", "kanji", "word", "term", "vocabulary", "単語", "表記", "語彙"] },
    { key: "reading", label_vi: "Cách đọc (Kana)", required: true, aliases: ["reading", "cach doc", "furigana", "kana", "hiragana", "yomikata", "読み", "読み方", "ふりがな"] },
    { key: "gloss_vi", label_vi: "Nghĩa tiếng Việt", required: true, aliases: ["gloss_vi", "meaning_vi", "meaning", "nghia", "nghia tieng viet", "dich nghia", "意味", "ベトナム語"] },
    { key: "part_of_speech", label_vi: "Loại từ", required: true, defaultable: true, aliases: ["part_of_speech", "pos", "loai tu", "tu loai", "品詞"] },
    { key: "level", label_vi: "Cấp độ JLPT", required: true, defaultable: true, aliases: ["level", "jlpt", "cap do", "trinh do", "レベル", "級"] },
    { key: "topic", label_vi: "Chủ đề", required: false, defaultable: true, aliases: ["topic", "chu de", "category", "danh muc", "トピック", "テーマ"] },
    { key: "example_ja", label_vi: "Câu ví dụ (JA)", required: false, aliases: ["example_ja", "example", "vi du", "cau vi du", "vi du nhat", "例文", "例"] },
    { key: "example_vi", label_vi: "Dịch ví dụ (VI)", required: false, aliases: ["example_vi", "dich vi du", "nghia vi du", "example translation", "例文訳", "訳"] },
    { key: "note_vi", label_vi: "Ghi chú", required: false, aliases: ["note_vi", "note", "ghi chu", "luu y", "メモ", "備考"] },
    { key: "audio_asset_id", label_vi: "Tệp âm thanh", required: false, aliases: ["audio_asset_id", "audio", "am thanh", "file am thanh", "mp3", "音声"] },
    { key: "image_asset_id", label_vi: "Tệp hình ảnh", required: false, aliases: ["image_asset_id", "image", "hinh anh", "anh", "minh hoa", "画像"] },
    { key: "source", label_vi: "Nguồn biên soạn", required: false, defaultable: true, aliases: ["source", "nguon", "nguon bien soan", "出典"] },
    { key: "rights_status", label_vi: "Trạng thái quyền (bỏ qua khi nhập)", required: false, aliases: ["rights_status", "rights", "quyen su dung", "ban quyen"] },
    { key: "status", label_vi: "Trạng thái (luôn ép draft)", required: false, aliases: ["status", "trang thai"] },
  ],
  kanji: [
    { key: "code", label_vi: "Mã Kanji", required: true, aliases: ["code", "kanji_code", "ma", "ma kanji", "id", "漢字コード"] },
    { key: "character", label_vi: "Chữ Kanji", required: true, aliases: ["character", "kanji", "chu kanji", "ky tu", "chu han", "漢字", "文字"] },
    { key: "han_viet", label_vi: "Âm Hán Việt", required: false, aliases: ["han_viet", "han viet", "am han viet", "sino vietnamese", "越漢音"] },
    { key: "meaning_vi", label_vi: "Nghĩa tiếng Việt", required: true, aliases: ["meaning_vi", "meaning", "nghia", "nghia tieng viet", "意味"] },
    { key: "on_readings", label_vi: "Âm On", required: false, aliases: ["on_readings", "onyomi", "on", "am on", "音読み", "音"] },
    { key: "kun_readings", label_vi: "Âm Kun", required: false, aliases: ["kun_readings", "kunyomi", "kun", "am kun", "訓読み", "訓"] },
    { key: "strokes", label_vi: "Số nét", required: false, aliases: ["strokes", "stroke_count", "so net", "net", "画数"] },
    { key: "radical", label_vi: "Bộ thủ", required: false, aliases: ["radical", "bo thu", "bo", "部首"] },
    { key: "level", label_vi: "Cấp độ JLPT", required: true, defaultable: true, aliases: ["level", "jlpt", "cap do", "trinh do", "レベル"] },
    { key: "example_word", label_vi: "Từ ví dụ", required: false, aliases: ["example_word", "vi du", "tu vi du", "例語"] },
    { key: "example_reading", label_vi: "Cách đọc từ ví dụ", required: false, aliases: ["example_reading", "doc vi du", "読み"] },
    { key: "example_meaning_vi", label_vi: "Nghĩa từ ví dụ", required: false, aliases: ["example_meaning_vi", "dich vi du", "nghia vi du", "訳"] },
    { key: "mnemonic_vi", label_vi: "Gợi ý nhớ", required: false, aliases: ["mnemonic_vi", "mnemonic", "goi y nho", "meo nho", "ghi chu"] },
    { key: "source", label_vi: "Nguồn biên soạn", required: false, defaultable: true, aliases: ["source", "nguon", "出典"] },
  ],
  grammar: [
    { key: "code", label_vi: "Mã ngữ pháp", required: true, aliases: ["code", "grammar_code", "grammar_id", "ma", "ma ngu phap", "id", "文法コード"] },
    { key: "pattern", label_vi: "Mẫu ngữ pháp", required: true, aliases: ["pattern", "mau", "mau ngu phap", "cau truc", "文型", "文法"] },
    { key: "formula", label_vi: "Công thức", required: true, aliases: ["formula", "cong thuc", "formation", "接続", "形式"] },
    { key: "explanation_vi", label_vi: "Giải thích tiếng Việt", required: true, aliases: ["explanation_vi", "explanation", "giai thich", "nghia", "meaning_vi", "説明", "意味"] },
    { key: "usage_vi", label_vi: "Cách dùng", required: false, aliases: ["usage_vi", "usage", "cach dung", "用法"] },
    { key: "context_vi", label_vi: "Hoàn cảnh sử dụng", required: true, aliases: ["context_vi", "context", "ngu canh", "hoan canh", "hoan canh su dung", "場面"] },
    { key: "note_vi", label_vi: "Lưu ý", required: false, aliases: ["note_vi", "note", "luu y", "ghi chu", "注意", "備考"] },
    { key: "level", label_vi: "Cấp độ JLPT", required: true, defaultable: true, aliases: ["level", "jlpt", "cap do", "レベル"] },
    { key: "topic", label_vi: "Chủ đề", required: false, defaultable: true, aliases: ["topic", "chu de", "トピック"] },
    { key: "example_ja", label_vi: "Ví dụ (JA)", required: true, aliases: ["example_ja", "example", "vi du", "cau vi du", "例文"] },
    { key: "example_vi", label_vi: "Dịch ví dụ (VI)", required: true, aliases: ["example_vi", "dich vi du", "nghia vi du", "例文訳"] },
    { key: "source", label_vi: "Nguồn biên soạn", required: false, defaultable: true, aliases: ["source", "nguon", "出典"] },
  ],
  question: [
    { key: "code", label_vi: "Mã câu hỏi", required: true, aliases: ["code", "question_code", "question_id", "ma", "ma cau hoi", "id", "問題コード"] },
    { key: "question_type", label_vi: "Dạng câu hỏi", required: false, defaultable: true, aliases: ["question_type", "type", "dang cau hoi", "loai", "形式"] },
    { key: "skill", label_vi: "Kỹ năng", required: false, defaultable: true, aliases: ["skill", "ky nang", "技能"] },
    { key: "level", label_vi: "Cấp độ JLPT", required: true, defaultable: true, aliases: ["level", "jlpt", "cap do", "レベル"] },
    { key: "jlpt_group", label_vi: "Nhóm JLPT", required: false, defaultable: true, aliases: ["jlpt_group", "group", "nhom jlpt", "nhom", "分野"] },
    { key: "topic", label_vi: "Chủ đề", required: false, defaultable: true, aliases: ["topic", "chu de", "トピック"] },
    { key: "prompt", label_vi: "Đề bài tiếng Việt", required: true, aliases: ["prompt", "question", "de bai", "cau hoi", "noi dung cau hoi", "設問", "問題文"] },
    { key: "prompt_ja", label_vi: "Ngữ liệu tiếng Nhật", required: false, aliases: ["prompt_ja", "sentence_ja", "ngu lieu", "cau tieng nhat", "日本語"] },
    { key: "choice_a", label_vi: "Phương án A", required: true, aliases: ["choice_a", "option_a", "a", "phuong an a", "lua chon a", "選択肢a"] },
    { key: "choice_b", label_vi: "Phương án B", required: true, aliases: ["choice_b", "option_b", "b", "phuong an b", "lua chon b", "選択肢b"] },
    { key: "choice_c", label_vi: "Phương án C", required: false, aliases: ["choice_c", "option_c", "c", "phuong an c", "lua chon c", "選択肢c"] },
    { key: "choice_d", label_vi: "Phương án D", required: false, aliases: ["choice_d", "option_d", "d", "phuong an d", "lua chon d", "選択肢d"] },
    { key: "correct_option_id", label_vi: "Đáp án đúng (A/B/C/D)", required: true, aliases: ["correct_option_id", "answer", "correct", "dap an", "dap an dung", "正解", "答え"] },
    { key: "explanation_vi", label_vi: "Lời giải tiếng Việt", required: true, aliases: ["explanation_vi", "explanation", "loi giai", "giai thich", "解説"] },
    { key: "sense_id", label_vi: "Mã từ liên kết", required: false, aliases: ["sense_id", "tu lien ket", "related_vocab"] },
    { key: "grammar_id", label_vi: "Mã ngữ pháp liên kết", required: false, aliases: ["grammar_id", "ngu phap lien ket", "related_grammar"] },
    { key: "particle_sentence_ja", label_vi: "Câu hoàn chỉnh (trợ từ)", required: false, aliases: ["particle_sentence_ja", "cau hoan chinh"] },
    { key: "particle_sentence_vi", label_vi: "Nghĩa câu trợ từ", required: false, aliases: ["particle_sentence_vi", "nghia cau tro tu"] },
    { key: "particle_role_vi", label_vi: "Vai trò trợ từ đúng", required: false, aliases: ["particle_role_vi", "vai tro tro tu"] },
    { key: "distractor_notes_raw", label_vi: "Giải thích phương án nhiễu", required: false, aliases: ["distractor_notes_raw", "distractor_notes", "ly do sai", "phuong an nhieu"] },
    { key: "audio_asset_id", label_vi: "Tệp âm thanh", required: false, aliases: ["audio_asset_id", "audio", "am thanh"] },
    { key: "image_asset_id", label_vi: "Tệp hình ảnh", required: false, aliases: ["image_asset_id", "image", "hinh anh"] },
    { key: "source", label_vi: "Nguồn biên soạn", required: false, defaultable: true, aliases: ["source", "nguon"] },
  ],
  dialogue: [
    { key: "dialogue_code", label_vi: "Mã hội thoại", required: true, aliases: ["dialogue_code", "lesson_id", "ma hoi thoai", "会話コード"] },
    { key: "line_code", label_vi: "Mã câu thoại", required: true, aliases: ["line_code", "line_id", "code", "ma cau", "ma cau thoai", "id"] },
    { key: "sort_order", label_vi: "Thứ tự câu", required: false, aliases: ["sort_order", "order", "thu tu", "stt", "順番"] },
    { key: "speaker_vi", label_vi: "Vai người nói", required: true, aliases: ["speaker_vi", "speaker", "nguoi noi", "vai", "話者"] },
    { key: "ja", label_vi: "Câu tiếng Nhật", required: true, aliases: ["ja", "text_ja", "cau nhat", "cau hoi thoai", "tieng nhat", "セリフ", "日本語"] },
    { key: "reading", label_vi: "Cách đọc (Kana)", required: false, aliases: ["reading", "cach doc", "furigana", "読み"] },
    { key: "vi", label_vi: "Bản dịch tiếng Việt", required: true, aliases: ["vi", "text_vi", "ban dich", "dich", "nghia", "tieng viet", "訳"] },
    { key: "audio_asset_id", label_vi: "Tệp âm thanh", required: false, aliases: ["audio_asset_id", "audio", "am thanh", "音声"] },
    { key: "related_vocab", label_vi: "Từ vựng liên quan", required: false, aliases: ["related_vocab", "vocab", "tu vung lien quan"] },
    { key: "level", label_vi: "Cấp độ JLPT", required: false, defaultable: true, aliases: ["level", "jlpt", "cap do"] },
    { key: "topic", label_vi: "Chủ đề", required: false, defaultable: true, aliases: ["topic", "chu de"] },
    { key: "source", label_vi: "Nguồn biên soạn", required: false, defaultable: true, aliases: ["source", "nguon"] },
  ],
  lesson: [
    { key: "lesson_id", label_vi: "Mã bài học", required: true, aliases: ["lesson_id", "id", "ma bai hoc"] },
    { key: "title_vi", label_vi: "Tiêu đề bài học", required: true, aliases: ["title_vi", "title", "tieu de"] },
    { key: "level", label_vi: "Cấp độ JLPT", required: true, defaultable: true, aliases: ["level", "jlpt", "cap do"] },
    { key: "revision", label_vi: "Phiên bản", required: false, aliases: ["revision", "phien ban"] },
  ],
};

export type ColumnSuggestion = {
  header: string;
  field: string;
  confidence: "high" | "medium" | "none";
};

function normHeader(raw: string): string {
  return stripVietnameseDiacritics(raw.replace(/[_\-()[\]*]+/g, " ")).replace(/\s+/g, " ").trim();
}

/**
 * Tự động nhận diện cột theo bí danh tiếng Việt / tiếng Anh / tiếng Nhật.
 * Trả về `field = ""` và `confidence = "none"` nếu độ tin cậy thấp (không đoán bừa).
 */
export function suggestColumnMapping(
  headers: string[],
  entityType: ImportEntityType,
): ColumnSuggestion[] {
  const specs = ENTITY_FIELD_SPECS[entityType];
  const used = new Set<string>();

  return headers.map((header) => {
    const clean = normHeader(header);
    if (!clean) return { header, field: "", confidence: "none" };

    // 1. Exact key or exact alias match -> high confidence
    for (const spec of specs) {
      if (used.has(spec.key)) continue;
      if (clean === normHeader(spec.key) || spec.aliases.some((a) => normHeader(a) === clean)) {
        used.add(spec.key);
        return { header, field: spec.key, confidence: "high" };
      }
    }

    // 2. Unambiguous substring match (only for aliases >= 4 chars) -> medium confidence
    for (const spec of specs) {
      if (used.has(spec.key)) continue;
      const hit = spec.aliases.some((a) => {
        const na = normHeader(a);
        return na.length >= 4 && clean.includes(na);
      });
      if (hit) {
        used.add(spec.key);
        return { header, field: spec.key, confidence: "medium" };
      }
    }

    return { header, field: "", confidence: "none" };
  });
}
