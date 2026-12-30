"use client";

import { Droplet, Moon, Scale } from "lucide-react";

import { BodyPanel } from "@/components/health/body-panel";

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
        <TabsTrigger value="body" className="px-4">
          <Scale className="text-health" aria-hidden /> Body &amp; BMI
        </TabsTrigger>
      </TabsList>
      <TabsContent value="water">
        <WaterPanel />
      </TabsContent>
      <TabsContent value="sleep">
        <SleepPanel />
      </TabsContent>
      <TabsContent value="body">
        <BodyPanel />
      </TabsContent>
    </Tabs>
  );
}
