"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarHeart,
  Flower2,
  HandHeart,
  HeartHandshake,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useMe } from "@/components/app/me-context";
import {
  ErrorState,
  ListSkeleton,
  PageHeader,
} from "@/components/common/states";
import { CycleGuide } from "@/components/cycle/cycle-guide";
import {
  CycleHero,
  CycleInsights,
  DateCards,
  PinkCalendar,
  SelfCareTips,
} from "@/components/cycle/cycle-view";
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
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { api, errorMessage, unwrap, type Schemas } from "@/lib/api/client";
import { addDays, relativeDay, todayIn } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Person = Schemas["PersonOut"];
const KEY = ["cycle"] as const;
const SYMPTOMS = [
  "cramps",
  "headache",
  "bloating",
  "tiredness",
  "mood swings",
  "acne",
  "back pain",
] as const;
const RELATIONS = [
  "Partner",
  "Wife",
  "Girlfriend",
  "Sister",
  "Mother",
  "Daughter",
  "Friend",
];

const CARE_IDEAS = [
  "Ask how she's feeling, and really listen.",
  "Offer a hot water bag or a warm drink.",
  "Keep her favourite snacks or some dark chocolate nearby.",
  "Quietly take a chore off her list today.",
  "Be extra patient if energy or mood dips.",
  "Plan something cosy instead of something busy.",
];
const SELF_IDEAS = [
  "Drink a little more water than usual.",
  "Gentle movement like walking or yoga can ease cramps.",
  "A warm compress on your lower belly may help.",
  "Rest is productive too. Go easy on yourself.",
];

