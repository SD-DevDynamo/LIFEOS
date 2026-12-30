"use client";

import { useQuery } from "@tanstack/react-query";
import { Archive, ArchiveRestore, Flame, MoreHorizontal, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";

import { EmptyState, ErrorState, ListSkeleton, PageHeader } from "@/components/common/states";
import { HabitCheck } from "@/components/habits/habit-check";
import { HabitForm } from "@/components/habits/habit-form";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { api, unwrap } from "@/lib/api/client";
import { WEEKDAYS } from "@/lib/dates";
import { useArchiveHabit, useDeleteHabit, type Habit } from "@/lib/hooks/habits";
import { qk } from "@/lib/query-keys";

export function scheduleText(h: Habit): string {
  if (h.schedule_type === "weekdays") {
    return (h.weekdays ?? []).map((d) => WEEKDAYS[d - 1].short).join(", ");
  }
  if (h.schedule_type === "times_per_week") return `${h.times_per_week}× a week`;
  return "Every day";
}

export function streakText(h: Habit): string {
  const n = h.stats.current_streak;
  if (n === 0) return h.stats.longest_streak > 0 ? "Start again today" : "No streak yet";
  const unit = h.stats.streak_unit === "week" ? "week" : "day";
  return `${n} ${unit}${n === 1 ? "" : "s"} in a row`;
}

function HabitRow({
  habit,
  onEdit,
  onDelete,
}: {
  habit: Habit;
  onEdit: (h: Habit) => void;
  onDelete: (h: Habit) => void;
}) {
  const archive = useArchiveHabit();
  const archived = habit.archived_at !== null;
  const rate = habit.stats.completion_rate_30d;
  return (
    <li className="flex items-center gap-3 px-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="font-medium break-words">
          {habit.name}
          {habit.target_count > 1 && (
            <span className="font-normal text-muted-foreground">
              {" "}
              · {habit.target_count} {habit.unit ?? ""}
            </span>
          )}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span>{scheduleText(habit)}</span>
          <span className="inline-flex items-center gap-1">
            <Flame className="size-3.5 text-habits" aria-hidden />
            {streakText(habit)}
          </span>
          {habit.stats.longest_streak > 0 && <span>best {habit.stats.longest_streak}</span>}
          {rate !== null && <span>{Math.round(rate * 100)}% in 30 days</span>}
          {habit.stats.week_done !== null && (
            <span>
              {habit.stats.week_done}/{habit.times_per_week} this week
            </span>
          )}
        </p>
      </div>
      {!archived && <HabitCheck habit={habit} />}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`More for ${habit.name}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {!archived && (
            <DropdownMenuItem onSelect={() => onEdit(habit)}>
              <Pencil /> Edit
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => archive.mutate({ id: habit.id, archived: !archived })}>
            {archived ? <ArchiveRestore /> : <Archive />} {archived ? "Restore" : "Archive"}
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onSelect={() => onDelete(habit)}>
            <Trash2 /> Delete with history
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}

export function HabitsPage() {
  const [showArchived, setShowArchived] = useState(false);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Habit | null>(null);
  const [deleting, setDeleting] = useState<Habit | null>(null);
  const remove = useDeleteHabit();
  const q = useQuery({
    queryKey: qk.habits(showArchived),
    queryFn: () => unwrap(api.GET("/api/habits", { params: { query: { include_archived: showArchived } } })),
  });

  const active = q.data?.filter((h) => !h.archived_at) ?? [];
  const archived = q.data?.filter((h) => h.archived_at) ?? [];
  const dueToday = active.filter((h) => h.stats.due_today || h.stats.done_today);
  const later = active.filter((h) => !h.stats.due_today && !h.stats.done_today);

  return (
    <>
      <PageHeader
        title="Habits"
        description="Small things, most days. Missing one day is fine."
        action={
          <Button onClick={() => setAdding(true)}>
            <Plus /> New habit
          </Button>
        }
      />

      {q.isPending ? (
        <ListSkeleton rows={4} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : active.length === 0 && archived.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No habits yet"
          text="Start with one small thing you'd like to do most days."
          action={
            <Button onClick={() => setAdding(true)}>
              <Plus /> Add your first habit
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {dueToday.length > 0 && (
            <section aria-labelledby="habits-today">
              <h2 id="habits-today" className="mb-2 text-sm font-medium text-muted-foreground">
                Today
              </h2>
              <ul className="divide-y rounded-xl border bg-card">
                {dueToday.map((h) => (
                  <HabitRow key={h.id} habit={h} onEdit={setEditing} onDelete={setDeleting} />
                ))}
              </ul>
            </section>
          )}
          {later.length > 0 && (
            <section aria-labelledby="habits-later">
              <h2 id="habits-later" className="mb-2 text-sm font-medium text-muted-foreground">
                Not scheduled today
              </h2>
              <ul className="divide-y rounded-xl border bg-card">
                {later.map((h) => (
                  <HabitRow key={h.id} habit={h} onEdit={setEditing} onDelete={setDeleting} />
                ))}
              </ul>
            </section>
          )}
          {showArchived && archived.length > 0 && (
            <section aria-labelledby="habits-archived">
              <h2 id="habits-archived" className="mb-2 text-sm font-medium text-muted-foreground">
                Archived
              </h2>
              <ul className="divide-y rounded-xl border bg-card opacity-80">
                {archived.map((h) => (
                  <HabitRow key={h.id} habit={h} onEdit={setEditing} onDelete={setDeleting} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <label className="mt-6 flex min-h-11 w-fit items-center gap-3 text-sm">
        <Switch checked={showArchived} onCheckedChange={setShowArchived} />
        Show archived habits
      </label>

      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New habit</DialogTitle>
            <DialogDescription>Keep it small enough to do on a busy day.</DialogDescription>
          </DialogHeader>
          <HabitForm onDone={() => setAdding(false)} />
        </DialogContent>
      </Dialog>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit habit</DialogTitle>
            <DialogDescription>Your check-in history is kept.</DialogDescription>
          </DialogHeader>
          {editing && <HabitForm key={editing.id} habit={editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete &ldquo;{deleting?.name}&rdquo; and its history?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes every check-in for this habit. To keep the history, archive it instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => deleting && remove.mutate(deleting.id)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
