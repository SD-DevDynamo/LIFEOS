import type { Metadata } from "next";

import { TodayCards } from "@/components/dashboard/today-cards";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return <TodayCards />;
}
