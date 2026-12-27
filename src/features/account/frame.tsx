import { cookies } from "next/headers";
import type { TodayDashboard } from "@/features/dashboard/today-model";
import { AccountChrome } from "./account-chrome";
import type { Role } from "./model";
import { session } from "./session";

export async function Frame({ children, role, today }: {
  children: React.ReactNode;
  role?: Role;
  today?: TodayDashboard;
}) {
  const compact = (await cookies()).get("hanami-compact")?.value === "1";
  const user = role ? await session() : null;
  return (
    <AccountChrome role={role} initialCompact={compact} initial={user?.email.slice(0, 1).toUpperCase()}
      summary={today && {
        days: today.study.week_days,
        streak: today.study.streak_days,
        due: today.cards.due_review,
        errors: today.mistakes.needs_review,
      }}>
      {children}
    </AccountChrome>
  );
}
