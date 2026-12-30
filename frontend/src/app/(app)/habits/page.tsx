import type { Metadata } from "next";

import { HabitsPage } from "@/components/habits/habits-page";

export const metadata: Metadata = { title: "Habits" };

export default function Page() {
  return <HabitsPage />;
}
