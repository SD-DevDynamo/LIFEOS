import type { Metadata } from "next";

import { PageHeader } from "@/components/common/states";
import { MoodPage } from "@/components/mood/mood-page";

export const metadata: Metadata = { title: "Mood" };

export default function Page() {
  return (
    <>
      <PageHeader title="Mood" description="How you feel, and what it's about." />
      <MoodPage />
    </>
  );
}
