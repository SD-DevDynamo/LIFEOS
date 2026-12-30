"use client";

import { useQuery } from "@tanstack/react-query";
import { Pencil, Smile, Trash2 } from "lucide-react";
import { useState } from "react";

import { useMe } from "@/components/app/me-context";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
import { ENERGY_LABELS, MOOD_LABELS, MoodForm } from "@/components/mood/mood-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, unwrap, type Schemas } from "@/lib/api/client";
import { addDays, formatTime, relativeDay, todayIn } from "@/lib/dates";
import { useDeleteMood } from "@/lib/hooks/health";
import { qk } from "@/lib/query-keys";

export function MoodPage() {
  const me = useMe();
  const tz = me.profile.timezone;
  const today = todayIn(tz);
  const list = useQuery({
    queryKey: qk.mood,
    queryFn: () =>
      unwrap(api.GET("/api/mood", { params: { query: { from: addDays(today, -29), to: today, limit: 500 } } })),
  });
  const remove = useDeleteMood();
  const [editing, setEditing] = useState<Schemas["MoodOut"] | null>(null);

  const days = new Map<string, Schemas["MoodOut"][]>();
  for (const m of list.data ?? []) days.set(m.log_date, [...(days.get(m.log_date) ?? []), m]);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle>Check in</CardTitle>
          <CardDescription>As often as you like. Each day uses the average.</CardDescription>
        </CardHeader>
        <CardContent>
          <MoodForm />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Last 30 days</CardTitle>
        </CardHeader>
        <CardContent>
          {list.isPending ? (
            <ListSkeleton />
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : days.size === 0 ? (
            <EmptyState icon={Smile} title="No check-ins yet" text="A quick check-in takes two taps." />
          ) : (
            <div className="space-y-5">
              {[...days.entries()].map(([day, entries]) => {
                const avg = entries.reduce((s, m) => s + m.mood, 0) / entries.length;
                return (
                  <section key={day} aria-label={relativeDay(day, today)}>
                    <h3 className="mb-2 flex items-baseline justify-between text-sm font-medium">
                      {relativeDay(day, today)}
                      <span className="text-xs font-normal text-muted-foreground">
                        average {avg.toFixed(1)} / 5
                      </span>
                    </h3>
                    <ul className="divide-y rounded-lg border">
                      {entries.map((m) => (
                        <li key={m.id} className="flex items-start gap-3 px-3 py-2.5">
                          <span
                            className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-mood/15 text-sm font-semibold text-mood"
                            aria-hidden
                          >
                            {m.mood}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium">
                              {MOOD_LABELS[m.mood - 1]}
                              {m.energy && (
                                <span className="font-normal text-muted-foreground">
                                  {" "}
                                  · energy {ENERGY_LABELS[m.energy - 1].toLowerCase()}
                                </span>
                              )}
                              <span className="font-normal text-muted-foreground"> · {formatTime(m.logged_at, tz)}</span>
                            </p>
                            {m.tags.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {m.tags.map((t) => (
                                  <Badge key={t} variant="secondary" className="capitalize">
                                    {t}
                                  </Badge>
                                ))}
                              </div>
                            )}
                            {m.note && <p className="mt-1 text-sm whitespace-pre-wrap text-muted-foreground">{m.note}</p>}
                          </div>
                          <Button variant="ghost" size="icon" aria-label="Edit check-in" onClick={() => setEditing(m)}>
                            <Pencil />
                          </Button>
                          <Button variant="ghost" size="icon" aria-label="Delete check-in" onClick={() => remove.mutate(m.id)}>
                            <Trash2 />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit check-in</DialogTitle>
            <DialogDescription>Change your mood, energy, tags or note.</DialogDescription>
          </DialogHeader>
          {editing && <MoodForm key={editing.id} entry={editing} onDone={() => setEditing(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
