"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api, errorMessage, unwrap, type Schemas } from "@/lib/api/client";
import { qk } from "@/lib/query-keys";

export type Task = Schemas["TaskOut"];
type Dashboard = Schemas["DashboardOut"];

function useInvalidateTasks() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: qk.tasksAll });
    void qc.invalidateQueries({ queryKey: qk.dashboard });
  };
}

export function useCreateTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: (body: Schemas["TaskCreate"]) => unwrap(api.POST("/api/tasks", { body })),
    onSettled: invalidate,
  });
}

export function useUpdateTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: ({ id, ...body }: Schemas["TaskUpdate"] & { id: string }) =>
      unwrap(api.PATCH("/api/tasks/{task_id}", { params: { path: { task_id: id } }, body })),
    onSettled: invalidate,
  });
}

export function useDeleteTask() {
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/tasks/{task_id}", { params: { path: { task_id: id } } })),
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: invalidate,
  });
}

/** Tick a task off right away, with Undo. Undo also removes a repeat it created. */
export function useCompleteTask() {
  const qc = useQueryClient();
  const invalidate = useInvalidateTasks();
  return useMutation({
    mutationFn: (task: Task) =>
      unwrap(api.POST("/api/tasks/{task_id}/complete", { params: { path: { task_id: task.id } } })),
    onMutate: async (task) => {
      await qc.cancelQueries({ queryKey: qk.tasksAll });
      await qc.cancelQueries({ queryKey: qk.dashboard });
      const lists = qc.getQueriesData<Task[]>({ queryKey: qk.tasksAll });
      const dash = qc.getQueryData<Dashboard>(qk.dashboard);
      const done = new Date().toISOString();
      const tick = (t: Task): Task =>
        t.id === task.id
          ? { ...t, completed_at: done }
          : {
              ...t,
              subtasks: t.subtasks?.map((s) => (s.id === task.id ? { ...s, completed_at: done } : s)),
            };
      for (const [key, data] of lists) {
        if (data) qc.setQueryData<Task[]>(key, data.map(tick));
      }
      if (dash) {
        qc.setQueryData<Dashboard>(qk.dashboard, {
          ...dash,
          tasks: { ...dash.tasks, due_today: dash.tasks.due_today.map(tick) },
        });
      }
      return { lists, dash };
    },
    onError: (err, _task, ctx) => {
      ctx?.lists.forEach(([key, data]) => qc.setQueryData(key, data));
      if (ctx?.dash) qc.setQueryData(qk.dashboard, ctx.dash);
      toast.error(errorMessage(err));
    },
    onSuccess: (result) => {
      const next = result.next_task;
      toast.success(next ? `Done. Next one is set for ${next.due_date}.` : "Done", {
        action: {
          label: "Undo",
          onClick: async () => {
            try {
              if (next) {
                await unwrap(
                  api.DELETE("/api/tasks/{task_id}", { params: { path: { task_id: next.id } } }),
                );
              }
              await unwrap(
                api.PATCH("/api/tasks/{task_id}", {
                  params: { path: { task_id: result.task.id } },
                  body: { completed: false },
                }),
              );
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
