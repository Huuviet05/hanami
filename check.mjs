// Kiểm tra dữ liệu khởi đầu bằng thư viện chuẩn của Node.js.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const read = file => JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8'));
const requirements = read('./docs/requirements.json');
const tests = read('./tests/acceptance.json');
const lesson = read('./seed/LES-N5-001.json');
const fixture = read('./tests/T07.json');
const seen = new Set();
assert.equal(requirements.length, 144);
for (const item of requirements) {
  assert.ok(!seen.has(item.id), item.id);
  assert.ok(item.title && item.behavior && item.acceptance, item.id);
  for (const dep of item.depends_on) {
    assert.ok(seen.has(dep), item.id + ' cần ' + dep);
  }
  seen.add(item.id);
}
for (const [priority, total] of Object.entries({P0:45, P1:68, P2:31})) {
  assert.equal(requirements.filter(item => item.priority === priority).length, total);
}
assert.equal(tests.length, 20);
assert.equal(new Set(tests.map(t => t.id)).size, 20);
for (const t of tests) {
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
