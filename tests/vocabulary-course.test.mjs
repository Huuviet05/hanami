import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createCourse } from "../src/features/word-sets/course.ts";
import { exampleFocus, exampleParts, spokenExample } from "../src/features/word-sets/course-example.ts";
import { sectionFor, sectionsFor } from "../src/features/word-sets/sections.ts";
import { choices, courseCounts, lessonQueue, readProgress } from "../src/features/word-sets/course-review.ts";
import { N1 } from "../src/features/word-sets/examples/n1.ts";
import { N2 } from "../src/features/word-sets/examples/n2.ts";
import { N3 } from "../src/features/word-sets/examples/n3.ts";
import { N4 } from "../src/features/word-sets/examples/n4.ts";
import { N5 } from "../src/features/word-sets/examples/n5.ts";

const read = name => JSON.parse(readFileSync("seed/bo-tu-vung-full-N5-N1/" + name, "utf8"));
const index = read("mucluc.json");
const all = read("Tu-vung-N5-N4-N3.json");
const course = createCourse(index, all);

// Dạng thực tế và cách đọc trong câu, độc lập với quy tắc tô sáng trên thẻ.
const reviewedForms = {
  "N5/30": ["こちらは田中さんです", "こちらはたなかさんです"],
  "N5/416": ["もう九時ですね", "もうくじですね"],
  "N5/519": ["本や雑誌など", "ほんやざっしなど"],
  "N5/580": ["ちょっと駅まで", "ちょっとえきまで"],
  "N5/1050": ["もし雨が降ったら", "もしあめがふったら"],
  "N4/195": ["水とかパンとか", "みずとかぱんとか"],
  "N4/308": ["いくら食べても", "いくらたべても"],
  "N3/165": ["亡くした", "なくした"],
  "N2/444": ["誘い合わせて", "さそいあわせて"],
  "N2/445": ["隣り合わせ", "となりあわせ"],
  "N2/451": ["持ち合わせて", "もちあわせて"],
  "N2/1053": ["承ります", "うけたまわります"],
  "N1/388": ["落ちかかって", "おちかかって"],
  "N1/396": ["溺れかけた", "おぼれかけた"],
  "N1/407": ["遣りつけた", "やりつけた"],
  "N1/408": ["行きつけ", "いきつけ"],
  "N1/423": ["分かり切って", "わかりきって"],
  "N1/424": ["困り切った", "こまりきった"],
  "N1/426": ["押し切って", "おしきって"],
  "N1/452": ["突き止めた", "つきとめた"],
  "N1/533": ["かねて", "かねて"],
  "N1/724": ["見損なった", "みそこなった"],
  "N1/797": ["有り触れた", "ありふれた"],
  "N1/800": ["ずば抜けて", "ずばぬけて"],
  "N1/1054": ["遂げた", "とげた"],
};

