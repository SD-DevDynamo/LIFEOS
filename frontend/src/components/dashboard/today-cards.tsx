"use client";

import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowUpRight,
  CheckSquare,
  Droplet,
  Dumbbell,
  Flower2,
  Moon,
  Plus,
  Smile,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { useMe } from "@/components/app/me-context";
import { ErrorState } from "@/components/common/states";
import { DashboardHero } from "@/components/dashboard/hero";
import { WaterGlass } from "@/components/dashboard/water-glass";
import { HabitCheck } from "@/components/habits/habit-check";
import { LevelMeter } from "@/components/stress/stress-panel";
import { MOOD_LABELS } from "@/components/mood/mood-form";
import { useQuickAdd } from "@/components/quick-add/quick-add";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import {
  addDays,
  formatDay,
  formatMinutes,
  formatTime,
  isoWeekday,
  relativeDay,
  todayIn,
} from "@/lib/dates";
import { useAddMood, useAddWater } from "@/lib/hooks/health";
import { useCompleteTask } from "@/lib/hooks/tasks";
import { qk } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

type Dashboard = Schemas["DashboardOut"];

// Literal class names per area so Tailwind can see them.
const TONES = {
  health: {
    badge: "bg-health/15 text-health",
    wash: "from-health/10",
    line: "from-health/70",
  },
  mood: {
    badge: "bg-mood/15 text-mood",
    wash: "from-mood/10",
    line: "from-mood/70",
  },
  habits: {
    badge: "bg-habits/15 text-habits",
    wash: "from-habits/10",
    line: "from-habits/70",
  },
  tasks: {
    badge: "bg-tasks/15 text-tasks",
    wash: "from-tasks/10",
    line: "from-tasks/70",
  },
  cycle: {
    badge: "bg-cycle/15 text-cycle",
    wash: "from-cycle/10",
    line: "from-cycle/70",
  },
  gym: {
    badge: "bg-gym/15 text-gym",
    wash: "from-gym/10",
    line: "from-gym/70",
  },
} as const;
type Tone = keyof typeof TONES;

function AreaCard({
  title,
  icon: Icon,
  tone,
  href,
  index,
  className,
  children,
}: {
  title: string;
  icon: LucideIcon;
  tone: Tone;
  href: string;
  index: number;
  className?: string;
  children: ReactNode;
}) {
  const t = TONES[tone];
  return (
    <section
      aria-label={title}
      style={{ animationDelay: `${80 + index * 60}ms` } as CSSProperties}
      className={cn(
        "animate-rise group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md motion-reduce:transition-none motion-reduce:hover:translate-y-0 p-4",
        className,
      )}
    >
      <div
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br to-transparent to-60%",
          t.wash,
        )}
      />
      <div
        aria-hidden
        className={cn(
          "absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r to-transparent",
          t.line,
        )}
      />
      <header className="relative mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2.5 font-medium">
          <span
            className={cn("grid size-8 place-items-center rounded-lg", t.badge)}
          >
            <Icon className="size-[18px]" aria-hidden />
          </span>
          {title}
        </h2>
        <Link
          href={href}
          className="-mr-2 grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:size-9"
          aria-label={`Open ${title}`}
        >
          <ArrowUpRight className="size-4" />
        </Link>
      </header>
      <div className="relative flex flex-1 flex-col gap-2.5">{children}</div>
    </section>
  );
}

function BigNumber({ value, unit }: { value: string; unit?: string }) {
  return (
    <p className="text-2xl font-semibold tracking-tight tabular-nums">
      {value}
      {unit && (
        <span className="ml-1 text-sm font-normal text-muted-foreground">
          {unit}
        </span>
      )}
    </p>
  );
}

