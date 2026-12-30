import type { Metadata } from "next";

import { HealthTabs } from "@/components/health/health-tabs";
import { PageHeader } from "@/components/common/states";

export const metadata: Metadata = { title: "Health" };

export default function HealthPage() {
  return (
    <>
      <PageHeader title="Health" description="Sleep and water, one day at a time." />
      <HealthTabs />
    </>
  );
}
