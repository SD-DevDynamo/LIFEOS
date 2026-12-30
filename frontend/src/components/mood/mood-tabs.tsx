"use client";

import { Activity, Smile } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { MoodPage } from "@/components/mood/mood-page";
import { StressPanel } from "@/components/stress/stress-panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function MoodTabs() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const tab = params.get("tab") === "stress" ? "stress" : "mood";

  return (
    <Tabs
      value={tab}
      onValueChange={(v) => router.replace(v === "stress" ? `${pathname}?tab=stress` : pathname, { scroll: false })}
    >
      <TabsList className="mb-4 h-11 w-full sm:w-auto">
        <TabsTrigger value="mood" className="px-4">
          <Smile className="text-mood" aria-hidden /> Mood
        </TabsTrigger>
        <TabsTrigger value="stress" className="px-4">
          <Activity className="text-mood" aria-hidden /> Stress check
        </TabsTrigger>
      </TabsList>
      <TabsContent value="mood">
        <MoodPage />
      </TabsContent>
      <TabsContent value="stress">
        <StressPanel />
      </TabsContent>
    </Tabs>
  );
}