function WaterCard({ d, index }: { d: Dashboard; index: number }) {
  const me = useMe();
  const add = useAddWater();
  const { total_ml, target_ml } = d.water;
  const left = Math.max(0, target_ml - total_ml);
  return (
    <AreaCard
      title="Water"
      icon={Droplet}
      tone="health"
      href="/health"
      index={index}
    >
      <div className="flex items-center gap-4">
        <WaterGlass fraction={total_ml / target_ml} />
        <div>
          <BigNumber
            value={total_ml.toLocaleString()}
            unit={`/ ${target_ml.toLocaleString()} ml`}
          />
          <p className="text-sm text-muted-foreground">
            {left === 0
              ? "Target reached"
              : `${left.toLocaleString()} ml to go`}
          </p>
          <p className="text-xs text-muted-foreground">
            {Math.round((total_ml / target_ml) * 100)}% of target
            {d.water.last_entry &&
              ` · last at ${formatTime(d.water.last_entry.logged_at, me.profile.timezone)}`}
          </p>
        </div>
      </div>
      <div className="mt-auto grid grid-cols-2 gap-2">
        <Button
          variant="outline"
          className="rounded-full bg-background/60"
          onClick={() => add.mutate(250)}
        >
          <Plus /> 250 ml
        </Button>
        <Button
          variant="outline"
          className="rounded-full bg-background/60"
          onClick={() => add.mutate(500)}
        >
          <Plus /> 500 ml
        </Button>
      </div>
    </AreaCard>
  );
}

function SleepCard({ d, index }: { d: Dashboard; index: number }) {
  const me = useMe();
  const quickAdd = useQuickAdd();
  const s = d.sleep;
  return (
    <AreaCard
      title="Sleep"
      icon={Moon}
      tone="health"
      href="/health"
      index={index}
    >
      {s ? (
        <>
          <BigNumber
            value={formatMinutes(s.duration_minutes)}
            unit={`/ ${formatMinutes(d.sleep_target_minutes)}`}
          />
          <p className="text-sm text-muted-foreground">
            {formatTime(s.bed_at, me.profile.timezone)} →{" "}
            {formatTime(s.wake_at, me.profile.timezone)}
          </p>
          {s.quality && (
            <div
              className="mt-auto flex items-center gap-1"
              aria-label={`Quality ${s.quality} of 5`}
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  aria-hidden
                  className={cn(
                    "h-1.5 flex-1 rounded-full",
                    n <= s.quality! ? "bg-health" : "bg-muted",
                  )}
                />
              ))}
              <span className="ml-2 text-xs text-muted-foreground">
                quality {s.quality}/5
              </span>
            </div>
          )}
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            How did you sleep last night?
          </p>
          <Button
            variant="outline"
            className="mt-auto rounded-full bg-background/60"
            onClick={() => quickAdd.open("sleep")}
          >
            <Plus /> Log last night
          </Button>
        </>
      )}
    </AreaCard>
  );
}

// Deeper mood colour for higher moods; each button also shows its number and word.
const MOOD_STYLES = [
  "hover:bg-mood/5 data-[on=true]:bg-mood/5 data-[on=true]:border-mood",
  "hover:bg-mood/10 data-[on=true]:bg-mood/10 data-[on=true]:border-mood",
  "hover:bg-mood/15 data-[on=true]:bg-mood/15 data-[on=true]:border-mood",
  "hover:bg-mood/20 data-[on=true]:bg-mood/20 data-[on=true]:border-mood",
  "hover:bg-mood/25 data-[on=true]:bg-mood/25 data-[on=true]:border-mood",
];

function MoodCard({ d, index }: { d: Dashboard; index: number }) {
  const add = useAddMood();
  const latest = d.mood?.latest.mood ?? null;
  return (
    <AreaCard title="Mood" icon={Smile} tone="mood" href="/mood" index={index}>
      {d.mood ? (
        <div>
          <BigNumber value={MOOD_LABELS[d.mood.latest.mood - 1]} />
          <p className="text-sm text-muted-foreground">
            {d.mood.latest.mood}/5
            {d.mood.count > 1 &&
              ` · average ${d.mood.average.toFixed(1)} from ${d.mood.count} check-ins`}
          </p>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          How are you feeling right now?
        </p>
      )}
      <div
        role="group"
        aria-label="Quick mood check-in"
        className="mt-auto grid grid-cols-5 gap-1.5"
      >
        {MOOD_LABELS.map((label, i) => (
          <button
            key={label}
            type="button"
            data-on={latest === i + 1}
            aria-label={`${i + 1}: ${label}`}
            disabled={add.isPending}
            onClick={() => add.mutate({ mood: i + 1, tags: [] })}
            className={cn(
              "flex h-12 flex-col items-center justify-center rounded-xl border bg-background/60 transition-colors disabled:opacity-60",
              MOOD_STYLES[i],
            )}
          >
            <span className="text-base font-semibold">{i + 1}</span>
            <span className="text-[10px] leading-tight text-muted-foreground">
              {label}
            </span>
          </button>
        ))}
      </div>
    </AreaCard>
  );
}

