import type { Metadata } from "next";

import { Greeting } from "@/components/dashboard/greeting";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return <Greeting />;
}
