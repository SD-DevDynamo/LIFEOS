"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckSquare, Droplet, Moon, Plus, Smile, Sparkles } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { useMe } from "@/components/app/me-context";
import { ErrorState } from "@/components/common/states";
import { HabitCheck } from "@/components/habits/habit-check";
import { MOOD_LABELS } from "@/components/mood/mood-form";
import { useQuickAdd } from "@/components/quick-add/quick-add";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { formatMinutes, formatTime } from "@/lib/dates";
import { useAddMood, useAddWater } from "@/lib/hooks/health";
import { useCompleteTask } from "@/lib/hooks/tasks";
import { qk } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

type Dashboard = Schemas["DashboardOut"];

function AreaCard({
  title,
  icon: Icon,
  colour,
  href,
  children,
}: {
  title: string;
  icon: typeof Droplet;
  colour: string;
  href: string;
  children: ReactNode;
}) {
  return (
    <Card className="gap-3">
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Icon className={cn("size-4", colour)} aria-hidden />
          {title}
        </CardTitle>
        <Link
          href={href}
          className="-mr-2 inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-xs text-muted-foreground hover:text-foreground sm:min-h-8"
        >
          Open <ArrowRight className="size-3" aria-hidden />
          <span className="sr-only">{title}</span>
        </Link>
      </CardHeader>
      <CardContent className="space-y-3">{children}</CardContent>
    </Card>
  );
}

function WaterCard({ d }: { d: Dashboard }) {
  const add = useAddWater();
  const { total_ml, target_ml } = d.water;
  return (
    <AreaCard title="Water" icon={Droplet} colour="text-health" href="/health">
      <p className="text-2xl font-semibold tabular-nums">
        {total_ml.toLocaleString()}
        <span className="text-sm font-normal text-muted-foreground"> / {target_ml.toLocaleString()} ml</span>
      </p>
      <Progress
        value={Math.min(100, (total_ml / target_ml) * 100)}
        aria-label={`Water: ${total_ml} of ${target_ml} ml`}
        className="[&>[data-slot=progress-indicator]]:bg-health"
      />
      <Button variant="outline" className="w-full" onClick={() => add.mutate(250)}>
        <Plus /> 250 ml
      </Button>
    </AreaCard>
  );
}

function SleepCard({ d }: { d: Dashboard }) {
  const me = useMe();
  const quickAdd = useQuickAdd();
  const s = d.sleep;
  return (
    <AreaCard title="Sleep" icon={Moon} colour="text-health" href="/health">
      {s ? (
        <>
          <p className="text-2xl font-semibold tabular-nums">
            {formatMinutes(s.duration_minutes)}
            <span className="text-sm font-normal text-muted-foreground"> / {formatMinutes(d.sleep_target_minutes)}</span>
          </p>
          <p className="text-sm text-muted-foreground">
            {formatTime(s.bed_at, me.profile.timezone)} – {formatTime(s.wake_at, me.profile.timezone)}
            {s.quality ? ` · quality ${s.quality}/5` : ""}
          </p>
        </>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">Last night isn&apos;t logged yet.</p>
          <Button variant="outline" className="w-full" onClick={() => quickAdd.open("sleep")}>
            <Plus /> Log last night
          </Button>
        </>
      )}
    </AreaCard>
  );
}

function MoodCard({ d }: { d: Dashboard }) {
  const add = useAddMood();
  return (
    <AreaCard title="Mood" icon={Smile} colour="text-mood" href="/mood">
      {d.mood ? (
        <p className="text-sm">
          <span className="text-2xl font-semibold tabular-nums">{d.mood.latest.mood}</span>
          <span className="text-muted-foreground">
            {" "}
            / 5 · {MOOD_LABELS[d.mood.latest.mood - 1]}
            {d.mood.count > 1 && ` · today's average ${d.mood.average.toFixed(1)}`}
          </span>
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">How are you feeling right now?</p>
      )}
      <div role="group" aria-label="Quick mood check-in" className="grid grid-cols-5 gap-1">
        {MOOD_LABELS.map((label, i) => (
          <Button
            key={label}
            variant="outline"
            className="h-12 flex-col gap-0 px-0 text-sm"
            aria-label={`${i + 1}: ${label}`}
            disabled={add.isPending}
            onClick={() => add.mutate({ mood: i + 1, tags: [] })}
          >
            <span className="font-semibold">{i + 1}</span>
            <span className="hidden text-[10px] text-muted-foreground sm:block">{label}</span>
          </Button>
        ))}
      </div>
    </AreaCard>
  );
}

