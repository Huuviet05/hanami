// Kiểm tra hợp đồng đặc tả 2.0 và dữ liệu mẫu. Không chạy các luồng giao diện.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const text = file => readFileSync(new URL(file, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const read = file => JSON.parse(text(file));
const requirements = read('./docs/requirements.json');
const tests = read('./tests/acceptance.json');
const lesson = read('./seed/LES-N5-001.json');
const fixture = read('./tests/T07.json');
const seen = new Set();
const spec = text('./docs/Dac-ta-web-hoc-tieng-Nhat.md');
const backlog = text('./BACKLOG.md');
const tasks = [...backlog.matchAll(/^- \[([x ])\] (\[([A-Z]{3}-\d{2})\].*)$/gm)]
  .map(([, mark, label, id]) => ({ id, label, done: mark === 'x' }));
const headings = [...spec.matchAll(/^### ([A-Z]{3}-\d{2}) · /gm)].map(m => m[1]);
const anchors = [...spec.matchAll(/<a id="([^"]+)"><\/a>/g)].map(m => m[1]);
assert.equal(anchors.length, new Set(anchors).size, 'Trùng liên kết trong đặc tả');
for (const [, id] of spec.matchAll(/\]\(#([^)]+)\)/g)) assert.ok(anchors.includes(id), id);
const totals = { P0: 45, P1: 84, P2: 35 };
assert.equal(requirements.length, Object.values(totals).reduce((sum, n) => sum + n));
assert.deepEqual(tasks.map(task => task.id), requirements.map(r => r.id), 'Thứ tự và mã trong BACKLOG');
assert.deepEqual(headings.sort(), requirements.map(r => r.id).sort(), 'Mã trong đặc tả');
const completed = new Set(tasks.filter(task => task.done).map(task => task.id));
const byId = new Map(requirements.map(item => [item.id, item]));
for (const [index, item] of requirements.entries()) {
  const { id, title, priority, milestone, depends_on: deps } = item;
  const anchor = id.toLowerCase();
  const link = '[' + id + '](./docs/Dac-ta-web-hoc-tieng-Nhat.md#' + anchor + ')';
  assert.equal(tasks[index].label, link + ' ' + title + (deps.length ? ' — Cần ' + deps.join(', ') : ''), id);
  const block = spec.split('<a id="' + anchor + '"></a>')[1]?.split('<a id=')[0].trim();
  const label = priority + (milestone ? ' / ' + milestone : '');
  const need = deps.map(d => '[' + d + '](#' + d.toLowerCase() + ')').join(', ');
  const expected = [
    '### ' + id + ' · ' + title + ' (' + label + ')',
    item.behavior,
    '**Nghiệm thu** — ' + item.acceptance,
    ...(need ? ['**Cần trước** — ' + need + '.'] : []),
  ].join('\n\n');
  assert.ok(block === expected || block?.startsWith(expected + '\n\n'), 'Sai đặc tả ' + id);
  assert.equal(deps.length, new Set(deps).size, id);
  assert.ok(!seen.has(item.id), item.id);
  assert.ok(item.title && item.behavior && item.acceptance, item.id);
  for (const dep of item.depends_on) {
    assert.ok(seen.has(dep), item.id + ' cần ' + dep);
    assert.ok(byId.get(dep).priority <= priority, id + ' phụ thuộc giai đoạn sau ' + dep);
    if (completed.has(id)) assert.ok(completed.has(dep), id + ' chưa đủ điều kiện ' + dep);
  }
  seen.add(item.id);
}
for (const [priority, total] of Object.entries(totals)) {
  assert.equal(requirements.filter(item => item.priority === priority).length, total);
}
assert.equal(tests.length, 40);
assert.equal([...spec.matchAll(/^\| T\d{2} +[A-Z]{3}-\d{2} \|/gm)].length, tests.length);
for (const [i, t] of tests.entries()) {
  assert.equal(t.id, 'T' + String(i + 1).padStart(2, '0'));
  assert.equal(t.phase, byId.get(t.requirement_id)?.priority, t.id);
  assert.ok(spec.includes('| ' + t.id + '   ' + t.requirement_id + ' | ' + t.action + ' | ' + t.expected + ' |'), t.id);
  assert.ok(seen.has(t.requirement_id) && t.action && t.expected, t.id);
}
assert.equal(lesson.id, fixture.lesson_id);
assert.equal(lesson.quiz.questions.length, 5);
assert.equal(new Set(lesson.quiz.questions.map(q => q.id)).size, 5);
for (const turn of lesson.dialogue) {
  for (const term of turn.terms) {
    assert.ok(turn.ja.includes(term.surface));
    assert.ok(lesson.vocabulary.some(v => v.sense_id === term.sense_id));
  }
}
function grade(choices, completed) {
  let correct = 0, wrong = 0, blank = 0;
  const mistake_item_ids = [];
  for (const q of lesson.quiz.questions) {
    assert.ok(q.choices[q.correct_option_id] && q.explanation_vi, q.id);
    const answer = choices[q.id];
    if (answer === q.correct_option_id) {
      correct++;
    } else {
      if (answer == null) blank++;
      else {
        assert.ok(Object.prototype.hasOwnProperty.call(q.choices, answer), q.id);
        wrong++;
      }
      mistake_item_ids.push(q.id);
    }
  }
  const total = correct + wrong + blank;
  const percent = total ? Math.round(1000 * correct / total) / 10 : null;
  const done = new Set(completed);
  if (correct >= lesson.quiz.pass_min_correct) done.add('pass_quiz');
  return {correct, wrong, blank, total, percent, mistake_item_ids,
    lesson_completed: lesson.required_steps.every(step => done.has(step))};
}
const actual = grade(fixture.choices, fixture.completed_steps_before_quiz);
assert.deepEqual(actual, fixture.expected);
assert.equal(grade(fixture.choices, ['read_dialogue']).lesson_completed, false);
assert.equal(grade({}, fixture.completed_steps_before_quiz).blank, 5);
assert.equal(grade({...fixture.choices, 'q-01':'B'}, fixture.completed_steps_before_quiz).lesson_completed, false);
console.log('Đã kiểm tra ' + seen.size + ' yêu cầu và liên kết của ' + tests.length + ' ca nghiệm thu.');
console.log('T07 đạt ' + actual.correct + '/' + actual.total + ', sai ' + actual.mistake_item_ids.join(', ') + '.');
