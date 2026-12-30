"use client";

import { useQuery } from "@tanstack/react-query";
import { CheckSquare, Droplet, Moon, Plus, Smile, Sparkles, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";

import { useMe } from "@/components/app/me-context";
import { HabitCheck } from "@/components/habits/habit-check";
import { SleepForm } from "@/components/health/sleep-form";
import { MoodForm } from "@/components/mood/mood-form";
import { TaskForm } from "@/components/tasks/task-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api, unwrap } from "@/lib/api/client";
import type { ModuleKey } from "@/lib/constants";
import { useAddWater } from "@/lib/hooks/health";
import { qk } from "@/lib/query-keys";
import { cn } from "@/lib/utils";

type Kind = "water" | "mood" | "task" | "habit" | "sleep";

const KINDS: { kind: Kind; label: string; icon: LucideIcon; module: ModuleKey; colour: string }[] = [
  { kind: "water", label: "Water", icon: Droplet, module: "health", colour: "text-health" },
  { kind: "mood", label: "Mood", icon: Smile, module: "mood", colour: "text-mood" },
  { kind: "task", label: "Task", icon: CheckSquare, module: "tasks", colour: "text-tasks" },
  { kind: "habit", label: "Habit", icon: Sparkles, module: "habits", colour: "text-habits" },
  { kind: "sleep", label: "Sleep", icon: Moon, module: "health", colour: "text-health" },
];

const LAST_KIND_KEY = "lifeos.quickAdd.last";

function readLastKind(): Kind | null {
  try {
    return (window.localStorage.getItem(LAST_KIND_KEY) as Kind | null) ?? null;
  } catch {
    return null;
  }
}

function saveLastKind(kind: Kind) {
  try {
    window.localStorage.setItem(LAST_KIND_KEY, kind);
  } catch {
    // Storage can be unavailable (private mode); the default is fine then.
  }
}

type QuickAddContext = { open: (kind?: Kind) => void };
const Ctx = createContext<QuickAddContext | null>(null);

export function useQuickAdd() {
  const ctx = use(Ctx);
  if (!ctx) throw new Error("useQuickAdd must be used inside QuickAddProvider");
  return ctx;
}

export function QuickAddProvider({ children }: { children: ReactNode }) {
  const me = useMe();
  const kinds = useMemo(
    () => KINDS.filter((k) => me.profile.enabled_modules.includes(k.module)),
    [me.profile.enabled_modules],
  );
  const [isOpen, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("water");

  const open = useCallback(
    (requested?: Kind) => {
      const last = requested ?? readLastKind();
      const allowed = kinds.find((k) => k.kind === last) ?? kinds[0];
      if (!allowed) return;
      setKind(allowed.kind);
      setOpen(true);
    },
    [kinds],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        open();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function choose(k: Kind) {
    setKind(k);
    saveLastKind(k);
  }

  const close = () => setOpen(false);
  const value = useMemo(() => ({ open }), [open]);

  return (
    <Ctx value={value}>
      {children}
      <Dialog open={isOpen} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Quick add</DialogTitle>
            <DialogDescription>Log something in a couple of taps.</DialogDescription>
          </DialogHeader>
          <div role="tablist" aria-label="What to log" className="grid grid-cols-5 gap-1">
            {kinds.map(({ kind: k, label, icon: Icon, colour }) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={kind === k}
                onClick={() => choose(k)}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border text-xs font-medium transition-colors",
                  kind === k ? "border-primary bg-accent text-accent-foreground" : "hover:bg-muted",
                )}
              >
                <Icon className={cn("size-5", colour)} aria-hidden />
                {label}
              </button>
            ))}
          </div>
          <div className="pt-2">
            {kind === "water" && <QuickWater onDone={close} />}
            {kind === "mood" && <MoodForm onDone={close} />}
            {kind === "task" && <TaskForm autoFocus onDone={close} />}
            {kind === "sleep" && <SleepForm onDone={close} />}
            {kind === "habit" && <QuickHabits />}
          </div>
        </DialogContent>
      </Dialog>
    </Ctx>
  );
}

function QuickWater({ onDone }: { onDone: () => void }) {
  const add = useAddWater();
  const [custom, setCustom] = useState("");
  const log = (ml: number) => {
    add.mutate(ml);
    onDone();
  };
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Button size="lg" variant="outline" onClick={() => log(250)}>
          <Plus /> 250 ml
        </Button>
        <Button size="lg" variant="outline" onClick={() => log(500)}>
          <Plus /> 500 ml
        </Button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const ml = Math.round(Number(custom));
          if (ml >= 1 && ml <= 5000) log(ml);
        }}
        className="flex items-end gap-2"
      >
        <div className="flex-1">
          <label htmlFor="qa-water" className="mb-1.5 block text-sm font-medium">
            Custom amount (ml)
          </label>
          <Input
            id="qa-water"
            type="number"
            inputMode="numeric"
            min={1}
            max={5000}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={!custom}>
          Add
        </Button>
      </form>
    </div>
  );
}

function QuickHabits() {
  const q = useQuery({
    queryKey: qk.habits(false),
    queryFn: () => unwrap(api.GET("/api/habits", { params: { query: { include_archived: false } } })),
  });
  if (q.isPending) return <Skeleton className="h-24 w-full" />;
  if (q.isError) return <p className="text-sm text-destructive">Habits didn&apos;t load. Please try again.</p>;
  const today = q.data.filter((h) => h.stats.due_today || h.stats.done_today);
  if (q.data.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        You haven&apos;t added any habits yet.{" "}
        <Link href="/habits" className="font-medium text-foreground underline underline-offset-4">
          Add one on the Habits page
        </Link>
        .
      </p>
    );
  }
  if (today.length === 0) {
    return <p className="text-sm text-muted-foreground">No habits are scheduled for today.</p>;
  }
  return (
    <ul className="divide-y rounded-lg border">
      {today.map((h) => (
        <li key={h.id} className="flex items-center justify-between gap-3 px-3 py-2">
          <span className="text-sm font-medium">{h.name}</span>
          <HabitCheck habit={h} />
        </li>
      ))}
    </ul>
  );
}