test("Ví dụ · mỗi ID có câu riêng, đúng mục từ hoặc dạng biến đổi đã duyệt", () => {
  const examples = { N1, N2, N3, N4, N5 };
  const sentences = new Map();
  for (const [level, table] of Object.entries(examples)) {
    const terms = all.filter(t => t.level === level);
    assert.deepEqual(Object.keys(table), terms.map(t => t.id));
    for (const term of terms) {
      const [sentence, translation, readings] = table[term.id];
      assert.ok(!sentences.has(sentence), term.id + " trùng " + sentences.get(sentence));
      sentences.set(sentence, term.id);
      assert.match(translation, /^[A-ZÀ-ỸĐ].+[.!?…]$/u, term.id);
      if (sentence.endsWith("？")) assert.ok(translation.endsWith("?"), term.id);
      assert.doesNotMatch(translation, /undefined|[\p{Script=Han}ぁ-ヿ]/u, term.id);
      const parts = exampleParts(table[term.id]);
      assert.equal(parts.map(p => p.base).join(""), sentence);
      const kanji = parts.filter(p => /[\p{Script=Han}々\d]/u.test(p.base));
      assert.deepEqual(kanji.map(p => p.reading), readings ? readings.split(" ").map(r => r.split("=").at(-1)) : [], term.id);
      for (const p of kanji) assert.match(p.reading, /^[ぁ-ゖー]+$/u, term.id);
      assert.match(sentence, /[。？！]$/u, term.id);
      assert.doesNotMatch(sentence, /[～*@]|undefined|INVALID/u, term.id);
      const form = reviewedForms[level + "/" + term.stt]?.[0];
      const matches = form ? sentence.includes(form) : term.word.split("／").some(w =>
        new RegExp(w.replace(/な$/, "").replaceAll("～", ".*"), "u").test(sentence));
      assert.ok(matches, term.id + " " + term.word + " " + sentence);
    }
  }
  assert.deepEqual(exampleParts(N5["minna-n5-u01-001"]).filter(p => p.reading).map(p => p.reading), ["わたし", "がくせい"]);
  assert.equal(exampleParts(N5[all.find(t => t.level === "N5" && t.stt === 237).id]).find(p => p.base === "1日").reading, "ついたち");
  assert.equal(N5[all.find(t => t.level === "N5" && t.stt === 692).id][2], "あめ ふ");
  assert.equal(N5[all.find(t => t.level === "N5" && t.stt === 744).id][2], "お");
  assert.deepEqual(exampleParts(["毎日勉強します。", "", "毎日=まいにち べんきょう"], "勉強").slice(0, 2), [
    { base: "毎日", reading: "まいにち", highlight: false },
    { base: "勉強", reading: "べんきょう", highlight: true },
  ]);
  assert.equal(N4["minna-n4-u30-022"][2], "ばこ す");
  assert.equal(N4["minna-n4-u42-028"][2], "ぶくろ かね い");
  assert.equal(N4["minna-n4-u40-027"][2], "はこ おも はか");
  assert.equal(N3["mimi-n3-u01-071"][2], "まいにち どりょく みの");
});

test("N5, N4 và N3 · phần tô sáng và cách đọc khớp thẻ, kể cả hậu tố đếm", () => {
  const examples = { N5, N4, N3 };
  const abbreviations = {
    IMC: "アイエムシー", AKC: "エーケーシー", CD: "シーディー", ATM: "エーティーエム",
    ABC: "エービーシー", JR: "ジェイアール", DVD: "ディーブイディー",
  };
  const hiragana = s => s.replace(/[A-Z]+/g, a => abbreviations[a] ?? a)
    .replace(/[ァ-ヶ]/g, c => String.fromCodePoint(c.codePointAt(0) - 0x60));
  const terms = all.filter(t => t.level in examples);
  assert.equal(terms.length, 2823);
  for (const t of terms) {
    const example = examples[t.level][t.id];
    const focus = exampleFocus(t.word, example[0]);
    const parts = exampleParts(example, focus).filter(p => p.highlight);
    const variant = reviewedForms[t.level + "/" + t.stt];
    assert.ok(focus, t.id);
    assert.equal(parts.map(p => p.base).join(""), focus, t.id);
    if (variant) assert.equal(focus, variant[0], t.id);
    const reading = hiragana(parts.map(p => p.reading ?? p.base).join(""));
    const expected = variant ? [variant[1]] : hiragana(t.kana).replaceAll("～", "").split("／");
    assert.ok(expected.some(k => k === reading || (t.word.endsWith("な") && k === reading + "な")),
      t.id + " " + reading + " / " + expected.join("／"));
  }
  assert.equal(spokenExample("大阪の日本橋で降ります。", "日本橋", "にっぽんばし"), "大阪のにっぽんばしで降ります。");
  assert.equal(spokenExample("今日は1日です。", "1日", "ついたち"), "今日はついたちです。");
  assert.equal(spokenExample("友達が2、3人来ます。", "2、3", "にさん～"), "友達がにさんにん来ます。");
});

