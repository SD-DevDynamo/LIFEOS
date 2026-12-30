"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ApiError, type Schemas } from "@/lib/api/client";
import { WEEKDAYS } from "@/lib/dates";
import { useSaveHabit, type Habit } from "@/lib/hooks/habits";

type ScheduleType = "daily" | "weekdays" | "times_per_week";

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-9 md:text-sm dark:bg-input/30";

export function HabitForm({ habit, onDone }: { habit?: Habit; onDone?: () => void }) {
  const [name, setName] = useState(habit?.name ?? "");
  const [schedule, setSchedule] = useState<ScheduleType>(habit?.schedule_type ?? "daily");
  const [weekdays, setWeekdays] = useState<string[]>((habit?.weekdays ?? [1, 2, 3, 4, 5]).map(String));
  const [timesPerWeek, setTimesPerWeek] = useState(habit?.times_per_week ?? 3);
  const [kind, setKind] = useState<"yesno" | "count">(habit && habit.target_count > 1 ? "count" : "yesno");
  const [target, setTarget] = useState(habit && habit.target_count > 1 ? habit.target_count : 10);
  const [unit, setUnit] = useState(habit?.unit ?? "");
  const [error, setError] = useState<string | null>(null);
  const save = useSaveHabit();

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Give the habit a name.");
    if (schedule === "weekdays" && weekdays.length === 0) return setError("Pick at least one day.");
    const body: Schemas["HabitCreate"] = {
      name: name.trim(),
      colour: "habits",
      schedule_type: schedule,
      weekdays: schedule === "weekdays" ? weekdays.map(Number) : null,
      times_per_week: schedule === "times_per_week" ? timesPerWeek : null,
      target_count: kind === "count" ? Math.max(1, target) : 1,
      unit: kind === "count" ? unit.trim() || null : null,
    };
    try {
      await save.mutateAsync({ id: habit?.id, body });
      toast.success(habit ? "Habit updated" : `"${body.name}" added`);
      onDone?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <FieldGroup className="gap-5">
        {error && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Field>
          <FieldLabel htmlFor="habit-name">Habit</FieldLabel>
          <Input
            id="habit-name"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Read, Stretch, No sugar"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="habit-schedule">How often</FieldLabel>
          <select
            id="habit-schedule"
            className={selectClass}
            value={schedule}
            onChange={(e) => setSchedule(e.target.value as ScheduleType)}
          >
            <option value="daily">Every day</option>
            <option value="weekdays">On chosen days</option>
            <option value="times_per_week">A number of times per week</option>
          </select>
        </Field>
        {schedule === "weekdays" && (
          <Field>
            <FieldLabel>Days</FieldLabel>
            <ToggleGroup
              type="multiple"
              variant="outline"
              value={weekdays}
              onValueChange={setWeekdays}
              className="flex flex-wrap justify-start"
              spacing={1}
            >
              {WEEKDAYS.map((d) => (
                <ToggleGroupItem key={d.value} value={String(d.value)} className="data-[state=on]:bg-accent">
                  {d.short}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <FieldDescription>Other days never break your streak.</FieldDescription>
          </Field>
        )}
        {schedule === "times_per_week" && (
          <Field>
            <FieldLabel htmlFor="habit-tpw">Times per week</FieldLabel>
            <Input
              id="habit-tpw"
              type="number"
              min={1}
              max={7}
              value={timesPerWeek}
              onChange={(e) => setTimesPerWeek(Math.min(7, Math.max(1, Number(e.target.value) || 1)))}
              className="max-w-24"
            />
            <FieldDescription>Your streak counts in weeks, Monday to Sunday.</FieldDescription>
          </Field>
        )}
        <Field>
          <FieldLabel>Type</FieldLabel>
          <ToggleGroup
            type="single"
            variant="outline"
            value={kind}
            onValueChange={(v) => v && setKind(v as "yesno" | "count")}
            className="justify-start"
            spacing={1}
          >
            <ToggleGroupItem value="yesno" className="data-[state=on]:bg-accent">
              Yes / no
            </ToggleGroupItem>
            <ToggleGroupItem value="count" className="data-[state=on]:bg-accent">
              A number
            </ToggleGroupItem>
          </ToggleGroup>
        </Field>
        {kind === "count" && (
          <div className="grid grid-cols-2 gap-3">
            <Field>
              <FieldLabel htmlFor="habit-target">Daily target</FieldLabel>
              <Input
                id="habit-target"
                type="number"
                min={1}
                value={target}
                onChange={(e) => setTarget(Math.max(1, Number(e.target.value) || 1))}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="habit-unit">Unit</FieldLabel>
              <Input
                id="habit-unit"
                value={unit}
                maxLength={30}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="pages"
              />
            </Field>
          </div>
        )}
        <Button type="submit" size="lg" disabled={save.isPending}>
          {save.isPending ? "Saving…" : habit ? "Save changes" : "Add habit"}
        </Button>
      </FieldGroup>
    </form>
  );
}
