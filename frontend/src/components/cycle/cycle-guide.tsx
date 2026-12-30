"use client";

import {
  Check,
  HeartHandshake,
  Info,
  Lightbulb,
  Stethoscope,
  User,
  X,
} from "lucide-react";
import { useState } from "react";

import type { Schemas } from "@/lib/api/client";
import { cn } from "@/lib/utils";

type Person = Schemas["PersonOut"];
type Audience = "self" | "loved";

const FOODS = [
  {
    emoji: "🍌",
    name: "Bananas",
    why: "Potassium and vitamin B6 can help with bloating and cramps.",
  },
  {
    emoji: "🍫",
    name: "Dark chocolate",
    why: "70%+ cocoa has magnesium, which may ease cramps. A small square is enough.",
  },
  {
    emoji: "🥬",
    name: "Leafy greens",
    why: "Spinach and methi bring iron back after blood loss.",
  },
  {
    emoji: "🍲",
    name: "Dal and lentils",
    why: "Iron plus protein keeps energy steady.",
  },
  {
    emoji: "🍊",
    name: "Citrus fruits",
    why: "Vitamin C helps the body absorb iron from food.",
  },
  {
    emoji: "🍉",
    name: "Watermelon",
    why: "Very hydrating, which can reduce that bloated feeling.",
  },
  {
    emoji: "🥜",
    name: "Nuts and seeds",
    why: "Almonds and pumpkin seeds add magnesium and healthy fats.",
  },
  {
    emoji: "🍵",
    name: "Ginger tea",
    why: "In studies, ginger eased period pain for many people.",
  },
];

const FACTS = [
  {
    big: "21–35",
    small: "days is a normal cycle length for adults. 28 is just the average.",
  },
  { big: "2–7", small: "days is how long a period usually lasts." },
  {
    big: "~14",
    small: "days before the next period is when ovulation usually happens.",
  },
  {
    big: "🔥",
    small:
      "A heat pad on the lower belly eased cramps about as well as some painkillers in studies.",
  },
  {
    big: "🚶",
    small:
      "Light movement releases endorphins, which can take the edge off pain.",
  },
  {
    big: "💧",
    small:
      "Drinking more water can actually reduce water retention and bloating.",
  },
];

const PHASES = [
  {
    key: "period",
    name: "Period",
    emoji: "🌑",
    days: "about days 1–5",
    tone: "from-cycle/25",
    tips: [
      "Rest more and sleep a little longer",
      "Gentle yoga, stretching or a slow walk",
      "Warm meals, iron-rich foods, plenty of water",
    ],
  },
  {
    key: "follicular",
    name: "Follicular",
    emoji: "🌒",
    days: "after the period",
    tone: "from-habits/25",
    tips: [
      "Energy rises: a good time to start new things",
      "Try strength training or a harder workout",
      "Plan, learn, be social",
    ],
  },
  {
    key: "ovulation",
    name: "Ovulation",
    emoji: "🌕",
    days: "around mid-cycle",
    tone: "from-money/25",
    tips: [
      "Often the most energetic days",
      "Great for big conversations and teamwork",
      "Keep up fibre and fluids",
    ],
  },
  {
    key: "luteal",
    name: "Luteal",
    emoji: "🌘",
    days: "the 1–2 weeks before",
    tone: "from-study/25",
    tips: [
      "Slow down a little and protect your sleep",
      "Complex carbs and less salt can help PMS",
      "Write things down if your mood dips",
    ],
  },
] as const;

const DO = [
  "Ask how she's feeling, then listen without fixing",
  "Bring a hot water bag, a warm drink or her favourite snack",
  "Quietly take a chore or errand off her list",
  "Keep plans cosy and flexible on heavy days",
  "Stock pads, tampons or pain relief she uses, without making it a big deal",
];
const DONT = [
  "Don't brush off her feelings with \u201cis it that time again?\u201d",
  "Don't make jokes about mood swings",
  "Don't act awkward or embarrassed about it",
  "Don't push big plans when she's in pain",
];

const DOCTOR = [
  "Periods last longer than 7 days, or you soak a pad every hour",
  "Pain stops you from doing everyday things",
  "Cycles are often shorter than 21 or longer than 35 days",
  "Periods stop for 3 months or more (and pregnancy isn't the reason)",
];

function currentPhase(
  p: Person | undefined,
): (typeof PHASES)[number]["key"] | null {
  const pr = p?.prediction;
  if (!pr || !pr.last_start || pr.cycle_day == null) return null;
  if (pr.on_period) return "period";
  const ovulationDay = pr.cycle_days - 14;
  if (pr.cycle_day < ovulationDay - 2) return "follicular";
  if (pr.cycle_day <= ovulationDay + 1) return "ovulation";
  return "luteal";
}