test("N2 và N1 · phần tô sáng và cách đọc khớp thẻ", () => {
  for (const t of all.filter(t => t.level === "N1" || t.level === "N2")) {
    const example = (t.level === "N1" ? N1 : N2)[t.id];
    const [sentence] = example;
    assert.ok(example[2], t.id);
    const focus = exampleFocus(t.word, sentence);
    const parts = exampleParts(example, focus).filter(p => p.highlight);
    assert.equal(parts.map(p => p.base).join(""), focus, t.id);
    const variant = reviewedForms[t.level + "/" + t.stt];
    assert.equal(focus, variant?.[0] ?? t.word.split("／")[0], t.id);
    const expected = variant?.[1] ?? t.kana.split("／")[0];
    const reading = parts.map(p => p.reading ?? p.base).join("").replace("Uターン", "ユーターン");
    assert.equal(reading, expected, t.id);
  }
  assert.equal(spokenExample("危険を避ける。", "避ける", "さける"), "危険をさける。");
  assert.equal(spokenExample("飛んできたボールを避ける。", "避ける", "よける"), "飛んできたボールをよける。");
});

test("Furigana trong câu · âm ghép, tiền tố và cách đọc theo ngữ cảnh", () => {
  const cases = [
    [N5, 123, "さんがいにあります。"],
    [N5, 156, "ごふんまちます。"],
    [N5, 741, "おおさかのにっぽんばしでおります。"],
    [N5, 827, "ともだちがにさんにんきます。"],
    [N4, 453, "にじっせいきのはなしです。"],
    [N4, 588, "えんぴつをさんぼんください。"],
    [N4, 780, "はんとしほどにほんにいました。"],
    [N3, 214, "たきびでえだをもやす。"],
    [N3, 279, "なにかふまんなてんはありますか？"],
    [N3, 432, "みせのかずをふやす。"],
    [N3, 506, "めざましどけいのおとでめをさます。"],
    [N3, 682, "だいじなてんをきょうちょうする。"],
    [N3, 821, "このうたはだいヒットした。"],
    [N2, 69, "えきまでとほでじゅっぷんです。"],
    [N2, 224, "さいわいなことに、だれもけがをしなかった。"],
    [N2, 601, "からいものはいをしげきする。"],
    [N2, 714, "きかいをつかってひとでぶそくをおぎなう。"],
    [N1, 261, "あつかましいおねがいですが、くるまをかしていただけませんか？"],
    [N1, 380, "よるのこうえんはひとけがない。"],
    [N1, 698, "ひとでぶそくのしわよせがげんばのしゃいんにおよんだ。"],
    [N1, 1167, "きたるごがつみっかにしきをおこないます。"],
    [N1, 1168, "さるしがつとおかにかいてんした。"],
  ];
  for (const [table, stt, expected] of cases) {
    const row = Object.values(table)[stt - 1];
    assert.equal(exampleParts(row).map(p => p.reading ?? p.base).join(""), expected, row[0]);
  }
});

test("Dễ lần đầu hẹn ba ngày, bước học đến giờ chỉ tính một lần, giữ lịch 8 ngày đã lưu", () => {
  const now = Date.parse("2026-12-27T09:00:00Z");
  const day = 86400000;
  const [a,b,c] = course.wordsFor(course.contents[0]);
  const options = choices(a, undefined, now);
  assert.deepEqual(options.map(x => x.interval), ["<1 phút", "<6 phút", "<10 phút", "3 ngày"]);
  assert.deepEqual(options.map(x => Date.parse(x.entry.schedule.due) - now), [60000, 330000, 600000, 3 * day]);
  const easy = options[3].entry;
  assert.equal(easy.schedule.stability, 3);
  assert.equal(easy.schedule.scheduled_days, 3);
  assert.equal(Date.parse(easy.schedule.due), now + 3 * day);
  const legacy = choices(c, undefined, now)[3].entry;
  Object.assign(legacy.schedule, { due: new Date(now + 8 * day).toISOString(), stability: 8.2956, scheduled_days: 8 });
  const progress = readProgress(JSON.stringify({
    [a.id]: easy, [b.id]: choices(b, undefined, now)[0].entry, [c.id]: legacy,
  }));
  assert.deepEqual(courseCounts(progress, now)("N5", 1, 4), { fresh: 1, learning: 1, due: 0 });
  assert.deepEqual(courseCounts(progress, now + 60000)("N5", 1, 4), { fresh: 1, learning: 0, due: 1 });
  assert.deepEqual(courseCounts(progress, now + 3 * day - 1)("N5", 1, 4), { fresh: 1, learning: 0, due: 1 });
  assert.deepEqual(courseCounts(progress, now + 3 * day)("N5", 1, 4), { fresh: 1, learning: 0, due: 2 });
  assert.equal(courseCounts(progress, now + day)("N3", 1, 17).fresh, 17);
  assert.deepEqual(progress[c.id], legacy);
  assert.ok(choices(a, easy, now + 3 * day)[3].entry.schedule.scheduled_days > 3);
});

