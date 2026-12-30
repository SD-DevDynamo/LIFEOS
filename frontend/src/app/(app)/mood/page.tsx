import type { Metadata } from "next";
import { Suspense } from "react";

import { ListSkeleton, PageHeader } from "@/components/common/states";
import { MoodTabs } from "@/components/mood/mood-tabs";

export const metadata: Metadata = { title: "Mood" };

export default function Page() {
  return (
    <>
      <PageHeader title="Mood" description="How you feel, how stressed you are, and what it's about." />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <MoodTabs />
      </Suspense>
    </>
  );
}
