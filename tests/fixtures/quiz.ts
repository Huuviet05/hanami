import { randomUUID, createHash } from "node:crypto";
import classification from "../../src/features/jlpt/classification-v1.json" with { type: "json" };
import lesson from "../../seed/LES-N5-001.json" with { type: "json" };
import { advanceMistakeState, computeScore, localDayInTimezone, selectDistinctQuestions, shuffleOptionOrder } from "../../src/features/quiz/engine";

export interface FixtureQuestion {
  id: string;
  question_id: string;
  lesson_id: string | null;
  lesson_title: string;
  level: "N5" | "N4" | "N3" | "N2" | "N1";
  topic: string;
  skill: string;
  jlpt_group: "vocab" | "grammar" | "reading" | "listening";
  prompt: string;
  prompt_ja: string | null;
  image_asset_id: string | null;
  audio_asset_id: string | null;
  choices: Record<string, string>;
  correct_option_id: string;
  explanation_vi: string;
  particle: {
    sentence_ja: string;
    sentence_vi: string;
    role_vi: string;
    distractor_notes_vi: Record<string, string>;
  } | null;
  sense_snapshot: {
    sense_id: string;
    surface: string;
    reading: string;
    gloss_vi: string;
    part_of_speech: string;
    example_ja: string;
    example_vi: string;
    lesson_id: string | null;
    line_id: string | null;
  } | null;
}

const waterSnap = {
  sense_id: "mizu-01",
  surface: "水",
  reading: "みず",
  gloss_vi: "nước",
  part_of_speech: "noun",
  example_ja: "すみません。水をください。",
  example_vi: "Xin lỗi, cho tôi nước với ạ.",
  lesson_id: "LES-N5-001",
  line_id: "s-01",
};

export const fixtureBank: FixtureQuestion[] = [
  ...lesson.quiz.questions.map((q) => ({
    id: randomUUID(),
    question_id: q.id,
    lesson_id: lesson.id,
    lesson_title: lesson.title_vi,
    level: q.level as "N5",
    topic: "Ăn uống",
    skill: q.skill,
    jlpt_group: (q.skill === "grammar" || q.skill === "application"
      ? "grammar"
      : q.skill === "comprehension"
        ? "reading"
        : "vocab") as "vocab" | "grammar" | "reading",
    prompt: q.prompt,
    prompt_ja: q.id === "q-02" ? "水＿ください。" : null,
    image_asset_id: q.id === "q-03" ? "fixture-water.png" : null,
    audio_asset_id: q.id === "q-04" ? "test.wav" : null,
    choices: q.choices,
    correct_option_id: q.correct_option_id,
    explanation_vi: q.explanation_vi,
    particle:
      q.id === "q-02"
        ? {
            sentence_ja: "水をください。",
            sentence_vi: "Cho tôi nước với ạ.",
            role_vi: "を đánh dấu vật được yêu cầu trong mẫu N + をください.",
            distractor_notes_vi: {
              A: "に chỉ hướng hoặc thời điểm, không đánh dấu tân ngữ trực tiếp.",
              B: "で chỉ nơi diễn ra hành động hoặc phương tiện.",
            },
          }
        : null,
    sense_snapshot: q.id === "q-01" || q.id === "q-02" ? waterSnap : null,
  })),
  {
    id: randomUUID(),
    question_id: "pt-01",
    lesson_id: "EXTRA-01",
    lesson_title: "Ăn uống mở rộng",
    level: "N5",
    topic: "Ăn uống",
    skill: "particle",
    jlpt_group: "grammar",
    prompt: "Chọn trợ từ thích hợp để hoàn thành câu sau:",
    prompt_ja: "水＿飲みます。",
    image_asset_id: null,
    audio_asset_id: null,
    choices: { A: "に", B: "で", C: "を" },
    correct_option_id: "C",
    explanation_vi: "を đánh dấu tân ngữ trực tiếp (nước) của động từ 飲みます (uống).",
    particle: {
      sentence_ja: "水を飲みます。",
      sentence_vi: "Tôi uống nước.",
      role_vi: "を đánh dấu tân ngữ trực tiếp của hành động uống (飲みます).",
      distractor_notes_vi: {
        A: "に dùng để chỉ hướng đi tới, thời điểm hoặc nơi tồn tại; không dùng cho tân ngữ bị uống.",
        B: "で dùng để chỉ địa điểm diễn ra hành động hoặc phương tiện, không đánh dấu đồ vật được uống.",
      },
    },
    sense_snapshot: waterSnap,
  },
  {
    id: randomUUID(),
    question_id: "vocab-07",
    lesson_id: "EXTRA-01",
    lesson_title: "Ăn uống mở rộng",
    level: "N5",
    topic: "Ăn uống",
    skill: "vocab",
    jlpt_group: "vocab",
    prompt: "Từ nào nghĩa là “nước”?",
    prompt_ja: null,
    image_asset_id: null,
    audio_asset_id: null,
    choices: { A: "みず", B: "おちゃ", C: "しお" },
    correct_option_id: "A",
    explanation_vi: "みず (水) nghĩa là nước.",
    particle: null,
    sense_snapshot: waterSnap,
  },
];

