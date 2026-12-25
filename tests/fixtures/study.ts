import lesson from "../../seed/LES-N5-001.json" with { type: "json" };
const words = [
  ["bridge", "橋", "はし", "cầu", "橋を渡ります。", "Tôi đi qua cầu."],
  ["sticks", "箸", "はし", "đũa", "箸を使います。", "Tôi dùng đũa."],
  ["drink", "飲む", "のむ", "uống", "水を飲みます。", "Tôi uống nước."],
  ["salt", "塩", "しお", "muối", "塩をください。", "Cho tôi muối."],
].map(([sense_id, surface, reading, gloss_vi, example_ja, example_vi]) => ({
  sense_id,
  surface,
  reading,
  gloss_vi,
  example_ja,
  example_vi,
  part_of_speech: sense_id === "drink" ? "verb" : "noun",
}));
export const book = {
  code: "TEST",
  title: "Bài kiểm thử",
  words: [...lesson.vocabulary, ...words],
  lines: [
    {
      ...lesson.dialogue[0],
      ja: "水を飲みます。",
      vi: "Tôi uống nước.",
      audio_asset_id: "test.wav",
      terms: [...lesson.dialogue[0].terms, { surface: "飲みます", sense_id: "drink", reading: "のみます" }],
    },
    { ...lesson.dialogue[1], audio_asset_id: "missing.wav" },
  ],
  grammar: [
    {
      ...lesson.grammar[0],
      formula: "Danh từ + をください",
      context_vi: "Gọi món tại quán",
      note_vi: "Dùng với danh từ chỉ vật muốn nhận.",
      example_ja: "水をください。",
      example_vi: "Cho tôi nước với ạ.",
    },
    {
      id: "permission",
      pattern: "～てもいいです",
      formula: "Động từ thể て + もいいです",
      explanation_vi: "Có thể làm gì",
      context_vi: "Xin phép",
      note_vi: "Dùng か khi hỏi.",
      example_ja: "ここで水を飲んでもいいですか。",
      example_vi: "Tôi uống nước ở đây được không?",
    },
  ],
};
export function wav() {
  const data = Buffer.alloc(44 + 16000 * 4);
  data.write("RIFF");
  data.writeUInt32LE(data.length - 8, 4);
  data.write("WAVEfmt ", 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(8000, 24);
  data.writeUInt32LE(16000, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write("data", 36);
  data.writeUInt32LE(data.length - 44, 40);
  return data;
}