function StressCard({ d, index }: { d: Dashboard; index: number }) {
  return (
    <AreaCard
      title="How was your day?"
      icon={Activity}
      tone="mood"
      href="/mood?tab=stress"
      index={index}
    >
      {d.stress ? (
        <>
          <LevelMeter result={d.stress} />
          {d.stress.tip && (
            <p className="text-sm text-muted-foreground">{d.stress.tip}</p>
          )}
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Six quick questions to see how stressed you are today.
          </p>
          <Button
            asChild
            variant="outline"
            className="mt-auto rounded-full bg-background/60"
          >
            <Link href="/mood?tab=stress">
              <Activity /> Check in
            </Link>
          </Button>
        </>
      )}
    </AreaCard>
  );
}

function HabitsCard({ d, index }: { d: Dashboard; index: number }) {
  const due = d.habits.filter((h) => h.stats.due_today || h.stats.done_today);
  const done = due.filter((h) => h.stats.done_today).length;
  return (
    <AreaCard
      title="Habits"
      icon={Sparkles}
      tone="habits"
      href="/habits"
      index={index}
    >
      {d.habits.length === 0 ? (
        <>
          <p className="text-sm text-muted-foreground">
            Pick one small thing to do most days.
          </p>
          <Button
            asChild
            variant="outline"
            className="mt-auto rounded-full bg-background/60"
          >
            <Link href="/habits">
              <Plus /> Add a habit
            </Link>
          </Button>
        </>
      ) : due.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing scheduled today. Enjoy the rest.
        </p>
      ) : (
        <>
          <BigNumber value={`${done}/${due.length}`} unit="done today" />
          <ul className="space-y-1">
            {due.slice(0, 4).map((h) => (
              <li
                key={h.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-background/60 py-1 pr-1 pl-3"
              >
                <span className="min-w-0">
                  <span
                    className={cn(
                      "block truncate text-sm",
                      h.stats.done_today &&
                        "text-muted-foreground line-through",
                    )}
                  >
                    {h.name}
                  </span>
                  {h.stats.current_streak > 1 && (
                    <span className="text-xs text-muted-foreground">
                      {h.stats.current_streak} {h.stats.streak_unit}s in a row
                    </span>
                  )}
                </span>
                <HabitCheck habit={h} />
              </li>
            ))}
            {due.length > 4 && (
              <li className="text-xs">
                <Link
                  href="/habits"
                  className="text-muted-foreground underline-offset-4 hover:underline"
                >
                  {due.length - 4} more
                </Link>
              </li>
            )}
          </ul>
        </>
      )}
    </AreaCard>
  );
}

function TasksCard({ d, index }: { d: Dashboard; index: number }) {
  const complete = useCompleteTask();
  const quickAdd = useQuickAdd();
  const open = d.tasks.due_today.filter((t) => !t.completed_at);
  return (
    <AreaCard
      title="Tasks"
      icon={CheckSquare}
      tone="tasks"
      href="/tasks"
      index={index}
    >
      <div className="flex items-baseline justify-between gap-2">
        <BigNumber value={String(open.length)} unit="left today" />
        {d.tasks.overdue_count > 0 && (
          <Link
            href="/tasks"
            className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive hover:bg-destructive/15"
          >
            {d.tasks.overdue_count} overdue
          </Link>
        )}
      </div>
      {open.length === 0 ? (
        <Button
          variant="outline"
          className="mt-auto rounded-full bg-background/60"
          onClick={() => quickAdd.open("task")}
        >
          <Plus /> Add a task
        </Button>
      ) : (
        <ul className="space-y-1">
          {open.slice(0, 4).map((t) => (
            <li
              key={t.id}
              className="flex items-center gap-1 rounded-xl bg-background/60 pr-3"
            >
              <div className="grid size-11 shrink-0 place-items-center sm:size-9">
                <Checkbox
                  aria-label={`Complete "${t.title}"`}
                  onCheckedChange={() => complete.mutate(t)}
                />
              </div>
              <span className="min-w-0 flex-1 truncate text-sm">{t.title}</span>
              {t.priority === "high" && (
                <span className="rounded-full bg-tasks/15 px-2 py-0.5 text-[10px] font-medium text-tasks">
                  High
                </span>
              )}
              {t.due_time && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  {t.due_time.slice(0, 5)}
                </span>
              )}
            </li>
          ))}
          {open.length > 4 && (
            <li className="pt-1 text-sm">
              <Link
                href="/tasks"
                className="text-muted-foreground underline-offset-4 hover:underline"
              >
                {open.length - 4} more
              </Link>
            </li>
          )}
        </ul>
      )}
    </AreaCard>
  );
}