interface StoredItem {
  item_id: string;
  position: number;
  question: FixtureQuestion;
  option_order: string[];
  selected_option_id: string | null;
  answer_sequence: number;
  outcome: "correct" | "wrong" | "blank" | null;
  is_correct: boolean | null;
}

interface StoredAttempt {
  id: string;
  owner_id: string;
  mode: "lesson" | "quick" | "kana" | "particle" | "jlpt" | "mistake";
  config: Record<string, unknown>;
  lesson_id: string | null;
  revision: number;
  pass_min: number | null;
  started_at: string;
  submitted_at: string | null;
  submit_request_id: string | null;
  submit_payload_hash: string | null;
  result: Record<string, unknown> | null;
  completed: boolean;
  items: StoredItem[];
}

interface StoredMistake {
  id: string;
  owner_id: string;
  question: FixtureQuestion;
  wrong_count: number;
  status: "needs_review" | "consolidating" | "resolved";
  correct_day_streak: number;
  last_correct_local_day: string | null;
  last_wrong_at: string;
  last_wrong_local_day: string;
  last_outcome: "wrong" | "blank";
  last_selected_option_id: string | null;
  last_attempt_id: string;
  source_mode: StoredAttempt["mode"];
  source_label: string;
  source_lesson_id: string | null;
}

const modeLabels: Record<StoredAttempt["mode"], string> = {
  lesson: "Gọi món",
  quick: "Luyện nhanh",
  kana: "Luyện Hiragana",
  particle: "Bài tập trợ từ",
  jlpt: "JLPT N5 rút gọn",
  mistake: "Luyện lại câu sai",
};

const forms: Record<string, Record<string, string>> = classification;
const formOf = (q: FixtureQuestion) => forms[q.lesson_id ?? ""]?.[q.question_id] ??
  ({ vocab: "meaning", grammar: "particle", reading: "short", listening: "detail" }[q.jlpt_group]);

