"use client";

import { useQuery } from "@tanstack/react-query";
import { Moon, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import { useMe } from "@/components/app/me-context";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import { SleepForm } from "@/components/health/sleep-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { formatMinutes, formatTime, relativeDay, todayIn } from "@/lib/dates";
import { useDeleteSleep } from "@/lib/hooks/health";
import { qk } from "@/lib/query-keys";

export function SleepPanel() {
  const me = useMe();
  const tz = me.profile.timezone;
  const today = todayIn(tz);
  const target = me.profile.targets.sleep_minutes;
  const list = useQuery({
    queryKey: qk.sleep,
    queryFn: () => unwrap(api.GET("/api/sleep", { params: { query: { limit: 30 } } })),
  });
  const remove = useDeleteSleep();
  const [editing, setEditing] = useState<Schemas["SleepOut"] | null>(null);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Log a night</CardTitle>
          <CardDescription>Target {formatMinutes(target)}</CardDescription>
        </CardHeader>
        <CardContent>
          <SleepForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent nights</CardTitle>
          <CardDescription>Each night counts for the morning you woke up.</CardDescription>
        </CardHeader>
        <CardContent>
          {list.isPending ? (
            <ListSkeleton />
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : list.data.length === 0 ? (
            <EmptyState icon={Moon} title="No sleep logged yet" text="Log last night to start seeing your patterns." />
          ) : (
            <ul className="divide-y rounded-lg border">
              {list.data.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">
                      {relativeDay(s.log_date, today)} ·{" "}
                      <span className="tabular-nums">{formatMinutes(s.duration_minutes)}</span>
                      {s.duration_minutes >= target && <span className="ml-1 text-health">· target met</span>}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatTime(s.bed_at, tz)} – {formatTime(s.wake_at, tz)}
                      {s.quality ? ` · quality ${s.quality}/5` : ""}
                    </p>
                  </div>
                  <Button variant="ghost" size="icon" aria-label="Edit this night" onClick={() => setEditing(s)}>
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete this night"
                    onClick={() => remove.mutate(s.id)}
                  >
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit sleep</DialogTitle>
            <DialogDescription>Change the times or how well you slept.</DialogDescription>
          </DialogHeader>
          {editing && <SleepForm key={editing.id} entry={editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
