"use client";

import { cn } from "@/lib/utils";

/**
 * A 1–5 picker. Each option shows its number and its word, so the meaning
 * never depends on colour alone.
 */
export function RatingPicker({
  legend,
  labels,
  value,
  onChange,
  allowClear = false,
  size = "default",
  colour = "data-[selected=true]:border-primary data-[selected=true]:bg-accent",
}: {
  legend: string;
  labels: string[];
  value: number | null;
  onChange: (v: number | null) => void;
  allowClear?: boolean;
  size?: "default" | "compact";
  colour?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div role="radiogroup" aria-label={legend} className="grid grid-cols-5 gap-1.5">
        {labels.map((label, i) => {
          const n = i + 1;
          const selected = value === n;
          return (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={`${n}: ${label}`}
              data-selected={selected}
              onClick={() => onChange(selected && allowClear ? null : n)}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center rounded-lg border px-1 text-center transition-colors hover:bg-muted",
                size === "compact" && "min-h-12",
                colour,
              )}
            >
              <span className="text-base font-semibold tabular-nums">{n}</span>
              <span className="text-[11px] leading-tight text-muted-foreground">{label}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