test("Bước học · Khó lặp bước 10 phút, chỉ mời ôn sớm khi hết thẻ cần học", () => {
  const now = Date.parse("2026-12-27T09:00:00Z");
  const [a,b,c] = course.wordsFor(course.contents[0]);
  const learned = choices(a, undefined, now)[2].entry;
  const retry = choices(a, learned, now + 600000);
  assert.equal(retry[0].interval, "<1 phút");
  assert.equal(retry[1].interval, "<10 phút");
  assert.equal(Date.parse(retry[1].entry.schedule.due), now + 1200000);
  const progress = { [a.id]: learned, [b.id]: choices(b, undefined, now)[3].entry };
  assert.equal(lessonQueue([a,b,c], progress, now).ahead, undefined);
  assert.equal(lessonQueue([a,b], progress, now).ahead, a);
  assert.equal(lessonQueue([a,b], progress, now + 600000).ahead, undefined);
  assert.equal(lessonQueue([b], progress, now + 3 * 86400000 - 60000).ahead, undefined);
});

test("N3 · 63 bài chính, 3 phần tổng hợp, tra STT cũ không mất thẻ", () => {
  const units = course.contents.filter(u => u.level === "N3");
  assert.deepEqual(units.map(u => sectionsFor(u).length), [8, 9, 5, 7, 8, 1, 4, 4, 6, 8, 2, 4]);
  const sections = units.flatMap(sectionsFor);
  assert.equal(sections.length, 66);
  assert.deepEqual(sections.filter(s => s.summary).map(s => [s.from,s.to]), [[221,258],[299,310],[836,845]]);
  assert.deepEqual(sections.flatMap(s => Array.from({ length: s.to - s.from + 1 }, (_, i) => s.from + i)),
    Array.from({ length: 880 }, (_, i) => i + 1));
  assert.equal(sectionFor(units[0], 1, 18).part, 2);
  assert.equal(sectionFor(units[1], 1, 221).summary, true);
  assert.equal(sectionFor(units.at(-1), undefined, 880).part, 4);
});

test("Thẻ giáo trình · lịch hẹn FSRS bền qua lần tải lại, đến hạn trước thẻ mới", () => {
  const now = Date.parse("2026-12-27T09:00:00Z");
  const [a,b,c] = course.wordsFor(course.contents[0]);
  const result = choices(a, undefined, now);
  assert.deepEqual(result.map(x => x.label), ["Quên","Khó","Nhớ","Dễ"]);
  assert.equal(result[0].interval, "<1 phút");
  const progress = readProgress(JSON.stringify({ [b.id]: choices(b, undefined, now)[0].entry, [a.id]: result[3].entry }));
  assert.equal(lessonQueue([a,b,c], progress, now).first.id, c.id);
  const due = now + 60000;
  assert.equal(lessonQueue([a,b,c], progress, due).first.id, b.id);
  assert.equal(choices(b, progress[b.id], due)[2].entry.schedule.reps, 2);
  const complete = lessonQueue([a,b], progress, now);
  assert.equal(complete.upcoming, due);
  assert.equal(complete.first, undefined);
});