export function CycleGuide({
  defaultAudience,
  self,
  compact = false,
}: {
  defaultAudience: Audience;
  self?: Person;
  compact?: boolean;
}) {
  const [audience, setAudience] = useState<Audience>(defaultAudience);
  const phase = currentPhase(self);

  return (
    <section aria-labelledby="guide-title" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="guide-title"
            className={cn(
              "font-semibold tracking-tight",
              compact ? "text-lg" : "text-xl",
            )}
          >
            Cycle wellness guide
          </h2>
          <p className="text-sm text-muted-foreground">
            Simple, everyday ideas. Not medical advice.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Who is this for"
          className="inline-flex rounded-full border bg-muted/50 p-1"
        >
          {(
            [
              { key: "self", label: "For myself", icon: User },
              { key: "loved", label: "For loved ones", icon: HeartHandshake },
            ] as const
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={audience === key}
              onClick={() => setAudience(key)}
              className={cn(
                "flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors",
                audience === key
                  ? "bg-cycle text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden /> {label}
            </button>
          ))}
        </div>
      </div>

      {audience === "self" ? (
        <div
          className={cn(
            "grid gap-3 sm:grid-cols-2",
            !compact && "xl:grid-cols-4",
          )}
        >
          {PHASES.map((ph) => {
            const now = phase === ph.key;
            return (
              <article
                key={ph.key}
                className={cn(
                  "relative overflow-hidden rounded-2xl border bg-card p-4",
                  now && "border-cycle ring-1 ring-cycle",
                )}
              >
                <div
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute inset-0 bg-gradient-to-br to-transparent to-60%",
                    ph.tone,
                  )}
                />
                <div className="relative">
                  <p className="flex items-center justify-between">
                    <span className="text-2xl" aria-hidden>
                      {ph.emoji}
                    </span>
                    {now && (
                      <span className="rounded-full bg-cycle px-2 py-0.5 text-[10px] font-semibold text-white">
                        You are here
                      </span>
                    )}
                  </p>
                  <h3 className="mt-2 font-semibold">{ph.name}</h3>
                  <p className="text-xs text-muted-foreground">{ph.days}</p>
                  <ul className="mt-3 space-y-1.5 text-sm">
                    {ph.tips.map((t) => (
                      <li key={t} className="flex gap-2">
                        <Check
                          className="mt-0.5 size-3.5 shrink-0 text-cycle"
                          aria-hidden
                        />
                        {t}
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className={cn("grid gap-3", !compact && "md:grid-cols-2")}>
          <article className="rounded-2xl border bg-card p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold">
              <span className="grid size-7 place-items-center rounded-full bg-habits/15 text-habits">
                <Check className="size-4" aria-hidden />
              </span>
              Little things that help
            </h3>
            <ul className="space-y-2 text-sm">
              {DO.map((t) => (
                <li key={t} className="flex gap-2">
                  <span aria-hidden>💗</span>
                  {t}
                </li>
              ))}
            </ul>
          </article>
          <article className="rounded-2xl border bg-card p-5">
            <h3 className="mb-3 flex items-center gap-2 font-semibold">
              <span className="grid size-7 place-items-center rounded-full bg-destructive/15 text-destructive">
                <X className="size-4" aria-hidden />
              </span>
              Best avoided
            </h3>
            <ul className="space-y-2 text-sm">
              {DONT.map((t) => (
                <li key={t} className="flex gap-2 text-muted-foreground">
                  <X
                    className="mt-0.5 size-3.5 shrink-0 text-destructive"
                    aria-hidden
                  />
                  {t}
                </li>
              ))}
            </ul>
          </article>
        </div>
      )}

      <div>
        <h3 className="mb-3 flex items-center gap-2 font-semibold">
          <Lightbulb className="size-4 text-cycle" aria-hidden />
          {audience === "self" ? "Foods that can help" : "Treats to bring her"}
        </h3>
        <ul
          className={cn("grid grid-cols-2 gap-3", !compact && "sm:grid-cols-4")}
        >
          {FOODS.map((f) => (
            <li
              key={f.name}
              className="group rounded-2xl border bg-card p-4 transition-shadow hover:shadow-md"
            >
              <div
                aria-hidden
                className="mb-3 grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-cycle/20 to-money/15 text-3xl transition-transform group-hover:scale-105 motion-reduce:transition-none"
              >
                {f.emoji}
              </div>
              <p className="font-medium">{f.name}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {f.why}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div
        className={cn(
          "grid gap-3",
          !compact && "lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]",
        )}
      >
        <div>
          <h3 className="mb-3 flex items-center gap-2 font-semibold">
            <Info className="size-4 text-cycle" aria-hidden /> Good to know
          </h3>
          <ul
            className={cn(
              "grid grid-cols-2 gap-3",
              !compact && "xl:grid-cols-3",
            )}
          >
            {FACTS.map((f) => (
              <li key={f.small} className="rounded-2xl border bg-card p-4">
                <p className="text-2xl font-semibold text-cycle tabular-nums">
                  {f.big}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{f.small}</p>
              </li>
            ))}
          </ul>
        </div>
        <article className="h-fit rounded-2xl border border-cycle/40 bg-cycle/5 p-5">
          <h3 className="mb-3 flex items-center gap-2 font-semibold">
            <Stethoscope className="size-4 text-cycle" aria-hidden /> Worth
            seeing a doctor if
          </h3>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            {DOCTOR.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </article>
      </div>
    </section>
  );
}