function daysBetween(a: string, b: string) {
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

function PersonForm({
  person,
  self,
  onDone,
}: {
  person?: Person;
  self?: boolean;
  onDone: () => void;
}) {
  const me = useMe();
  const qc = useQueryClient();
  const [name, setName] = useState(
    person?.name ?? (self ? me.profile.name : ""),
  );
  const [relation, setRelation] = useState(person?.relation ?? "");
  const [cycle, setCycle] = useState(String(person?.cycle_days ?? 28));
  const [period, setPeriod] = useState(String(person?.period_days ?? 5));
  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: name.trim(),
        relation: self ? null : relation.trim() || null,
        cycle_days: Number(cycle),
        period_days: Number(period),
      };
      return person
        ? unwrap(
            api.PATCH("/api/cycle/people/{person_id}", {
              params: { path: { person_id: person.id } },
              body,
            }),
          )
        : unwrap(
            api.POST("/api/cycle/people", {
              body: { ...body, is_self: !!self },
            }),
          );
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      toast.success("Saved");
      onDone();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) save.mutate();
      }}
      className="space-y-4"
    >
      <Field>
        <FieldLabel htmlFor="cp-name">{self ? "Your name" : "Name"}</FieldLabel>
        <Input
          id="cp-name"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      {!self && (
        <Field>
          <FieldLabel htmlFor="cp-rel">Who is she to you?</FieldLabel>
          <Input
            id="cp-rel"
            list="cp-relations"
            value={relation}
            maxLength={40}
            onChange={(e) => setRelation(e.target.value)}
          />
          <datalist id="cp-relations">
            {RELATIONS.map((r) => (
              <option key={r} value={r} />
            ))}
          </datalist>
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field>
          <FieldLabel htmlFor="cp-cycle">Usual cycle (days)</FieldLabel>
          <Input
            id="cp-cycle"
            type="number"
            min={15}
            max={60}
            value={cycle}
            onChange={(e) => setCycle(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="cp-period">Usual period (days)</FieldLabel>
          <Input
            id="cp-period"
            type="number"
            min={1}
            max={15}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          />
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">
        Not sure? 28 and 5 are common. Estimates improve as you log.
      </p>
      <Button
        type="submit"
        className="w-full"
        disabled={save.isPending || !name.trim()}
      >
        {save.isPending
          ? "Saving…"
          : person
            ? "Save"
            : self
              ? "Start tracking"
              : "Add"}
      </Button>
    </form>
  );
}

function LogPeriodForm({
  person,
  onDone,
}: {
  person: Person;
  onDone: () => void;
}) {
  const me = useMe();
  const qc = useQueryClient();
  const today = todayIn(me.profile.timezone);
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState("");
  const [flow, setFlow] = useState("");
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const save = useMutation({
    mutationFn: () =>
      unwrap(
        api.POST("/api/cycle/people/{person_id}/periods", {
          params: { path: { person_id: person.id } },
          body: {
            start_date: start,
            end_date: end || null,
            flow: (flow || null) as Schemas["PeriodCreate"]["flow"],
            symptoms: symptoms as Schemas["PeriodCreate"]["symptoms"],
            note: note.trim() || null,
          },
        }),
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      toast.success("Period logged");
      onDone();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
      className="space-y-4"
    >
      <div className="grid grid-cols-2 gap-3">
        <Field>
          <FieldLabel htmlFor="pl-start">Started</FieldLabel>
          <Input
            id="pl-start"
            type="date"
            max={today}
            value={start}
            onChange={(e) => e.target.value && setStart(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="pl-end">Ended (optional)</FieldLabel>
          <Input
            id="pl-end"
            type="date"
            min={start}
            max={addDays(start, 15)}
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </Field>
      </div>
      <Field>
        <FieldLabel>Flow (optional)</FieldLabel>
        <ToggleGroup
          type="single"
          variant="outline"
          value={flow}
          onValueChange={setFlow}
          className="justify-start"
          spacing={1}
        >
          {["light", "medium", "heavy"].map((f) => (
            <ToggleGroupItem
              key={f}
              value={f}
              className="capitalize data-[state=on]:bg-cycle/15"
            >
              {f}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>
      <Field>
        <FieldLabel>Symptoms (optional)</FieldLabel>
        <ToggleGroup
          type="multiple"
          variant="outline"
          value={symptoms}
          onValueChange={setSymptoms}
          className="flex flex-wrap justify-start"
          spacing={1}
        >
          {SYMPTOMS.map((s) => (
            <ToggleGroupItem
              key={s}
              value={s}
              className="capitalize data-[state=on]:bg-cycle/15"
            >
              {s}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </Field>
      <Field>
        <FieldLabel htmlFor="pl-note">Note (optional)</FieldLabel>
        <Textarea
          id="pl-note"
          rows={2}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Field>
      <Button type="submit" className="w-full" disabled={save.isPending}>
        {save.isPending ? "Saving…" : "Save"}
      </Button>
    </form>
  );
}

function PersonCard({ person, self }: { person: Person; self: boolean }) {
  const me = useMe();
  const qc = useQueryClient();
  const today = todayIn(me.profile.timezone);
  const [logging, setLogging] = useState(false);
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const pr = person.prediction;
  const open = person.periods.find(
    (x) =>
      x.end_date === null && pr.on_period && x.start_date === pr.last_start,
  );
  const soon =
    pr.on_period ||
    (pr.days_until_next !== null &&
      pr.days_until_next <= 3 &&
      pr.last_start !== null);

  const endToday = useMutation({
    mutationFn: () =>
      unwrap(
        api.PATCH("/api/cycle/periods/{period_id}", {
          params: { path: { period_id: open!.id } },
          body: { end_date: today },
        }),
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      toast.success("Marked as ended today");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const delPeriod = useMutation({
    mutationFn: (id: string) =>
      unwrap(
        api.DELETE("/api/cycle/periods/{period_id}", {
          params: { path: { period_id: id } },
        }),
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: KEY }),
    onError: (err) => toast.error(errorMessage(err)),
  });
  const delPerson = useMutation({
    mutationFn: () =>
      unwrap(
        api.DELETE("/api/cycle/people/{person_id}", {
          params: { path: { person_id: person.id } },
        }),
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      toast.success("Removed");
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const [exploring, setExploring] = useState(false);

  const history =
    person.periods.length === 0 ? (
      <p className="text-sm text-muted-foreground">No periods logged yet.</p>
    ) : (
      <ul className="divide-y rounded-xl border bg-background/60 text-sm">
        {person.periods.slice(0, 12).map((x) => (
          <li key={x.id} className="flex items-center gap-2 px-3 py-1.5">
            <span className="flex-1">
              {relativeDay(x.start_date, today)}
              <span className="text-muted-foreground">
                {x.end_date
                  ? ` · ${daysBetween(x.start_date, x.end_date) + 1} days`
                  : " · ongoing"}
                {x.flow ? ` · ${x.flow}` : ""}
                {x.symptoms.length ? ` · ${x.symptoms.join(", ")}` : ""}
              </span>
            </span>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Delete this period"
              onClick={() => delPeriod.mutate(x.id)}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>
    );

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <CycleHero
          person={person}
          self={self}
          onLog={() => setLogging(true)}
          onSettings={() => setEditing(true)}
          onEndToday={() => endToday.mutate()}
          canEndToday={!!open}
        />
        <DateCards person={person} self={self} today={today} />
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <PinkCalendar person={person} self={self} today={today} />
        <div className="space-y-5">
          <CycleInsights person={person} history={history} />
          {soon && (
            <div className="rounded-3xl border border-cycle/30 bg-cycle/10 p-5 text-sm">
              <p className="mb-2 flex items-center gap-2 font-semibold">
                {self ? (
                  <Flower2 className="size-4 text-cycle" aria-hidden />
                ) : (
                  <HandHeart className="size-4 text-cycle" aria-hidden />
                )}
                {self
                  ? "Be gentle with yourself"
                  : `Little ways to care for ${person.name}`}
              </p>
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                {(self ? SELF_IDEAS : CARE_IDEAS).slice(0, 4).map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          )}
          <SelfCareTips
            self={self}
            open={exploring}
            onToggle={() => setExploring((v) => !v)}
          >
            <CycleGuide
              compact
              defaultAudience={self ? "self" : "loved"}
              self={self ? person : undefined}
            />
          </SelfCareTips>
        </div>
      </div>

      <Dialog open={logging} onOpenChange={setLogging}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Log a period{self ? "" : ` for ${person.name}`}
            </DialogTitle>
            <DialogDescription>
              Only the start date is needed.
            </DialogDescription>
          </DialogHeader>
          <LogPeriodForm person={person} onDone={() => setLogging(false)} />
        </DialogContent>
      </Dialog>
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Settings</DialogTitle>
            <DialogDescription>
              Usual lengths are used until enough cycles are logged.
            </DialogDescription>
          </DialogHeader>
          <PersonForm
            person={person}
            self={self}
            onDone={() => setEditing(false)}
          />
          <Button variant="destructive" onClick={() => setRemoving(true)}>
            <Trash2 /> Stop tracking and delete history
          </Button>
        </DialogContent>
      </Dialog>
      <AlertDialog open={removing} onOpenChange={setRemoving}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete all of {self ? "your" : `${person.name}'s`} cycle history?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                delPerson.mutate();
                setEditing(false);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function CyclePage() {
  const me = useMe();
  const female = me.profile.gender === "female";
  const [adding, setAdding] = useState<"self" | "other" | null>(null);
  const q = useQuery({
    queryKey: KEY,
    queryFn: () => unwrap(api.GET("/api/cycle")),
  });
  const selfPerson = q.data?.find((p) => p.is_self);
  const others = q.data?.filter((p) => !p.is_self) ?? [];
  const people = [...(selfPerson ? [selfPerson] : []), ...others];
  const [selected, setSelected] = useState<string | null>(null);
  const active = people.find((p) => p.id === selected) ?? people[0];

  return (
    <>
      <PageHeader
        title={female ? "My cycle" : "Cycle care"}
        description={
          female
            ? "Know what's coming and look after yourself."
            : "Track your loved ones' cycles, so you can show up with care."
        }
        action={
          <Button variant="outline" onClick={() => setAdding("other")}>
            <Plus /> {female ? "Track someone else" : "Add a loved one"}
          </Button>
        }
      />

      {q.isPending ? (
        <ListSkeleton rows={3} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <div className="space-y-6">
          {female && !selfPerson && (
            <Card className="border-dashed bg-cycle/5">
              <CardContent className="flex flex-col items-start gap-3 md:flex-row md:items-center">
                <CalendarHeart
                  className="size-8 shrink-0 text-cycle"
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">Start tracking your cycle</p>
                  <p className="text-sm text-muted-foreground">
                    Get gentle heads-ups before your period and see your
                    patterns.
                  </p>
                </div>
                <Button
                  className="bg-cycle text-white hover:bg-cycle/90"
                  onClick={() => setAdding("self")}
                >
                  Start
                </Button>
              </CardContent>
            </Card>
          )}
          {!female && others.length === 0 && (
            <Card className="relative overflow-hidden border-dashed">
              <div
                aria-hidden
                className="pointer-events-none absolute inset-0 bg-gradient-to-br from-cycle/12 to-transparent to-60%"
              />
              <CardContent className="relative flex flex-col items-start gap-3 md:flex-row md:items-center">
                <HeartHandshake
                  className="size-9 shrink-0 text-cycle"
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    Want to track your loved ones? So caring.
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Add your partner, sister or mother. LifeOS will give you a
                    heads-up before her period and ideas to make those days a
                    little easier.
                  </p>
                </div>
                <Button
                  className="shrink-0 bg-cycle text-white hover:bg-cycle/90"
                  onClick={() => setAdding("other")}
                >
                  <Plus /> Add a loved one
                </Button>
              </CardContent>
            </Card>
          )}
          {people.length > 1 && (
            <div
              role="tablist"
              aria-label="Whose cycle"
              className="flex flex-wrap gap-2"
            >
              {people.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={active?.id === p.id}
                  onClick={() => setSelected(p.id)}
                  className={cn(
                    "min-h-10 rounded-full border px-4 text-sm font-medium transition-colors",
                    active?.id === p.id
                      ? "border-cycle bg-cycle text-white"
                      : "hover:bg-muted",
                  )}
                >
                  {p.is_self ? "Me" : p.name}
                </button>
              ))}
            </div>
          )}
          {active ? (
            <PersonCard key={active.id} person={active} self={active.is_self} />
          ) : (
            <CycleGuide defaultAudience={female ? "self" : "loved"} />
          )}
          <p className="text-xs text-muted-foreground">
            Predictions are estimates from past cycles. They aren&apos;t medical
            advice and shouldn&apos;t be used for contraception.
          </p>
        </div>
      )}

      <Dialog
        open={adding !== null}
        onOpenChange={(o) => !o && setAdding(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {adding === "self" ? "Track my cycle" : "Add a loved one"}
            </DialogTitle>
            <DialogDescription>
              {adding === "self"
                ? "Just a couple of numbers to start."
                : "Only you will see this."}
            </DialogDescription>
          </DialogHeader>
          {adding && (
            <PersonForm
              self={adding === "self"}
              onDone={() => setAdding(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
