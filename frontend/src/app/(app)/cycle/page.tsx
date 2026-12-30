import type { Metadata } from "next";

import { CyclePage } from "@/components/cycle/cycle-page";

export const metadata: Metadata = { title: "Cycle care" };

export default function Page() {
  return <CyclePage />;
}
