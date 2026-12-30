"use client";

import { useQuery } from "@tanstack/react-query";
import { HeartHandshake, Lightbulb, RotateCcw } from "lucide-react";
import { useState } from "react";

import { useMe } from "@/components/app/me-context";
import { ErrorState, ListSkeleton } from "@/components/common/states";
import { STRESS_KEY, StressQuestionnaire, type StressResult } from "@/components/stress/stress-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, unwrap } from "@/lib/api/client";
import { addDays, formatDay, relativeDay, todayIn } from "@/lib/dates";
import { cn } from "@/lib/utils";

const LEVEL_TEXT = {
  low: { label: "Low", line: "You seem fairly settled. Nice." },
  moderate: { label: "Moderate", line: "Some pressure today. That's normal; go gently." },
  high: { label: "High", line: "That sounds like a heavy day. Be kind to yourself." },
} as const;

const LEVEL_BAR = { low: "bg-habits", moderate: "bg-money", high: "bg-mood" } as const;

export function LevelMeter({ result }: { result: StressResult }) {
  const pct = (result.score / result.max_score) * 100;
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="text-3xl font-semibold tracking-tight">{LEVEL_TEXT[result.level].label}</p>
        <p className="text-sm text-muted-foreground tabular-nums">
          {result.score} / {result.max_score}
        </p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className={cn("h-full rounded-full", LEVEL_BAR[result.level])} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">{LEVEL_TEXT[result.level].line}</p>
    </div>
  );
}

export function SupportCard() {
  return (
    <div className="rounded-xl border border-mood/40 bg-mood/10 p-4 text-sm" role="note">
      <p className="flex items-center gap-2 font-medium">
        <HeartHandshake className="size-4 text-mood" aria-hidden /> You don&apos;t have to carry it alone
      </p>
      <p className="mt-1 text-muted-foreground">
        Talking to someone you trust can really help. If you&apos;re struggling or feel unsafe, please reach out
        now: in India you can call <strong className="text-foreground">Tele-MANAS on 14416</strong> (free, 24×7),
        or contact your local emergency services.
      </p>
    </div>
  );
}

function ResultCard({ result, onRedo }: { result: StressResult; onRedo: () => void }) {
  return (
    <div className="space-y-4">
      <LevelMeter result={result} />
      {result.tip && (
        <p className="flex gap-2 rounded-xl bg-accent/50 p-3 text-sm">
          <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            <span className="font-medium">One small thing: </span>
            {result.tip}
          </span>
        </p>
      )}
      {result.level === "high" && <SupportCard />}
      {result.note && <p className="text-sm whitespace-pre-wrap text-muted-foreground">“{result.note}”</p>}
      <Button variant="outline" onClick={onRedo}>
        <RotateCcw /> Answer again
      </Button>
    </div>
  );
}

export function StressPanel() {
  const me = useMe();
  const today = todayIn(me.profile.timezone);
  const [redo, setRedo] = useState(false);
  const [pssOpen, setPssOpen] = useState(false);

  const forms = useQuery({
    queryKey: ["stress-forms"],
    queryFn: () => unwrap(api.GET("/api/stress/forms")),
    staleTime: Infinity,
  });
  const history = useQuery({
    queryKey: [...STRESS_KEY, today],
    queryFn: () =>
      unwrap(api.GET("/api/stress", { params: { query: { from: addDays(today, -89), to: today, limit: 200 } } })),
  });

  if (forms.isPending || history.isPending) return <ListSkeleton rows={4} />;
  if (forms.isError) return <ErrorState error={forms.error} onRetry={() => forms.refetch()} />;
  if (history.isError) return <ErrorState error={history.error} onRetry={() => history.refetch()} />;

  const daily = forms.data.find((f) => f.kind === "daily")!;
  const pss = forms.data.find((f) => f.kind === "pss10")!;
  const todayResult = history.data.find((r) => r.kind === "daily" && r.log_date === today) ?? null;
  const days = history.data.filter((r) => r.kind === "daily").slice(0, 14);
  const lastPss = history.data.find((r) => r.kind === "pss10") ?? null;
  const pssDue = !lastPss || lastPss.log_date <= addDays(today, -28);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Card>
        <CardHeader>
          <CardTitle>{daily.title}</CardTitle>
          <CardDescription>Six quick questions. A check-in for you, not a medical test.</CardDescription>
        </CardHeader>
        <CardContent>
          {todayResult && !redo ? (
            <ResultCard result={todayResult} onRedo={() => setRedo(true)} />
          ) : (
            <StressQuestionnaire
              key={todayResult?.id ?? "new"}
              form={daily}
              initial={todayResult}
              onSaved={() => setRedo(false)}
            />
          )}
        </CardContent>
      </Card>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Last two weeks</CardTitle>
          </CardHeader>
          <CardContent>
            {days.length === 0 ? (
              <p className="text-sm text-muted-foreground">Your daily results will show here.</p>
            ) : (
              <ul className="space-y-2">
                {days.map((r) => (
                  <li key={r.id} className="grid grid-cols-[6.5rem_1fr_4.5rem] items-center gap-2 text-sm">
                    <span className="text-muted-foreground">{relativeDay(r.log_date, today)}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                      <span
                        className={cn("block h-full rounded-full", LEVEL_BAR[r.level])}
                        style={{ width: `${Math.max(4, r.score)}%` }}
                      />
                    </span>
                    <span className="text-right tabular-nums">
                      {r.score} · {LEVEL_TEXT[r.level].label.toLowerCase()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Monthly check (PSS-10)</CardTitle>
            <CardDescription>
              The Perceived Stress Scale: 10 questions about the last month, scored 0–40.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {lastPss ? (
              <>
                <LevelMeter result={lastPss} />
                <p className="text-xs text-muted-foreground">Taken {formatDay(lastPss.log_date)}</p>
                {lastPss.level === "high" && <SupportCard />}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Take it once a month to see the bigger picture.</p>
            )}
            <Button variant={pssDue ? "default" : "outline"} onClick={() => setPssOpen(true)}>
              {lastPss ? (pssDue ? "Time for this month's check" : "Take it again") : "Take the check"}
            </Button>
            <p className="text-xs text-muted-foreground">
              PSS-10 © Sheldon Cohen (1983). Used for personal, non-commercial self-reflection.
            </p>
          </CardContent>
        </Card>
      </div>

      <Dialog open={pssOpen} onOpenChange={setPssOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{pss.title}</DialogTitle>
            <DialogDescription>There are no right answers. Go with your first instinct.</DialogDescription>
          </DialogHeader>
          <StressQuestionnaire form={pss} onSaved={() => setPssOpen(false)} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
