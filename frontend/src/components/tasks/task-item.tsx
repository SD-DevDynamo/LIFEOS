"use client";

import { ChevronDown, Pencil, Plus, Repeat, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useMe } from "@/components/app/me-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { errorMessage } from "@/lib/api/client";
import { relativeDay, todayIn } from "@/lib/dates";
import { useCompleteTask, useCreateTask, useDeleteTask, useUpdateTask, type Task } from "@/lib/hooks/tasks";
import { cn } from "@/lib/utils";

const PRIORITY_LABEL = { low: "Low", medium: "Medium", high: "High" } as const;
const REPEAT_LABEL = { none: "", daily: "Every day", weekly: "Weekly", monthly: "Monthly" } as const;

export function TaskItem({ task, onEdit }: { task: Task; onEdit: (t: Task) => void }) {
  const me = useMe();
  const today = todayIn(me.profile.timezone);
  const complete = useCompleteTask();
  const update = useUpdateTask();
  const remove = useDeleteTask();
  const createSub = useCreateTask();
  const [open, setOpen] = useState(false);
  const [subtask, setSubtask] = useState("");
  const done = task.completed_at !== null;
  const overdue = !done && task.due_date !== null && task.due_date < today;
  const subDone = task.subtasks?.filter((s) => s.completed_at).length ?? 0;
  const subTotal = task.subtasks?.length ?? 0;

  function toggle() {
    if (done) {
      update.mutate(
        { id: task.id, completed: false },
        { onError: (err) => toast.error(errorMessage(err)) },
      );
    } else complete.mutate(task);
  }

  function deleteTask() {
    remove.mutate(task.id, { onSuccess: () => toast.success(`"${task.title}" deleted`) });
  }

  async function addSubtask(e: React.FormEvent) {
    e.preventDefault();
    if (!subtask.trim()) return;
    try {
      await createSub.mutateAsync({
        title: subtask.trim(),
        parent_task_id: task.id,
        priority: "medium",
        repeat_type: "none",
        tags: [],
      });
      setSubtask("");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <li className="px-3 py-2">
      <div className="flex items-start gap-3">
        <div className="grid size-11 shrink-0 place-items-center sm:size-9">
          <Checkbox
            checked={done}
            onCheckedChange={toggle}
            aria-label={done ? `Mark "${task.title}" as not done` : `Complete "${task.title}"`}
            className="size-5"
          />
        </div>
        <div className="min-w-0 flex-1 py-1.5">
          <p className={cn("text-sm font-medium break-words", done && "text-muted-foreground line-through")}>
            {task.title}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            {task.due_date && (
              <span className={cn(overdue && "font-medium text-destructive")}>
                {overdue ? "Overdue · " : ""}
                {relativeDay(task.due_date, today)}
                {task.due_time ? ` ${task.due_time.slice(0, 5)}` : ""}
              </span>
            )}
            {task.priority !== "medium" && (
              <Badge variant={task.priority === "high" ? "default" : "secondary"}>
                {PRIORITY_LABEL[task.priority]} priority
              </Badge>
            )}
            {task.repeat_type !== "none" && (
              <span className="inline-flex items-center gap-1">
                <Repeat className="size-3" aria-hidden /> {REPEAT_LABEL[task.repeat_type]}
              </span>
            )}
            {subTotal > 0 && (
              <span>
                {subDone}/{subTotal} steps
              </span>
            )}
            {task.tags.map((t) => (
              <Badge key={t} variant="outline">
                {t}
              </Badge>
            ))}
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-expanded={open}
          aria-label={open ? "Hide details" : "Show details"}
          onClick={() => setOpen((v) => !v)}
        >
          <ChevronDown className={cn("transition-transform", open && "rotate-180")} />
        </Button>
      </div>

      {open && (
        <div className="mt-2 ml-14 space-y-3 pb-2 sm:ml-12">
          {task.notes && <p className="text-sm whitespace-pre-wrap text-muted-foreground">{task.notes}</p>}
          {subTotal > 0 && (
            <ul className="space-y-1">
              {task.subtasks!.map((s) => (
                <li key={s.id} className="flex items-center gap-2">
                  <div className="grid size-11 place-items-center sm:size-8">
                    <Checkbox
                      checked={s.completed_at !== null}
                      aria-label={`Step: ${s.title}`}
                      onCheckedChange={(v) =>
                        update.mutate({ id: s.id, completed: v === true }, { onError: (err) => toast.error(errorMessage(err)) })
                      }
                    />
                  </div>
                  <span className={cn("flex-1 text-sm", s.completed_at && "text-muted-foreground line-through")}>
                    {s.title}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete step ${s.title}`}
                    onClick={() => remove.mutate(s.id)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {!done && (
            <form onSubmit={addSubtask} className="flex gap-2">
              <Input
                value={subtask}
                onChange={(e) => setSubtask(e.target.value)}
                placeholder="Add a step"
                aria-label={`Add a step to ${task.title}`}
                maxLength={300}
              />
              <Button type="submit" variant="outline" size="icon" aria-label="Add step" disabled={!subtask.trim()}>
                <Plus />
              </Button>
            </form>
          )}
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="min-h-11 sm:min-h-0" onClick={() => onEdit(task)}>
              <Pencil /> Edit
            </Button>
            <Button variant="destructive" size="sm" className="min-h-11 sm:min-h-0" onClick={deleteTask}>
              <Trash2 /> Delete
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}