test("Tất cả 89 bài khớp bản tổng và bản theo cấp, giữ nguyên id, thứ tự, cách đọc và nghĩa", () => {
  assert.equal(course.size, 5153);
  assert.equal(course.contents.length, 89);
  for (const [level, first, last, total] of [
    ["N5", 1, 25, 1059], ["N4", 26, 50, 884], ["N3", 1, 12, 880], ["N2", 1, 13, 1160], ["N1", 1, 14, 1170],
  ]) {
    const byLevel = read("levels/" + level + ".json");
    assert.equal(byLevel.length, total);
    assert.deepEqual(all.filter(x => x.level === level), byLevel);
    const units = course.contents.filter(x => x.level === level);
    assert.deepEqual(units.map(x => x.unit), Array.from({ length: last - first + 1 }, (_, i) => first + i));
    for (const u of units) {
      const file = index.find(x => x.level === level && x.unit === u.unit);
      const original = read(file.path);
      assert.deepEqual(original, byLevel.slice(u.stt_from - 1, u.stt_to));
      const published = course.wordsFor(u);
      for (const [i, term] of original.entries()) {
        const { book, unit_title_vi, source_url, ...publicFields } = term;
        assert.ok(!source_url || !Object.hasOwn(published[i], "source_url"));
        assert.equal(book, u.book);
        assert.equal(unit_title_vi, u.title_vi);
        assert.deepEqual(published[i], publicFields);
      }
    }
  }
});

test("Giữ riêng các lần xuất hiện, phần tổng hợp và dạng từ điển", () => {
  assert.deepEqual(course.search("います").filter(w => w.level === "N5" && w.unit === 11 && w.word === "います")
    .map(w => w.stt), [526, 527]);
  assert.deepEqual(course.contents.filter(u => u.matome_count).map(u => [u.level, u.unit, u.matome_count]),
    [["N3", 2, 38], ["N3", 3, 12], ["N3", 11, 10], ["N2", 4, 90], ["N2", 7, 25], ["N1", 4, 35]]);
  assert.equal(course.search("#880").find(w => w.level === "N3").word, "つまり");
  for (const q of ["飾り", "かざり", "カザリ", "do trang tri", "#221"]) {
    assert.ok(course.search(q).some(t => t.id === "mimi-n3-u02-101" && t.section === "matome"), q);
  }
  assert.ok(course.search("見る").some(t => t.id === "minna-n4-u26-001"));
});

test("N2 và N1 · mỗi bài khớp một nhóm trong tệp gốc, không gộp từ đồng âm", () => {
  for (const level of ["N2", "N1"]) {
    const terms = all.filter(t => t.level === level);
    const parts = course.contents.filter(u => u.level === level).flatMap(sectionsFor);
    assert.equal(parts.length, 63);
    assert.deepEqual(parts.map(p => p.from), terms.filter((t, i) => t.source_url !== terms[i - 1]?.source_url).map(t => t.stt));
    assert.equal(parts.at(-1).to, terms.length);
    for (const p of parts) {
      const words = terms.slice(p.from - 1, p.to);
      assert.ok(words.every(t => t.unit === p.unit && (t.section === "matome") === p.summary));
      assert.equal(new Set(words.map(t => t.source_url)).size, 1);
    }
  }
  assert.deepEqual(course.search("ついきゅう").filter(t => t.level === "N1").map(t => t.word), ["追及", "追求", "追究"]);
});

test("Không tự đánh lại số nếu dữ liệu thiếu, sai vị trí hoặc trùng mã", () => {
  assert.throws(() => createCourse(index, all.slice(1)), /Sai số/);
  assert.throws(() => createCourse(index, [...all, all[0]]), /mục từ/);
  assert.throws(() => createCourse(index, [{ ...all[0], stt: 100 }, ...all.slice(1)]), /Sai số/);
});
