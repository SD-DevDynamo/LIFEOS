"use client";

import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Droplet,
  Flower2,
  GlassWater,
  Heart,
  Lightbulb,
  Moon,
  Plus,
  Settings2,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useState } from "react";

import { dayKinds } from "@/components/cycle/cycle-calendar";
import { Button } from "@/components/ui/button";
import type { Schemas } from "@/lib/api/client";
import { addDays } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Person = Schemas["PersonOut"];
export type Phase = "period" | "follicular" | "ovulation" | "luteal";

const pad = (n: number) => String(n).padStart(2, "0");

function parts(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d, date: new Date(Date.UTC(y, m - 1, d)) };
}
const monthShort = (iso: string) =>
  new Intl.DateTimeFormat(undefined, {
    month: "short",
    timeZone: "UTC",
  }).format(parts(iso).date);

/** "Dec 12 – 16" or "Dec 30 – Jan 3". */
export function dateRange(start: string, end: string) {
  const a = parts(start);
  const b = parts(end);
  return a.m === b.m
    ? `${monthShort(start)} ${a.d} – ${b.d}`
    : `${monthShort(start)} ${a.d} – ${monthShort(end)} ${b.d}`;
}

function daysFrom(today: string, iso: string) {
  return Math.round((Date.parse(iso) - Date.parse(today)) / 86400000);
}

export function currentPhase(p: Person): Phase | null {
  const pr = p.prediction;
  if (!pr.last_start || pr.cycle_day == null) return null;
  if (pr.on_period) return "period";
  const ovulationDay = pr.cycle_days - 14;
  if (pr.cycle_day < ovulationDay - 2) return "follicular";
  if (pr.cycle_day <= ovulationDay + 1) return "ovulation";
  return "luteal";
}

const PHASE_NAME: Record<Phase, string> = {
  period: "Period",
  follicular: "Follicular Phase",
  ovulation: "Ovulation",
  luteal: "Luteal Phase",
};

function headline(phase: Phase | null, self: boolean, name: string) {
  if (!phase)
    return self
      ? "Let's get to know your cycle"
      : `Let's get to know ${name}'s cycle`;
  if (self) {
    return {
      period: "Take it easy today",
      follicular: "You're in your healthy phase!",
      ovulation: "You're at your peak energy!",
      luteal: "Time to slow down a little",
    }[phase];
  }
  return {
    period: `${name} is on her period`,
    follicular: `${name} is in her healthy phase`,
    ovulation: `${name} is at her peak energy`,
    luteal: `${name} may need extra care soon`,
  }[phase];
}

/* ---------- illustration ---------- */

