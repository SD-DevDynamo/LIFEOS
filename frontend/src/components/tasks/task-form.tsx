"use client";

import { useState } from "react";
import { toast } from "sonner";

import { useMe } from "@/components/app/me-context";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { ApiError, type Schemas } from "@/lib/api/client";
import { isoWeekday, todayIn, WEEKDAYS } from "@/lib/dates";
import { useCreateTask, useUpdateTask, type Task } from "@/lib/hooks/tasks";

type Priority = "low" | "medium" | "high";
type Repeat = "none" | "daily" | "weekly" | "monthly";

const selectClass =
  "h-11 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:h-9 md:text-sm dark:bg-input/30";

export function TaskForm({
  task,
  defaultDue = "today",
  onDone,
  autoFocus = false,
}: {
  task?: Task;
  defaultDue?: "today" | "none";
  onDone?: () => void;
  autoFocus?: boolean;
}) {
  const me = useMe();
  const today = todayIn(me.profile.timezone);
  const [title, setTitle] = useState(task?.title ?? "");
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [dueDate, setDueDate] = useState(task ? (task.due_date ?? "") : defaultDue === "today" ? today : "");
  const [dueTime, setDueTime] = useState(task?.due_time?.slice(0, 5) ?? "");
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "medium");
  const [tags, setTags] = useState(task?.tags.join(", ") ?? "");
  const [repeat, setRepeat] = useState<Repeat>(task?.repeat_type ?? "none");
  const [repeatDays, setRepeatDays] = useState<string[]>((task?.repeat_days ?? []).map(String));
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const create = useCreateTask();
  const update = useUpdateTask();
  const pending = create.isPending || update.isPending;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    if (!title.trim()) {
      setFieldErrors({ title: "Give the task a name." });
      return;
    }
    if (repeat !== "none" && !dueDate) {
      setFieldErrors({ due_date: "A repeating task needs a start date." });
      return;
    }
    const body = {
      title: title.trim(),
      notes: notes.trim() || null,
      due_date: dueDate || null,
      due_time: dueDate && dueTime ? `${dueTime}:00` : null,
      priority,
      tags: tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      repeat_type: repeat,
      repeat_days:
        repeat === "weekly"
          ? (repeatDays.length ? repeatDays : [String(isoWeekday(dueDate))]).map(Number)
          : null,
    } satisfies Schemas["TaskCreate"];
    try {
      if (task) {
        await update.mutateAsync({ id: task.id, ...body });
        toast.success("Task updated");
      } else {
        await create.mutateAsync(body);
        toast.success("Task added");
        setTitle("");
        setNotes("");
        setTags("");
      }
      onDone?.();
    } catch (err) {
      if (err instanceof ApiError) {
        setFieldErrors(err.fields);
        setError(Object.keys(err.fields).length ? null : err.message);
      } else setError("Something went wrong. Please try again.");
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
        <Field data-invalid={!!fieldErrors.title}>
          <FieldLabel htmlFor="task-title">Task</FieldLabel>
          <Input
            id="task-title"
            value={title}
            autoFocus={autoFocus}
            maxLength={300}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What needs doing?"
            aria-invalid={!!fieldErrors.title}
          />
          {fieldErrors.title && <p className="text-sm text-destructive">{fieldErrors.title}</p>}
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field data-invalid={!!fieldErrors.due_date}>
            <FieldLabel htmlFor="task-date">Due date</FieldLabel>
            <Input id="task-date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            {fieldErrors.due_date && <p className="text-sm text-destructive">{fieldErrors.due_date}</p>}
          </Field>
          <Field>
            <FieldLabel htmlFor="task-time">Time</FieldLabel>
            <Input
              id="task-time"
              type="time"
              value={dueTime}
              disabled={!dueDate}
              onChange={(e) => setDueTime(e.target.value)}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field>
            <FieldLabel htmlFor="task-priority">Priority</FieldLabel>
            <select
              id="task-priority"
              className={selectClass}
              value={priority}
              onChange={(e) => setPriority(e.target.value as Priority)}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </Field>
          <Field>
            <FieldLabel htmlFor="task-repeat">Repeat</FieldLabel>
            <select
              id="task-repeat"
              className={selectClass}
              value={repeat}
              onChange={(e) => setRepeat(e.target.value as Repeat)}
              disabled={!!task?.parent_task_id}
            >
              <option value="none">Doesn&apos;t repeat</option>
              <option value="daily">Every day</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          </Field>
        </div>
        {repeat === "weekly" && (
          <Field>
            <FieldLabel>On these days</FieldLabel>
            <ToggleGroup
              type="multiple"
              variant="outline"
              value={repeatDays}
              onValueChange={setRepeatDays}
              className="flex flex-wrap justify-start"
              spacing={1}
            >
              {WEEKDAYS.map((d) => (
                <ToggleGroupItem key={d.value} value={String(d.value)} aria-label={d.short} className="data-[state=on]:bg-accent">
                  {d.short}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <FieldDescription>Leave empty to repeat on the same weekday as the due date.</FieldDescription>
          </Field>
        )}
        <Field>
          <FieldLabel htmlFor="task-tags">Tags</FieldLabel>
          <Input
            id="task-tags"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="work, home"
          />
          <FieldDescription>Separate with commas.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="task-notes">Notes</FieldLabel>
          <Textarea id="task-notes" rows={2} value={notes} maxLength={5000} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving…" : task ? "Save changes" : "Add task"}
        </Button>
      </FieldGroup>
    </form>
  );
}
