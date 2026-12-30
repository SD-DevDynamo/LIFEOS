"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { api, errorMessage, unwrap, type Schemas } from "@/lib/api/client";
import { qk } from "@/lib/query-keys";

type Dashboard = Schemas["DashboardOut"];

export function useInvalidateDaily() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: qk.dashboard });
    void qc.invalidateQueries({ queryKey: qk.waterAll });
    void qc.invalidateQueries({ queryKey: qk.sleep });
    void qc.invalidateQueries({ queryKey: qk.mood });
  };
}

/** Add water with an instant total on the dashboard and an Undo button. */
export function useAddWater() {
  const qc = useQueryClient();
  const invalidate = useInvalidateDaily();
  const remove = useDeleteWater({ quiet: true });
  return useMutation({
    mutationFn: (amount_ml: number) => unwrap(api.POST("/api/water", { body: { amount_ml } })),
    onMutate: async (amount) => {
      await qc.cancelQueries({ queryKey: qk.dashboard });
      const previous = qc.getQueryData<Dashboard>(qk.dashboard);
      if (previous) {
        qc.setQueryData<Dashboard>(qk.dashboard, {
          ...previous,
          water: { ...previous.water, total_ml: previous.water.total_ml + amount },
        });
      }
      return { previous };
    },
    onError: (err, _amount, ctx) => {
      if (ctx?.previous) qc.setQueryData(qk.dashboard, ctx.previous);
      toast.error(errorMessage(err));
    },
    onSuccess: (entry) => {
      toast.success(`Added ${entry.amount_ml} ml of water`, {
        action: { label: "Undo", onClick: () => remove.mutate(entry.id) },
      });
    },
    onSettled: invalidate,
  });
}

export function useDeleteWater({ quiet = false } = {}) {
  const invalidate = useInvalidateDaily();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/water/{item_id}", { params: { path: { item_id: id } } })),
    onSuccess: () => {
      if (!quiet) toast.success("Water entry removed");
    },
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: invalidate,
  });
}

export function useSaveSleep() {
  const invalidate = useInvalidateDaily();
  return useMutation({
    mutationFn: (v: { id?: string; bed_at: string; wake_at: string; quality: number | null }) =>
      v.id
        ? unwrap(
            api.PATCH("/api/sleep/{item_id}", {
              params: { path: { item_id: v.id } },
              body: { bed_at: v.bed_at, wake_at: v.wake_at, quality: v.quality },
            }),
          )
        : unwrap(
            api.POST("/api/sleep", {
              body: { bed_at: v.bed_at, wake_at: v.wake_at, quality: v.quality },
            }),
          ),
    onSettled: invalidate,
  });
}

export function useDeleteSleep() {
  const invalidate = useInvalidateDaily();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/sleep/{item_id}", { params: { path: { item_id: id } } })),
    onSuccess: () => toast.success("Sleep entry removed"),
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: invalidate,
  });
}

export type MoodInput = Schemas["MoodCreate"];

export function useAddMood() {
  const invalidate = useInvalidateDaily();
  const remove = useDeleteMood({ quiet: true });
  return useMutation({
    mutationFn: (body: MoodInput) => unwrap(api.POST("/api/mood", { body })),
    onSuccess: (m) =>
      toast.success("Mood saved", {
        action: { label: "Undo", onClick: () => remove.mutate(m.id) },
      }),
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: invalidate,
  });
}

export function useUpdateMood() {
  const invalidate = useInvalidateDaily();
  return useMutation({
    mutationFn: ({ id, ...body }: Schemas["MoodUpdate"] & { id: string }) =>
      unwrap(api.PATCH("/api/mood/{item_id}", { params: { path: { item_id: id } }, body })),
    onSettled: invalidate,
  });
}

export function useDeleteMood({ quiet = false } = {}) {
  const invalidate = useInvalidateDaily();
  return useMutation({
    mutationFn: (id: string) =>
      unwrap(api.DELETE("/api/mood/{item_id}", { params: { path: { item_id: id } } })),
    onSuccess: () => {
      if (!quiet) toast.success("Check-in removed");
    },
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: invalidate,
  });
}
