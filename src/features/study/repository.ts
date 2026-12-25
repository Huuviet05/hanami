import "server-only";
import { redirect } from "next/navigation";
import { requireAccount, profile } from "@/features/account/session";
import { library, preferences } from "./model";
export async function learner() {
  const user = await requireAccount();
  const goal = await profile(user);
  if (!goal) redirect("/muc-tieu");
  return {
    ...user,
    prefs: preferences.parse(goal),
    target: goal.target_level === "beginner" ? "N5" : goal.target_level,
  };
}
export async function resources() {
  const account = await learner();
  const { data, error } = await account.db.rpc("references_for_study");
  const parsed = library.safeParse(data);
  return { ...account, books: error || !parsed.success ? null : parsed.data };
}
