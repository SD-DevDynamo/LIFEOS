import {
  BookLock,
  BookOpen,
  CheckSquare,
  Dumbbell,
  Flower2,
  HeartPulse,
  LayoutDashboard,
  Settings,
  Smile,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

import type { ModuleKey } from "@/lib/constants";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Hidden when the user turns this module off. */
  module?: ModuleKey;
  /** Area colour class for the icon, e.g. "text-health". */
  colour?: string;
};

// Only pages that exist are listed. Each phase adds its pages here.
export const PRIMARY_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/health", label: "Health", icon: HeartPulse, module: "health", colour: "text-health" },
  { href: "/tasks", label: "Tasks", icon: CheckSquare, module: "tasks", colour: "text-tasks" },
  { href: "/habits", label: "Habits", icon: Sparkles, module: "habits", colour: "text-habits" },
  { href: "/mood", label: "Mood", icon: Smile, module: "mood", colour: "text-mood" },
  { href: "/gym", label: "Gym", icon: Dumbbell, module: "gym", colour: "text-gym" },
  { href: "/cycle", label: "Cycle care", icon: Flower2, module: "cycle", colour: "text-cycle" },
  { href: "/diary", label: "Diary", icon: BookLock, module: "diary", colour: "text-diary" },
  { href: "/library", label: "Library", icon: BookOpen, module: "library", colour: "text-library" },
];

export const SECONDARY_NAV: NavItem[] = [{ href: "/settings", label: "Settings", icon: Settings }];

/** Shown directly in the mobile bottom bar (the rest go under "More"). */
export const MOBILE_PINNED = ["/dashboard", "/tasks", "/habits"];

export function visibleNav(items: NavItem[], enabled: readonly string[]): NavItem[] {
  return items.filter((i) => !i.module || enabled.includes(i.module));
}
