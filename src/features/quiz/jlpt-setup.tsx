"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, Headphones, Languages, Layers, TextCursorInput } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { jlptGroup, jlptGroupLabels, jlptLevel, type JlptGroup, type PracticeOverview } from "./model";
import { options, total, type Inventory, type Selection } from "../jlpt/catalog";
import { formId, forms, type FormId } from "../jlpt/forms";
import { PracticeSlip } from "../jlpt/practice-slip";
import { Coverage } from "../jlpt/coverage";
import styles from "../jlpt/bank.module.css";

const groups: (JlptGroup | "")[] = ["", ...jlptGroup.options];
const icons = { vocab: Languages, grammar: TextCursorInput, reading: BookOpen, listening: Headphones };

export function JlptSetup({ bank, initial, open }: {
  bank: Inventory;
  initial: Selection;
  open: PracticeOverview["open_attempts"];
}) {
  const tr = useI18n();
  const [s, set] = useState(initial);
  const [busy, setBusy] = useState(false);
  const data = options(bank.facets, s);
  const kinds: (FormId | "")[] = ["", ...formId.options.filter((id) => data.skill.some((r) => r.form === id))];
  const changeLevel = (level: Selection["level"]) => set({ ...s, level, skill: "", form: "", topic: "" });
  const changeSkill = (skill: Selection["skill"]) => set({ ...s, skill, form: "", topic: "" });
  const fallback = bank.facets.find((r) => r.level !== s.level);

  return (
    <div className={styles.bank}>
      {open.length > 0 && <div className="mb-4 grid gap-2">
        {open.map((a) => (
          <Link className={styles.resume} key={a.id} href={"/luyen-tap/" + a.id}>
            <span>{tr("Làm tiếp {0}", String(a.config.level ?? "N5"))} · {a.answered}/{a.total}
              {formId.safeParse(a.config.form).success && " · " + tr(forms[a.config.form as FormId].vi)}
            </span>
            <ArrowRight size={18} />
          </Link>
        ))}
      </div>}
      <fieldset className={styles.levels} disabled={busy}>
        <legend className="sr-only">{tr("Cấp độ")}</legend>
        {jlptLevel.options.map((level) => {
          const amount = total(bank.facets.filter((r) => r.level === level));
          return (
            <button key={level} onClick={() => changeLevel(level)} aria-pressed={s.level === level}>
              <strong>{level}</strong>
              <span>{tr("{0} câu", amount)}</span>
            </button>
          );
        })}
      </fieldset>
      <div className={styles.layout}>
        <div className="min-w-0">
          <fieldset disabled={busy}>
            <legend className={styles.heading}>{tr("Kỹ năng")}</legend>
            <div className={styles.skills}>
              {groups.map((group) => {
                const Icon = group ? icons[group] : Layers;
                const n = total(data.level.filter((f) => !group || group === f.skill));
                return (
                  <button key={group} aria-pressed={group === s.skill} onClick={() => changeSkill(group)}>
                    <Icon size={19} aria-hidden />
                    <span>{group ? tr(jlptGroupLabels[group]) : tr("Tổng hợp")}</span>
                    <small>{n}</small>
                  </button>
                );
              })}
            </div>
          </fieldset>
          {data.skill.length > 0 ? (
            <fieldset disabled={busy} className="mt-6">
              <legend className={styles.heading}>{tr("Dạng câu")}</legend>
              <div className={styles.forms}>
                {kinds.map((id) => (
                  <button key={id} aria-pressed={s.form === id}
                    onClick={() => set({ ...s, skill: id ? forms[id].skill : s.skill, form: id, topic: "" })}>
                    <span className={styles.tick}>{s.form === id && <Check size={14} strokeWidth={3} />}</span>
                    <span className="min-w-0">
                      {id ? tr(forms[id].vi) : tr("Tất cả dạng câu")}
                      {tr.locale !== "ja" && <small lang="ja">{id ? forms[id].ja : "全形式"}</small>}
                    </span>
                    <span className={styles.quantity}>{total(data.skill.filter((r) => !id || r.form === id))}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          ) : (
            <div role="status" className="mt-6 rounded-xl border border-line bg-panel p-5">
              <h2>{tr("Chưa có câu đã duyệt cho lựa chọn này.")}</h2>
              <p className="my-2 text-muted">{tr("Các câu chưa phân dạng hoặc thiếu học liệu sẽ không được chọn.")}</p>
              {data.level.length ? (
                <button className="min-h-11 font-semibold text-accent" onClick={() => changeSkill("")}>
                  {tr("Xem tất cả kỹ năng")}
                </button>
              ) : fallback && (
                <button className="min-h-11 font-semibold text-accent" onClick={() => changeLevel(fallback.level)}>
                  {tr("Chuyển sang {0}", fallback.level)}
                </button>
              )}
            </div>
          )}
        </div>
        <PracticeSlip s={s} data={data} busy={busy} setBusy={setBusy} set={set} />
      </div>
      {bank.issues && <Coverage bank={bank} level={s.level} target={s.count} />}
    </div>
  );
}
