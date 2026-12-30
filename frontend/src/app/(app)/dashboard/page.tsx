import type { Metadata } from "next";

import { Greeting } from "@/components/dashboard/greeting";
import { TodayCards } from "@/components/dashboard/today-cards";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <Greeting />
      <TodayCards />
    </div>
  );
}