export function FlowerArt({ className }: { className?: string }) {
  // A smiling flower. Decorative only.
  const petals = [0, 72, 144, 216, 288];
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden>
      <path
        d="M118 128 C 128 160, 150 178, 168 196"
        className="stroke-cycle"
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M140 168 C 160 150, 182 152, 190 160 C 176 176, 156 178, 140 168 Z"
        className="fill-cycle/70"
      />
      <g transform="translate(100 90)">
        {petals.map((a) => (
          <ellipse
            key={a}
            cx="0"
            cy="-42"
            rx="30"
            ry="40"
            transform={`rotate(${a})`}
            className="fill-cycle/80"
          />
        ))}
        {petals.map((a) => (
          <ellipse
            key={`i${a}`}
            cx="0"
            cy="-34"
            rx="18"
            ry="24"
            transform={`rotate(${a + 36})`}
            className="fill-cycle/45"
          />
        ))}
        <circle r="30" className="fill-[#ffe3ec]" />
        <circle cx="-10" cy="-4" r="3.2" className="fill-[#5b2a3c]" />
        <circle cx="10" cy="-4" r="3.2" className="fill-[#5b2a3c]" />
        <circle cx="-17" cy="6" r="4.5" className="fill-cycle/40" />
        <circle cx="17" cy="6" r="4.5" className="fill-cycle/40" />
        <path
          d="M-7 7 Q 0 14 7 7"
          stroke="#5b2a3c"
          strokeWidth="2.5"
          fill="none"
          strokeLinecap="round"
        />
      </g>
      <path
        d="M44 52 q -10 -14 0 -20 q 10 6 0 20 Z"
        className="fill-none stroke-cycle"
        strokeWidth="3"
        transform="rotate(-20 44 40)"
      />
      <path
        d="M160 26 l 8 -10 M170 36 l 12 -4 M152 20 l 0 -12"
        className="stroke-cycle"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

/* ---------- hero ---------- */

export function CycleHero({
  person,
  self,
  onLog,
  onSettings,
  onEndToday,
  canEndToday,
}: {
  person: Person;
  self: boolean;
  onLog: () => void;
  onSettings: () => void;
  onEndToday: () => void;
  canEndToday: boolean;
}) {
  const pr = person.prediction;
  const phase = currentPhase(person);
  const n = pr.days_until_next;
  const who = self ? "Your" : `${person.name}'s`;
  const sub = !pr.last_start
    ? `Log ${self ? "your" : `${person.name}'s`} last period and LifeOS will estimate what's coming.`
    : pr.on_period
      ? `Day ${pr.cycle_day} of the period. Started ${monthShort(pr.last_start)} ${parts(pr.last_start).d}.`
      : pr.late_by_days > 0
        ? `${who} period was expected ${pr.late_by_days} day${pr.late_by_days === 1 ? "" : "s"} ago. Cycles vary; log it when it starts.`
        : `${who} next period is expected in about ${n} day${n === 1 ? "" : "s"}.`;

  return (
    <section className="animate-rise relative h-full overflow-hidden rounded-3xl bg-gradient-to-br from-cycle/25 via-cycle/12 to-cycle/5 p-5 sm:p-6">
      <div
        aria-hidden
        className="absolute -right-10 -bottom-16 size-72 rounded-full bg-cycle/15 blur-2xl"
      />
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-3 right-3 z-10 rounded-full bg-background/50"
        aria-label={`Settings for ${person.name}`}
        onClick={onSettings}
      >
        <Settings2 />
      </Button>
      <div className="relative grid items-center gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
        <div>
          <p className="text-sm font-medium">
            {phase
              ? `Day ${pr.cycle_day} · ${PHASE_NAME[phase]}`
              : self
                ? "My cycle"
                : (person.relation ?? person.name)}
          </p>
          <h2 className="mt-1.5 flex items-start gap-2 text-2xl leading-tight font-bold tracking-tight text-balance sm:text-3xl">
            {headline(phase, self, person.name)}
            <Heart
              className="mt-1 size-6 shrink-0 -rotate-12 text-cycle"
              aria-hidden
            />
          </h2>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">{sub}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              asChild
              className="rounded-full bg-cycle text-white shadow-sm hover:bg-cycle/90"
            >
              <a href="#cycle-calendar">
                View calendar <ArrowRight />
              </a>
            </Button>
            <Button
              variant="outline"
              className="rounded-full border-cycle/40 bg-background/60"
              onClick={onLog}
            >
              <Plus /> Log a period
            </Button>
            {canEndToday && (
              <Button
                variant="ghost"
                className="rounded-full"
                onClick={onEndToday}
              >
                It ended today
              </Button>
            )}
          </div>
        </div>
        <FlowerArt className="mx-auto hidden w-36 sm:block" />
      </div>
    </section>
  );
}

/* ---------- next period / fertile window ---------- */

export function DateCards({
  person,
  self,
  today,
}: {
  person: Person;
  self: boolean;
  today: string;
}) {
  const pr = person.prediction;
  const cards = [
    {
      label: self ? "Next period" : `${person.name}'s next period`,
      icon: Droplet,
      range: pr.next_start
        ? dateRange(pr.next_start, addDays(pr.next_start, pr.period_days - 1))
        : null,
      when: pr.next_start ? daysFrom(today, pr.next_start) : null,
    },
    ...(self
      ? [
          {
            label: "Fertile window",
            icon: Flower2,
            range:
              pr.fertile_start && pr.fertile_end
                ? dateRange(pr.fertile_start, pr.fertile_end)
                : null,
            when: pr.fertile_start ? daysFrom(today, pr.fertile_start) : null,
          },
        ]
      : [
          {
            label: "Usual cycle",
            icon: CalendarDays,
            range: `${pr.cycle_days} days`,
            when: null,
          },
        ]),
  ];
  return (
    <div className="grid h-full gap-3">
      {cards.map(({ label, icon: Icon, range, when }, i) => (
        <a
          key={label}
          href="#cycle-calendar"
          className="animate-rise group flex items-center gap-4 rounded-3xl border bg-card px-5 py-3 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
          style={{ animationDelay: `${80 + i * 60}ms` }}
        >
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-cycle/15 text-cycle">
            <Icon className="size-6" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-muted-foreground">{label}</span>
            <span className="block text-xl font-bold tracking-tight">
              {range ?? "Not enough data"}
            </span>
            {when !== null && (
              <span className="block text-xs text-muted-foreground">
                {when <= 0
                  ? when === 0
                    ? "starts today"
                    : "now"
                  : `in ${when} day${when === 1 ? "" : "s"}`}
              </span>
            )}
          </span>
          <ChevronRight
            className="size-5 text-muted-foreground transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </a>
      ))}
    </div>
  );
}

