"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dumbbell, Plus, Trash2, Trophy, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useMe } from "@/components/app/me-context";
import { EmptyState, ErrorState, ListSkeleton, PageHeader } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { api, errorMessage, unwrap, type Schemas } from "@/lib/api/client";
import { addDays, isoWeekday, relativeDay, todayIn } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Workout = Schemas["WorkoutOut"];
type SetRow = { exercise: string; reps: string; weight: string };
const KEY = ["workouts"] as const;
const PRESETS = ["Push", "Pull", "Legs", "Upper body", "Full body", "Cardio", "Yoga"];

function emptyRow(exercise = ""): SetRow {
  return { exercise, reps: "", weight: "" };
}

function WorkoutForm({ exercises }: { exercises: string[] }) {
  const me = useMe();
  const qc = useQueryClient();
  const today = todayIn(me.profile.timezone);
  const [name, setName] = useState("");
  const [date, setDate] = useState(today);
  const [minutes, setMinutes] = useState("");
  const [rows, setRows] = useState<SetRow[]>([emptyRow()]);

  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/workouts", {
          body: {
            name: name.trim(),
            log_date: date,
            duration_minutes: minutes ? Number(minutes) : null,
            sets: rows
              .filter((r) => r.exercise.trim())
              .map((r) => ({
                exercise: r.exercise.trim(),
                reps: r.reps ? Number(r.reps) : null,
                weight_kg: r.weight ? Number(r.weight) : null,
              })),
          },
        }),
      ),
    onSuccess: (w) => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ["habits"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success(`"${w.name}" logged. Nice work!`);
      setName("");
      setMinutes("");
      setRows([emptyRow()]);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const update = (i: number, patch: Partial<SetRow>) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) save.mutate();
      }}
      className="space-y-4"
    >
      <Field>
        <FieldLabel htmlFor="workout-name">Workout</FieldLabel>
        <Input
          id="workout-name"
          value={name}
          maxLength={80}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Push day"
        />
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setName(p)}
              className={cn(
                "min-h-9 rounded-full border px-3 text-xs transition-colors",
                name === p ? "border-gym bg-gym/15 font-medium" : "hover:bg-muted",
              )}
            >
              {p}
            </button>
          ))}
        </div>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field>
          <FieldLabel htmlFor="workout-date">Date</FieldLabel>
          <Input id="workout-date" type="date" max={today} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </Field>
        <Field>
          <FieldLabel htmlFor="workout-min">Minutes</FieldLabel>
          <Input
            id="workout-min"
            type="number"
            inputMode="numeric"
            min={1}
            max={600}
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </Field>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Sets</legend>
        <datalist id="known-exercises">
          {exercises.map((x) => (
            <option key={x} value={x} />
          ))}
        </datalist>
        <div className="grid grid-cols-[1fr_4.5rem_5rem_2.75rem] gap-1.5 text-xs text-muted-foreground" aria-hidden>
          <span>Exercise</span>
          <span>Reps</span>
          <span>kg</span>
          <span />
        </div>
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[1fr_4.5rem_5rem_2.75rem] gap-1.5">
            <Input
              list="known-exercises"
              value={r.exercise}
              maxLength={80}
              aria-label={`Set ${i + 1} exercise`}
              placeholder="Bench press"
              onChange={(e) => update(i, { exercise: e.target.value })}
            />
            <Input
              type="number"
              inputMode="numeric"
              min={1}
              aria-label={`Set ${i + 1} reps`}
              value={r.reps}
              onChange={(e) => update(i, { reps: e.target.value })}
            />
            <Input
              type="number"
              inputMode="decimal"
              min={0}
              step={0.5}
              aria-label={`Set ${i + 1} weight in kg`}
              value={r.weight}
              onChange={(e) => update(i, { weight: e.target.value })}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove set ${i + 1}`}
              disabled={rows.length === 1}
              onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
            >
              <X />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="min-h-11 sm:min-h-0"
          onClick={() => setRows((rs) => [...rs, { ...emptyRow(rs.at(-1)?.exercise), weight: rs.at(-1)?.weight ?? "" }])}
        >
          <Plus /> Add set
        </Button>
      </fieldset>

      <Button type="submit" size="lg" className="w-full" disabled={!name.trim() || save.isPending}>
        {save.isPending ? "Saving…" : "Log workout"}
      </Button>
    </form>
  );
}

function WorkoutCard({ w, today }: { w: Workout; today: string }) {
  const qc = useQueryClient();
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE("/api/workouts/{workout_id}", { params: { path: { workout_id: w.id } } })),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      toast.success("Workout deleted");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const groups = new Map<string, Workout["sets"]>();
  for (const s of w.sets) groups.set(s.exercise, [...(groups.get(s.exercise) ?? []), s]);
  const volume = Number(w.volume_kg);

  return (
    <li className="rounded-2xl border bg-card p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{w.name}</p>
          <p className="text-xs text-muted-foreground">
            {relativeDay(w.log_date, today)}
            {w.duration_minutes ? ` · ${w.duration_minutes} min` : ""}
            {w.sets.length ? ` · ${w.sets.length} sets` : ""}
            {volume > 0 ? ` · ${volume.toLocaleString()} kg lifted` : ""}
          </p>
        </div>
        <Button variant="ghost" size="icon" aria-label={`Delete ${w.name}`} onClick={() => remove.mutate()}>
          <Trash2 />
        </Button>
      </div>
      {groups.size > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {[...groups.entries()].map(([ex, sets]) => (
            <li key={ex} className="flex flex-wrap gap-x-2">
              <span className="font-medium">{ex}</span>
              <span className="text-muted-foreground">
                {sets
                  .map((s) => [s.reps && `${s.reps}`, s.weight_kg && `${Number(s.weight_kg)} kg`].filter(Boolean).join(" × ") || "done")
                  .join(", ")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

export function GymPage() {
  const me = useMe();
  const today = todayIn(me.profile.timezone);
  const weekStart = addDays(today, 1 - isoWeekday(today));
  const workouts = useQuery({
    queryKey: [...KEY, "list"],
    queryFn: () => unwrap(api.GET("/api/workouts", { params: { query: { from: addDays(today, -89), limit: 200 } } })),
  });
  const stats = useQuery({
    queryKey: [...KEY, "exercises"],
    queryFn: () => unwrap(api.GET("/api/workouts/exercises")),
  });

  const thisWeek = workouts.data?.filter((w) => w.log_date >= weekStart) ?? [];
  const weekMinutes = thisWeek.reduce((s, w) => s + (w.duration_minutes ?? 0), 0);

  return (
    <>
      <PageHeader title="Gym" description="Log workouts, track sets, beat your bests." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Card className="relative overflow-hidden">
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-br from-gym/12 to-transparent to-50%" />
            <CardHeader className="relative">
              <CardTitle className="flex items-center gap-2">
                <Dumbbell className="size-5 text-gym" aria-hidden /> Log a workout
              </CardTitle>
              <CardDescription>This also ticks your &ldquo;Gym&rdquo; habit for that day.</CardDescription>
            </CardHeader>
            <CardContent className="relative">
              <WorkoutForm exercises={stats.data?.map((s) => s.exercise) ?? []} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Trophy className="size-5 text-gym" aria-hidden /> Personal bests
              </CardTitle>
            </CardHeader>
            <CardContent>
              {stats.isPending ? (
                <ListSkeleton rows={2} />
              ) : stats.isError ? (
                <ErrorState error={stats.error} onRetry={() => stats.refetch()} />
              ) : stats.data.length === 0 ? (
                <p className="text-sm text-muted-foreground">Your heaviest lifts will show here.</p>
              ) : (
                <ul className="divide-y text-sm">
                  {stats.data.map((s) => (
                    <li key={s.exercise} className="flex items-center justify-between gap-3 py-2">
                      <span className="font-medium">{s.exercise}</span>
                      <span className="text-muted-foreground tabular-nums">
                        {s.best_weight_kg ? `${Number(s.best_weight_kg)} kg` : s.best_reps ? `${s.best_reps} reps` : "—"} ·{" "}
                        {s.times}×
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <section aria-label="Recent workouts" className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">This week</p>
              <p className="text-2xl font-semibold tabular-nums">{thisWeek.length}</p>
              <p className="text-xs text-muted-foreground">workouts</p>
            </div>
            <div className="rounded-2xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">This week</p>
              <p className="text-2xl font-semibold tabular-nums">{weekMinutes}</p>
              <p className="text-xs text-muted-foreground">minutes</p>
            </div>
          </div>
          {workouts.isPending ? (
            <ListSkeleton rows={3} />
          ) : workouts.isError ? (
            <ErrorState error={workouts.error} onRetry={() => workouts.refetch()} />
          ) : workouts.data.length === 0 ? (
            <EmptyState icon={Dumbbell} title="No workouts yet" text="Log your first one. Even 15 minutes counts." />
          ) : (
            <ul className="space-y-2">
              {workouts.data.map((w) => (
                <WorkoutCard key={w.id} w={w} today={today} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
