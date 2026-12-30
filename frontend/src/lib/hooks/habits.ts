"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api, errorMessage, unwrap, type Schemas } from "@/lib/api/client";
import { qk } from "@/lib/query-keys";

export type Habit = Schemas["HabitOut"];
type Dashboard = Schemas["DashboardOut"];

function useInvalidateHabits() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: qk.habitsAll });
    void qc.invalidateQueries({ queryKey: qk.dashboard });
  };
}

export function useSaveHabit() {
  const invalidate = useInvalidateHabits();
  return useMutation({
    mutationFn: (v: { id?: string; body: Schemas["HabitCreate"] }) =>
      v.id
        ? unwrap(
            api.PATCH("/api/habits/{habit_id}", {
              params: { path: { habit_id: v.id } },
              body: { ...v.body, starts_on: undefined } as Schemas["HabitUpdate"],
            }),
          )
        : unwrap(api.POST("/api/habits", { body: v.body })),
    onSettled: invalidate,
  });
}

export function useArchiveHabit() {
  const invalidate = useInvalidateHabits();
  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
      unwrap(
        api.PATCH("/api/habits/{habit_id}", { params: { path: { habit_id: id } }, body: { archived } }),
      ),
    onSuccess: (h) => toast.success(h.archived_at ? `"${h.name}" archived` : `"${h.name}" restored`),
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: invalidate,
  });
}

export function useDeleteHabit() {
  const invalidate = useInvalidateHabits();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/habits/{habit_id}", { params: { path: { habit_id: id } } })),
    onSuccess: () => toast.success("Habit deleted"),
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: invalidate,
  });
}

/**
 * Set today's count for a habit (0 removes the check-in). Updates the screen
 * immediately and offers Undo.
 */
export function useSetHabitCount() {
  const qc = useQueryClient();
  const invalidate = useInvalidateHabits();

  const send = (habitId: string, date: string, count: number): Promise<unknown> =>
    count > 0
      ? unwrap(
          api.PUT("/api/habits/{habit_id}/logs/{log_date}", {
            params: { path: { habit_id: habitId, log_date: date } },
            body: { count },
          }),
        )
      : unwrap(
          api.DELETE("/api/habits/{habit_id}/logs/{log_date}", {
            params: { path: { habit_id: habitId, log_date: date } },
          }),
        );

  return useMutation({
    mutationFn: (v: { habit: Habit; date: string; count: number; previous: number }) =>
      send(v.habit.id, v.date, v.count),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: qk.habitsAll });
      await qc.cancelQueries({ queryKey: qk.dashboard });
      const lists = qc.getQueriesData<Habit[]>({ queryKey: qk.habitsAll });
      const dash = qc.getQueryData<Dashboard>(qk.dashboard);
      const bump = (h: Habit): Habit =>
        h.id === v.habit.id
          ? {
              ...h,
              today_count: v.count,
              stats: { ...h.stats, done_today: v.count >= h.target_count },
            }
          : h;
      for (const [key, data] of lists) if (data) qc.setQueryData<Habit[]>(key, data.map(bump));
      if (dash) qc.setQueryData<Dashboard>(qk.dashboard, { ...dash, habits: dash.habits.map(bump) });
      return { lists, dash };
    },
    onError: (err, _v, ctx) => {
      ctx?.lists.forEach(([key, data]) => qc.setQueryData(key, data));
      if (ctx?.dash) qc.setQueryData(qk.dashboard, ctx.dash);
      toast.error(errorMessage(err));
    },
    onSuccess: (_r, v) => {
      const done = v.count >= v.habit.target_count;
      const wasDone = v.previous >= v.habit.target_count;
      if (done === wasDone) return;
      toast.success(done ? `"${v.habit.name}" done for today` : `"${v.habit.name}" unticked`, {
        action: {
          label: "Undo",
          onClick: async () => {
            try {
              await send(v.habit.id, v.date, v.previous);
            } catch (err) {
              toast.error(errorMessage(err));
            }
            invalidate();
          },
        },
      });
    },
    onSettled: invalidate,
  });
}