export function quizFixture(source = fixtureBank) {
  const attempts = new Map<string, StoredAttempt>();
  const focus=new Map<string,number>();
  const mistakes = new Map<string, StoredMistake>();
  const createRequests = new Map<string, string>();
  const kanaQuestions = new Map<string, FixtureQuestion>();
  let nowIso = "2026-12-26T08:00:00.000Z";
  let lessonPassMode = false;

  const setNow = (iso: string) => {
    nowIso = iso;
  };
  const setLessonPassMode = (enabled: boolean) => {
    lessonPassMode = enabled;
  };

  function filterBank(p: Record<string, unknown>) {
    const mode = String(p.mode ?? "quick");
    const level = p.level ? String(p.level) : null;
    const topic = p.topic ? String(p.topic) : null;
    const group = p.jlpt_group ? String(p.jlpt_group) : null;
    return source.filter((q) => {
      if (level && q.level !== level) return false;
      if (topic && q.topic !== topic) return false;
      if (group && q.jlpt_group !== group) return false;
      if (p.form && p.form !== formOf(q)) return false;
      if (mode === "particle" && !q.particle) return false;
      if (mode === "jlpt" && q.level !== (level ?? "N5")) return false;
      return true;
    });
  }

  function createLessonAttempt(ownerId: string, lessonId: string, id?: string) {
    const attemptId = id ?? randomUUID();
    const qs = source.slice(0, 5);
    const items: StoredItem[] = qs.map((q, idx) => ({
      item_id: randomUUID(),
      position: idx,
      question: q,
      option_order: lessonPassMode ? Object.keys(q.choices) : shuffleOptionOrder(Object.keys(q.choices)),
      selected_option_id: null,
      answer_sequence: 0,
      outcome: null,
      is_correct: null,
    }));
    const rec: StoredAttempt = {
      id: attemptId,
      owner_id: ownerId,
      mode: "lesson",
      config: {},
      lesson_id: lessonId,
      revision: 1,
      pass_min: 4,
      started_at: nowIso,
      submitted_at: null,
      submit_request_id: null,
      submit_payload_hash: null,
      result: null,
      completed: false,
      items,
    };
    attempts.set(attemptId, rec);
    return rec;
  }

  function formatAttempt(a: StoredAttempt, timezone: string) {
    const open = a.submitted_at === null;
    return {
      id: a.id,
      mode: a.mode,
      config: a.config,
      lesson_id: a.lesson_id,
      finished: !open,
      started_at: a.started_at,
      submitted_at: a.submitted_at,
      timezone,
      result: a.result,
      items: a.items.map((it) => ({
        item_id: it.item_id,
        position: it.position,
        question_code: it.question.question_id,
        level: it.question.level,
        topic: it.question.topic,
        skill: it.question.skill,
        jlpt_group: it.question.jlpt_group,
        source_label: a.mode === "lesson" ? it.question.lesson_title : modeLabels[a.mode],
        lesson_id: it.question.lesson_id,
        prompt: it.question.prompt,
        prompt_ja: it.question.prompt_ja,
        image_asset_id: it.question.image_asset_id,
        audio_asset_id: it.question.audio_asset_id,
        choices: it.question.choices,
        option_order: it.option_order,
        selected_option_id: it.selected_option_id,
        answer_sequence: it.answer_sequence,
        has_linked_vocab: Boolean(it.question.sense_snapshot),
        ...(open
          ? {}
          : {
              correct_option_id: it.question.correct_option_id,
              explanation_vi: it.question.explanation_vi,
              outcome: it.outcome,
              is_correct: it.is_correct,
              particle: it.question.particle,
              sense_snapshot: it.question.sense_snapshot,
            }),
      })),
    };
  }

  function finalize(a: StoredAttempt, reqId: string, answers: Record<string, string | null> | undefined, timezone: string) {
    const hash = createHash("sha256")
      .update(reqId + ":" + JSON.stringify(answers ?? null))
      .digest("hex");
    if (a.submitted_at !== null) {
      if (a.submit_request_id === reqId && a.submit_payload_hash === hash) {
        return { status: 200, body: { replayed: true, result: a.result } };
      }
      return {
        status: 200,
        body: {
          conflict: a.submit_request_id === reqId ? "payload_mismatch" : "already_submitted",
          result: a.result,
        },
      };
    }
    if (answers) {
      for (const [key, val] of Object.entries(answers)) {
        const it = a.items.find((x) => x.question.question_id === key || x.item_id === key);
        if (!it) throw new Error("INVALID_ANSWERS");
        it.selected_option_id = val;
        it.answer_sequence += 1;
      }
    }
    const summary = computeScore(
      a.items.map((it) => ({
        question_code: it.question.question_id,
        choices: it.question.choices,
        correct_option_id: it.question.correct_option_id,
        selected_option_id: it.selected_option_id,
      })),
    );
    const localDay = localDayInTimezone(nowIso, timezone);
    const updates: { question_code: string; status: string; streak: number; wrong_count: number }[] = [];
    for (const it of a.items) {
      const outcome = summary.outcomes[it.question.question_id]!;
      it.outcome = outcome;
      it.is_correct = outcome === "correct";
      const key = `${a.owner_id}:${it.question.id}`;
      const existing = mistakes.get(key) ?? null;
      if (outcome === "wrong" || outcome === "blank") {
        const nextState = advanceMistakeState(
          existing
            ? {
                status: existing.status,
                correct_day_streak: existing.correct_day_streak,
                last_correct_local_day: existing.last_correct_local_day,
                wrong_count: existing.wrong_count,
              }
            : null,
          { outcome, used_hint: false, local_day: localDay },
        );
        const rec: StoredMistake = {
          id: existing?.id ?? randomUUID(),
          owner_id: a.owner_id,
          question: it.question,
          wrong_count: nextState.wrong_count,
          status: nextState.status,
          correct_day_streak: nextState.correct_day_streak,
          last_correct_local_day: nextState.last_correct_local_day,
          last_wrong_at: nowIso,
          last_wrong_local_day: localDay,
          last_outcome: outcome,
          last_selected_option_id: it.selected_option_id,
          last_attempt_id: a.id,
          source_mode: a.mode,
          source_label: a.mode === "lesson" ? it.question.lesson_title : modeLabels[a.mode],
          source_lesson_id: it.question.lesson_id,
        };
        mistakes.set(key, rec);
        updates.push({
          question_code: it.question.question_id,
          status: rec.status,
          streak: rec.correct_day_streak,
          wrong_count: rec.wrong_count,
        });
      } else if (existing) {
        const nextState = advanceMistakeState(
          {
            status: existing.status,
            correct_day_streak: existing.correct_day_streak,
            last_correct_local_day: existing.last_correct_local_day,
            wrong_count: existing.wrong_count,
          },
          { outcome: "correct", used_hint: false, local_day: localDay },
        );
        existing.status = nextState.status;
        existing.correct_day_streak = nextState.correct_day_streak;
        existing.last_correct_local_day = nextState.last_correct_local_day;
        updates.push({
          question_code: it.question.question_id,
          status: existing.status,
          streak: existing.correct_day_streak,
          wrong_count: existing.wrong_count,
        });
      }
    }
    const completed = a.mode === "lesson" ? summary.correct >= (a.pass_min ?? 0) : true;
    a.completed = completed;
    a.submitted_at = nowIso;
    a.submit_request_id = reqId;
    a.submit_payload_hash = hash;
    a.result = {
      attempt_id: a.id,
      status: "submitted",
      mode: a.mode,
      correct: summary.correct,
      wrong: summary.wrong,
      blank: summary.blank,
      total: summary.total,
      percent: summary.percent,
      pass_min: a.pass_min,
      lesson_completed: a.mode === "lesson" ? completed : null,
      mistake_item_ids: summary.mistake_item_ids,
      mistake_updates: updates,
      submitted_at: nowIso,
      submitted_local_day: localDay,
    };
    return { status: 200, body: { replayed: false, result: a.result } };
  }

  function listMistakes(ownerId: string, p: Record<string, unknown>, timezone: string, savedSenseIds: Set<string>) {
    const all = [...mistakes.values()].filter((m) => m.owner_id === ownerId);
    const counts = {
      needs_review: all.filter((m) => m.status === "needs_review").length,
      consolidating: all.filter((m) => m.status === "consolidating").length,
      resolved: all.filter((m) => m.status === "resolved").length,
    };
    const status = p.status ? String(p.status) : null;
    const skill = p.skill ? String(p.skill) : null;
    const filtered = all
      .filter((m) => (!status || m.status === status) && (!skill || m.question.skill === skill))
      .sort((a, b) => b.last_wrong_at.localeCompare(a.last_wrong_at));
    return {
      timezone,
      total: filtered.length,
      counts,
      skills: [...new Set(all.map((m) => m.question.skill))].sort(),
      items: filtered.map((m) => ({
        id: m.id,
        question_code: m.question.question_id,
        level: m.question.level,
        topic: m.question.topic,
        skill: m.question.skill,
        jlpt_group: m.question.jlpt_group,
        prompt: m.question.prompt,
        prompt_ja: m.question.prompt_ja,
        image_asset_id: m.question.image_asset_id,
        audio_asset_id: m.question.audio_asset_id,
        choices: m.question.choices,
        correct_option_id: m.question.correct_option_id,
        explanation_vi: m.question.explanation_vi,
        particle: m.question.particle,
        sense_snapshot: m.question.sense_snapshot,
        saved_note_id:
          m.question.sense_snapshot && savedSenseIds.has(m.question.sense_snapshot.sense_id)
            ? "00000000-0000-4000-8000-000000000099"
            : null,
        wrong_count: m.wrong_count,
        status: m.status,
        correct_day_streak: m.correct_day_streak,
        last_correct_local_day: m.last_correct_local_day,
        last_wrong_at: m.last_wrong_at,
        last_wrong_local_day: m.last_wrong_local_day,
        last_outcome: m.last_outcome,
        last_selected_option_id: m.last_selected_option_id,
        last_attempt_id: m.last_attempt_id,
        source_mode: m.source_mode,
        source_label: m.source_label,
        source_lesson_id: m.source_lesson_id,
      })),
    };
  }

  function rpc(
    path: string,
    ownerId: string,
    input: Record<string, unknown>,
    opts: { published: boolean; timezone: string; savedSenseIds: Set<string> },
  ): { status: number; body: unknown } | undefined {
    const payload = (input.payload ?? {}) as Record<string, unknown>;
    const bank = opts.published ? source : [];

    if (path === "/rest/v1/rpc/practice_overview") {
      const n5 = bank.filter((q) => q.level === "N5");
      const allMis = [...mistakes.values()].filter((m) => m.owner_id === ownerId);
      const userAttempts = [...attempts.values()].filter((a) => a.owner_id === ownerId && a.mode !== "lesson");
      return {
        status: 200,
        body: {
          total_questions: bank.length,
          particle_count: bank.filter((q) => q.particle).length,
          levels: [...new Set(bank.map(q => q.level))].map(level => ({ level, count: bank.filter(q => q.level === level).length })),
          topics: [...new Set(bank.map(q => q.level))].flatMap(level => {
            const entries = bank.filter(q => q.level === level);
            return [...new Set(entries.map(q => q.topic))].map(topic => ({
              topic, level, count: entries.filter(q => q.topic === topic).length,
            }));
          }),
          jlpt_n5: {
            total: n5.length,
            vocab: n5.filter((q) => q.jlpt_group === "vocab").length,
            grammar: n5.filter((q) => q.jlpt_group === "grammar").length,
            reading: n5.filter((q) => q.jlpt_group === "reading").length,
            listening: n5.filter((q) => q.jlpt_group === "listening").length,
          },
          mistakes: {
            needs_review: allMis.filter((m) => m.status === "needs_review").length,
            consolidating: allMis.filter((m) => m.status === "consolidating").length,
            resolved: allMis.filter((m) => m.status === "resolved").length,
          },
          open_attempts: userAttempts
            .filter((a) => !a.submitted_at)
            .map((a) => ({
              id: a.id,
              mode: a.mode,
              config: a.config,
              started_at: a.started_at,
              total: a.items.length,
              answered: a.items.filter((i) => i.selected_option_id !== null).length,
            })),
          recent_attempts: userAttempts
            .filter((a) => a.submitted_at)
            .map((a) => ({
              id: a.id,
              mode: a.mode,
              config: a.config,
              submitted_at: a.submitted_at!,
              correct: (a.result?.correct as number) ?? 0,
              total: (a.result?.total as number) ?? 0,
              percent: (a.result?.percent as number | null) ?? null,
            })),
        },
      };
    }

    if (path === "/rest/v1/rpc/question_bank_count") {
      const list = opts.published ? filterBank(payload) : [];
      return {
        status: 200,
        body: {
          available: list.length,
          ...(payload.bank_version === 1 ? {
            bank_version: 1,
            facets: bank.map((q) => ({
              level: q.level, skill: q.jlpt_group, form: formOf(q), topic: q.topic, size: 1, units: 1,
            })),
          } : {}),
          mode: String(payload.mode ?? "quick"),
          level: payload.level ?? null,
          topic: payload.topic ?? null,
          jlpt_group: payload.jlpt_group ?? null,
        },
      };
    }

    if (path === "/rest/v1/rpc/create_quiz_attempt") {
      const reqId = payload.request_id ? String(payload.request_id) : null;
      if (reqId && createRequests.has(`${ownerId}:${reqId}`)) {
        return { status: 200, body: { attempt_id: createRequests.get(`${ownerId}:${reqId}`), replayed: true } };
      }
      const mode = String(payload.mode) as StoredAttempt["mode"];
      const attemptId = randomUUID();
      if (mode === "kana") {
        const itemsIn = (payload.items as {
          question_id: string;
          prompt: string;
          prompt_ja: string | null;
          choices: Record<string, string>;
          option_order: string[];
          correct_option_id: string;
          explanation_vi: string;
        }[]) ?? [];
        const storedItems: StoredItem[] = itemsIn.map((it, idx) => {
          let q = kanaQuestions.get(it.question_id);
          if (!q) {
            q = {
              id: randomUUID(),
              question_id: it.question_id,
              lesson_id: null,
              lesson_title: "Bảng chữ",
              level: "N5",
              topic: "Bảng chữ",
              skill: "kana",
              jlpt_group: "vocab",
              prompt: it.prompt,
              prompt_ja: it.prompt_ja,
              image_asset_id: null,
              audio_asset_id: null,
              choices: it.choices,
              correct_option_id: it.correct_option_id,
              explanation_vi: it.explanation_vi,
              particle: null,
              sense_snapshot: null,
            };
            kanaQuestions.set(it.question_id, q);
          } else {
            q.choices = it.choices;
            q.correct_option_id = it.correct_option_id;
            q.explanation_vi = it.explanation_vi;
          }
          return {
            item_id: randomUUID(),
            position: idx,
            question: q,
            option_order: it.option_order,
            selected_option_id: null,
            answer_sequence: 0,
            outcome: null,
            is_correct: null,
          };
        });
        attempts.set(attemptId, {
          id: attemptId,
          owner_id: ownerId,
          mode: "kana",
          config: { script: payload.script, direction: payload.direction, rows: payload.rows },
          lesson_id: null,
          revision: 1,
          pass_min: null,
          started_at: nowIso,
          submitted_at: null,
          submit_request_id: null,
          submit_payload_hash: null,
          result: null,
          completed: false,
          items: storedItems,
        });
        if (reqId) createRequests.set(`${ownerId}:${reqId}`, attemptId);
        return { status: 200, body: { attempt_id: attemptId, replayed: false, total: storedItems.length } };
      }

      if (mode === "mistake") {
        const ids = new Set((payload.mistake_ids as string[]) ?? []);
        const picked = [...mistakes.values()].filter((m) => m.owner_id === ownerId && ids.has(m.id));
        if (picked.length === 0) {
          return { status: 200, body: { error: "NO_QUESTIONS", available: 0, requested: ids.size } };
        }
        const storedItems: StoredItem[] = picked.map((m, idx) => ({
          item_id: randomUUID(),
          position: idx,
          question: m.question,
          option_order: shuffleOptionOrder(Object.keys(m.question.choices)),
          selected_option_id: null,
          answer_sequence: 0,
          outcome: null,
          is_correct: null,
        }));
        attempts.set(attemptId, {
          id: attemptId,
          owner_id: ownerId,
          mode: "mistake",
          config: { mistake_ids: [...ids] },
          lesson_id: null,
          revision: 1,
          pass_min: null,
          started_at: nowIso,
          submitted_at: null,
          submit_request_id: null,
          submit_payload_hash: null,
          result: null,
          completed: false,
          items: storedItems,
        });
        if (reqId) createRequests.set(`${ownerId}:${reqId}`, attemptId);
        return { status: 200, body: { attempt_id: attemptId, replayed: false, total: storedItems.length } };
      }

      const pool = opts.published ? filterBank(payload) : [];
      const count = Number(payload.count ?? 5);
      const allowFewer = Boolean(payload.allow_fewer);
      const picked = selectDistinctQuestions(pool, count, allowFewer);
      if (!picked.ok) {
        return {
          status: 200,
          body: { error: picked.reason, available: picked.available, requested: picked.requested },
        };
      }
      const storedItems: StoredItem[] = picked.items.map((q, idx) => ({
        item_id: randomUUID(),
        position: idx,
        question: q,
        option_order: shuffleOptionOrder(Object.keys(q.choices)),
        selected_option_id: null,
        answer_sequence: 0,
        outcome: null,
        is_correct: null,
      }));
      attempts.set(attemptId, {
        id: attemptId,
        owner_id: ownerId,
        mode,
        config: { level: payload.level, topic: payload.topic, jlpt_group: payload.jlpt_group, form: payload.form, actual: storedItems.length, requested: count },
        lesson_id: null,
        revision: 1,
        pass_min: null,
        started_at: nowIso,
        submitted_at: null,
        submit_request_id: null,
        submit_payload_hash: null,
        result: null,
        completed: false,
        items: storedItems,
      });
      if (reqId) createRequests.set(`${ownerId}:${reqId}`, attemptId);
      return { status: 200, body: { attempt_id: attemptId, replayed: false, total: storedItems.length } };
    }

    if(path==="/rest/v1/rpc/quiz_journal"){
      const a=attempts.get(String(payload.id));
      if(!a||a.owner_id!==ownerId)return {status:200,body:{error:"missing"}};
      if(payload.op==="focus"&&!a.submitted_at){
        const key=String(payload.itemId);
        const ms=(payload.spans as number[][]).reduce((n,[from,to])=>n+to-from,0);
        focus.set(key,(focus.get(key)??0)+ms);
        return {status:200,body:{ok:true}};
      }
      if(payload.op==="classic"&&a.submitted_at)return {status:200,body:{items:Object.fromEntries(a.items.map(q=>
        [q.item_id,{ms:focus.get(q.item_id)??null,mistake:mistakes.get(ownerId+":"+q.question.id)?.id??null}]))}};
      return {status:200,body:{error:"denied"}};
    }
    if (path === "/rest/v1/rpc/read_quiz_attempt") {
      const a = attempts.get(String(input.attempt_id));
      if (!a || a.owner_id !== ownerId) return { status: 200, body: null };
      return { status: 200, body: formatAttempt(a, opts.timezone) };
    }

    if (path === "/rest/v1/rpc/save_attempt_answer") {
      const a = attempts.get(String(payload.attempt_id));
      if (!a || a.owner_id !== ownerId) return { status: 404, body: { code: "P0002" } };
      if (a.submitted_at !== null) return { status: 200, body: { conflict: "locked" } };
      const it = a.items.find((x) => x.item_id === payload.item_id);
      if (!it) return { status: 404, body: { code: "P0002" } };
      const seq = Number(payload.sequence);
      if (seq <= it.answer_sequence) {
        return {
          status: 200,
          body: {
            conflict: "stale_sequence",
            current_sequence: it.answer_sequence,
            selected_option_id: it.selected_option_id,
          },
        };
      }
      it.selected_option_id = (payload.option_id as string | null) ?? null;
      it.answer_sequence = seq;
      return {
        status: 200,
        body: { saved: true, item_id: it.item_id, option_id: it.selected_option_id, sequence: seq },
      };
    }

    if (path === "/rest/v1/rpc/grade_attempt") {
      const a = attempts.get(String(payload.attempt_id));
      if (!a || a.owner_id !== ownerId) return { status: 404, body: { code: "P0002" } };
      return finalize(
        a,
        String(payload.request_id),
        payload.answers as Record<string, string | null> | undefined,
        opts.timezone,
      );
    }

    if (path === "/rest/v1/rpc/list_mistakes") {
      return { status: 200, body: listMistakes(ownerId, payload, opts.timezone, opts.savedSenseIds) };
    }

    if (path === "/rest/v1/rpc/retry_lesson") {
      const code = String(input.code);
      const existingOpen = [...attempts.values()].find(
        (a) => a.owner_id === ownerId && a.mode === "lesson" && a.lesson_id === code && !a.submitted_at,
      );
      if (existingOpen) return { status: 200, body: existingOpen.id };
      const next = createLessonAttempt(ownerId, code);
      return { status: 200, body: next.id };
    }

    return undefined;
  }

  return {
    attempts,
    mistakes,
    createLessonAttempt,
    formatAttempt,
    setNow,
    setLessonPassMode,
    rpc,
  };
}
