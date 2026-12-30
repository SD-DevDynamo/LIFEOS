"use client";

import { Plus } from "lucide-react";

import { useMe } from "@/components/app/me-context";
import { partOfDay, useLocalClock } from "@/components/dashboard/greeting";
import { ConcentricRings, type Ring } from "@/components/dashboard/rings";
import { useQuickAdd } from "@/components/quick-add/quick-add";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Schemas } from "@/lib/api/client";
import { formatMinutes } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Dashboard = Schemas["DashboardOut"];

// A soft glow that follows the time of day: warm in the morning, teal in the
// afternoon, violet in the evening.
function glow(hour: number | null): string {
  if (hour === null || (hour >= 12 && hour < 17)) {
    return "radial-gradient(60% 90% at 0% 0%, color-mix(in oklch, var(--area-habits) 28%, transparent), transparent 70%), radial-gradient(50% 80% at 100% 100%, color-mix(in oklch, var(--area-health) 22%, transparent), transparent 70%)";
  }
  if (hour >= 5 && hour < 12) {
    return "radial-gradient(60% 90% at 0% 0%, color-mix(in oklch, var(--area-money) 30%, transparent), transparent 70%), radial-gradient(50% 80% at 100% 100%, color-mix(in oklch, var(--area-mood) 18%, transparent), transparent 70%)";
  }
  return "radial-gradient(60% 90% at 0% 0%, color-mix(in oklch, var(--area-study) 30%, transparent), transparent 70%), radial-gradient(50% 80% at 100% 100%, color-mix(in oklch, var(--area-tasks) 22%, transparent), transparent 70%)";
}

function rings(d: Dashboard, enabled: readonly string[]): Ring[] {
  const out: Ring[] = [];
  if (enabled.includes("health")) {
    out.push({
      label: "Water",
      value: d.water.total_ml / d.water.target_ml,
      stroke: "stroke-health",
      dot: "bg-health",
      detail: `${d.water.total_ml.toLocaleString()} / ${d.water.target_ml.toLocaleString()} ml`,
    });
    out.push({
      label: "Sleep",
      value: d.sleep ? d.sleep.duration_minutes / d.sleep_target_minutes : null,
      stroke: "stroke-health/55",
      dot: "bg-health/55",
      detail: d.sleep
        ? `${formatMinutes(d.sleep.duration_minutes)} / ${formatMinutes(d.sleep_target_minutes)}`
        : "not logged yet",
    });
  }
  if (enabled.includes("habits")) {
    const due = d.habits.filter((h) => h.stats.due_today || h.stats.done_today);
    const done = due.filter((h) => h.stats.done_today).length;
    out.push({
      label: "Habits",
      value: due.length ? done / due.length : null,
      stroke: "stroke-habits",
      dot: "bg-habits",
      detail: due.length ? `${done} of ${due.length} done` : "none due today",
    });
  }
  return out;
}

export function DashboardHero({ data }: { data: Dashboard | undefined }) {
  const me = useMe();
  const quickAdd = useQuickAdd();
  const { hour, dateLabel } = useLocalClock(me.profile.timezone);
  const r = data ? rings(data, me.profile.enabled_modules) : [];

  return (
    <section
      aria-label="Today"
      className="animate-rise relative overflow-hidden rounded-3xl border bg-card px-5 py-4 shadow-sm sm:px-7"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: glow(hour) }}
      />
      <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-md">
          <p className="text-sm font-medium text-muted-foreground">
            {dateLabel}
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
            {hour === null ? "Hello" : partOfDay(hour)}, {me.profile.name}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data && r.some((x) => x.value !== null && x.value >= 1)
              ? "Nice work so far. Keep it gentle."
              : "One small log at a time. It all adds up."}
          </p>
          <Button
            size="sm"
            className="mt-3 min-h-11 rounded-full sm:min-h-0"
            onClick={() => quickAdd.open()}
          >
            <Plus /> Log something
          </Button>
        </div>
        {data ? (
          r.length > 0 && <ConcentricRings rings={r} size={116} />
        ) : (
          <div
            className="flex items-center gap-6"
            aria-busy="true"
            aria-label="Loading today's progress"
          >
            <Skeleton className={cn("size-[116px] rounded-full")} />
            <div className="space-y-3">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
