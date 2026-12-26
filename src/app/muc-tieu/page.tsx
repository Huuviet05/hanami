import { Frame } from "@/features/account/frame";
import { requireAccount, profile } from "@/features/account/session";
import { timezones, defaultGoal, levels, label } from "@/features/account/model";
import { saveGoal } from "@/features/account/actions";
import { ActionForm, Submit } from "@/components/ui/action-form";
import { GuestCourseImport } from "@/features/word-sets/guest-course-import";

export const metadata = { title: "Mục tiêu của bạn" };
export default async function Goals() {
  const user = await requireAccount();
  const current = await profile(user);
  const goal = current ?? defaultGoal;
  return (
    <Frame role={user.role}>
      <section className="mx-auto max-w-2xl">
        {!current && <GuestCourseImport key={user.id} owner={user.id} />}
        <p className="kicker">Kế hoạch học tập</p>
        <h1>Mục tiêu của bạn</h1>
        <p className="mt-2 mb-7 text-sm text-muted">Bạn có thể thay đổi mục tiêu bất cứ lúc nào.</p>
        <ActionForm className="surface grid gap-7 p-5 sm:p-8" action={saveGoal}>
          <fieldset>
            <legend className="mb-3 font-semibold">Bạn muốn học đến cấp nào?</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {levels.map((level) => (
                <label className="goal-choice" key={level}>
                  <input
                    className="sr-only"
                    required
                    type="radio"
                    name="target_level"
                    value={level}
                    defaultChecked={level === goal.target_level}
                  />
                  {label(level)}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-5 sm:grid-cols-[1fr_1.5fr]">
            <label>
              Phút học mỗi ngày
              <input
                type="number"
                min={1}
                max={240}
                name="daily_minutes"
                inputMode="numeric"
                required
                defaultValue={goal.daily_minutes}
              />
            </label>
            <label>
              Múi giờ
              <select name="timezone" defaultValue={goal.timezone}>
                {timezones.map((tz) => (
                  <option value={tz} key={tz}>
                    {tz.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Submit>Lưu mục tiêu</Submit>
            {!current && <Submit skip>Bỏ qua · N5, 15 phút</Submit>}
          </div>
        </ActionForm>
      </section>
    </Frame>
  );
}