function CycleCard({ index }: { index: number }) {
  const me = useMe();
  const q = useQuery({
    queryKey: ["cycle"],
    queryFn: () => unwrap(api.GET("/api/cycle")),
  });
  const p = q.data?.find((x) => x.is_self) ?? q.data?.[0];
  const pr = p?.prediction;
  const who = p ? (p.is_self ? "Your" : `${p.name}'s`) : "";
  return (
    <AreaCard
      title={me.profile.gender === "female" ? "My cycle" : "Cycle care"}
      icon={Flower2}
      tone="cycle"
      href="/cycle"
      index={index}
    >
      {q.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : !p || !pr ? (
        <>
          <p className="text-sm text-muted-foreground">
            Track your cycle or a loved one&apos;s, with gentle heads-ups.
          </p>
          <Button
            asChild
            variant="outline"
            className="mt-auto rounded-full bg-background/60"
          >
            <Link href="/cycle">
              <Plus /> Start tracking
            </Link>
          </Button>
        </>
      ) : !pr.last_start ? (
        <p className="text-sm text-muted-foreground">
          Log {p.is_self ? "your" : `${p.name}'s`} last period to see estimates.
        </p>
      ) : (
        <>
          <BigNumber
            value={
              pr.on_period
                ? `Day ${pr.cycle_day}`
                : pr.late_by_days > 0
                  ? `${pr.late_by_days}d late`
                  : `${pr.days_until_next} days`
            }
            unit={
              pr.on_period
                ? "of period"
                : pr.late_by_days > 0
                  ? ""
                  : "to next period"
            }
          />
          <p className="text-sm text-muted-foreground">
            {who} next period{" "}
            {pr.next_start ? `around ${formatDay(pr.next_start)}` : ""}
          </p>
          <p className="text-xs text-muted-foreground">
            Cycle day {pr.cycle_day} of {pr.cycle_days}
            {pr.regularity ? ` · ${pr.regularity.toLowerCase()}` : ""}
            {q.data && q.data.length > 1
              ? ` · ${q.data.length} people tracked`
              : ""}
          </p>
        </>
      )}
      {p && p.prediction.last_start === null && (
        <Button
          asChild
          variant="outline"
          className="mt-auto rounded-full bg-background/60"
        >
          <Link href="/cycle">
            <Plus /> Log a period
          </Link>
        </Button>
      )}
    </AreaCard>
  );
}

