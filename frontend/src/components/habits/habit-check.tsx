"use client";

import { Check, Minus, Plus } from "lucide-react";

import { useMe } from "@/components/app/me-context";
import { Button } from "@/components/ui/button";
import { todayIn } from "@/lib/dates";
import { useSetHabitCount, type Habit } from "@/lib/hooks/habits";
import { cn } from "@/lib/utils";

/** One-tap check-in for today: a tick for yes/no habits, −/+ for counted ones. */
export function HabitCheck({ habit }: { habit: Habit }) {
  const me = useMe();
  const today = todayIn(me.profile.timezone);
  const set = useSetHabitCount();
  const count = habit.today_count;
  const done = count >= habit.target_count;
  const change = (next: number) =>
    set.mutate({ habit, date: today, count: Math.max(0, next), previous: count });

  if (habit.target_count === 1) {
    return (
      <Button
        variant={done ? "default" : "outline"}
        size="icon"
        className={cn("rounded-full", done && "bg-habits text-white hover:bg-habits/90")}
        aria-pressed={done}
        aria-label={done ? `Untick ${habit.name}` : `Tick ${habit.name} for today`}
        onClick={() => change(done ? 0 : 1)}
      >
        <Check />
      </Button>
    );
  }

  const step = habit.target_count >= 20 ? 5 : 1;
  return (
    <div className="flex items-center gap-1" role="group" aria-label={`${habit.name} count for today`}>
      <Button
        variant="outline"
        size="icon"
        aria-label={`Remove ${step} ${habit.unit ?? ""}`.trim()}
        disabled={count === 0}
        onClick={() => change(count - step)}
      >
        <Minus />
      </Button>
      <span
        className={cn("min-w-16 text-center text-sm tabular-nums", done && "font-semibold text-habits")}
        aria-live="polite"
      >
        {count}/{habit.target_count}
        {done && <span className="sr-only"> done</span>}
      </span>
      <Button variant="outline" size="icon" aria-label={`Add ${step} ${habit.unit ?? ""}`.trim()} onClick={() => change(count + step)}>
        <Plus />
      </Button>
    </div>
  );
}