function HabitsCard({ d }: { d: Dashboard }) {
  const due = d.habits.filter((h) => h.stats.due_today || h.stats.done_today);
  const done = due.filter((h) => h.stats.done_today).length;
  return (
    <AreaCard title="Habits" icon={Sparkles} colour="text-habits" href="/habits">
      {d.habits.length === 0 ? (
        <Button asChild variant="outline" className="w-full">
          <Link href="/habits">
            <Plus /> Add a habit
          </Link>
        </Button>
      ) : due.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nothing scheduled today. Enjoy the rest.</p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            {done} of {due.length} done today
          </p>
          <ul className="divide-y">
            {due.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 py-1.5">
                <span className={cn("text-sm", h.stats.done_today && "text-muted-foreground")}>{h.name}</span>
                <HabitCheck habit={h} />
              </li>
            ))}
          </ul>
        </>
      )}
    </AreaCard>
  );
}

function TasksCard({ d }: { d: Dashboard }) {
  const complete = useCompleteTask();
  const quickAdd = useQuickAdd();
  const open = d.tasks.due_today.filter((t) => !t.completed_at);
  return (
    <AreaCard title="Tasks" icon={CheckSquare} colour="text-tasks" href="/tasks">
      {d.tasks.overdue_count > 0 && (
        <Link href="/tasks" className="block text-sm font-medium text-destructive underline-offset-4 hover:underline">
          {d.tasks.overdue_count} overdue
        </Link>
      )}
      {open.length === 0 ? (
        <>
          <p className="text-sm text-muted-foreground">Nothing left for today.</p>
          <Button variant="outline" className="w-full" onClick={() => quickAdd.open("task")}>
            <Plus /> Add a task
          </Button>
        </>
      ) : (
        <ul className="divide-y">
          {open.slice(0, 6).map((t) => (
            <li key={t.id} className="flex items-center gap-2 py-1">
              <div className="grid size-11 place-items-center sm:size-8">
                <Checkbox aria-label={`Complete "${t.title}"`} onCheckedChange={() => complete.mutate(t)} />
              </div>
              <span className="flex-1 text-sm">{t.title}</span>
              {t.due_time && <span className="text-xs text-muted-foreground">{t.due_time.slice(0, 5)}</span>}
            </li>
          ))}
          {open.length > 6 && (
            <li className="pt-2 text-sm text-muted-foreground">
              <Link href="/tasks" className="underline-offset-4 hover:underline">
                {open.length - 6} more
              </Link>
            </li>
          )}
        </ul>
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
    d.tasks.overdue_count === 0
  );
}

function FirstSteps() {
  const quickAdd = useQuickAdd();
  const add = useAddWater();
  const me = useMe();
  const on = (m: string) => me.profile.enabled_modules.includes(m as never);
  return (
    <Card className="border-dashed bg-accent/30">
      <CardHeader>
        <CardTitle>Three easy first steps</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-2 sm:grid-cols-3">
        {on("health") && (
          <Button variant="outline" className="h-auto min-h-14 justify-start py-3" onClick={() => add.mutate(250)}>
            <Droplet className="text-health" /> Log a glass of water
          </Button>
        )}
        {on("mood") && (
          <Button variant="outline" className="h-auto min-h-14 justify-start py-3" onClick={() => quickAdd.open("mood")}>
            <Smile className="text-mood" /> Check in your mood
          </Button>
        )}
        {on("habits") && (
          <Button asChild variant="outline" className="h-auto min-h-14 justify-start py-3">
            <Link href="/habits">
              <Sparkles className="text-habits" /> Pick one habit
            </Link>
          </Button>
        )}
        {!on("habits") && on("tasks") && (
          <Button variant="outline" className="h-auto min-h-14 justify-start py-3" onClick={() => quickAdd.open("task")}>
            <CheckSquare className="text-tasks" /> Add a task for today
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

export function TodayCards() {
  const me = useMe();
  const on = (m: string) => me.profile.enabled_modules.includes(m as never);
  const q = useQuery({
    queryKey: qk.dashboard,
    queryFn: () => unwrap(api.GET("/api/dashboard")),
  });

  if (q.isPending) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading today">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-44 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data;

  return (
    <div className="space-y-4">
      {isBrandNew(d) && <FirstSteps />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {on("health") && <WaterCard d={d} />}
        {on("health") && <SleepCard d={d} />}
        {on("mood") && <MoodCard d={d} />}
        {on("habits") && <HabitsCard d={d} />}
        {on("tasks") && <TasksCard d={d} />}
      </div>
    </div>
  );
}
