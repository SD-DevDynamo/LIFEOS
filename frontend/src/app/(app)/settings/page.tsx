import type { Metadata } from "next";

import { AboutSettings } from "@/components/settings/about-settings";
import { ProfileSettings, ThemeSettings } from "@/components/settings/profile-settings";
import { ChangePassword, Devices } from "@/components/settings/security-settings";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Settings</h1>
        <p className="mt-1 text-muted-foreground">Make LifeOS fit the way you live.</p>
      </header>
      <ProfileSettings />
      <AboutSettings />
      <ThemeSettings />
      <ChangePassword />
      <Devices />
    </div>
  );
}
