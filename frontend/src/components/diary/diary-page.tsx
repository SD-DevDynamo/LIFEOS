"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BookLock, Feather, Flame, Lock, NotebookPen, Pencil, Search, Sparkles, Trash2 } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { toast } from "sonner";

import { useMe } from "@/components/app/me-context";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/common/states";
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
import { Input } from "@/components/ui/input";
import { api, errorMessage, unwrap, type Schemas } from "@/lib/api/client";
import { addDays, todayIn } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Entry = Schemas["DiaryOut"];
const KEY = ["diary"] as const;

const PROMPTS = [
  "What made you smile today?",
  "What's on your mind right now?",
  "What are you grateful for?",
  "What did you learn today?",
  "What do you want to let go of?",
  "Who made a difference to you lately?",
];

// Lined paper: a faint rule every 2rem, matching the textarea's line height.
const PAPER: React.CSSProperties = {
  backgroundImage:
    "repeating-linear-gradient(to bottom, transparent 0, transparent calc(2rem - 1px), color-mix(in oklch, var(--area-diary) 22%, transparent) calc(2rem - 1px), color-mix(in oklch, var(--area-diary) 22%, transparent) 2rem)",
  backgroundAttachment: "local",
  lineHeight: "2rem",
};

function longDate(iso: string, withYear = false) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function monthLabel(iso: string) {
  const [y, m] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
}