function GymCard({ index }: { index: number }) {
  const me = useMe();
  const today = todayIn(me.profile.timezone);
  const weekStart = addDays(today, 1 - isoWeekday(today));
  const q = useQuery({
    queryKey: ["workouts", "week", weekStart],
    queryFn: () =>
      unwrap(
        api.GET("/api/workouts", {
          params: { query: { from: addDays(today, -30), limit: 100 } },
        }),
      ),
  });
  const week = q.data?.filter((w) => w.log_date >= weekStart) ?? [];
  const minutes = week.reduce((s, w) => s + (w.duration_minutes ?? 0), 0);
  const last = q.data?.[0];
  return (
    <AreaCard title="Gym" icon={Dumbbell} tone="gym" href="/gym" index={index}>
      {q.isPending ? (
        <Skeleton className="h-16 w-full" />
      ) : (
        <>
          <BigNumber
            value={String(week.length)}
            unit={`workout${week.length === 1 ? "" : "s"} this week`}
          />
          <p className="text-sm text-muted-foreground">
            {minutes > 0
              ? `${minutes} minutes so far`
              : "Nothing logged this week yet"}
          </p>
          {last && (
            <p className="text-xs text-muted-foreground">
              Last: {last.name} · {relativeDay(last.log_date, today)}
              {last.sets.length ? ` · ${last.sets.length} sets` : ""}
            </p>
          )}
          <Button
            asChild
            variant="outline"
            className="mt-auto rounded-full bg-background/60"
          >
            <Link href="/gym">
              <Plus /> Log a workout
            </Link>
          </Button>
        </>
      )}
    </AreaCard>
  );
}

function isBrandNew(d: Dashboard) {
  return (
    d.water.total_ml === 0 &&
    !d.sleep &&
    !d.mood &&
    d.habits.length === 0 &&
    d.tasks.due_today.length === 0 &&
    d.tasks.overdue_count === 0 &&
    !d.stress
  );
}

function FirstSteps() {
  const quickAdd = useQuickAdd();
  const add = useAddWater();
  const me = useMe();
  const on = (m: string) => me.profile.enabled_modules.includes(m as never);
  const step =
    "h-auto min-h-14 justify-start rounded-2xl bg-background/70 py-3";
  return (
    <section
      aria-label="First steps"
      className="animate-rise rounded-3xl border border-dashed bg-accent/30 p-5"
      style={{ animationDelay: "60ms" }}
    >
      <h2 className="mb-3 font-medium">Three easy first steps</h2>
      <div className="grid gap-2 sm:grid-cols-3">
        {on("health") && (
          <Button
            variant="outline"
            className={step}
            onClick={() => add.mutate(250)}
          >
            <Droplet className="text-health" /> Log a glass of water
          </Button>
        )}
        {on("mood") && (
          <Button
            variant="outline"
            className={step}
            onClick={() => quickAdd.open("mood")}
          >
            <Smile className="text-mood" /> Check in your mood
          </Button>
        )}
        {on("habits") ? (
          <Button asChild variant="outline" className={step}>
            <Link href="/habits">
              <Sparkles className="text-habits" /> Pick one habit
            </Link>
          </Button>
        ) : (
          on("tasks") && (
            <Button
              variant="outline"
              className={step}
              onClick={() => quickAdd.open("task")}
            >
              <CheckSquare className="text-tasks" /> Add a task for today
            </Button>
          )
        )}
      </div>
    </section>
  );
}

export function TodayCards() {
  const me = useMe();
  const on = (m: string) => me.profile.enabled_modules.includes(m as never);
  const q = useQuery({
    queryKey: qk.dashboard,
    queryFn: () => unwrap(api.GET("/api/dashboard")),
  });

  let i = 0;
  const cards = q.data
    ? [
        on("health") && <WaterCard key="water" d={q.data} index={i++} />,
        on("health") && <SleepCard key="sleep" d={q.data} index={i++} />,
        on("mood") && <MoodCard key="mood" d={q.data} index={i++} />,
        on("mood") && <StressCard key="stress" d={q.data} index={i++} />,
        on("habits") && <HabitsCard key="habits" d={q.data} index={i++} />,
        on("tasks") && <TasksCard key="tasks" d={q.data} index={i++} />,
        on("cycle") && <CycleCard key="cycle" index={i++} />,
        on("gym") && <GymCard key="gym" index={i++} />,
      ].filter(Boolean)
    : [];

  return (
    <div className="space-y-4">
      <DashboardHero data={q.data} />
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.isPending ? (
        <div
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          aria-busy="true"
          aria-label="Loading today"
        >
          {Array.from({ length: 8 }, (_, n) => (
            <Skeleton key={n} className="h-48 w-full rounded-2xl" />
          ))}
        </div>
      ) : (
        <>
          {isBrandNew(q.data) && <FirstSteps />}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards}
          </div>
        </>
      )}
    </div>
  );
}
