import { LayoutDashboard, Settings, type LucideIcon } from "lucide-react";

import type { ModuleKey } from "@/lib/constants";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Hidden when the user turns this module off. */
  module?: ModuleKey;
  /** Area colour token, e.g. "text-health". */
  colour?: string;
};

// Only pages that exist are listed. Each phase adds its pages here.
export const PRIMARY_NAV: NavItem[] = [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }];

export const SECONDARY_NAV: NavItem[] = [{ href: "/settings", label: "Settings", icon: Settings }];

export function visibleNav(items: NavItem[], enabled: readonly string[]): NavItem[] {
  return items.filter((i) => !i.module || enabled.includes(i.module));
}