/* ---------- calendar ---------- */

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const KIND_LABEL = {
  period: "period",
  predicted: "expected period",
  fertile: "fertile window",
} as const;

export function PinkCalendar({
  person,
  self,
  today,
}: {
  person: Person;
  self: boolean;
  today: string;
}) {
  const [month, setMonth] = useState(today.slice(0, 7));
  const kinds = dayKinds(person, self);
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const start = addDays(`${y}-${pad(m)}-01`, -first.getUTCDay());
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const rows = cells.slice(35).every((c) => c.slice(0, 7) !== month)
    ? cells.slice(0, 35)
    : cells;
  const title = new Intl.DateTimeFormat(undefined, {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(first);
  const shift = (delta: number) => {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonth(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`);
  };

  return (
    <section
      id="cycle-calendar"
      aria-label="Cycle calendar"
      className="animate-rise scroll-mt-24 rounded-3xl border bg-card p-4 shadow-sm"
    >
      <div className="mb-1 flex items-center gap-1">
        <h3 className="mr-auto font-semibold">Cycle calendar</h3>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Previous month"
          onClick={() => shift(-1)}
        >
          <ChevronLeft />
        </Button>
        <button
          type="button"
          onClick={() => setMonth(today.slice(0, 7))}
          className="min-h-8 rounded-full px-2 text-sm font-medium hover:bg-muted"
          aria-label={`${title}. Go to this month`}
        >
          {title}
        </button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Next month"
          onClick={() => shift(1)}
        >
          <ChevronRight />
        </Button>
      </div>
      <div
        role="grid"
        aria-label={title}
        className="grid grid-cols-7 gap-y-0.5 text-center"
      >
        {DOW.map((d) => (
          <div
            key={d}
            role="columnheader"
            className="pb-1 text-xs text-muted-foreground"
          >
            {d}
          </div>
        ))}
        {rows.map((iso) => {
          const k = kinds.get(iso);
          const out = iso.slice(0, 7) !== month;
          const isToday = iso === today;
          const day = Number(iso.slice(8));
          return (
            <div key={iso} role="gridcell" className="grid place-items-center">
              <span
                aria-label={`${day}${isToday ? ", today" : ""}${k ? `, ${KIND_LABEL[k]}` : ""}`}
                className={cn(
                  "grid size-8 place-items-center rounded-full text-[13px] tabular-nums",
                  out && "text-muted-foreground/50",
                  (k === "period" || k === "predicted") &&
                    "bg-cycle/25 font-medium",
                  k === "predicted" && "bg-cycle/15",
                  k === "fertile" && "border-2 border-dashed border-cycle/70",
                  isToday && "bg-cycle font-semibold text-white",
                )}
              >
                {day}
              </span>
            </div>
          );
        })}
      </div>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-cycle/25" aria-hidden />{" "}
          Period
        </li>
        {self && (
          <li className="flex items-center gap-1.5">
            <span
              className="size-3 rounded-full border-2 border-dashed border-cycle/70"
              aria-hidden
            />{" "}
            Fertile window
          </li>
        )}
        <li className="flex items-center gap-1.5">
          <span className="size-3 rounded-full bg-cycle" aria-hidden /> Today
        </li>
      </ul>
    </section>
  );
}

/* ---------- insights ---------- */

export function CycleInsights({
  person,
  history,
}: {
  person: Person;
  history: React.ReactNode;
}) {
  const [more, setMore] = useState(false);
  const pr = person.prediction;
  const regular =
    pr.regularity === "Very regular" || pr.regularity === "Regular";
  const title = !pr.regularity
    ? "Keep logging to learn the pattern"
    : regular
      ? "The cycle is regular!"
      : "The cycle varies a bit";
  const subtitle =
    pr.variation_days != null
      ? `Typically ${pr.cycle_days} days, ±${pr.variation_days} day${pr.variation_days === 1 ? "" : "s"}.`
      : "Log a few period starts in a row to see how regular it is.";
  const stats = [
    {
      icon: Droplet,
      label: "Avg period length",
      value: `${pr.period_days} days`,
    },
    {
      icon: CalendarDays,
      label: "Avg cycle length",
      value: `${pr.cycle_days} days`,
    },
    {
      icon: Heart,
      label: "Cycle regularity",
      value: pr.regularity ?? "Not yet",
    },
  ];
  return (
    <section
      aria-label="Cycle insights"
      className="animate-rise rounded-3xl border bg-card p-4 shadow-sm"
      style={{ animationDelay: "120ms" }}
    >
      <div className="mb-2 flex items-center gap-2">
        <TrendingUp className="size-5 text-cycle" aria-hidden />
        <h3 className="mr-auto font-semibold">Cycle insights</h3>
        <button
          type="button"
          onClick={() => setMore((v) => !v)}
          aria-expanded={more}
          className="flex min-h-9 items-center gap-1 rounded-full px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          {more ? "Show less" : "See history"}{" "}
          <ArrowRight
            className={cn("size-3.5 transition-transform", more && "rotate-90")}
            aria-hidden
          />
        </button>
      </div>
      <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-cycle/10 p-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-background/70 text-cycle">
          <Lightbulb className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="font-semibold">{title}</p>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
        <svg
          viewBox="0 0 120 40"
          className="ml-auto hidden h-10 w-28 shrink-0 sm:block"
          aria-hidden
        >
          <path
            d="M2 34 C 30 34, 40 10, 70 22 S 104 30, 112 8"
            className="stroke-cycle/60"
            strokeWidth="2"
            fill="none"
          />
          <path
            d="M108 6 c -3 -4 -9 -1 -6 4 l 6 6 l 6 -6 c 3 -5 -3 -8 -6 -4 z"
            className="fill-cycle/70"
          />
        </svg>
      </div>
      <dl className="mt-3 grid grid-cols-3 divide-x">
        {stats.map(({ icon: Icon, label, value }) => (
          <div key={label} className="px-3 first:pl-0 last:pr-0">
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Icon className="size-3.5 text-cycle" aria-hidden /> {label}
            </dt>
            <dd className="mt-0.5 text-base font-bold tracking-tight">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {more && <div className="mt-4 border-t pt-4">{history}</div>}
    </section>
  );
}

/* ---------- self care ---------- */

const TIPS_SELF = [
  {
    icon: GlassWater,
    title: "Stay hydrated",
    text: "Water helps ease cramps and keeps your body happy!",
  },
  {
    icon: Moon,
    title: "Get good sleep",
    text: "Aim for 7–9 hours of restful sleep.",
  },
  {
    icon: Flower2,
    title: "Manage stress",
    text: "Try a short meditation or deep breathing exercise.",
  },
];
const TIPS_LOVED = [
  {
    icon: Heart,
    title: "Check in kindly",
    text: "Ask how she's feeling, then really listen.",
  },
  {
    icon: GlassWater,
    title: "Bring comfort",
    text: "A warm drink, a hot water bag or her favourite snack.",
  },
  {
    icon: Sparkles,
    title: "Lighten the load",
    text: "Quietly take a chore or errand off her list.",
  },
];

export function SelfCareTips({
  self,
  open,
  onToggle,
  children,
}: {
  self: boolean;
  open: boolean;
  onToggle: () => void;
  children?: React.ReactNode;
}) {
  const tips = self ? TIPS_SELF : TIPS_LOVED;
  return (
    <section
      aria-label="Self care tips"
      className="animate-rise rounded-3xl border bg-gradient-to-r from-cycle/10 via-card to-card p-4 shadow-sm"
      style={{ animationDelay: "160ms" }}
    >
      <div className="mb-3 flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-full bg-habits/15 text-habits">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <div className="mr-auto">
          <h3 className="font-semibold">
            {self ? "Self care tips" : "Ways to care"}
          </h3>
          <p className="text-xs text-muted-foreground">
            A little care goes a long way ✨
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="min-h-11 rounded-full sm:min-h-0"
          aria-expanded={open}
          onClick={onToggle}
        >
          {open ? "Show less" : "Explore more"}{" "}
          <ArrowRight
            className={cn("transition-transform", open && "rotate-90")}
          />
        </Button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-3">
        {tips.map(({ icon: Icon, title, text }) => (
          <li
            key={title}
            className="flex items-start gap-3 sm:px-4 sm:first:pl-0"
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-cycle/15 text-cycle">
              <Icon className="size-5" aria-hidden />
            </span>
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm text-muted-foreground">
                {text}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {open && children && (
        <div className="animate-rise mt-4 max-h-[42vh] overflow-y-auto overscroll-contain border-t pt-4 pr-1">
          {children}
        </div>
      )}
    </section>
  );
}
