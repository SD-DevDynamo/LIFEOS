"use client";

import { useQuery } from "@tanstack/react-query";
import { Droplet, Plus, Trash2, Undo2 } from "lucide-react";
import { useState } from "react";

import { useMe } from "@/components/app/me-context";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import { ProgressRing } from "@/components/health/progress-ring";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, unwrap } from "@/lib/api/client";
import { addDays, formatTime, relativeDay, todayIn } from "@/lib/dates";
import { useAddWater, useDeleteWater } from "@/lib/hooks/health";
import { qk } from "@/lib/query-keys";

export function WaterPanel() {
  const me = useMe();
  const tz = me.profile.timezone;
  const target = me.profile.targets.water_ml;
  const today = todayIn(tz);
  const from = addDays(today, -6);

  const entries = useQuery({
    queryKey: qk.water(from, today),
    queryFn: () => unwrap(api.GET("/api/water", { params: { query: { from, to: today, limit: 500 } } })),
  });
  const add = useAddWater();
  const remove = useDeleteWater();
  const [custom, setCustom] = useState("");

  const todays = entries.data?.filter((e) => e.log_date === today) ?? [];
  const total = todays.reduce((s, e) => s + e.amount_ml, 0);
  const pending = add.isPending ? (add.variables ?? 0) : 0;
  const shown = total + pending;

  const byDay = new Map<string, number>();
  for (const e of entries.data ?? []) {
    if (e.log_date !== today) byDay.set(e.log_date, (byDay.get(e.log_date) ?? 0) + e.amount_ml);
  }

  function addCustom(e: React.FormEvent) {
    e.preventDefault();
    const ml = Math.round(Number(custom));
    if (ml >= 1 && ml <= 5000) {
      add.mutate(ml);
      setCustom("");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Today</CardTitle>
          <CardDescription>Target {target.toLocaleString()} ml</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-6">
          <ProgressRing value={shown} max={target} size={160} stroke={12}>
            <div>
              <p className="text-2xl font-semibold tabular-nums">{shown.toLocaleString()}</p>
              <p className="text-xs text-muted-foreground">of {target.toLocaleString()} ml</p>
            </div>
          </ProgressRing>
          <div className="grid w-full grid-cols-2 gap-2">
            <Button size="lg" variant="outline" onClick={() => add.mutate(250)}>
              <Plus /> 250 ml
            </Button>
            <Button size="lg" variant="outline" onClick={() => add.mutate(500)}>
              <Plus /> 500 ml
            </Button>
          </div>
          <form onSubmit={addCustom} className="flex w-full items-end gap-2">
            <div className="flex-1">
              <label htmlFor="custom-water" className="mb-1.5 block text-sm font-medium">
                Custom amount (ml)
              </label>
              <Input
                id="custom-water"
                type="number"
                inputMode="numeric"
                min={1}
                max={5000}
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                placeholder="e.g. 330"
              />
            </div>
            <Button type="submit" disabled={!custom}>
              Add
            </Button>
          </form>
          {todays[0] && (
            <Button
              variant="ghost"
              className="self-start"
              onClick={() => remove.mutate(todays[0].id)}
              disabled={remove.isPending}
            >
              <Undo2 /> Undo last ({todays[0].amount_ml} ml at {formatTime(todays[0].logged_at, tz)})
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Entries</CardTitle>
          <CardDescription>Today and the last 6 days</CardDescription>
        </CardHeader>
        <CardContent>
          {entries.isPending ? (
            <ListSkeleton />
          ) : entries.isError ? (
            <ErrorState error={entries.error} onRetry={() => entries.refetch()} />
          ) : entries.data.length === 0 ? (
            <EmptyState icon={Droplet} title="No water logged yet" text="Tap +250 ml when you finish a glass." />
          ) : (
            <div className="space-y-4">
              {todays.length > 0 && (
                <ul className="divide-y rounded-lg border">
                  {todays.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="text-sm">
                        <span className="font-medium tabular-nums">{e.amount_ml} ml</span>
                        <span className="text-muted-foreground"> · {formatTime(e.logged_at, tz)}</span>
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${e.amount_ml} ml at ${formatTime(e.logged_at, tz)}`}
                        onClick={() => remove.mutate(e.id)}
                      >
                        <Trash2 />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              {byDay.size > 0 && (
                <ul className="space-y-1 text-sm">
                  {[...byDay.entries()]
                    .sort((a, b) => b[0].localeCompare(a[0]))
                    .map(([day, ml]) => (
                      <li key={day} className="flex justify-between rounded-md px-3 py-2 odd:bg-muted/50">
                        <span>{relativeDay(day, today)}</span>
                        <span className="tabular-nums">
                          {ml.toLocaleString()} ml
                          {ml >= target && <span className="ml-2 text-health">· target met</span>}
                        </span>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
