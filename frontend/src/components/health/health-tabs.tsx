"use client";

import { Droplet, Moon } from "lucide-react";

import { SleepPanel } from "@/components/health/sleep-panel";
import { WaterPanel } from "@/components/health/water-panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function HealthTabs() {
  return (
    <Tabs defaultValue="water">
      <TabsList className="mb-4 h-11 w-full sm:w-auto">
        <TabsTrigger value="water" className="px-4">
          <Droplet className="text-health" aria-hidden /> Water
        </TabsTrigger>
        <TabsTrigger value="sleep" className="px-4">
          <Moon className="text-health" aria-hidden /> Sleep
        </TabsTrigger>
      </TabsList>
      <TabsContent value="water">
        <WaterPanel />
      </TabsContent>
      <TabsContent value="sleep">
        <SleepPanel />
      </TabsContent>
    </Tabs>
  );
}