function streak(entries: Entry[], today: string) {
  const days = new Set(entries.map((e) => e.entry_date));
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

function Composer({ entry, onDone }: { entry?: Entry; onDone?: () => void }) {
  const me = useMe();
  const qc = useQueryClient();
  const today = todayIn(me.profile.timezone);
  const [date, setDate] = useState(entry?.entry_date ?? today);
  const [title, setTitle] = useState(entry?.title ?? "");
  const [body, setBody] = useState(entry?.body ?? "");
  const [prompt, setPrompt] = useState(() => PROMPTS[new Date().getDate() % PROMPTS.length]);
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;
  const id = entry?.id ?? "new";

  const save = useMutation({
    mutationFn: () => {
      const payload = { entry_date: date, title: title.trim() || null, body };
      return entry
        ? unwrap(api.PATCH("/api/diary/{item_id}", { params: { path: { item_id: entry.id } }, body: payload }))
        : unwrap(api.POST("/api/diary", { body: payload }));
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      toast.success(entry ? "Entry updated" : "Saved to your diary");
      if (!entry) {
        setTitle("");
        setBody("");
      }
      onDone?.();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (body.trim()) save.mutate();
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={`diary-date-${id}`} className="sr-only">
          Date
        </label>
        <p className="font-serif text-lg text-diary italic" aria-hidden>
          {longDate(date)}
        </p>
        <Input
          id={`diary-date-${id}`}
          type="date"
          max={today}
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
          className="w-auto border-dashed bg-transparent text-xs text-muted-foreground"
        />
      </div>

      <label htmlFor={`diary-title-${id}`} className="sr-only">
        Title (optional)
      </label>
      <input
        id={`diary-title-${id}`}
        value={title}
        maxLength={200}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Give today a title…"
        className="mt-3 w-full bg-transparent font-serif text-2xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground/50 focus-visible:underline focus-visible:decoration-diary/50 focus-visible:underline-offset-8"
      />

      {!entry && (
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Writing prompts">
          {PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPrompt(p)}
              aria-pressed={prompt === p}
              className={cn(
                "min-h-9 rounded-full border px-3 text-xs transition-colors",
                prompt === p ? "border-diary bg-diary/15 text-foreground" : "text-muted-foreground hover:bg-muted",
              )}
            >
              {p}
            </button>
          ))}
        </div>
      )}

      <label htmlFor={`diary-body-${id}`} className="sr-only">
        {entry ? "Entry" : prompt}
      </label>
      <textarea
        id={`diary-body-${id}`}
        value={body}
        maxLength={20000}
        rows={entry ? 10 : 9}
        onChange={(e) => setBody(e.target.value)}
        placeholder={entry ? "" : `${prompt}\n\nDear diary…`}
        style={PAPER}
        className="mt-4 w-full resize-y bg-transparent px-1 font-serif text-[1.05rem] outline-none placeholder:text-muted-foreground/60"
      />

      <div className="mt-3 flex items-center justify-between gap-3 border-t pt-3">
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" aria-hidden /> Private · {words} {words === 1 ? "word" : "words"}
        </span>
        <div className="flex gap-2">
          {entry && (
            <Button type="button" variant="ghost" onClick={onDone}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={!body.trim() || save.isPending} className="rounded-full bg-diary text-white hover:bg-diary/90">
            <Feather /> {save.isPending ? "Saving…" : entry ? "Save changes" : "Save entry"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function EntryCard({ entry }: { entry: Entry }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [, m, d] = entry.entry_date.split("-").map(Number);
  const weekday = longDate(entry.entry_date).split(",")[0];
  const words = entry.body.trim().split(/\s+/).length;
  const remove = useMutation({
    mutationFn: () => unwrap(api.DELETE("/api/diary/{item_id}", { params: { path: { item_id: entry.id } } })),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      toast.success("Entry deleted");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const month = new Intl.DateTimeFormat(undefined, { month: "short", timeZone: "UTC" }).format(
    new Date(Date.UTC(2000, m - 1, 1)),
  );

  return (
    <li className="relative pl-16">
      {/* date badge on the timeline */}
      <div className="absolute top-1 left-0 grid w-12 place-items-center rounded-xl border bg-card py-1.5 text-center shadow-sm">
        <span className="text-lg leading-none font-semibold tabular-nums">{d}</span>
        <span className="text-[10px] tracking-wide text-muted-foreground uppercase">{month}</span>
      </div>
      <article className="rounded-2xl border bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
        <button
          type="button"
          onClick={() => {
            setOpen((v) => !v);
            setEditing(false);
          }}
          aria-expanded={open}
          className="flex w-full items-start gap-3 text-left"
        >
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-serif text-lg font-semibold">{entry.title ?? "Untitled"}</h3>
            <p className="text-xs text-muted-foreground">
              {weekday} · {words} {words === 1 ? "word" : "words"}
            </p>
          </div>
          <span className="mt-1 shrink-0 text-xs font-medium text-diary">{open ? "Fold" : "Read"}</span>
        </button>

        {!open && (
          <div aria-hidden className="mt-3 space-y-1.5">
            <div className="h-2 w-11/12 rounded-full bg-muted" />
            <div className="h-2 w-3/4 rounded-full bg-muted" />
          </div>
        )}

        {open && (
          <div className="mt-3 border-t pt-3">
            {editing ? (
              <Composer entry={entry} onDone={() => setEditing(false)} />
            ) : (
              <>
                <p className="font-serif text-[1.05rem] leading-8 whitespace-pre-wrap">{entry.body}</p>
                <div className="mt-3 flex gap-2">
                  <Button variant="outline" size="sm" className="min-h-11 sm:min-h-0" onClick={() => setEditing(true)}>
                    <Pencil /> Edit
                  </Button>
                  <Button variant="ghost" size="sm" className="min-h-11 text-destructive sm:min-h-0" onClick={() => setConfirm(true)}>
                    <Trash2 /> Delete
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </article>

      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this entry?</AlertDialogTitle>
            <AlertDialogDescription>It can&apos;t be brought back.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => remove.mutate()}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

function Stat({ icon: Icon, value, label }: { icon: typeof Flame; value: number; label: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-background/60 px-4 py-3 backdrop-blur">
      <Icon className="size-5 text-diary" aria-hidden />
      <div>
        <p className="text-xl leading-none font-semibold tabular-nums">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

export function DiaryPage() {
  const me = useMe();
  const today = todayIn(me.profile.timezone);
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());

  const all = useQuery({
    queryKey: [...KEY, ""],
    queryFn: () => unwrap(api.GET("/api/diary", { params: { query: { limit: 500 } } })),
  });
  const found = useQuery({
    queryKey: [...KEY, q],
    queryFn: () => unwrap(api.GET("/api/diary", { params: { query: { q, limit: 200 } } })),
    enabled: q.length > 0,
  });
  const list = q ? found : all;

  const entries = all.data ?? [];
  const thisMonth = entries.filter((e) => e.entry_date.slice(0, 7) === today.slice(0, 7)).length;
  const groups = new Map<string, Entry[]>();
  for (const e of list.data ?? []) {
    const key = e.entry_date.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="animate-rise relative overflow-hidden rounded-3xl border bg-card p-6 sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(60% 90% at 0% 0%, color-mix(in oklch, var(--area-diary) 30%, transparent), transparent 70%), radial-gradient(45% 80% at 100% 100%, color-mix(in oklch, var(--area-library) 18%, transparent), transparent 70%)",
          }}
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <BookLock className="size-4 text-diary" aria-hidden /> Your secret diary
            </p>
            <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight sm:text-4xl">{longDate(today)}</h1>
            <p className="mt-2 text-muted-foreground">A quiet place for your thoughts. Only you can read it.</p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Stat icon={NotebookPen} value={entries.length} label="entries" />
            <Stat icon={Sparkles} value={thisMonth} label="this month" />
            <Stat icon={Flame} value={streak(entries, today)} label="day streak" />
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {/* Writing page */}
        <section
          aria-label="New entry"
          className="animate-rise relative overflow-hidden rounded-3xl border bg-card p-5 shadow-sm sm:p-7"
          style={{ animationDelay: "80ms" }}
        >
          <div aria-hidden className="absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-diary/70 via-diary/30 to-transparent" />
          <Composer />
        </section>

        {/* Timeline */}
        <section aria-label="Past entries" className="animate-rise space-y-4" style={{ animationDelay: "140ms" }}>
          <div className="relative">
            <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your diary"
              aria-label="Search your diary"
              className="rounded-full pl-10"
            />
          </div>
          {list.isPending ? (
            <ListSkeleton rows={3} />
          ) : list.isError ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : (list.data ?? []).length === 0 ? (
            <EmptyState
              icon={q ? Search : Feather}
              title={q ? "Nothing matches that search" : "Your first page is waiting"}
              text={q ? "Try another word." : "Write a few lines on the left. They'll appear here, folded and private."}
            />
          ) : (
            <div className="space-y-6">
              {[...groups.entries()].map(([month, items]) => (
                <div key={month}>
                  <h2 className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                    {monthLabel(`${month}-01`)} · {items.length}
                  </h2>
                  <ol className="relative space-y-3 before:absolute before:top-2 before:bottom-2 before:left-6 before:w-px before:bg-border">
                    {items.map((e) => (
                      <EntryCard key={e.id} entry={e} />
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
