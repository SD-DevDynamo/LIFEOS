"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { Schemas } from "@/lib/api/client";
import { addDays, WEEKDAYS } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Person = Schemas["PersonOut"];
export type Kind = "period" | "predicted" | "fertile";

const pad = (n: number) => String(n).padStart(2, "0");

/** Logged period days, predicted periods (a few cycles ahead) and, for your own cycle, the fertile window. */
export function dayKinds(p: Person, showFertile: boolean): Map<string, Kind> {
  const out = new Map<string, Kind>();
  const pr = p.prediction;
  if (pr.next_start && pr.last_start) {
    for (let c = 0; c < 6; c++) {
      const start = addDays(pr.next_start, c * pr.cycle_days);
      if (showFertile) {
        const ovulation = addDays(start, -14);
        for (let d = -5; d <= 1; d++) out.set(addDays(ovulation, d), "fertile");
      }
      for (let d = 0; d < pr.period_days; d++)
        out.set(addDays(start, d), "predicted");
    }
  }
  for (const x of p.periods) {
    const len = x.end_date
      ? Math.round(
          (Date.parse(x.end_date) - Date.parse(x.start_date)) / 86400000,
        ) + 1
      : pr.period_days;
    for (let d = 0; d < len; d++) out.set(addDays(x.start_date, d), "period");
  }
  return out;
}

const LABEL: Record<Kind, string> = {
  period: "period (logged)",
  predicted: "expected period",
  fertile: "estimated fertile day",
};

export function CycleCalendar({
  person,
  today,
}: {
  person: Person;
  today: string;
}) {
  const [month, setMonth] = useState(today.slice(0, 7)); // "YYYY-MM"

  const kinds = dayKinds(person, person.is_self);
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Monday first
  const cells: (string | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysIn }, (_, i) => `${y}-${pad(m)}-${pad(i + 1)}`),
  ];
  const shift = (delta: number) => {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonth(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`);
  };
  const title = new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(first);

  return (
    <section aria-label="Cycle calendar" className="w-full max-w-xs">
      <div className="mb-2 flex items-center gap-1">
        <h3 className="mr-auto text-sm font-semibold">{title}</h3>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Previous month"
          onClick={() => shift(-1)}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMonth(today.slice(0, 7))}
          disabled={month === today.slice(0, 7)}
        >
          Today
        </Button>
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
        aria-label={`${title} for ${person.is_self ? "you" : person.name}`}
        className="grid grid-cols-7 gap-0.5"
      >
        {WEEKDAYS.map((d) => (
          <div
            key={d.value}
            role="columnheader"
            className="pb-1 text-center text-xs font-medium text-muted-foreground"
          >
            <span aria-hidden>{d.letter}</span>
            <span className="sr-only">{d.short}</span>
          </div>
        ))}
        {cells.map((iso, i) => {
          if (!iso) return <div key={`b${i}`} aria-hidden />;
          const kind = kinds.get(iso);
          const isToday = iso === today;
          const day = Number(iso.slice(8));
          return (
            <div
              key={iso}
              role="gridcell"
              aria-label={`${day}${isToday ? ", today" : ""}${kind ? `, ${LABEL[kind]}` : ""}`}
              className={cn(
                "relative grid h-8 place-items-center rounded-md text-xs tabular-nums",
                kind === "period" && "bg-cycle font-semibold text-white",
                kind === "predicted" &&
                  "border-2 border-dashed border-cycle text-cycle",
                kind === "fertile" && "bg-cycle/15",
                isToday && "ring-2 ring-foreground ring-inset",
              )}
            >
              {day}
            </div>
          );
        })}
      </div>

      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
        <li className="flex items-center gap-2">
          <span className="size-3 rounded bg-cycle" aria-hidden /> Period
          (logged)
        </li>
        <li className="flex items-center gap-2">
          <span
            className="size-3 rounded border-2 border-dashed border-cycle"
            aria-hidden
          />{" "}
          Expected period
        </li>
        {person.is_self && (
          <li className="flex items-center gap-2">
            <span className="size-3 rounded bg-cycle/15" aria-hidden />{" "}
            Estimated fertile days
          </li>
        )}
        <li className="flex items-center gap-2">
          <span className="size-3 rounded ring-2 ring-foreground" aria-hidden />{" "}
          Today
        </li>
      </ul>
    </section>
  );
}
